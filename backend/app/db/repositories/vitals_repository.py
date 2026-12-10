"""
Vitals data access repository.

Extends BaseRepository with patient-specific vitals queries, including
time-series fetching.
"""

from typing import Any, cast

from app.db.client import AsyncMongoClient
from app.db.repositories import BaseRepository


class VitalsRepository(BaseRepository):
    """Repository for vitals documents in the ``vitals`` collection."""

    COLLECTION = "vitals"

    def __init__(self, db_client: AsyncMongoClient) -> None:
        super().__init__(db_client, self.COLLECTION)

    async def list_by_patient_id(
        self,
        patient_id: str,
        page: int = 1,
        page_size: int = 20,
    ) -> dict[str, Any]:
        """Get paginated vitals for a specific patient, sorted by time descending.

        Args:
            patient_id: Patient's ObjectId string.
            page: Page number (1-indexed).
            page_size: Results per page.

        Returns:
            Paginated result dict.
        """
        filter_query = {"patient_id": patient_id}
        return await self.list(
            filter_query=filter_query,
            page=page,
            page_size=page_size,
            sort_field="created_at",
            sort_order=-1,
        )

    async def get_latest(self, patient_id: str) -> dict[str, Any] | None:
        """Get the single most recent vitals reading for a patient."""
        result = await self.list_by_patient_id(patient_id, page=1, page_size=1)
        items = result.get("items", [])
        if items:
            return cast(dict[str, Any], items[0])
        return None
