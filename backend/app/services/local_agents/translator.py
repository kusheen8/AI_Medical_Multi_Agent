"""
Local input/output translator for keeping English as the internal LLM language.

Translates non-English (Hindi / Kannada) patient inputs into English at the
pipeline boundary before coordinator/RAG/MedGemma execution, and translates
patient-facing English outputs back into the target language on exit.

All translation runs locally via Ollama so PHI never leaves the machine.
"""

import json
import re
from typing import Any

import structlog

from app.services.local_agents.history_summarizer import TimelineSummary
from app.services.local_agents.medical_analyzer import AnalysisResult
from app.services.local_agents.ollama_client import OllamaClient

logger = structlog.get_logger(__name__)

SUPPORTED_LANGUAGES = {"en", "hi", "kn"}

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_KANNADA_RE = re.compile(r"[\u0C80-\u0CFF]")

_LANGUAGE_DESCRIPTIONS = {
    "hi": "Hindi (Devanagari script, e.g. हिन्दी)",
    "kn": "Kannada (Kannada script ಕನ್ನಡ, Unicode U+0C80-U+0CFF — NEVER Telugu script)",
}


def has_indic_script(text: str | None) -> bool:
    """Return True if text contains Devanagari (Hindi) or Kannada characters."""
    if not text:
        return False
    return bool(_DEVANAGARI_RE.search(text) or _KANNADA_RE.search(text))


def detect_language(text: str | None, preferred_lang: str | None = None) -> str:
    """Detect input/target language code ('en', 'hi', or 'kn')."""
    if text:
        if _DEVANAGARI_RE.search(text):
            return "hi"
        if _KANNADA_RE.search(text):
            return "kn"
    normalized = (preferred_lang or "").strip().lower()
    if normalized in {"hi", "kn"}:
        return normalized
    return "en"


def _parse_json_object(raw_text: str) -> dict[str, Any] | None:
    """Best-effort extraction of a JSON object from LLM output."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.split("\n")
        cleaned = "\n".join(lines[1:-1]) if len(lines) > 2 else cleaned
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except (json.JSONDecodeError, TypeError):
        return None


class LocalTranslator:
    """Translates patient queries to English and clinical replies back locally."""

    def __init__(self, ollama_client: OllamaClient) -> None:
        self._ollama = ollama_client

    async def to_english(
        self,
        text: str | None,
        source_lang: str | None = None,
    ) -> tuple[str, str]:
        """Translate localized patient text to English if it uses Hindi/Kannada script.

        Returns:
            Tuple of ``(english_text, resolved_target_lang)``.
        """
        raw = (text or "").strip()
        target_lang = detect_language(raw, source_lang)
        if not raw or not has_indic_script(raw):
            return raw, target_lang

        lang_name = "Hindi" if _DEVANAGARI_RE.search(raw) else "Kannada"
        system_prompt = (
            f"You are a precise medical translator. Translate the patient's {lang_name} "
            "message into clear, natural English. Preserve all symptoms, numbers, and "
            "clinical meaning accurately. Return ONLY valid JSON: "
            '{"translation": "<English text>"}.'
        )
        try:
            raw_resp = await self._ollama.generate(
                prompt=raw,
                system_prompt=system_prompt,
                response_format="json",
                num_predict=256,
                timeout=30.0,
            )
            parsed = _parse_json_object(raw_resp)
            translated = str(parsed.get("translation", "")).strip() if parsed else ""
            if translated:
                await logger.ainfo(
                    "input_translated_to_english",
                    source_lang=target_lang,
                    original_length=len(raw),
                    translated_length=len(translated),
                )
                return translated, target_lang
        except Exception as exc:
            await logger.awarning(
                "input_translation_failed",
                source_lang=target_lang,
                error=str(exc),
            )

        return raw, target_lang

    async def from_english_analysis(
        self,
        result: AnalysisResult,
        target_lang: str,
    ) -> AnalysisResult:
        """Translate patient-facing analysis_text and recommendations from English."""
        if target_lang not in {"hi", "kn"}:
            return result
        if not result.analysis_text and not result.recommendations:
            return result

        lang_desc = _LANGUAGE_DESCRIPTIONS[target_lang]
        system_prompt = (
            f"You are a warm, supportive medical translator for elderly patients. "
            f"Translate the provided English JSON fields into natural, plain {lang_desc}. "
            "Keep JSON keys in English. Preserve all numbers, vital values, medication names, "
            "and clinical advice accurately. Return ONLY valid JSON matching:\n"
            '{"analysis_text": "...", "recommendations": ["...", "..."]}'
        )
        payload = json.dumps(
            {
                "analysis_text": result.analysis_text,
                "recommendations": result.recommendations,
            },
            ensure_ascii=False,
        )

        try:
            raw_resp = await self._ollama.generate(
                prompt=payload,
                system_prompt=system_prompt,
                response_format="json",
                num_predict=768,
                timeout=45.0,
            )
            parsed = _parse_json_object(raw_resp)
            if parsed:
                translated_text = str(parsed.get("analysis_text") or "").strip()
                raw_recs = parsed.get("recommendations")
                translated_recs = (
                    [str(item).strip() for item in raw_recs if str(item).strip()]
                    if isinstance(raw_recs, list)
                    else result.recommendations
                )
                await logger.ainfo(
                    "analysis_output_translated",
                    target_lang=target_lang,
                    recommendations_count=len(translated_recs),
                )
                return AnalysisResult(
                    entities=result.entities,
                    risk_level=result.risk_level,
                    recommendations=translated_recs or result.recommendations,
                    analysis_text=translated_text or result.analysis_text,
                    raw_response=result.raw_response,
                    sources=result.sources,
                )
        except Exception as exc:
            await logger.awarning(
                "output_translation_failed",
                target_lang=target_lang,
                error=str(exc),
            )

        return result

    async def from_english_summary(
        self,
        summary: TimelineSummary,
        target_lang: str,
    ) -> TimelineSummary:
        """Translate patient-facing timeline summary fields from English."""
        if target_lang not in {"hi", "kn"}:
            return summary

        lang_desc = _LANGUAGE_DESCRIPTIONS[target_lang]
        system_prompt = (
            f"You are a warm, supportive medical translator for elderly patients. "
            f"Translate the provided English JSON fields into natural, plain {lang_desc}. "
            "Keep JSON keys and dates unchanged. Return ONLY valid JSON matching:\n"
            '{"clinical_context": "...", "patterns": ["..."], "event_descriptions": ["..."]}'
        )
        event_descriptions = [str(ev.get("event", "")) for ev in summary.key_events]
        payload = json.dumps(
            {
                "clinical_context": summary.clinical_context,
                "patterns": summary.patterns,
                "event_descriptions": event_descriptions,
            },
            ensure_ascii=False,
        )

        try:
            raw_resp = await self._ollama.generate(
                prompt=payload,
                system_prompt=system_prompt,
                response_format="json",
                num_predict=768,
                timeout=45.0,
            )
            parsed = _parse_json_object(raw_resp)
            if parsed:
                ctx = str(parsed.get("clinical_context") or "").strip() or summary.clinical_context
                raw_patterns = parsed.get("patterns")
                patterns = (
                    [str(p).strip() for p in raw_patterns if str(p).strip()]
                    if isinstance(raw_patterns, list)
                    else summary.patterns
                )
                raw_events = parsed.get("event_descriptions")
                key_events = list(summary.key_events)
                if isinstance(raw_events, list) and len(raw_events) == len(summary.key_events):
                    key_events = [
                        {**ev, "event": str(desc).strip() or ev.get("event", "")}
                        for ev, desc in zip(summary.key_events, raw_events)
                    ]
                return TimelineSummary(
                    key_events=key_events,
                    patterns=patterns or summary.patterns,
                    clinical_context=ctx,
                    record_count=summary.record_count,
                    date_range=summary.date_range,
                    raw_response=summary.raw_response,
                    sources=summary.sources,
                )
        except Exception as exc:
            await logger.awarning(
                "summary_translation_failed",
                target_lang=target_lang,
                error=str(exc),
            )

        return summary
