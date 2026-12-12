"""
Clinician / Doctor CRUD API endpoints.
"""

from typing import Any

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.v1.dependencies import get_doctor_repository
from app.db.repositories.doctor_repository import DoctorRepository
from app.models.doctor import DoctorCreate, DoctorResponse

router = APIRouter(prefix="/api/v1/doctors", tags=["doctors"])


@router.get(
    "",
    summary="List all clinicians",
    description="Returns clinicians stored in MongoDB with optional search and specialty filter.",
)
async def list_doctors(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    q: str | None = Query(None, description="Search by name or specialty"),
    specialty: str | None = Query(None, description="Exact specialty filter"),
    repo: DoctorRepository = Depends(get_doctor_repository),
) -> dict[str, Any]:
    result = await repo.search(query=q, specialty=specialty, page=page, page_size=page_size)
    result["items"] = [DoctorResponse.from_mongo(doc).model_dump() for doc in result["items"]]
    return result


@router.post(
    "",
    response_model=DoctorResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a clinician",
)
async def create_doctor(
    doctor: DoctorCreate,
    repo: DoctorRepository = Depends(get_doctor_repository),
) -> DoctorResponse:
    doc = doctor.model_dump()
    if not doc.get("initials"):
        parts = doc["name"].replace("Dr.", "").split()
        doc["initials"] = "".join(p[0] for p in parts if p)[:2].upper() or "DR"
    created = await repo.create(doc)
    return DoctorResponse.from_mongo(created)


@router.delete(
    "/{doctor_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a clinician",
)
async def delete_doctor(
    doctor_id: str,
    repo: DoctorRepository = Depends(get_doctor_repository),
) -> Response:
    await repo.delete(doctor_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
