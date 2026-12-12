"""
Appointment CRUD API endpoints.
"""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.api.v1.dependencies import (
    ensure_patient_exists,
    get_appointment_repository,
    get_patient_repository,
)
from app.db.repositories.appointment_repository import AppointmentRepository
from app.db.repositories.patient_repository import PatientRepository
from app.models.appointment import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
)

router = APIRouter(tags=["appointments"])


@router.get(
    "/api/v1/appointments",
    summary="List all appointments",
)
async def list_appointments(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    repo: AppointmentRepository = Depends(get_appointment_repository),
) -> dict[str, Any]:
    result = await repo.list(page=page, page_size=page_size)
    result["items"] = [
        AppointmentResponse.from_mongo(doc).model_dump() for doc in result["items"]
    ]
    return result


@router.get(
    "/api/v1/patients/{patient_id}/appointments",
    summary="List appointments for a patient",
)
async def list_patient_appointments(
    patient_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    repo: AppointmentRepository = Depends(get_appointment_repository),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> dict[str, Any]:
    await ensure_patient_exists(patient_id, patient_repo)
    result = await repo.list_by_patient_id(patient_id, page=page, page_size=page_size)
    result["items"] = [
        AppointmentResponse.from_mongo(doc).model_dump() for doc in result["items"]
    ]
    return result


@router.post(
    "/api/v1/appointments",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Schedule an appointment",
)
async def create_appointment(
    appt: AppointmentCreate,
    repo: AppointmentRepository = Depends(get_appointment_repository),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> AppointmentResponse:
    try:
        await patient_repo.get_by_id(appt.patient_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Patient with id '{appt.patient_id}' does not exist.",
        )

    created = await repo.create(appt.model_dump())
    return AppointmentResponse.from_mongo(created)


@router.put(
    "/api/v1/appointments/{appointment_id}",
    response_model=AppointmentResponse,
    summary="Update an appointment",
)
async def update_appointment(
    appointment_id: str,
    update: AppointmentUpdate,
    repo: AppointmentRepository = Depends(get_appointment_repository),
) -> AppointmentResponse:
    updated = await repo.update(appointment_id, update.model_dump(exclude_unset=True))
    return AppointmentResponse.from_mongo(updated)


@router.delete(
    "/api/v1/appointments/{appointment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Cancel / delete an appointment",
)
async def delete_appointment(
    appointment_id: str,
    repo: AppointmentRepository = Depends(get_appointment_repository),
) -> Response:
    await repo.delete(appointment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
