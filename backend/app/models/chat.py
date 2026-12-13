"""
Chat message domain model and API schemas.

Represents persisted Care Assistant conversation messages scoped to a patient
and specialist agent key.
"""

from datetime import datetime, timezone
from enum import Enum
from typing import Any

from bson import ObjectId
from pydantic import BaseModel, Field, field_validator

from app.models.common import PyObjectId, TimestampMixin


class ChatAgentKey(str, Enum):
    """Supported Care Assistant specialist keys."""

    SYMPTOM = "symptom"
    CARDIO = "cardio"
    PHARMA = "pharma"
    TRIAGE = "triage"
    DIET = "diet"
    MENTAL = "mental"
    VOICE = "voice"


class ChatRole(str, Enum):
    """Message author role."""

    USER = "user"
    AI = "ai"


class ChatMessageCreate(BaseModel):
    """Request schema for persisting a Care Assistant chat message."""

    patient_id: str = Field(
        ...,
        description="Patient ObjectId string.",
        json_schema_extra={"example": "507f1f77bcf86cd799439011"},
    )
    agent_key: ChatAgentKey = Field(
        ...,
        description="Care specialist agent identifier.",
        json_schema_extra={"example": "symptom"},
    )
    role: ChatRole = Field(
        ...,
        description="Sender role ('user' or 'ai').",
        json_schema_extra={"example": "user"},
    )
    text: str = Field(
        ...,
        min_length=1,
        max_length=20000,
        description="Message content.",
    )
    source: str | None = Field(
        default=None,
        max_length=100,
        description="Optional response source label (e.g., Local Privacy Model, Cloud Assistant).",
    )
    task_id: str | None = Field(
        default=None,
        max_length=64,
        description="Optional analysis task ID that produced this response.",
    )

    @field_validator("patient_id")
    @classmethod
    def valid_patient_id(cls, v: str) -> str:
        if not ObjectId.is_valid(v):
            raise ValueError("patient_id must be a valid ObjectId string.")
        return v

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Message text must not be blank.")
        return v


class ChatMessageInDB(TimestampMixin):
    """Internal MongoDB representation of a chat message."""

    model_config = {"populate_by_name": True}

    id: PyObjectId = Field(alias="_id", description="MongoDB document ID.")
    patient_id: str
    agent_key: ChatAgentKey
    role: ChatRole
    text: str
    source: str | None = None
    task_id: str | None = None


class ChatMessageResponse(BaseModel):
    """API response schema for a persisted chat message."""

    id: str
    patient_id: str
    agent_key: ChatAgentKey
    role: ChatRole
    text: str
    source: str | None = None
    task_id: str | None = None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_mongo(cls, doc: dict[str, Any]) -> "ChatMessageResponse":
        """Construct response from a raw MongoDB document."""
        return cls(
            id=str(doc["_id"]),
            patient_id=doc["patient_id"],
            agent_key=doc["agent_key"],
            role=doc["role"],
            text=doc["text"],
            source=doc.get("source"),
            task_id=doc.get("task_id"),
            created_at=doc.get("created_at", datetime.now(timezone.utc)),
            updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
        )
