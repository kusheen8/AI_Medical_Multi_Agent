"""
Local RAG indexer for medical records, attachments, and vitals summaries.

Extracts text, detects unchanged content via SHA-256 hash, chunks text,
batches chunk embeddings in a single CPU ONNX call, persists chunks with
optional field encryption, and invalidates the patient's in-memory cache.
"""

from __future__ import annotations

import asyncio
from datetime import datetime
from typing import Any

import structlog

from app.core.config import Settings
from app.db.repositories.medical_record_repository import MedicalRecordRepository
from app.db.repositories.rag_repository import RagRepository
from app.db.repositories.vitals_repository import VitalsRepository
from app.models.rag import RagScope, RagSourceType
from app.services.metrics import MetricsCollector
from app.services.rag.chunker import (
    chunk_text,
    compute_content_hash,
    extract_record_text,
    extract_vitals_summary_text,
    tokenize_for_lexical,
)
from app.services.rag.embeddings import LocalEmbeddingService
from app.services.rag.retriever import RagRetriever

logger = structlog.get_logger(__name__)


class RagIndexer:
    """Indexes patient records, attachments, and vitals summaries locally."""

    def __init__(
        self,
        rag_repo: RagRepository,
        embedding_service: LocalEmbeddingService,
        retriever: RagRetriever,
        settings: Settings,
        metrics: MetricsCollector | None = None,
    ) -> None:
        self._rag_repo = rag_repo
        self._embeddings = embedding_service
        self._retriever = retriever
        self._chunk_size = int(getattr(settings, "RAG_CHUNK_SIZE_CHARS", 700))
        self._chunk_overlap = int(getattr(settings, "RAG_CHUNK_OVERLAP_CHARS", 100))
        self._max_pdf_pages = int(getattr(settings, "RAG_MAX_PDF_PAGES", 20))
        self._metrics = metrics

    async def _index_text_source(
        self,
        *,
        patient_id: str,
        source_id: str,
        scope: RagScope,
        source_type: str,
        title: str,
        record_date: str,
        full_text: str,
    ) -> int:
        """Hash-check, chunk, embed, and upsert a single logical source."""
        if not full_text.strip():
            return 0

        content_hash = compute_content_hash(full_text)
        existing_hash = await self._rag_repo.get_source_hash(source_id)
        if existing_hash == content_hash:
            return 0

        chunks = chunk_text(
            full_text,
            chunk_size=self._chunk_size,
            overlap=self._chunk_overlap,
        )
        if not chunks:
            return 0

        embeddings = await self._embeddings.embed_texts(chunks)
        chunk_docs: list[dict[str, Any]] = []
        for idx, text in enumerate(chunks):
            vec = embeddings[idx] if (embeddings and idx < len(embeddings)) else []
            chunk_docs.append(
                {
                    "patient_id": patient_id,
                    "scope": scope.value,
                    "source_type": source_type,
                    "source_id": source_id,
                    "chunk_index": idx,
                    "title": title,
                    "record_date": record_date,
                    "text": text,
                    "char_count": len(text),
                    "content_hash": content_hash,
                    "embedding": vec,
                    "lexical_terms": tokenize_for_lexical(text),
                }
            )

        count = await self._rag_repo.upsert_source_chunks(
            source_id=source_id,
            patient_id=patient_id,
            chunks=chunk_docs,
        )
        self._retriever.invalidate_patient(patient_id)
        if self._metrics and count > 0:
            self._metrics.record_rag_indexed(count)
        return count

    async def index_record(self, record_doc: dict[str, Any]) -> int:
        """Extract, chunk, embed, and persist a single medical record."""
        patient_id = str(record_doc.get("patient_id") or "")
        source_id = str(record_doc.get("_id") or "")
        if not patient_id or not source_id:
            return 0

        # Offload attachment/PDF extraction so large PDFs never block the event loop
        full_text, source_type = await asyncio.to_thread(
            extract_record_text,
            record_doc,
            max_pdf_pages=self._max_pdf_pages,
        )
        created = record_doc.get("created_at")
        record_date = (
            created.strftime("%Y-%m-%d")
            if isinstance(created, datetime)
            else str(created or "")[:10]
        )
        title = str(
            record_doc.get("title")
            or record_doc.get("attachment_name")
            or record_doc.get("record_type")
            or "Medical Record"
        )

        return await self._index_text_source(
            patient_id=patient_id,
            source_id=source_id,
            scope=RagScope.PATIENT_RECORD,
            source_type=source_type,
            title=title,
            record_date=record_date,
            full_text=full_text,
        )

    async def index_vitals_summary(
        self,
        patient_id: str,
        vitals_repo: VitalsRepository,
    ) -> int:
        """Build and index a longitudinal vitals summary for ``patient_id``."""
        page = await vitals_repo.list_by_patient_id(patient_id=patient_id, page=1, page_size=20)
        vitals_docs = page.get("items", [])
        if not vitals_docs:
            return 0

        summary_text = extract_vitals_summary_text(vitals_docs)
        latest_created = vitals_docs[0].get("created_at")
        record_date = (
            latest_created.strftime("%Y-%m-%d")
            if isinstance(latest_created, datetime)
            else str(latest_created or "")[:10]
        )

        return await self._index_text_source(
            patient_id=patient_id,
            source_id=f"vitals_summary:{patient_id}",
            scope=RagScope.PATIENT_VITALS,
            source_type=RagSourceType.VITALS.value,
            title="Longitudinal Vitals Summary",
            record_date=record_date,
            full_text=summary_text,
        )

    async def reindex_patient(
        self,
        patient_id: str,
        record_repo: MedicalRecordRepository,
        vitals_repo: VitalsRepository | None = None,
    ) -> dict[str, int]:
        """Reindex all medical records and vitals summary for ``patient_id``."""
        records_indexed = 0
        chunks_indexed = 0
        page = 1

        while True:
            batch = await record_repo.list_by_patient_id(
                patient_id=patient_id,
                page=page,
                page_size=50,
            )
            items = batch.get("items", [])
            if not items:
                break
            for rec in items:
                added = await self.index_record(rec)
                if added > 0:
                    records_indexed += 1
                    chunks_indexed += added
            if page >= batch.get("pages", 1):
                break
            page += 1

        vitals_chunks = 0
        if vitals_repo is not None:
            vitals_chunks = await self.index_vitals_summary(patient_id, vitals_repo)
            chunks_indexed += vitals_chunks

        await logger.ainfo(
            "rag_patient_reindex_complete",
            patient_id=patient_id,
            records_indexed=records_indexed,
            vitals_chunks=vitals_chunks,
            chunks_indexed=chunks_indexed,
        )
        return {
            "records_indexed": records_indexed,
            "vitals_chunks": vitals_chunks,
            "chunks_indexed": chunks_indexed,
        }
