"""
Vitals domain model and API schemas.

Represents a single snapshot of patient vitals over time.
"""

from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, Field, field_validator

from app.models.common import PyObjectId, TimestampMixin


class VitalsCreate(BaseModel):
    """Request schema for logging new vitals."""

    patient_id: str = Field(
        ...,
        description="ID of the patient these vitals belong to.",
        json_schema_extra={"example": "507f1f77bcf86cd799439011"},
    )
    heart_rate: int = Field(
        ...,
        ge=0,
        le=300,
        description="Heart rate in bpm.",
        json_schema_extra={"example": 72},
    )
    blood_pressure_sys: int = Field(
        ...,
        ge=0,
        le=300,
        description="Systolic blood pressure in mmHg.",
        json_schema_extra={"example": 120},
    )
    blood_pressure_dia: int = Field(
        ...,
        ge=0,
        le=200,
        description="Diastolic blood pressure in mmHg.",
        json_schema_extra={"example": 80},
    )
    spo2: int = Field(
        ...,
        ge=0,
        le=100,
        description="Oxygen saturation in %.",
        json_schema_extra={"example": 98},
    )
    temperature: float = Field(
        ...,
        ge=70.0,
        le=110.0,
        description="Body temperature in °F.",
        json_schema_extra={"example": 98.6},
    )

    @field_validator("patient_id")
    @classmethod
    def patient_id_valid_objectid(cls, v: str) -> str:
        from bson import ObjectId

        if not ObjectId.is_valid(v):
            raise ValueError("patient_id must be a valid ObjectId string.")
        return v


class VitalsInDB(TimestampMixin):
    """Internal database representation of vitals."""

    model_config = {"populate_by_name": True}

    id: PyObjectId = Field(alias="_id", description="MongoDB document ID.")
    patient_id: str
    heart_rate: int
    blood_pressure_sys: int
    blood_pressure_dia: int
    spo2: int
    temperature: float


class VitalsResponse(BaseModel):
    """API response schema for vitals data."""

    id: str = Field(json_schema_extra={"example": "507f1f77bcf86cd799439012"})
    patient_id: str = Field(json_schema_extra={"example": "507f1f77bcf86cd799439011"})
    heart_rate: int = Field(json_schema_extra={"example": 72})
    blood_pressure_sys: int = Field(json_schema_extra={"example": 120})
    blood_pressure_dia: int = Field(json_schema_extra={"example": 80})
    spo2: int = Field(json_schema_extra={"example": 98})
    temperature: float = Field(json_schema_extra={"example": 98.6})
    created_at: datetime = Field(json_schema_extra={"example": "2026-03-01T10:00:00Z"})
    updated_at: datetime = Field(json_schema_extra={"example": "2026-03-01T10:00:00Z"})

    @classmethod
    def from_mongo(cls, doc: dict[str, Any]) -> "VitalsResponse":
        """Construct response from a raw MongoDB document."""
        return cls(
            id=str(doc["_id"]),
            patient_id=doc["patient_id"],
            heart_rate=doc["heart_rate"],
            blood_pressure_sys=doc["blood_pressure_sys"],
            blood_pressure_dia=doc["blood_pressure_dia"],
            spo2=doc["spo2"],
            temperature=doc["temperature"],
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )
