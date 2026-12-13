"""
Unit tests for Care Assistant chat models and ChatRepository.
"""

from datetime import datetime, timezone
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import pytest
from bson import ObjectId
from pydantic import ValidationError

from app.db.repositories.chat_repository import ChatRepository
from app.models.chat import (
    ChatAgentKey,
    ChatMessageCreate,
    ChatMessageResponse,
    ChatRole,
)


class TestChatModels:
    def test_valid_chat_message_create(self) -> None:
        pid = str(ObjectId())
        msg = ChatMessageCreate(
            patient_id=pid,
            agent_key=ChatAgentKey.SYMPTOM,
            role=ChatRole.USER,
            text="I have a mild headache.",
        )
        assert msg.patient_id == pid
        assert msg.agent_key == ChatAgentKey.SYMPTOM
        assert msg.role == ChatRole.USER
        assert msg.source is None

    def test_invalid_patient_id_rejected(self) -> None:
        with pytest.raises(ValidationError, match="ObjectId"):
            ChatMessageCreate(
                patient_id="not-valid",
                agent_key=ChatAgentKey.CARDIO,
                role=ChatRole.USER,
                text="Chest tightness",
            )

    def test_blank_text_rejected(self) -> None:
        with pytest.raises(ValidationError, match="blank"):
            ChatMessageCreate(
                patient_id=str(ObjectId()),
                agent_key=ChatAgentKey.DIET,
                role=ChatRole.USER,
                text="   \n  ",
            )

    def test_invalid_agent_key_rejected(self) -> None:
        with pytest.raises(ValidationError):
            ChatMessageCreate(
                patient_id=str(ObjectId()),
                agent_key="unknown_agent",  # type: ignore[arg-type]
                role=ChatRole.USER,
                text="Hello",
            )

    def test_from_mongo_builds_response(self) -> None:
        oid = ObjectId()
        pid = str(ObjectId())
        now = datetime.now(timezone.utc)
        doc: dict[str, Any] = {
            "_id": oid,
            "patient_id": pid,
            "agent_key": "pharma",
            "role": "ai",
            "text": "Check with your pharmacist before combining NSAIDs.",
            "source": "Local Privacy Model",
            "task_id": "task-123",
            "created_at": now,
            "updated_at": now,
        }
        res = ChatMessageResponse.from_mongo(doc)
        assert res.id == str(oid)
        assert res.patient_id == pid
        assert res.agent_key == ChatAgentKey.PHARMA
        assert res.role == ChatRole.AI
        assert res.source == "Local Privacy Model"
        assert res.task_id == "task-123"


class TestChatRepository:
    @pytest.mark.asyncio
    async def test_list_by_patient_id_chronological_and_filtered(
        self, mock_db_client: MagicMock, mock_collection: MagicMock
    ) -> None:
        repo = ChatRepository(mock_db_client)
        pid = str(ObjectId())
        now = datetime.now(timezone.utc)
        doc = {
            "_id": ObjectId(),
            "patient_id": pid,
            "agent_key": "cardio",
            "role": "user",
            "text": "My BP was 135/85.",
            "created_at": now,
            "updated_at": now,
        }
        mock_collection.count_documents.return_value = 1
        cursor = MagicMock()
        cursor.sort.return_value = cursor
        cursor.skip.return_value = cursor
        cursor.limit.return_value = cursor
        cursor.to_list = AsyncMock(return_value=[doc])
        mock_collection.find.return_value = cursor

        result = await repo.list_by_patient_id(pid, agent_key="cardio", page=1, page_size=50)

        assert result["total"] == 1
        assert len(result["items"]) == 1
        mock_collection.find.assert_called_once_with({"patient_id": pid, "agent_key": "cardio"})
        cursor.sort.assert_called_once_with("created_at", 1)

    @pytest.mark.asyncio
    async def test_clear_for_patient_scoped_and_full(
        self, mock_db_client: MagicMock, mock_collection: MagicMock
    ) -> None:
        repo = ChatRepository(mock_db_client)
        pid = str(ObjectId())
        mock_collection.delete_many.return_value = MagicMock(deleted_count=3)

        deleted_scoped = await repo.clear_for_patient(pid, agent_key="triage")
        assert deleted_scoped == 3
        mock_collection.delete_many.assert_called_with({"patient_id": pid, "agent_key": "triage"})

        deleted_all = await repo.clear_for_patient(pid)
        assert deleted_all == 3
        mock_collection.delete_many.assert_called_with({"patient_id": pid})
