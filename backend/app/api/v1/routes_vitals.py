"""
Vitals CRUD API endpoints.

Provides:
- POST   /api/v1/vitals          — Log new vitals (201)
- GET    /api/v1/patients/{id}/vitals — List vitals history for patient
"""

from typing import Any

import structlog
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.v1.dependencies import get_db_client, get_patient_repository
from app.db.client import AsyncMongoClient
from app.db.repositories.patient_repository import PatientRepository
from app.db.repositories.vitals_repository import VitalsRepository
from app.models.vitals import VitalsCreate, VitalsResponse

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/api/v1", tags=["vitals"])


def get_vitals_repository(db: AsyncMongoClient = Depends(get_db_client)) -> VitalsRepository:
    """Dependency provider for VitalsRepository."""
    return VitalsRepository(db)


@router.post(
    "/vitals",
    response_model=VitalsResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Log patient vitals",
    description="Record a new snapshot of patient vitals (HR, BP, SpO2, Temp).",
)
async def create_vitals(
    vitals: VitalsCreate,
    patient_repo: PatientRepository = Depends(get_patient_repository),
    vitals_repo: VitalsRepository = Depends(get_vitals_repository),
) -> VitalsResponse:
    """Create a new vitals record."""
    # Verify patient exists
    try:
        await patient_repo.get_by_id(vitals.patient_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id '{vitals.patient_id}' not found.",
        )

    doc = vitals.model_dump()
    created = await vitals_repo.create(doc)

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
    if not ObjectId.is_valid(patient_id):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid patient_id format.",
        )

    try:
        await patient_repo.get_by_id(patient_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Patient with id '{patient_id}' not found.",
        )

    result = await vitals_repo.list_by_patient_id(patient_id, page=page, page_size=page_size)

    result["items"] = [
        VitalsResponse.from_mongo(doc).model_dump() for doc in result["items"]
    ]
    return result
