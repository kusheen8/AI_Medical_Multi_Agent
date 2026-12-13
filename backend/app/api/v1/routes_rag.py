"""
Patient-scoped RAG retrieval and re-indexing API endpoints.

Provides:
- POST /api/v1/rag/query                — Query local patient RAG chunks
- POST /api/v1/rag/reindex/{patient_id} — Enqueue async reindex for a patient
"""

import time
from typing import cast

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.api.v1.auth_dependencies import get_current_user, require_patient_access
from app.api.v1.dependencies import ensure_patient_exists, get_patient_repository
from app.db.repositories.patient_repository import PatientRepository
from app.models.rag import RagQueryRequest, RagQueryResponse, RagReindexResponse
from app.models.user import TokenPayload
from app.services.queue.task_queue import TaskQueue
from app.services.queue.task_schema import TaskCreate, TaskPriority, TaskType
from app.services.rag.retriever import RagRetriever

router = APIRouter(prefix="/api/v1/rag", tags=["rag"])


def _get_rag_retriever(request: Request) -> RagRetriever | None:
    return cast(RagRetriever | None, getattr(request.app.state, "rag_retriever", None))


@router.post(
    "/query",
    response_model=RagQueryResponse,
    summary="Query patient RAG context",
    description="Run low-latency local hybrid retrieval scoped strictly to one patient.",
)
async def query_patient_rag(
    body: RagQueryRequest,
    request: Request,
    user: TokenPayload = Depends(get_current_user),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> RagQueryResponse:
    """Retrieve relevant historical chunks for a patient locally."""
    await require_patient_access(body.patient_id, user)
    await ensure_patient_exists(body.patient_id, patient_repo)

    retriever = _get_rag_retriever(request)
    if retriever is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAG retrieval is disabled or not initialized.",
        )

    start = time.perf_counter()
    chunks = await retriever.retrieve(
        patient_id=body.patient_id,
        query=body.query,
        top_k=body.top_k,
    )
    latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
    mode = chunks[0].retrieval_mode if chunks else "none"

    return RagQueryResponse(
        patient_id=body.patient_id,
        query=body.query,
        retrieval_mode=mode,
        latency_ms=latency_ms,
        chunks=chunks,
    )


@router.post(
    "/reindex/{patient_id}",
    response_model=RagReindexResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Reindex patient RAG corpus",
    description="Enqueue asynchronous indexing for all medical records and vitals of a patient.",
)
async def reindex_patient_rag(
    patient_id: str,
    request: Request,
    _user: TokenPayload = Depends(require_patient_access),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> RagReindexResponse:
    """Enqueue a patient-wide RAG backfill/reindex task."""
    if not ObjectId.is_valid(patient_id):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid patient_id format.",
        )
    await ensure_patient_exists(patient_id, patient_repo)

    task_queue = cast(TaskQueue | None, getattr(request.app.state, "task_queue", None))
    if task_queue is None or not getattr(request.app.state, "rag_enabled", False):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="RAG indexing queue is disabled or not initialized.",
        )

    task_id = await task_queue.enqueue(
        TaskCreate(
            task_type=TaskType.RAG_INDEX,
            patient_id=patient_id,
            payload={"source_type": "patient_full"},
            priority=TaskPriority.NORMAL,
        )
    )
    return RagReindexResponse(patient_id=patient_id, task_id=task_id)
