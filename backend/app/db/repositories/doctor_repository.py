"""
Doctor data access repository.
"""

from typing import Any

from app.db.client import AsyncMongoClient
from app.db.repositories import BaseRepository


class DoctorRepository(BaseRepository):
    """Repository for clinician documents in the ``doctors`` collection."""

    COLLECTION = "doctors"

    def __init__(self, db_client: AsyncMongoClient) -> None:
        super().__init__(db_client, self.COLLECTION)

    async def search(
        self,
        query: str | None = None,
        specialty: str | None = None,
        page: int = 1,
        page_size: int = 50,
    ) -> dict[str, Any]:
        filter_query: dict[str, Any] = {}
        if query:
            filter_query["$or"] = [
                {"name": {"$regex": query, "$options": "i"}},
                {"specialty": {"$regex": query, "$options": "i"}},
            ]
        if specialty:
            filter_query["specialty"] = specialty
        return await self.list(
            filter_query=filter_query,
            page=page,
            page_size=page_size,
            sort_field="name",
            sort_order=1,
        )
