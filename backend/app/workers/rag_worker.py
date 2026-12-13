"""
Background worker for asynchronous RAG document indexing.

Processes ``TaskType.RAG_INDEX`` tasks off the user-facing request path so
creating/updating medical records and logging vitals stay fast.
"""

from __future__ import annotations

import asyncio
from typing import Any

import structlog

from app.db.repositories.medical_record_repository import MedicalRecordRepository
from app.db.repositories.vitals_repository import VitalsRepository
from app.services.queue.task_queue import TaskQueue
from app.services.queue.task_schema import TaskType
from app.services.rag.indexer import RagIndexer

logger = structlog.get_logger(__name__)


class RagIndexingWorker:
    """Background worker that consumes ``rag_index`` tasks from ``TaskQueue``."""

    def __init__(
        self,
        worker_id: str,
        queue: TaskQueue,
        indexer: RagIndexer,
        record_repo: MedicalRecordRepository,
        vitals_repo: VitalsRepository,
    ) -> None:
        self._worker_id = worker_id
        self._queue = queue
        self._indexer = indexer
        self._record_repo = record_repo
        self._vitals_repo = vitals_repo
        self._running = False

    async def start(self) -> None:
        """Start the RAG indexing polling loop."""
        self._running = True
        await logger.ainfo("rag_worker_started", worker_id=self._worker_id)

        while self._running:
            try:
                task_doc = await self._queue.dequeue(
                    timeout=1.0,
                    task_types={TaskType.RAG_INDEX.value},
                )
                if task_doc is None:
                    continue
                if task_doc.get("task_type") != TaskType.RAG_INDEX.value:
                    continue
                await self._process_task(task_doc)
            except asyncio.CancelledError:
                await logger.ainfo("rag_worker_cancelled", worker_id=self._worker_id)
                break
            except Exception:
                await logger.aerror(
                    "rag_worker_poll_error",
                    worker_id=self._worker_id,
                    exc_info=True,
                )
                await asyncio.sleep(1)

        await logger.ainfo("rag_worker_stopped", worker_id=self._worker_id)

    async def stop(self) -> None:
        """Gracefully stop the RAG indexing worker."""
        self._running = False
        await logger.ainfo("rag_worker_stopping", worker_id=self._worker_id)

    async def _process_task(self, task_doc: dict[str, Any]) -> None:
        """Index a medical record, vitals summary, or full patient corpus."""
        task_id = str(task_doc["_id"])
        patient_id = str(task_doc["patient_id"])
        payload = task_doc.get("payload", {})
        source_type = str(payload.get("source_type") or "medical_record")

        try:
            result: dict[str, Any]
            if source_type == "vitals_summary":
                chunks = await self._indexer.index_vitals_summary(patient_id, self._vitals_repo)
                result = {"source_type": "vitals_summary", "chunks_indexed": chunks}
            elif source_type == "patient_full":
                result = await self._indexer.reindex_patient(
                    patient_id=patient_id,
                    record_repo=self._record_repo,
                    vitals_repo=self._vitals_repo,
                )
            else:
                record_id = str(payload.get("record_id") or "")
                if record_id:
                    record_doc = await self._record_repo.get_by_id(record_id)
                    chunks = await self._indexer.index_record(record_doc)
                    result = {
                        "source_type": "medical_record",
                        "record_id": record_id,
                        "chunks_indexed": chunks,
                    }
                else:
                    result = await self._indexer.reindex_patient(
                        patient_id=patient_id,
                        record_repo=self._record_repo,
                        vitals_repo=self._vitals_repo,
                    )

            await self._queue.mark_done(task_id=task_id, result=result)
        except Exception as exc:
            await logger.aerror(
                "rag_index_task_failed",
                worker_id=self._worker_id,
                task_id=task_id,
                patient_id=patient_id,
                error=str(exc),
                exc_info=True,
            )
            await self._queue.mark_failed(task_id, str(exc))
