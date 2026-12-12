"""
Appointment domain model and API schemas.
"""

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pydantic import BaseModel, Field, field_validator

from app.models.common import PyObjectId, TimestampMixin


class AppointmentCreate(BaseModel):
    """Request schema for scheduling an appointment."""

    patient_id: str = Field(..., description="Patient ObjectId string.")
    doctor_name: str = Field(..., min_length=1, max_length=255)
    specialty: str = Field(default="General", max_length=120)
    date: str = Field(..., min_length=1, max_length=40)
    time: str = Field(..., min_length=1, max_length=40)
    consultation_type: str = Field(default="Video", max_length=40)
    doctor_id: str | None = Field(default=None)
    status: str = Field(default="scheduled", max_length=40)

    @field_validator("patient_id")
    @classmethod
    def valid_patient_id(cls, v: str) -> str:
        if not ObjectId.is_valid(v):
            raise ValueError("patient_id must be a valid ObjectId string.")
        return v


class AppointmentUpdate(BaseModel):
    """Request schema for updating appointment status or schedule."""

    date: str | None = None
    time: str | None = None
    consultation_type: str | None = None
    status: str | None = None


class AppointmentInDB(TimestampMixin):
    """Internal MongoDB representation of an appointment."""

    model_config = {"populate_by_name": True}

    id: PyObjectId = Field(alias="_id")
    patient_id: str
    doctor_id: str | None = None
    doctor_name: str
    specialty: str = "General"
    date: str
    time: str
    consultation_type: str = "Video"
    status: str = "scheduled"


class AppointmentResponse(BaseModel):
    """API response schema for an appointment."""

    id: str
    patient_id: str
    doctor_id: str | None = None
    doctor_name: str
    specialty: str
    date: str
    time: str
    consultation_type: str
    status: str
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_mongo(cls, doc: dict[str, Any]) -> "AppointmentResponse":
        return cls(
            id=str(doc["_id"]),
            patient_id=doc["patient_id"],
            doctor_id=doc.get("doctor_id"),
            doctor_name=doc["doctor_name"],
            specialty=doc.get("specialty", "General"),
            date=doc["date"],
            time=doc["time"],
            consultation_type=doc.get("consultation_type", "Video"),
            status=doc.get("status", "scheduled"),
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )
