"""
Low-latency, patient-scoped hybrid RAG retriever.

Combines:
1. Bounded in-memory LRU+TTL cache of pre-normalized patient chunk matrices
2. Dense cosine similarity (via FastEmbed CPU ONNX embeddings)
3. Exact lexical overlap scoring (preserves dosages, lab numbers, drug names)
4. Recency weighting and strict prompt character budgeting
"""

from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime, timezone
import time
from typing import Any

import numpy as np
import structlog

from app.core.config import Settings
from app.db.repositories.rag_repository import RagRepository
from app.models.rag import RetrievedChunk
from app.services.metrics import MetricsCollector
from app.services.rag.chunker import tokenize_for_lexical
from app.services.rag.embeddings import LocalEmbeddingService

logger = structlog.get_logger(__name__)


@dataclass
class _CachedPatientIndex:
    """In-memory vector & lexical index for a single patient."""

    chunks: list[dict[str, Any]]
    matrix: np.ndarray | None  # Shape (N, D), L2-normalized float32 rows
    token_sets: list[set[str]]
    recency_scores: list[float]
    loaded_at: float


class _PatientVectorCache:
    """Bounded LRU + TTL cache partitioned strictly by ``patient_id``."""

    def __init__(self, max_patients: int = 100, ttl_seconds: int = 300) -> None:
        self._max_patients = max(1, max_patients)
        self._ttl_seconds = max(1, ttl_seconds)
        self._store: OrderedDict[str, _CachedPatientIndex] = OrderedDict()

    def get(self, patient_id: str) -> _CachedPatientIndex | None:
        entry = self._store.get(patient_id)
        if entry is None:
            return None
        if (time.monotonic() - entry.loaded_at) > self._ttl_seconds:
            self._store.pop(patient_id, None)
            return None
        self._store.move_to_end(patient_id)
        return entry

    def put(self, patient_id: str, entry: _CachedPatientIndex) -> None:
        self._store[patient_id] = entry
        self._store.move_to_end(patient_id)
        while len(self._store) > self._max_patients:
            self._store.popitem(last=False)

    def invalidate(self, patient_id: str) -> None:
        self._store.pop(patient_id, None)


def _compute_recency_score(record_date: str) -> float:
    """Return a [0.0, 1.0] recency score (1.0 = today, decays over ~365 days)."""
    if not record_date:
        return 0.0
    try:
        dt = datetime.fromisoformat(record_date[:10]).replace(tzinfo=timezone.utc)
        age_days = max(0.0, (datetime.now(timezone.utc) - dt).total_seconds() / 86400.0)
        return max(0.0, 1.0 - min(age_days / 365.0, 1.0))
    except ValueError:
        return 0.0


def _build_patient_index(docs: list[dict[str, Any]]) -> _CachedPatientIndex:
    """Build normalized NumPy matrix and lexical token sets from raw chunk docs."""
    valid_docs: list[dict[str, Any]] = []
    vectors: list[list[float]] = []
    token_sets: list[set[str]] = []
    recency_scores: list[float] = []

    expected_dim: int | None = None
    all_have_vectors = True

    for doc in docs:
        text = str(doc.get("text") or "").strip()
        if not text:
            continue
        valid_docs.append(doc)
        raw_terms = doc.get("lexical_terms")
        if isinstance(raw_terms, list) and raw_terms:
            token_sets.append({str(t) for t in raw_terms})
        else:
            token_sets.append(set(tokenize_for_lexical(text)))
        recency_scores.append(_compute_recency_score(str(doc.get("record_date") or "")))

        emb = doc.get("embedding")
        if isinstance(emb, list) and emb:
            if expected_dim is None:
                expected_dim = len(emb)
            if len(emb) == expected_dim:
                vectors.append([float(x) for x in emb])
            else:
                all_have_vectors = False
        else:
            all_have_vectors = False

    matrix: np.ndarray | None = None
    if valid_docs and all_have_vectors and len(vectors) == len(valid_docs) and expected_dim:
        arr = np.asarray(vectors, dtype=np.float32)
        norms = np.linalg.norm(arr, axis=1, keepdims=True)
        norms = np.where(norms == 0.0, 1.0, norms)
        matrix = arr / norms

    return _CachedPatientIndex(
        chunks=valid_docs,
        matrix=matrix,
        token_sets=token_sets,
        recency_scores=recency_scores,
        loaded_at=time.monotonic(),
    )


class RagRetriever:
    """Patient-scoped hybrid retriever combining dense cosine + lexical overlap."""

    def __init__(
        self,
        rag_repo: RagRepository,
        embedding_service: LocalEmbeddingService,
        settings: Settings,
        metrics: MetricsCollector | None = None,
    ) -> None:
        self._rag_repo = rag_repo
        self._embeddings = embedding_service
        self._top_k = int(getattr(settings, "RAG_TOP_K", 3))
        self._max_context_chars = int(getattr(settings, "RAG_MAX_CONTEXT_CHARS", 1400))
        self._min_similarity = float(getattr(settings, "RAG_MIN_SIMILARITY", 0.25))
        self._metrics = metrics
        self._cache = _PatientVectorCache(
            max_patients=int(getattr(settings, "RAG_CACHE_MAX_PATIENTS", 100)),
            ttl_seconds=int(getattr(settings, "RAG_CACHE_TTL_SECONDS", 300)),
        )

    def invalidate_patient(self, patient_id: str) -> None:
        """Invalidate cached vectors for ``patient_id`` after indexing updates."""
        self._cache.invalidate(patient_id)

    async def _load_index(self, patient_id: str) -> _CachedPatientIndex:
        cached = self._cache.get(patient_id)
        if cached is not None:
            if self._metrics:
                self._metrics.record_rag_cache_hit()
            return cached

        if self._metrics:
            self._metrics.record_rag_cache_miss()

        docs = await self._rag_repo.get_patient_chunks(patient_id=patient_id)
        index = _build_patient_index(docs)
        self._cache.put(patient_id, index)
        return index

    async def retrieve(
        self,
        patient_id: str,
        query: str,
        *,
        top_k: int | None = None,
        max_chars: int | None = None,
    ) -> list[RetrievedChunk]:
        """Retrieve the top-k most relevant, budget-capped chunks for ``patient_id``."""
        start = time.perf_counter()
        if not patient_id or not query.strip():
            return []

        index = await self._load_index(patient_id)
        if not index.chunks:
            return []

        effective_k = top_k or self._top_k
        effective_max_chars = max_chars or self._max_context_chars

        query_tokens = set(tokenize_for_lexical(query))
        query_vec: list[float] | None = None
        if index.matrix is not None:
            query_vec = await self._embeddings.embed_query(query)

        use_dense = (
            query_vec is not None
            and index.matrix is not None
            and len(query_vec) == index.matrix.shape[1]
        )

        dense_scores: np.ndarray | None = None
        retrieval_mode = "lexical"
        if use_dense and query_vec is not None and index.matrix is not None:
            q_arr = np.asarray(query_vec, dtype=np.float32)
            q_norm = float(np.linalg.norm(q_arr))
            if q_norm > 0.0:
                q_arr = q_arr / q_norm
                dense_scores = index.matrix @ q_arr
                retrieval_mode = "hybrid"

        if retrieval_mode == "lexical" and self._metrics:
            self._metrics.record_rag_lexical_fallback()

        scored: list[tuple[float, int]] = []
        for idx, chunk_tokens in enumerate(index.token_sets):
            lexical_score = 0.0
            if query_tokens and chunk_tokens:
                overlap = len(query_tokens & chunk_tokens)
                if overlap > 0:
                    lexical_score = overlap / max(1.0, (len(query_tokens) ** 0.5) * 2.0)
                    lexical_score = min(1.0, lexical_score)

            recency = index.recency_scores[idx]
            if dense_scores is not None:
                dense = float(max(0.0, dense_scores[idx]))
                if dense < self._min_similarity and lexical_score <= 0.0:
                    continue
                total = (0.70 * dense) + (0.25 * lexical_score) + (0.05 * recency)
            else:
                if lexical_score <= 0.0:
                    continue
                total = (0.90 * lexical_score) + (0.10 * recency)

            scored.append((total, idx))

        scored.sort(key=lambda item: item[0], reverse=True)

        results: list[RetrievedChunk] = []
        seen_texts: set[str] = set()
        used_chars = 0

        for score, idx in scored:
            if len(results) >= effective_k:
                break
            doc = index.chunks[idx]
            text = str(doc.get("text") or "").strip()
            normalized_key = " ".join(text.lower().split())[:160]
            if not text or normalized_key in seen_texts:
                continue

            remaining = effective_max_chars - used_chars
            if remaining <= 40:
                break

            clipped = text
            if len(clipped) > remaining:
                clipped = clipped[: remaining - 3].rstrip() + "..."

            seen_texts.add(normalized_key)
            used_chars += len(clipped)
            results.append(
                RetrievedChunk(
                    chunk_id=str(doc.get("_id", "")),
                    source_id=str(doc.get("source_id", "")),
                    source_type=str(doc.get("source_type", "medical_record")),
                    title=str(doc.get("title", "")),
                    record_date=str(doc.get("record_date", "")),
                    text=clipped,
                    score=float(score),
                    retrieval_mode=retrieval_mode,
                )
            )

        latency_ms = (time.perf_counter() - start) * 1000.0
        if self._metrics:
            self._metrics.record_rag_retrieval(latency_ms)

        await logger.ainfo(
            "rag_retrieval_complete",
            patient_id=patient_id,
            mode=retrieval_mode,
            candidate_count=len(index.chunks),
            returned_count=len(results),
            latency_ms=round(latency_ms, 2),
        )
        return results
