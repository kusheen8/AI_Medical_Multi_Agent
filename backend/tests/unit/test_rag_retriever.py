"""Unit tests for RagRepository encryption, RagRetriever caching/hybrid ranking, and RagIndexer."""

from datetime import datetime, timezone
from typing import Any
from unittest.mock import AsyncMock, MagicMock

from bson import ObjectId
import pytest

from app.core.encryption import reset_field_encryptor
from app.db.repositories.rag_repository import RagRepository
from app.services.metrics import MetricsCollector
from app.services.rag.chunker import tokenize_for_lexical
from app.services.rag.embeddings import LocalEmbeddingService
from app.services.rag.indexer import RagIndexer
from app.services.rag.retriever import RagRetriever


@pytest.mark.asyncio
async def test_rag_repository_encrypts_and_decrypts_text(
    mock_db_client: MagicMock,
    mock_collection: MagicMock,
    test_settings: Any,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("FIELD_ENCRYPTION_KEY", test_settings.FIELD_ENCRYPTION_KEY)
    from app.core.config import get_settings

    get_settings.cache_clear()
    reset_field_encryptor()

    repo = RagRepository(mock_db_client)
    pid = str(ObjectId())
    sid = str(ObjectId())

    inserted_count = await repo.upsert_source_chunks(
        source_id=sid,
        patient_id=pid,
        chunks=[
            {
                "text": "Patient had elevated troponin and chest tightness.",
                "embedding": [0.1, 0.2],
                "lexical_terms": ["troponin", "chest"],
                "content_hash": "abc",
                "chunk_index": 0,
            }
        ],
    )
    assert inserted_count == 1
    inserted_docs = mock_collection.insert_many.call_args[0][0]
    assert inserted_docs[0]["text"].startswith("enc::")

    cursor = mock_collection.find.return_value
    cursor.to_list = AsyncMock(return_value=[dict(inserted_docs[0], _id=ObjectId())])
    loaded = await repo.get_patient_chunks(pid)
    assert loaded[0]["text"] == "Patient had elevated troponin and chest tightness."

    reset_field_encryptor()
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_retriever_hybrid_cache_isolation_and_budget(test_settings: Any) -> None:
    p1 = str(ObjectId())
    p2 = str(ObjectId())
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    p1_docs = [
        {
            "_id": ObjectId(),
            "patient_id": p1,
            "source_id": "rec-1",
            "source_type": "medical_record",
            "title": "Lipid Panel",
            "record_date": now,
            "text": "LDL 142 mg/dL, HDL 42 mg/dL. Continue atorvastatin 20mg daily.",
            "embedding": [1.0, 0.0, 0.0],
            "lexical_terms": tokenize_for_lexical("LDL 142 mg/dL atorvastatin 20mg"),
        },
        {
            "_id": ObjectId(),
            "patient_id": p1,
            "source_id": "rec-2",
            "source_type": "attachment",
            "title": "Dermatology Note",
            "record_date": now,
            "text": "Mild seasonal eczema on forearm; hydrocortisone cream as needed.",
            "embedding": [0.0, 1.0, 0.0],
            "lexical_terms": tokenize_for_lexical("eczema forearm hydrocortisone"),
        },
    ]

    rag_repo = MagicMock(spec=RagRepository)
    rag_repo.get_patient_chunks = AsyncMock(
        side_effect=lambda patient_id, limit=500: p1_docs if patient_id == p1 else []
    )

    embeddings = MagicMock(spec=LocalEmbeddingService)
    embeddings.embed_query = AsyncMock(return_value=[0.98, 0.05, 0.0])

    metrics = MetricsCollector()
    retriever = RagRetriever(
        rag_repo=rag_repo,
        embedding_service=embeddings,
        settings=test_settings,
        metrics=metrics,
    )

    # First query populates cache
    hits = await retriever.retrieve(p1, "cholesterol atorvastatin lipid", top_k=2, max_chars=90)
    assert len(hits) == 1  # Second chunk clipped out by strict 90-char budget
    assert hits[0].source_id == "rec-1"
    assert hits[0].retrieval_mode == "hybrid"

    # Second query hits in-memory cache (no additional DB call)
    hits_cached = await retriever.retrieve(p1, "atorvastatin")
    assert len(hits_cached) >= 1
    assert rag_repo.get_patient_chunks.call_count == 1

    # Patient 2 isolation: cannot see Patient 1 chunks (calls DB for p2)
    p2_hits = await retriever.retrieve(p2, "atorvastatin")
    assert p2_hits == []
    assert rag_repo.get_patient_chunks.call_count == 2

    # Cache invalidation forces reload for p1
    retriever.invalidate_patient(p1)
    await retriever.retrieve(p1, "atorvastatin")
    assert rag_repo.get_patient_chunks.call_count == 3


@pytest.mark.asyncio
async def test_retriever_falls_back_to_lexical_when_embedding_returns_none(
    test_settings: Any,
) -> None:
    pid = str(ObjectId())
    rag_repo = MagicMock(spec=RagRepository)
    rag_repo.get_patient_chunks = AsyncMock(
        return_value=[
            {
                "_id": ObjectId(),
                "patient_id": pid,
                "source_id": "rec-lex",
                "source_type": "medical_record",
                "title": "Pulmonary Consult",
                "record_date": "2026-03-01",
                "text": "SpO2 dropped to 91% during exertion; prescribed budesonide inhaler.",
                "embedding": [0.5, 0.5],
                "lexical_terms": tokenize_for_lexical("SpO2 91% exertion budesonide inhaler"),
            }
        ]
    )

    embeddings = MagicMock(spec=LocalEmbeddingService)
    embeddings.embed_query = AsyncMock(return_value=None)

    retriever = RagRetriever(
        rag_repo=rag_repo, embedding_service=embeddings, settings=test_settings
    )
    hits = await retriever.retrieve(pid, "budesonide SpO2")
    assert len(hits) == 1
    assert hits[0].retrieval_mode == "lexical"
    assert "budesonide" in hits[0].text


@pytest.mark.asyncio
async def test_indexer_skips_unchanged_hash_and_invalidates_cache(test_settings: Any) -> None:
    pid = str(ObjectId())
    rec_id = str(ObjectId())
    rag_repo = MagicMock(spec=RagRepository)
    rag_repo.get_source_hash = AsyncMock(return_value=None)
    rag_repo.upsert_source_chunks = AsyncMock(return_value=1)

    embeddings = MagicMock(spec=LocalEmbeddingService)
    embeddings.embed_texts = AsyncMock(return_value=[[0.1, 0.2, 0.3]])

    retriever = MagicMock(spec=RagRetriever)
    indexer = RagIndexer(
        rag_repo=rag_repo,
        embedding_service=embeddings,
        retriever=retriever,
        settings=test_settings,
    )

    record = {
        "_id": ObjectId(rec_id),
        "patient_id": pid,
        "title": "BP Review",
        "symptoms": "Morning dizziness, BP 146/90",
        "created_at": datetime.now(timezone.utc),
    }

    written = await indexer.index_record(record)
    assert written == 1
    retriever.invalidate_patient.assert_called_once_with(pid)

    # Matching content_hash -> fast skip without embedding or upsert
    stored_hash = rag_repo.upsert_source_chunks.call_args.kwargs["chunks"][0]["content_hash"]
    rag_repo.get_source_hash = AsyncMock(return_value=stored_hash)
    skipped = await indexer.index_record(record)
    assert skipped == 0
    assert embeddings.embed_texts.call_count == 1


@pytest.mark.asyncio
async def test_local_embedding_service_uses_circuit_breaker_and_caches_queries(
    test_settings: Any,
) -> None:
    import numpy as np

    from app.services.circuit_breaker import CircuitBreaker, CircuitState

    settings = test_settings.model_copy(update={"RAG_EMBEDDING_PROVIDER": "fastembed"})
    cb = CircuitBreaker(name="rag_test", failure_threshold=2, recovery_timeout=30.0)
    service = LocalEmbeddingService(settings=settings, circuit_breaker=cb)

    fake_model = MagicMock()
    fake_model.embed.return_value = [np.asarray([0.1, 0.2, 0.3], dtype=np.float32)]
    fake_model.query_embed.return_value = iter([np.asarray([0.4, 0.5, 0.6], dtype=np.float32)])
    service._model = fake_model

    doc_vecs = await service.embed_texts(["chest pain"])
    assert doc_vecs is not None
    assert len(doc_vecs) == 1
    assert pytest.approx(doc_vecs[0], rel=1e-5) == [0.1, 0.2, 0.3]

    q_vec_1 = await service.embed_query("Chest   Pain")
    q_vec_2 = await service.embed_query("chest pain")
    assert q_vec_1 == q_vec_2
    assert fake_model.query_embed.call_count == 1

    # Repeated failures open the circuit breaker and gracefully degrade to None
    fake_model.query_embed.side_effect = RuntimeError("onnx crash")
    assert await service.embed_query("new query 1") is None
    assert await service.embed_query("new query 2") is None
    assert cb.state == CircuitState.OPEN
    assert await service.embed_query("new query 3") is None
    assert await service.embed_texts(["another doc"]) is None
    # Cached queries still resolve cleanly even while circuit is open
    assert await service.embed_query("chest pain") == q_vec_1
