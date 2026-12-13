"""
RAG chunk repository for MongoDB persistence with optional field-level encryption.

All chunks are strictly scoped by ``patient_id`` to prevent cross-patient PHI
leakage.  When ``FIELD_ENCRYPTION_KEY`` is configured, ``text`` is encrypted
at rest via ``FieldEncryptor`` and decrypted locally upon read.
"""

from datetime import datetime, timezone
from typing import Any

import structlog

from app.core.encryption import get_field_encryptor
from app.db.client import AsyncMongoClient
from app.db.repositories import BaseRepository

logger = structlog.get_logger(__name__)


class RagRepository(BaseRepository):
    """Repository for patient-scoped RAG chunks in ``rag_chunks``."""

    COLLECTION = "rag_chunks"

    def __init__(self, db_client: AsyncMongoClient) -> None:
        super().__init__(db_client, self.COLLECTION)

    async def get_source_hash(self, source_id: str) -> str | None:
        """Return the stored content hash for ``source_id`` if already indexed."""
        doc = await self._collection.find_one(
            {"source_id": source_id},
            {"content_hash": 1},
        )
        if not doc:
            return None
        return str(doc.get("content_hash", "")) or None

    async def upsert_source_chunks(
        self,
        source_id: str,
        patient_id: str,
        chunks: list[dict[str, Any]],
    ) -> int:
        """Replace all chunks for ``source_id`` atomically at the source level.

        Encrypts ``text`` via ``FieldEncryptor`` when field encryption is enabled.
        """
        await self._collection.delete_many({"source_id": source_id, "patient_id": patient_id})
        if not chunks:
            return 0

        now = datetime.now(timezone.utc)
        encryptor = get_field_encryptor()
        docs_to_insert: list[dict[str, Any]] = []
        for chunk in chunks:
            doc = dict(chunk)
            doc["patient_id"] = patient_id
            doc["source_id"] = source_id
            doc.setdefault("created_at", now)
            doc["updated_at"] = now
            if encryptor.enabled and isinstance(doc.get("text"), str):
                doc["text"] = encryptor.encrypt_field(doc["text"])
            docs_to_insert.append(doc)

        await self._collection.insert_many(docs_to_insert)
        return len(docs_to_insert)

    async def get_patient_chunks(
        self,
        patient_id: str,
        limit: int = 500,
    ) -> list[dict[str, Any]]:
        """Fetch chunks for a single patient, decrypting ``text`` if encrypted."""
        cursor = (
            self._collection.find({"patient_id": patient_id}).sort("updated_at", -1).limit(limit)
        )
        docs: list[dict[str, Any]] = await cursor.to_list(length=limit)

        encryptor = get_field_encryptor()
        if encryptor.enabled:
            for doc in docs:
                raw_text = doc.get("text")
                if isinstance(raw_text, str):
                    doc["text"] = encryptor.decrypt_field(raw_text)

        return docs

    async def delete_by_source_id(self, source_id: str) -> int:
        """Delete all indexed chunks belonging to ``source_id``."""
        result = await self._collection.delete_many({"source_id": source_id})
        return int(getattr(result, "deleted_count", 0))
