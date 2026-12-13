"""
Local medical analyzer — symptom analysis via Ollama + MedGemma.

Executes reasoning trace instructions against PHI-complete patient data
using the local MedGemma model.  All processing stays on the local machine.

Input:  ReasoningTrace (from cloud coordinator) + MedicalRecord + Patient
Output: AnalysisResult with entities, risk_level, recommendations

Error handling:
- Model unavailability → raises with clear error
- Malformed output → fallback to raw text analysis
- 30-second timeout on model inference
"""

import json
import re
from dataclasses import dataclass, field
from typing import Any, Sequence

import structlog

from app.models.rag import RetrievedChunk
from app.services.local_agents.ollama_client import OllamaClient
from app.services.rag.prompt_formatter import format_retrieved_context

logger = structlog.get_logger(__name__)


@dataclass
class AnalysisResult:
    """Structured result from local medical analysis.

    Attributes:
        entities: Extracted medical entities (symptoms, conditions, etc.).
        risk_level: Assessed risk level (low/medium/high/critical).
        recommendations: Clinical recommendations.
        analysis_text: Full analysis narrative.
        raw_response: Raw model output (for debugging).
    """

    entities: dict[str, Any] = field(default_factory=dict)
    risk_level: str = "low"
    recommendations: list[str] = field(default_factory=list)
    analysis_text: str = ""
    raw_response: str = ""
    sources: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        """Convert to JSON-serializable dict."""
        data: dict[str, Any] = {
            "entities": self.entities,
            "risk_level": self.risk_level,
            "recommendations": self.recommendations,
            "analysis_text": self.analysis_text,
        }
        if self.sources:
            data["sources"] = self.sources
        return data


# ── Prompt Template ──────────────────────────────────────────────────────

_SPECIALIST_FOCUS_PREFIX_RE = re.compile(
    r"^\s*\[Specialist Focus:\s*(?P<focus>[^\]]+)\]\s*",
    re.IGNORECASE,
)


def extract_specialist_focus(
    text: str | None,
    explicit_focus: str | None = None,
) -> tuple[str, str | None]:
    """Strip any leading ``[Specialist Focus: ...]`` tag for clean RAG & prompts."""
    raw = (text or "").strip()
    focus = explicit_focus.strip() if explicit_focus and explicit_focus.strip() else None
    match = _SPECIALIST_FOCUS_PREFIX_RE.match(raw)
    if match:
        if focus is None:
            focus = match.group("focus").strip() or None
        raw = raw[match.end() :].strip()
    return raw, focus


_ANALYZER_SYSTEM_PROMPT = """\
You are a warm, supportive, patient-facing medical assistant.
Speak directly to the patient in the second person ("you", "your") — NEVER write in the third person ("the patient", "he", "she").
Use clear, empathetic, plain language and explain any medical terms simply.

Ground your response ONLY in the provided patient profile, vitals history, and locally retrieved historical records:
- Answer the patient's actual question or request directly first.
- If the patient asks to review vitals, labs, or records and none are provided or retrieved, state clearly what is missing and invite them to log a reading or share more details — do NOT guess values or claim "low risk" / "no urgent interventions needed" without reviewing actual data.
- Only mention allergies, conditions, or medications when directly relevant to the patient's question or symptoms.
- When locally retrieved historical records are relevant, reference them naturally in plain language (e.g., by record title and date).
- Write "recommendations" as practical, patient-friendly next steps (what to monitor, when to follow up with your doctor, or specific red-flag symptoms that require urgent care).

Output your analysis as valid JSON with this schema:
{
    "entities": {"key symptom, vital, or topic": "brief plain-language detail"},
    "risk_level": "low|medium|high|critical",
    "recommendations": ["patient-friendly recommendation 1", "patient-friendly recommendation 2"],
    "analysis_text": "Direct, empathetic second-person response to the patient"
}
"""

_ANALYZER_USER_PROMPT = """\
Reasoning Instructions from Coordinator:
{instructions}

Specialist Focus: {specialist_focus}

Patient Context:
- Age: {age}
- Sex: {sex}
- Known Conditions: {conditions}
- Current Medications: {medications}
- Known Allergies: {allergies}

Patient Message / Symptoms:
{symptoms}

Respond directly to the patient in plain, supportive second-person language following the instructions above. \
Output your structured response as JSON.
"""

_ANALYZER_VITALS_USER_PROMPT = """\
Reasoning Instructions from Coordinator:
{instructions}

Specialist Focus: {specialist_focus}

Patient Context:
- Age: {age}
- Sex: {sex}
- Known Conditions: {conditions}
- Current Medications: {medications}
- Known Allergies: {allergies}

Patient Request:
{question}

Vitals History (Recent First):
{vitals_history}

Review the patient's actual vitals values and trends directly in warm, plain second-person language. \
If no vitals readings are available, tell the patient clearly and suggest logging a reading. \
Output your structured response as JSON.
"""


class MedicalAnalyzer:
    """Local medical analyzer executing trace instructions against PHI.

    Uses MedGemma via Ollama to analyze symptoms in the context of
    the patient's full medical profile. All data stays local.

    Attributes:
        _ollama: OllamaClient for model inference.
    """

    def __init__(self, ollama_client: OllamaClient) -> None:
        self._ollama = ollama_client

    async def analyze(
        self,
        trace: dict[str, Any],
        patient_doc: dict[str, Any],
        symptoms: str | None = None,
        vitals_history: list[dict[str, Any]] | None = None,
        retrieved_context: Sequence[RetrievedChunk] | None = None,
        question: str | None = None,
        specialist_focus: str | None = None,
    ) -> AnalysisResult:
        """Execute a reasoning trace against patient data for symptom or vitals analysis.

        Args:
            trace: ReasoningTrace dict with instructions.
            patient_doc: Full patient document from MongoDB (contains PHI).
            symptoms: Raw symptom text or patient message.
            vitals_history: Optional list of recent vitals records (even if empty).
            retrieved_context: Locally retrieved RAG chunks for this patient.
            question: Optional patient question for vitals-focused requests.
            specialist_focus: Optional Care Assistant specialist label.

        Returns:
            AnalysisResult with structured patient-facing insights.

        Raises:
            OllamaUnavailableError: If Ollama is not reachable.
            OllamaTimeoutError: If inference exceeds timeout.
        """
        raw_instructions = str(trace.get("instructions") or "")
        clean_symptoms, derived_focus = extract_specialist_focus(symptoms, specialist_focus)
        clean_question, derived_focus = extract_specialist_focus(
            question or clean_symptoms,
            derived_focus,
        )
        effective_focus = derived_focus or "General Triage"

        rag_block, citations = format_retrieved_context(retrieved_context)
        # Build prompt with full PHI context (local only)
        if vitals_history is not None:
            # Format vitals history for the prompt
            vitals_lines: list[str] = []
            for v in vitals_history[:15]:
                ts = v.get("created_at", "unknown")
                vitals_lines.append(
                    f"- {ts}: HR:{v.get('heart_rate', '?')} "
                    f"BP:{v.get('blood_pressure_sys', '?')}/{v.get('blood_pressure_dia', '?')} "
                    f"SpO2:{v.get('spo2', '?')}% Temp:{v.get('temperature', '?')}°F"
                )
            vitals_str = "\n".join(vitals_lines) if vitals_lines else "No vitals readings recorded yet."

            user_prompt = _ANALYZER_VITALS_USER_PROMPT.format(
                instructions=(raw_instructions or "Review the patient's latest vitals and trends.")[:600],
                specialist_focus=effective_focus,
                age=self._calculate_age(patient_doc.get("dob", "")),
                sex=patient_doc.get("sex", "unknown"),
                conditions=", ".join(patient_doc.get("conditions", [])) or "none",
                medications=", ".join(patient_doc.get("medications", [])) or "none",
                allergies=", ".join(patient_doc.get("allergies", [])) or "none",
                question=clean_question or "Review my latest vitals.",
                vitals_history=vitals_str,
            )
        else:
            user_prompt = _ANALYZER_USER_PROMPT.format(
                instructions=(raw_instructions or "Answer the patient's health question safely.")[:600],
                specialist_focus=effective_focus,
                age=self._calculate_age(patient_doc.get("dob", "")),
                sex=patient_doc.get("sex", "unknown"),
                conditions=", ".join(patient_doc.get("conditions", [])) or "none",
                medications=", ".join(patient_doc.get("medications", [])) or "none",
                allergies=", ".join(patient_doc.get("allergies", [])) or "none",
                symptoms=clean_symptoms or "None reported",
            )

        if rag_block:
            user_prompt = (
                f"{user_prompt}\n\n"
                "Relevant Historical Records (Retrieved Locally):\n"
                f"{rag_block}\n\n"
                "Use these locally retrieved records only where directly relevant to the patient's "
                "request, and mention the record title/date in plain language."
            )

        await logger.ainfo(
            "medical_analysis_started",
            patient_id=str(patient_doc.get("_id", "unknown")),
            symptoms_length=len(symptoms or ""),
            rag_chunks=len(citations),
        )

        # Invoke local LLM with structured JSON output
        raw_response = await self._ollama.generate(
            prompt=user_prompt,
            system_prompt=_ANALYZER_SYSTEM_PROMPT,
            response_format="json",
            num_predict=640,
        )

        # Parse response
        result = self._parse_response(raw_response)
        if citations:
            result.sources = citations

        await logger.ainfo(
            "medical_analysis_completed",
            patient_id=str(patient_doc.get("_id", "unknown")),
            risk_level=result.risk_level,
            entity_count=len(result.entities),
        )

        return result

    def _parse_response(self, response_text: str) -> AnalysisResult:
        """Parse the model response into a structured AnalysisResult.

        Attempts JSON parsing first; falls back to extracting a risk
        level from raw text if JSON parsing fails.

        Args:
            response_text: Raw model output.

        Returns:
            Parsed AnalysisResult.
        """
        # Try to extract JSON from response
        json_text = response_text.strip()
        if json_text.startswith("```"):
            lines = json_text.split("\n")
            json_text = "\n".join(lines[1:-1]) if len(lines) > 2 else json_text

        try:
            parsed = json.loads(json_text)
            return AnalysisResult(
                entities=parsed.get("entities", {}),
                risk_level=self._validate_risk_level(parsed.get("risk_level", "low")),
                recommendations=parsed.get("recommendations", []),
                analysis_text=parsed.get("analysis_text", ""),
                raw_response=response_text,
            )
        except (json.JSONDecodeError, TypeError):
            # Fallback: extract what we can from raw text
            logger.warning(
                "analyzer_json_parse_fallback",
                response_length=len(response_text),
            )
            return AnalysisResult(
                entities={},
                risk_level=self._extract_risk_from_text(response_text),
                recommendations=[],
                analysis_text=response_text,
                raw_response=response_text,
            )

    @staticmethod
    def _validate_risk_level(level: str) -> str:
        """Validate and normalize risk level string."""
        valid_levels = {"low", "medium", "high", "critical"}
        normalized = level.lower().strip()
        return normalized if normalized in valid_levels else "low"

    @staticmethod
    def _extract_risk_from_text(text: str) -> str:
        """Attempt to extract risk level from unstructured text."""
        text_lower = text.lower()
        if "critical" in text_lower:
            return "critical"
        if "high risk" in text_lower or "high-risk" in text_lower:
            return "high"
        if "medium risk" in text_lower or "moderate risk" in text_lower:
            return "medium"
        return "low"

    @staticmethod
    def _calculate_age(dob: Any) -> str:
        """Calculate age from date of birth."""
        from datetime import date

        if not dob:
            return "unknown"
        try:
            if isinstance(dob, str):
                dob = date.fromisoformat(dob)
            today = date.today()
            age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
            return str(age)
        except (ValueError, TypeError):
            return "unknown"
