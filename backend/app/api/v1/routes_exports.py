"""
PDF export endpoints.

- GET /api/v1/exports/records/{record_id}       — report or prescription
- GET /api/v1/exports/patients/{patient_id}     — patient summary
- GET /api/v1/exports/analysis/{task_id}        — completed AI analysis

Documents are built from stored data, held in memory only, and returned to a
signed-in user who is allowed to see that patient. A token is always required
here, even when REQUIRE_AUTH is off.
"""

import asyncio
import re
from datetime import datetime, timezone
from typing import Any

import structlog
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.api.v1.auth_dependencies import get_current_user
from app.api.v1.dependencies import get_medical_record_repository, get_patient_repository
from app.core.config import get_settings
from app.db.exceptions import NotFoundError
from app.db.repositories.medical_record_repository import MedicalRecordRepository
from app.db.repositories.patient_repository import PatientRepository
from app.db.repositories.user_repository import UserRepository
from app.db.repositories.vitals_repository import VitalsRepository
from app.models.user import TokenPayload, UserRole
from app.services.documents import builders

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/api/v1/exports", tags=["exports"])

SUMMARY_RECORDS = 15
SUMMARY_VITALS = 10


async def _authorize(request: Request, user: TokenPayload, patient: dict[str, Any]) -> None:
    """Raise unless this signed-in user may export this patient's data."""
    if user.sub == "anonymous":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in to export documents.")
    try:
        account = await UserRepository(request.app.state.db_client).get_by_id(user.sub)
    except NotFoundError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in to export documents.")
    if not account.get("is_active", True):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account is deactivated.")

    if user.role == UserRole.ADMIN:
        return
    patient_id = str(patient["_id"])
    linked = account.get("patient_id")
    assigned = account.get("assigned_patient_ids") or []
    if patient_id == linked or patient_id in assigned:
        return

    # Demo accounts carry no patient link. The name fallbacks mirror how the
    # app itself matches them; only REQUIRE_AUTH=false permits the loose ones.
    open_demo = not get_settings().REQUIRE_AUTH
    name = str(account.get("full_name", "")).strip().lower()
    if user.role == UserRole.PATIENT and open_demo and not linked:
        if name and name == str(patient.get("name", "")).strip().lower():
            return
    if user.role == UserRole.DOCTOR and not assigned:
        if open_demo or (name and name == str(patient.get("assigned_doctor", "")).strip().lower()):
            return

    await logger.awarning("export_denied", user_id=user.sub, user_role=user.role.value)
    raise HTTPException(status.HTTP_403_FORBIDDEN, "You cannot export this patient's documents.")


async def _patient(repo: PatientRepository, patient_id: str) -> dict[str, Any]:
    try:
        return await repo.get_by_id(patient_id)
    except NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Patient not found.")


async def _pdf(prefix: str, identifier: str, build: Any, *args: Any) -> Response:
    """Render off the event loop and wrap as a download."""
    try:
        content = await asyncio.to_thread(build, *args)
    except Exception as exc:
        # Log the error type only: messages can echo document text.
        await logger.aerror("export_failed", kind=prefix, error_type=type(exc).__name__)
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR, "The document could not be generated."
        )
    safe_id = re.sub(r"[^A-Za-z0-9-]", "", identifier)
    filename = f"{prefix}_{safe_id}_{datetime.now(timezone.utc):%Y-%m-%d}.pdf"
    return Response(
        content=content,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/records/{record_id}", response_class=Response)
async def export_record(
    record_id: str,
    request: Request,
    user: TokenPayload = Depends(get_current_user),
    record_repo: MedicalRecordRepository = Depends(get_medical_record_repository),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> Response:
    try:
        record = await record_repo.get_by_id(record_id)
    except NotFoundError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Record not found.")
    patient = await _patient(patient_repo, record["patient_id"])
    await _authorize(request, user, patient)

    patient_id = str(patient["_id"])
    if record.get("record_type") == "prescription":
        return await _pdf("Prescription", patient_id, builders.build_prescription, patient, record)
    if record.get("analysis_source") == "ai":
        return await _pdf("AI_Analysis", str(record["_id"]), builders.build_record_report, patient, record)
    return await _pdf("Medical_Report", patient_id, builders.build_record_report, patient, record)


@router.get("/patients/{patient_id}", response_class=Response)
async def export_patient_summary(
    patient_id: str,
    request: Request,
    user: TokenPayload = Depends(get_current_user),
    record_repo: MedicalRecordRepository = Depends(get_medical_record_repository),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> Response:
    patient = await _patient(patient_repo, patient_id)
    await _authorize(request, user, patient)

    records = await record_repo.list_by_patient_id(patient_id, page=1, page_size=SUMMARY_RECORDS)
    vitals = await VitalsRepository(request.app.state.db_client).list_by_patient_id(
        patient_id, page=1, page_size=SUMMARY_VITALS
    )
    return await _pdf(
        "Patient_Summary",
        patient_id,
        builders.build_patient_summary,
        patient,
        records["items"],
        vitals["items"],
        records.get("total", len(records["items"])),
    )


@router.get("/analysis/{task_id}", response_class=Response)
async def export_analysis(
    task_id: str,
    request: Request,
    user: TokenPayload = Depends(get_current_user),
    patient_repo: PatientRepository = Depends(get_patient_repository),
) -> Response:
    task = await request.app.state.task_queue.get_task(task_id)
    if not task or task.get("task_type") == "rag_index":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Analysis not found.")
    patient = await _patient(patient_repo, task["patient_id"])
    await _authorize(request, user, patient)
    if task.get("status") != "completed" or not task.get("result"):
        raise HTTPException(status.HTTP_409_CONFLICT, "This analysis has not completed.")
    return await _pdf("AI_Analysis", str(task["_id"]), builders.build_analysis_report, patient, task)
