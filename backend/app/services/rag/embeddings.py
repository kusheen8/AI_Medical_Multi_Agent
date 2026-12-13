"""
Local CPU ONNX embedding service powered by FastEmbed (BAAI/bge-small-en-v1.5).

Design guarantees:
- Runs strictly on CPU (``CPUExecutionProvider``) so ``medgemma:4b`` stays
  pinned in GPU VRAM without model-eviction reload spikes.
- Uses asymmetric ``query_embed()`` for search queries and ``embed()`` for
  document passages.
- Initializes lazily and warms up asynchronously in the background so FastAPI
  startup and Docker healthchecks are never blocked.
- Degrades gracefully to ``None`` (triggering <5 ms lexical retrieval) if
  ``fastembed`` / ``onnxruntime`` fails to load or exceeds ``timeout_ms``.
"""

from __future__ import annotations

import asyncio
from collections import OrderedDict
import os
from typing import Any

import structlog

from app.core.config import Settings
from app.services.circuit_breaker import (
    CircuitBreaker,
    CircuitBreakerOpen,
    get_circuit_breaker,
)

logger = structlog.get_logger(__name__)

_QUERY_CACHE_MAX = 256


class LocalEmbeddingService:
    """Thread-safe, latency-bounded local embedding wrapper around FastEmbed."""

    def __init__(
        self,
        settings: Settings,
        circuit_breaker: CircuitBreaker | None = None,
    ) -> None:
        self._provider = getattr(settings, "RAG_EMBEDDING_PROVIDER", "fastembed")
        self._model_name = getattr(settings, "RAG_EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
        self._cache_dir = getattr(settings, "RAG_CACHE_DIR", ".rag_cache")
        self._threads = int(getattr(settings, "RAG_EMBEDDING_THREADS", 2))
        self._timeout_ms = int(getattr(settings, "RAG_RETRIEVAL_TIMEOUT_MS", 250))
        self._cb = circuit_breaker or get_circuit_breaker(
            "rag_embeddings",
            failure_threshold=getattr(settings, "CIRCUIT_BREAKER_FAILURE_THRESHOLD", 5),
            recovery_timeout=getattr(settings, "CIRCUIT_BREAKER_RECOVERY_TIMEOUT", 10.0),
        )
        self._model: Any = None
        self._init_failed = False
        self._init_lock: asyncio.Lock | None = None
        self._query_cache: OrderedDict[str, list[float]] = OrderedDict()

    @property
    def enabled(self) -> bool:
        """Whether dense ONNX embeddings are enabled and have not permanently failed."""
        return self._provider == "fastembed" and not self._init_failed

    def _get_lock(self) -> asyncio.Lock:
        if self._init_lock is None:
            self._init_lock = asyncio.Lock()
        return self._init_lock

    def _load_model_sync(self) -> Any:
        """Instantiate FastEmbed TextEmbedding synchronously (run inside to_thread)."""
        os.makedirs(self._cache_dir, exist_ok=True)
        from fastembed import TextEmbedding

        model = TextEmbedding(
            model_name=self._model_name,
            cache_dir=self._cache_dir,
            threads=self._threads,
            providers=["CPUExecutionProvider"],
        )
        # Trigger initial ONNX graph compile/cache load during warmup
        _ = list(model.embed(["warmup"]))
        return model

    async def _ensure_model(self) -> Any | None:
        """Lazily initialize the shared TextEmbedding singleton."""
        if not self.enabled:
            return None
        if self._model is not None:
            return self._model

        lock = self._get_lock()
        async with lock:
            if self._model is not None:
                return self._model
            if self._init_failed:
                return None
            try:
                self._model = await asyncio.to_thread(self._load_model_sync)
                await logger.ainfo(
                    "rag_embedding_model_ready",
                    model=self._model_name,
                    cache_dir=self._cache_dir,
                    threads=self._threads,
                )
                return self._model
            except Exception as exc:
                # Handles missing optional package, offline first-run, or Windows ONNX DLL failures
                self._init_failed = True
                await logger.awarning(
                    "rag_embedding_init_failed_falling_back_to_lexical",
                    model=self._model_name,
                    error=str(exc),
                )
                return None

    async def warmup(self) -> bool:
        """Warm up the ONNX runtime in the background without blocking app startup."""
        model = await self._ensure_model()
        return model is not None

    def _encode_documents_sync(self, model: Any, texts: list[str]) -> list[list[float]]:
        """Encode document passages using ``embed()``."""
        vectors = list(model.embed(texts))
        return [[float(x) for x in vec.tolist()] for vec in vectors]

    def _encode_query_sync(self, model: Any, query: str) -> list[float]:
        """Encode a search query using asymmetric ``query_embed()``."""
        vec = next(model.query_embed([query]))
        return [float(x) for x in vec.tolist()]

    async def embed_texts(self, texts: list[str]) -> list[list[float]] | None:
        """Embed document chunks in a single batch call. Returns ``None`` on fallback."""
        if not texts or not self.enabled:
            return None

        model = await self._ensure_model()
        if model is None:
            return None

        async def _run() -> list[list[float]]:
            # Indexing happens off the user request critical path; allow up to 10s
            return await asyncio.wait_for(
                asyncio.to_thread(self._encode_documents_sync, model, texts),
                timeout=10.0,
            )

        try:
            vectors: list[list[float]] = await self._cb.call(_run)
            return vectors
        except CircuitBreakerOpen:
            await logger.awarning("rag_document_embed_circuit_open")
            return None
        except Exception as exc:
            await logger.awarning("rag_document_embed_failed", error=str(exc))
            return None

    async def embed_query(self, query: str) -> list[float] | None:
        """Embed a retrieval query with LRU caching and strict latency budget."""
        normalized = " ".join(query.lower().split())
        if not normalized or not self.enabled:
            return None

        cached = self._query_cache.get(normalized)
        if cached is not None:
            self._query_cache.move_to_end(normalized)
            return cached

        # Avoid stalling the critical path if the background warmup hasn't finished yet
        if self._model is None:
            return None

        async def _run() -> list[float]:
            timeout_s = max(0.05, self._timeout_ms / 1000.0)
            return await asyncio.wait_for(
                asyncio.to_thread(self._encode_query_sync, self._model, query),
                timeout=timeout_s,
            )

        try:
            vector: list[float] = await self._cb.call(_run)
            self._query_cache[normalized] = vector
            if len(self._query_cache) > _QUERY_CACHE_MAX:
                self._query_cache.popitem(last=False)
            return vector
        except CircuitBreakerOpen:
            await logger.awarning("rag_query_embed_circuit_open")
            return None
        except Exception as exc:
            await logger.awarning(
                "rag_query_embed_fallback_to_lexical",
                timeout_ms=self._timeout_ms,
                error=str(exc),
            )
            return None
