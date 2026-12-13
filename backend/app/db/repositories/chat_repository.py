"""
Chat message data access repository.

Extends BaseRepository with patient- and specialist-scoped chat history queries.
"""

from typing import Any

from app.db.client import AsyncMongoClient
from app.db.repositories import BaseRepository


class ChatRepository(BaseRepository):
    """Repository for chat message documents in the ``chat_messages`` collection."""

    COLLECTION = "chat_messages"

    def __init__(self, db_client: AsyncMongoClient) -> None:
        super().__init__(db_client, self.COLLECTION)

    async def list_by_patient_id(
        self,
        patient_id: str,
        agent_key: str | None = None,
        page: int = 1,
        page_size: int = 100,
    ) -> dict[str, Any]:
        """List chat messages for a patient in chronological order.

        Args:
            patient_id: Patient's ObjectId string.
            agent_key: Optional specialist agent key filter.
            page: Page number (1-indexed).
            page_size: Results per page (max 100).

        Returns:
            Paginated result dict sorted oldest-first.
        """
        filter_query: dict[str, Any] = {"patient_id": patient_id}
        if agent_key:
            filter_query["agent_key"] = agent_key

        return await self.list(
            filter_query=filter_query,
            page=page,
            page_size=page_size,
            sort_field="created_at",
            sort_order=1,
        )

    async def clear_for_patient(
        self,
        patient_id: str,
        agent_key: str | None = None,
    ) -> int:
        """Delete chat messages for a patient (all or scoped to one specialist).

        Args:
            patient_id: Patient's ObjectId string.
            agent_key: Optional specialist agent key to clear.

        Returns:
            Number of deleted message documents.
        """
        filter_query: dict[str, Any] = {"patient_id": patient_id}
        if agent_key:
            filter_query["agent_key"] = agent_key

        result = await self._collection.delete_many(filter_query)
        return int(result.deleted_count)
