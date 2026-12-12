"""
Appointment data access repository.
"""

from typing import Any

from app.db.client import AsyncMongoClient
from app.db.repositories import BaseRepository


class AppointmentRepository(BaseRepository):
    """Repository for appointment documents in the ``appointments`` collection."""

    COLLECTION = "appointments"

    def __init__(self, db_client: AsyncMongoClient) -> None:
        super().__init__(db_client, self.COLLECTION)

    async def list_by_patient_id(
        self,
        patient_id: str,
        page: int = 1,
        page_size: int = 50,
    ) -> dict[str, Any]:
        return await self.list(
            filter_query={"patient_id": patient_id},
            page=page,
            page_size=page_size,
        )
