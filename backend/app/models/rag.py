"""
RAG (Retrieval-Augmented Generation) domain models and API schemas.

Defines schemas for persisted document chunks, retrieved citations,
and the patient-scoped RAG query and reindex endpoints.
"""

from datetime import datetime, timezone
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field

from app.models.common import PyObjectId, TimestampMixin


class RagScope(str, Enum):
    """Logical scope of an indexed RAG chunk."""

    PATIENT_RECORD = "patient_record"
    PATIENT_VITALS = "patient_vitals"


class RagSourceType(str, Enum):
    """Originating source category for a RAG chunk."""

    MEDICAL_RECORD = "medical_record"
    ATTACHMENT = "attachment"
    VITALS = "vitals"


class RagChunkInDB(TimestampMixin):
    """MongoDB document representation of an indexed RAG chunk."""

    model_config = {"populate_by_name": True}

    id: PyObjectId = Field(alias="_id", description="MongoDB document ID.")
    patient_id: str
    scope: RagScope = RagScope.PATIENT_RECORD
    source_type: RagSourceType = RagSourceType.MEDICAL_RECORD
    source_id: str
    chunk_index: int = Field(ge=0)
    title: str = ""
    record_date: str = ""
    text: str
    char_count: int = Field(ge=0)
    content_hash: str
    embedding: list[float] = Field(default_factory=list)
    lexical_terms: list[str] = Field(default_factory=list)


class RetrievedChunk(BaseModel):
    """A ranked chunk returned by hybrid RAG retrieval."""

    chunk_id: str = ""
    source_id: str
    source_type: str = RagSourceType.MEDICAL_RECORD.value
    title: str = ""
    record_date: str = ""
    text: str
    score: float = 0.0
    retrieval_mode: str = "hybrid"

    def to_citation_dict(self) -> dict[str, Any]:
        """Convert to a compact, serializable citation dictionary."""
        return {
            "chunk_id": self.chunk_id,
            "source_id": self.source_id,
            "source_type": self.source_type,
            "title": self.title,
            "record_date": self.record_date,
            "score": round(self.score, 4),
            "retrieval_mode": self.retrieval_mode,
        }


class RagQueryRequest(BaseModel):
    """Request body for patient-scoped RAG retrieval queries."""

    patient_id: str = Field(..., description="Patient ObjectId string.")
    query: str = Field(..., min_length=1, max_length=2000, description="Clinical search query.")
    top_k: int | None = Field(default=None, ge=1, le=10, description="Optional override for top-k.")


class RagQueryResponse(BaseModel):
    """Response returned by POST /api/v1/rag/query."""

    patient_id: str
    query: str
    retrieval_mode: str
    latency_ms: float
    chunks: list[RetrievedChunk] = Field(default_factory=list)


class RagReindexResponse(BaseModel):
    """Response returned by POST /api/v1/rag/reindex/{patient_id}."""

    patient_id: str
    task_id: str
    status: str = "queued"
    message: str = "Patient RAG reindex task accepted for processing."
    queued_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
