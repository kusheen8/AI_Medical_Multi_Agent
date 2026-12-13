"""Unit tests for parallel RAG worker execution, prompt grounding, and RagIndexingWorker."""

import asyncio
import json
import time
from unittest.mock import AsyncMock, MagicMock

from bson import ObjectId
import pytest

from app.models.rag import RetrievedChunk
from app.services.local_agents.medical_analyzer import MedicalAnalyzer
from app.services.local_agents.ollama_client import OllamaClient
from app.services.queue.task_queue import TaskQueue
from app.services.queue.task_schema import TaskType
from app.services.rag.indexer import RagIndexer
from app.services.rag.retriever import RagRetriever
from app.workers.analysis_worker import AnalysisWorker
from app.workers.rag_worker import RagIndexingWorker


@pytest.mark.asyncio
async def test_analysis_worker_runs_coordinator_and_rag_concurrently() -> None:
    pid = str(ObjectId())
    tid = str(ObjectId())

    async def slow_coordinator(**kwargs: object) -> dict[str, object]:
        await asyncio.sleep(0.12)
        return {
            "task_type": "symptom_analysis",
            "instructions": "Evaluate chest symptoms.",
            "allowed_data_classes": ["symptoms", "history"],
            "origin": "groq_coordinator",
        }

    async def slow_rag(**kwargs: object) -> list[RetrievedChunk]:
        await asyncio.sleep(0.12)
        return [
            RetrievedChunk(
                chunk_id="c1",
                source_id="rec-1",
                source_type="medical_record",
                title="Prior ECG",
                record_date="2026-02-01",
                text="Prior ECG showed borderline QT prolongation.",
                score=0.91,
                retrieval_mode="hybrid",
            )
        ]

    queue = MagicMock(spec=TaskQueue)
    queue.mark_done = AsyncMock()
    queue.enqueue = AsyncMock(return_value=str(ObjectId()))

    coordinator = MagicMock()
    coordinator.generate_reasoning_trace = AsyncMock(side_effect=slow_coordinator)

    analyzer = MagicMock(spec=MedicalAnalyzer)
    from app.services.local_agents.medical_analyzer import AnalysisResult

    analyzer.analyze = AsyncMock(
        return_value=AnalysisResult(
            entities={"chest_pain": "moderate"},
            risk_level="high",
            recommendations=["Repeat ECG"],
            analysis_text="Compare against prior borderline QT prolongation.",
            sources=[{"source_id": "rec-1", "title": "Prior ECG"}],
        )
    )

    patient_repo = MagicMock()
    patient_repo.get_by_id = AsyncMock(
        return_value={"_id": ObjectId(pid), "dob": "1970-01-01", "sex": "M"}
    )

    record_repo = MagicMock()
    record_repo.list_by_patient_id = AsyncMock(return_value={"items": [{"_id": ObjectId()}]})
    record_repo.update = AsyncMock()

    trace_repo = MagicMock()
    trace_repo.create_trace = AsyncMock(return_value={"_id": ObjectId()})

    rag_retriever = MagicMock(spec=RagRetriever)
    rag_retriever.retrieve = AsyncMock(side_effect=slow_rag)

    worker = AnalysisWorker(
        worker_id="test-w",
        queue=queue,
        coordinator=coordinator,
        analyzer=analyzer,
        patient_repo=patient_repo,
        record_repo=record_repo,
        trace_repo=trace_repo,
        rag_retriever=rag_retriever,
    )

    start = time.perf_counter()
    await worker._process_task(
        {
            "_id": ObjectId(tid),
            "task_type": TaskType.SYMPTOM_ANALYSIS.value,
            "patient_id": pid,
            "payload": {"symptoms": "Chest pain and palpitations"},
        }
    )
    elapsed = time.perf_counter() - start

    # If sequential, 0.12 + 0.12 = 0.24s; concurrent asyncio.gather stays well under 0.20s
    assert elapsed < 0.20
    rag_retriever.retrieve.assert_awaited_once()
    _, analyze_kwargs = analyzer.analyze.call_args
    assert len(analyze_kwargs["retrieved_context"]) == 1
    queue.mark_done.assert_awaited_once()


@pytest.mark.asyncio
async def test_medical_analyzer_injects_retrieved_context_and_sources() -> None:
    ollama = MagicMock(spec=OllamaClient)
    ollama.generate = AsyncMock(
        return_value=json.dumps(
            {
                "entities": {"angina": "exertional"},
                "risk_level": "high",
                "recommendations": ["Cardiology consult"],
                "analysis_text": "Consistent with prior angina history.",
            }
        )
    )
    analyzer = MedicalAnalyzer(ollama_client=ollama)
    chunks = [
        RetrievedChunk(
            chunk_id="c1",
            source_id="rec-1",
            source_type="medical_record",
            title="Angina Note",
            record_date="2026-02-15",
            text="Substernal tightness climbing stairs.",
            score=0.88,
            retrieval_mode="hybrid",
        )
    ]

    res = await analyzer.analyze(
        trace={"instructions": "Check prior cardiac records."},
        patient_doc={"_id": ObjectId(), "dob": "1960-05-01", "sex": "F"},
        symptoms="Chest tightness",
        retrieved_context=chunks,
    )

    prompt_sent = ollama.generate.call_args.kwargs["prompt"]
    assert "Relevant Historical Records (Retrieved Locally):" in prompt_sent
    assert "Substernal tightness climbing stairs." in prompt_sent
    assert len(res.sources) == 1
    assert res.to_dict()["sources"][0]["source_id"] == "rec-1"


@pytest.mark.asyncio
async def test_rag_indexing_worker_handles_record_and_vitals_tasks() -> None:
    pid = str(ObjectId())
    rec_id = str(ObjectId())
    queue = MagicMock(spec=TaskQueue)
    queue.mark_done = AsyncMock()
    queue.mark_failed = AsyncMock()

    indexer = MagicMock(spec=RagIndexer)
    indexer.index_record = AsyncMock(return_value=2)
    indexer.index_vitals_summary = AsyncMock(return_value=1)

    record_repo = MagicMock()
    record_repo.get_by_id = AsyncMock(return_value={"_id": ObjectId(rec_id), "patient_id": pid})
    vitals_repo = MagicMock()

    worker = RagIndexingWorker(
        worker_id="rag-0",
        queue=queue,
        indexer=indexer,
        record_repo=record_repo,
        vitals_repo=vitals_repo,
    )

    await worker._process_task(
        {
            "_id": ObjectId(),
            "task_type": TaskType.RAG_INDEX.value,
            "patient_id": pid,
            "payload": {"source_type": "medical_record", "record_id": rec_id},
        }
    )
    indexer.index_record.assert_awaited_once()
    queue.mark_done.assert_awaited_once()

    await worker._process_task(
        {
            "_id": ObjectId(),
            "task_type": TaskType.RAG_INDEX.value,
            "patient_id": pid,
            "payload": {"source_type": "vitals_summary"},
        }
    )
    indexer.index_vitals_summary.assert_awaited_once_with(pid, vitals_repo)


@pytest.mark.asyncio
async def test_analysis_worker_vitals_task_enriches_rag_query_and_forwards_question() -> None:
    from app.services.local_agents.medical_analyzer import AnalysisResult

    pid = str(ObjectId())
    tid = str(ObjectId())

    queue = MagicMock(spec=TaskQueue)
    queue.mark_done = AsyncMock()

    coordinator = MagicMock()
    coordinator.generate_reasoning_trace = AsyncMock(
        return_value={
            "task_type": "vitals_analysis",
            "instructions": "Review latest blood pressure in plain language.",
            "allowed_data_classes": ["vitals", "history"],
            "origin": "groq_coordinator",
        }
    )

    analyzer = MagicMock(spec=MedicalAnalyzer)
    analyzer.analyze = AsyncMock(
        return_value=AnalysisResult(
            entities={"blood_pressure": "126/82"},
            risk_level="low",
            recommendations=["Continue logging your blood pressure."],
            analysis_text="Your latest blood pressure is 126/82 mmHg.",
        )
    )

    patient_repo = MagicMock()
    patient_repo.get_by_id = AsyncMock(
        return_value={"_id": ObjectId(pid), "dob": "1994-01-01", "sex": "M"}
    )
    record_repo = MagicMock()
    trace_repo = MagicMock()
    trace_repo.create_trace = AsyncMock(return_value={"_id": ObjectId()})
    vitals_repo = MagicMock()
    vitals_repo.list_by_patient_id = AsyncMock(
        return_value={
            "items": [
                {
                    "heart_rate": 72,
                    "blood_pressure_sys": 126,
                    "blood_pressure_dia": 82,
                    "spo2": 98,
                    "temperature": 98.6,
                }
            ]
        }
    )
    rag_retriever = MagicMock(spec=RagRetriever)
    rag_retriever.retrieve = AsyncMock(return_value=[])

    worker = AnalysisWorker(
        worker_id="test-vitals",
        queue=queue,
        coordinator=coordinator,
        analyzer=analyzer,
        patient_repo=patient_repo,
        record_repo=record_repo,
        trace_repo=trace_repo,
        vitals_repo=vitals_repo,
        rag_retriever=rag_retriever,
    )

    await worker._process_task(
        {
            "_id": ObjectId(tid),
            "task_type": TaskType.VITALS_ANALYSIS.value,
            "patient_id": pid,
            "payload": {
                "question": "Review my latest vitals",
                "specialist_focus": "Symptom Intake",
            },
        }
    )

    rag_query = rag_retriever.retrieve.call_args.kwargs["query"]
    assert "Review my latest vitals" in rag_query
    assert "blood pressure" in rag_query
    analyze_kwargs = analyzer.analyze.call_args.kwargs
    assert analyze_kwargs["question"] == "Review my latest vitals"
    assert analyze_kwargs["specialist_focus"] == "Symptom Intake"
    assert len(analyze_kwargs["vitals_history"]) == 1


@pytest.mark.asyncio
async def test_analysis_worker_strips_focus_prefix_and_loads_vitals_for_vitals_symptom_query() -> None:
    from app.services.local_agents.medical_analyzer import AnalysisResult

    pid = str(ObjectId())
    tid = str(ObjectId())

    queue = MagicMock(spec=TaskQueue)
    queue.mark_done = AsyncMock()
    queue.enqueue = AsyncMock(return_value=str(ObjectId()))

    coordinator = MagicMock()
    coordinator.generate_reasoning_trace = AsyncMock(
        return_value={
            "task_type": "symptom_analysis",
            "instructions": "Review blood pressure reading.",
            "allowed_data_classes": ["vitals"],
            "origin": "groq_coordinator",
        }
    )

    analyzer = MagicMock(spec=MedicalAnalyzer)
    analyzer.analyze = AsyncMock(
        return_value=AnalysisResult(
            entities={},
            risk_level="low",
            recommendations=[],
            analysis_text="Your blood pressure reading is available.",
        )
    )

    patient_repo = MagicMock()
    patient_repo.get_by_id = AsyncMock(
        return_value={"_id": ObjectId(pid), "dob": "1994-01-01", "sex": "M"}
    )
    record_repo = MagicMock()
    record_repo.list_by_patient_id = AsyncMock(return_value={"items": []})
    trace_repo = MagicMock()
    trace_repo.create_trace = AsyncMock(return_value={"_id": ObjectId()})
    vitals_repo = MagicMock()
    vitals_repo.list_by_patient_id = AsyncMock(return_value={"items": []})
    rag_retriever = MagicMock(spec=RagRetriever)
    rag_retriever.retrieve = AsyncMock(return_value=[])

    worker = AnalysisWorker(
        worker_id="test-symptom-vitals",
        queue=queue,
        coordinator=coordinator,
        analyzer=analyzer,
        patient_repo=patient_repo,
        record_repo=record_repo,
        trace_repo=trace_repo,
        vitals_repo=vitals_repo,
        rag_retriever=rag_retriever,
    )

    await worker._process_task(
        {
            "_id": ObjectId(tid),
            "task_type": TaskType.SYMPTOM_ANALYSIS.value,
            "patient_id": pid,
            "payload": {"symptoms": "[Specialist Focus: Symptom Intake] Review my latest vitals"},
        }
    )

    rag_query = rag_retriever.retrieve.call_args.kwargs["query"]
    assert "[Specialist Focus:" not in rag_query
    assert "Review my latest vitals" in rag_query
    analyze_kwargs = analyzer.analyze.call_args.kwargs
    assert analyze_kwargs["specialist_focus"] == "Symptom Intake"
    assert analyze_kwargs["vitals_history"] == []
    assert analyze_kwargs["question"] == "Review my latest vitals"
