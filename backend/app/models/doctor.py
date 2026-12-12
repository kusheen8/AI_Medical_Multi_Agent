"""
Doctor / Clinician domain model and API schemas.
"""

from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, Field, field_validator

from app.models.common import PyObjectId, TimestampMixin


class DoctorCreate(BaseModel):
    """Request schema for registering a clinician."""

    name: str = Field(..., min_length=1, max_length=255)
    specialty: str = Field(..., min_length=1, max_length=120)
    availability: str = Field(default="Available", max_length=120)
    rating: float = Field(default=5.0, ge=0.0, le=5.0)
    initials: str | None = Field(default=None, max_length=8)
    color: str = Field(default="#0B6E4F", max_length=32)
    email: str | None = Field(default=None, max_length=255)

    @field_validator("name", "specialty")
    @classmethod
    def not_blank(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Field must not be blank.")
        return stripped


class DoctorInDB(TimestampMixin):
    """Internal MongoDB representation of a clinician."""

    model_config = {"populate_by_name": True}

    id: PyObjectId = Field(alias="_id")
    name: str
    specialty: str
    availability: str = "Available"
    rating: float = 5.0
    initials: str = "DR"
    color: str = "#0B6E4F"
    email: str | None = None


class DoctorResponse(BaseModel):
    """API response schema for a clinician."""

    id: str
    name: str
    specialty: str
    availability: str
    rating: float
    initials: str
    color: str
    email: str | None = None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_mongo(cls, doc: dict[str, Any]) -> "DoctorResponse":
        name = doc["name"]
        computed_initials = "".join(
            part[0] for part in name.replace("Dr.", "").split() if part
        )[:2].upper()
        return cls(
            id=str(doc["_id"]),
            name=name,
            specialty=doc["specialty"],
            availability=doc.get("availability", "Available"),
            rating=float(doc.get("rating", 5.0)),
            initials=doc.get("initials") or computed_initials or "DR",
            color=doc.get("color", "#0B6E4F"),
            email=doc.get("email"),
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )
