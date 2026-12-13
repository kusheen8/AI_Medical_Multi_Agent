"""
Vitals CRUD API endpoints.

Provides:
- POST   /api/v1/vitals          — Log new vitals (201)
- GET    /api/v1/patients/{id}/vitals — List vitals history for patient
"""

from typing import Any

import structlog
from fastapi import APIRouter, Depends, Query, Request, status

from app.api.v1.dependencies import (
    ensure_patient_exists,
    get_patient_repository,
    get_vitals_repository,
)
from app.db.repositories.patient_repository import PatientRepository
from app.db.repositories.vitals_repository import VitalsRepository
from app.models.vitals import VitalsCreate, VitalsResponse
from app.services.queue.task_schema import TaskCreate, TaskPriority, TaskType

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/api/v1", tags=["vitals"])


async def _enqueue_vitals_rag_index(request: Request, patient_id: str) -> None:
    """Schedule non-blocking RAG vitals summary refresh."""
    if not getattr(request.app.state, "rag_enabled", False):
        return
    task_queue = getattr(request.app.state, "task_queue", None)
    if task_queue is None:
        return
    try:
        await task_queue.enqueue(
            TaskCreate(
                task_type=TaskType.RAG_INDEX,
                patient_id=patient_id,
                payload={"source_type": "vitals_summary"},
                priority=TaskPriority.LOW,
            )
        )
    except Exception as exc:
        await logger.awarning("rag_vitals_enqueue_failed", patient_id=patient_id, error=str(exc))


@router.post(
    "/vitals",
    response_model=VitalsResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Log patient vitals",
    description="Record a new snapshot of patient vitals (HR, BP, SpO2, Temp).",
)
async def create_vitals(
    vitals: VitalsCreate,
    request: Request,
    patient_repo: PatientRepository = Depends(get_patient_repository),
    vitals_repo: VitalsRepository = Depends(get_vitals_repository),
) -> VitalsResponse:
    """Create a new vitals record."""
    await ensure_patient_exists(vitals.patient_id, patient_repo)

    doc = vitals.model_dump()
    created = await vitals_repo.create(doc)
    await _enqueue_vitals_rag_index(request, vitals.patient_id)

    return VitalsResponse.from_mongo(created)


@router.get(
    "/patients/{patient_id}/vitals",
    summary="List vitals history",
    description="Returns a paginated list of vitals for a specific patient, sorted by most recent.",
)
async def list_vitals(
    patient_id: str,
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Results per page"),
    patient_repo: PatientRepository = Depends(get_patient_repository),
    vitals_repo: VitalsRepository = Depends(get_vitals_repository),
) -> dict[str, Any]:
    """List vitals history for a patient."""
    await ensure_patient_exists(patient_id, patient_repo)

    result = await vitals_repo.list_by_patient_id(patient_id, page=page, page_size=page_size)

    result["items"] = [VitalsResponse.from_mongo(doc).model_dump() for doc in result["items"]]
    return result
