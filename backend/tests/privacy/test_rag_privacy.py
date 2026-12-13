"""Privacy & API route tests for the RAG pipeline."""

import os
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

from bson import ObjectId
from fastapi.testclient import TestClient
import pytest

from app.core.config import get_settings
from app.db.client import AsyncMongoClient
from app.models.rag import RetrievedChunk
from app.services.coordinator.groq_coordinator import GroqCoordinator
from app.services.local_agents.medical_analyzer import AnalysisResult
from app.services.privacy_filter import PrivacyFilter
from app.services.queue.task_queue import TaskQueue
from app.services.queue.task_schema import TaskType
from app.services.rag.retriever import RagRetriever
from app.workers.analysis_worker import AnalysisWorker


@pytest.mark.asyncio
async def test_rag_chunks_with_phi_never_reach_cloud_coordinator() -> None:
    """Verify retrieved PHI chunks stay strictly local and never reach Groq."""
    pid = str(ObjectId())
    phi_secret_text = "Patient Johnathan Doe (SSN 123-45-6789) takes warfarin 5mg."

    captured_prompts: list[str] = []

    settings = get_settings()
    coordinator = GroqCoordinator(settings=settings, privacy_filter=PrivacyFilter())

    async def fake_groq(system_prompt: str, user_prompt: str) -> str:
        captured_prompts.append(system_prompt + "\n" + user_prompt)
        return '{"instructions": "Assess anticoagulation risk.", "allowed_data_classes": ["medications"]}'

    coordinator._call_groq_with_retry = AsyncMock(side_effect=fake_groq)  # type: ignore[method-assign]

    rag_retriever = MagicMock(spec=RagRetriever)
    rag_retriever.retrieve = AsyncMock(
        return_value=[
            RetrievedChunk(
                chunk_id="c1",
                source_id="rec-phi",
                source_type="medical_record",
                title="Private Note",
                record_date="2026-03-01",
                text=phi_secret_text,
                score=0.95,
                retrieval_mode="hybrid",
            )
        ]
    )

    analyzer = MagicMock()
    analyzer.analyze = AsyncMock(
        return_value=AnalysisResult(
            entities={"medication": "warfarin"},
            risk_level="medium",
            recommendations=["Check INR"],
            analysis_text="Local evaluation complete.",
        )
    )

    patient_repo = MagicMock()
    patient_repo.get_by_id = AsyncMock(
        return_value={
            "_id": ObjectId(pid),
            "name": "Johnathan Doe",
            "dob": "1955-08-12",
            "sex": "M",
            "conditions": ["atrial fibrillation"],
            "medications": ["warfarin"],
            "allergies": [],
        }
    )
    record_repo = MagicMock()
    record_repo.list_by_patient_id = AsyncMock(return_value={"items": []})
    trace_repo = MagicMock()
    trace_repo.create_trace = AsyncMock(return_value={"_id": ObjectId()})
    queue = MagicMock(spec=TaskQueue)
    queue.mark_done = AsyncMock()

    worker = AnalysisWorker(
        worker_id="privacy-w",
        queue=queue,
        coordinator=coordinator,
        analyzer=analyzer,
        patient_repo=patient_repo,
        record_repo=record_repo,
        trace_repo=trace_repo,
        rag_retriever=rag_retriever,
    )

    await worker._process_task(
        {
            "_id": ObjectId(),
            "task_type": TaskType.SYMPTOM_ANALYSIS.value,
            "patient_id": pid,
            "payload": {"symptoms": "Mild bruising on arm"},
        }
    )

    assert len(captured_prompts) == 1
    cloud_text = captured_prompts[0]
    assert "Johnathan Doe" not in cloud_text
    assert "123-45-6789" not in cloud_text
    assert "warfarin" not in cloud_text

    # Confirm local analyzer DID receive the retrieved PHI chunk
    _, analyze_kwargs = analyzer.analyze.call_args
    assert analyze_kwargs["retrieved_context"][0].text == phi_secret_text


def test_rag_api_query_and_reindex_endpoints(
    mock_db_client: MagicMock,
    mock_collection: MagicMock,
) -> None:
    pid = str(ObjectId())
    mock_collection.find_one.return_value = {"_id": ObjectId(pid), "name": "Anita Sharma"}

    mock_retriever = MagicMock(spec=RagRetriever)
    mock_retriever.retrieve = AsyncMock(
        return_value=[
            RetrievedChunk(
                chunk_id="c1",
                source_id="rec-1",
                source_type="medical_record",
                title="Angina Assessment",
                record_date="2026-02-15",
                text="Exertional chest tightness.",
                score=0.89,
                retrieval_mode="lexical",
            )
        ]
    )
    mock_queue = MagicMock(spec=TaskQueue)
    mock_queue.enqueue = AsyncMock(return_value=str(ObjectId()))

    with patch.dict(
        os.environ,
        {"GROQ_API_KEY": "test-groq-key", "MONGODB_URI": "mongodb://localhost:27017"},
    ):
        get_settings.cache_clear()
        from app.main import create_app

        app = create_app()
        app.state.db_client = mock_db_client
        app.state.rag_enabled = True
        app.state.rag_retriever = mock_retriever
        app.state.task_queue = mock_queue

        client = TestClient(app, raise_server_exceptions=False)
        res = client.post("/api/v1/rag/query", json={"patient_id": pid, "query": "chest tightness"})
        assert res.status_code == 200
        body = res.json()
        assert body["patient_id"] == pid
        assert len(body["chunks"]) == 1
        assert body["chunks"][0]["title"] == "Angina Assessment"

        reindex_res = client.post(f"/api/v1/rag/reindex/{pid}")
        assert reindex_res.status_code == 202
        assert reindex_res.json()["status"] == "queued"
        mock_queue.enqueue.assert_awaited_once()
