"""Unit tests for the local input/output translation boundary."""

import json
from unittest.mock import AsyncMock, MagicMock

import pytest
from bson import ObjectId

from app.services.local_agents.medical_analyzer import AnalysisResult
from app.services.local_agents.ollama_client import OllamaClient
from app.services.local_agents.translator import (
    LocalTranslator,
    detect_language,
    has_indic_script,
)
from app.services.queue.task_schema import TaskType
from app.workers.analysis_worker import AnalysisWorker


class TestLanguageDetection:
    def test_detects_indic_scripts(self) -> None:
        assert has_indic_script("मुझे पेट दर्द हो रहा है") is True
        assert has_indic_script("ನನಗೆ ತಲೆನೋವು ಇದೆ") is True
        assert has_indic_script("I have stomach pain") is False

    def test_detect_language_prefers_script_then_preference(self) -> None:
        assert detect_language("मुझे पेट दर्द हो रहा है", "en") == "hi"
        assert detect_language("ನನಗೆ ತಲೆನೋವು ಇದೆ", "en") == "kn"
        assert detect_language("Read my vitals", "hi") == "hi"
        assert detect_language("Read my vitals", "en") == "en"


class TestLocalTranslator:
    @pytest.fixture
    def mock_ollama(self) -> MagicMock:
        client = MagicMock(spec=OllamaClient)
        client.generate = AsyncMock()
        return client

    @pytest.mark.asyncio
    async def test_to_english_skips_llm_for_english_input(self, mock_ollama: MagicMock) -> None:
        translator = LocalTranslator(ollama_client=mock_ollama)
        text, lang = await translator.to_english("I have a mild headache", "en")
        assert text == "I have a mild headache"
        assert lang == "en"
        mock_ollama.generate.assert_not_called()

    @pytest.mark.asyncio
    async def test_to_english_translates_hindi_input(self, mock_ollama: MagicMock) -> None:
        mock_ollama.generate.return_value = json.dumps({"translation": "I have stomach pain."})
        translator = LocalTranslator(ollama_client=mock_ollama)

        text, lang = await translator.to_english("मुझे पेट दर्द हो रहा है", "hi")
        assert text == "I have stomach pain."
        assert lang == "hi"
        mock_ollama.generate.assert_called_once()

    @pytest.mark.asyncio
    async def test_from_english_analysis_translates_output_only(self, mock_ollama: MagicMock) -> None:
        mock_ollama.generate.return_value = json.dumps(
            {
                "analysis_text": "ನಿಮಗೆ ಹೊಟ್ಟೆ ನೋವು ಇರುವುದಕ್ಕೆ ವಿಷಾದವಿದೆ.",
                "recommendations": ["ನೀರು ಕುಡಿಯಿರಿ", "ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ"],
            }
        )
        translator = LocalTranslator(ollama_client=mock_ollama)
        english_result = AnalysisResult(
            entities={"stomach_pain": "mild"},
            risk_level="low",
            recommendations=["Drink water", "Contact your doctor"],
            analysis_text="I am sorry you have stomach pain.",
        )

        translated = await translator.from_english_analysis(english_result, "kn")
        assert translated.analysis_text == "ನಿಮಗೆ ಹೊಟ್ಟೆ ನೋವು ಇರುವುದಕ್ಕೆ ವಿಷಾದವಿದೆ."
        assert translated.recommendations == ["ನೀರು ಕುಡಿಯಿರಿ", "ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ"]
        assert translated.entities == {"stomach_pain": "mild"}
        assert translated.risk_level == "low"


class TestWorkerTranslationBoundary:
    @pytest.mark.asyncio
    async def test_analysis_worker_keeps_internal_pipeline_in_english(self) -> None:
        queue = MagicMock()
        queue.mark_done = AsyncMock()
        queue.mark_failed = AsyncMock(return_value=False)

        coordinator = MagicMock()
        coordinator.generate_reasoning_trace = AsyncMock(
            return_value={
                "task_type": "symptom_analysis",
                "instructions": "Assess abdominal pain.",
                "allowed_data_classes": ["symptoms"],
                "origin": "groq_coordinator",
            }
        )

        analyzer = MagicMock()
        analyzer.analyze = AsyncMock(
            return_value=AnalysisResult(
                entities={"abdominal_pain": "reported"},
                risk_level="low",
                recommendations=["Monitor your symptoms"],
                analysis_text="Please monitor your stomach pain and stay hydrated.",
            )
        )

        patient_repo = MagicMock()
        patient_repo.get_by_id = AsyncMock(
            return_value={
                "_id": ObjectId(),
                "name": "Anita",
                "dob": "1955-01-01",
                "sex": "F",
                "conditions": ["hypertension"],
                "medications": [],
                "allergies": [],
            }
        )

        record_repo = MagicMock()
        record_repo.list_by_patient_id = AsyncMock(
            return_value={"items": [{"_id": ObjectId()}]}
        )
        record_repo.update = AsyncMock()

        trace_repo = MagicMock()
        trace_repo.create_trace = AsyncMock(return_value={"_id": ObjectId()})

        mock_ollama = MagicMock(spec=OllamaClient)
        mock_ollama.generate = AsyncMock(
            side_effect=[
                json.dumps({"translation": "I have stomach pain"}),
                json.dumps(
                    {
                        "analysis_text": "कृपया अपने पेट दर्द पर ध्यान दें और पर्याप्त पानी पिएं।",
                        "recommendations": ["अपने लक्षणों की निगरानी करें"],
                    }
                ),
            ]
        )
        translator = LocalTranslator(ollama_client=mock_ollama)

        worker = AnalysisWorker(
            worker_id="test-i18n",
            queue=queue,
            coordinator=coordinator,
            analyzer=analyzer,
            patient_repo=patient_repo,
            record_repo=record_repo,
            trace_repo=trace_repo,
            translator=translator,
        )

        task_doc = {
            "_id": ObjectId(),
            "task_type": TaskType.SYMPTOM_ANALYSIS.value,
            "patient_id": str(ObjectId()),
            "payload": {"symptoms": "मुझे पेट दर्द हो रहा है", "language": "hi"},
            "status": "processing",
        }

        await worker._process_task(task_doc)

        # Internal LLM calls must receive English only
        assert coordinator.generate_reasoning_trace.call_args.kwargs["symptoms"] == "I have stomach pain"
        assert analyzer.analyze.call_args.kwargs["symptoms"] == "I have stomach pain"

        # Internal medical record remains English
        saved_record = record_repo.update.call_args.args[1]
        assert saved_record["analysis_result"] == "Please monitor your stomach pain and stay hydrated."

        # Final task result returned to user is translated to Hindi
        final_result = queue.mark_done.call_args.kwargs["result"]
        assert final_result["analysis_text"] == "कृपया अपने पेट दर्द पर ध्यान दें और पर्याप्त पानी पिएं।"
        assert final_result["recommendations"] == ["अपने लक्षणों की निगरानी करें"]
