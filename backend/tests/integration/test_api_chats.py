"""
Integration tests for Care Assistant chat persistence API endpoints.

Tests:
- POST   /api/v1/chats
- GET    /api/v1/patients/{patient_id}/chats
- DELETE /api/v1/patients/{patient_id}/chats
"""

from datetime import datetime, timezone
from typing import Any
from unittest.mock import AsyncMock, MagicMock

from bson import ObjectId
from fastapi.testclient import TestClient


class TestCreateChatMessage:
    def test_create_user_chat_message_success(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
        sample_patient_doc: dict[str, Any],
    ) -> None:
        patient_id = str(sample_patient_doc["_id"])
        inserted_id = ObjectId()
        mock_collection.find_one.return_value = sample_patient_doc
        mock_collection.insert_one.return_value = MagicMock(inserted_id=inserted_id)

        response = test_client.post(
            "/api/v1/chats",
            json={
                "patient_id": patient_id,
                "agent_key": "symptom",
                "role": "user",
                "text": "I have had a persistent headache since morning.",
            },
        )

        assert response.status_code == 201
        data = response.json()
        assert data["id"] == str(inserted_id)
        assert data["patient_id"] == patient_id
        assert data["agent_key"] == "symptom"
        assert data["role"] == "user"
        assert data["text"] == "I have had a persistent headache since morning."

    def test_create_ai_chat_message_with_metadata_success(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
        sample_patient_doc: dict[str, Any],
    ) -> None:
        patient_id = str(sample_patient_doc["_id"])
        inserted_id = ObjectId()
        mock_collection.find_one.return_value = sample_patient_doc
        mock_collection.insert_one.return_value = MagicMock(inserted_id=inserted_id)

        response = test_client.post(
            "/api/v1/chats",
            json={
                "patient_id": patient_id,
                "agent_key": "cardio",
                "role": "ai",
                "text": "Monitor your blood pressure twice daily.",
                "source": "Local Privacy Model",
                "task_id": "507f1f77bcf86cd799439099",
            },
        )

        assert response.status_code == 201
        data = response.json()
        assert data["agent_key"] == "cardio"
        assert data["role"] == "ai"
        assert data["source"] == "Local Privacy Model"
        assert data["task_id"] == "507f1f77bcf86cd799439099"

    def test_create_chat_invalid_patient_id(self, test_client: TestClient) -> None:
        response = test_client.post(
            "/api/v1/chats",
            json={
                "patient_id": "bad-id",
                "agent_key": "symptom",
                "role": "user",
                "text": "Hello",
            },
        )
        assert response.status_code == 422

    def test_create_chat_blank_text_rejected(self, test_client: TestClient) -> None:
        response = test_client.post(
            "/api/v1/chats",
            json={
                "patient_id": str(ObjectId()),
                "agent_key": "symptom",
                "role": "user",
                "text": "   ",
            },
        )
        assert response.status_code == 422

    def test_create_chat_patient_not_found(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
    ) -> None:
        mock_collection.find_one.return_value = None
        response = test_client.post(
            "/api/v1/chats",
            json={
                "patient_id": str(ObjectId()),
                "agent_key": "symptom",
                "role": "user",
                "text": "Feeling dizzy",
            },
        )
        assert response.status_code == 404


class TestListPatientChats:
    def test_list_chats_chronological(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
        sample_patient_doc: dict[str, Any],
    ) -> None:
        patient_id = str(sample_patient_doc["_id"])
        now = datetime.now(timezone.utc)
        msg_doc = {
            "_id": ObjectId(),
            "patient_id": patient_id,
            "agent_key": "pharma",
            "role": "user",
            "text": "Can I take ibuprofen with amlodipine?",
            "source": None,
            "task_id": None,
            "created_at": now,
            "updated_at": now,
        }

        mock_collection.find_one.return_value = sample_patient_doc
        mock_collection.count_documents.return_value = 1
        cursor = MagicMock()
        cursor.sort.return_value = cursor
        cursor.skip.return_value = cursor
        cursor.limit.return_value = cursor
        cursor.to_list = AsyncMock(return_value=[msg_doc])
        mock_collection.find.return_value = cursor

        response = test_client.get(f"/api/v1/patients/{patient_id}/chats?agent_key=pharma")

        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 1
        assert len(data["items"]) == 1
        assert data["items"][0]["agent_key"] == "pharma"
        assert data["items"][0]["text"] == "Can I take ibuprofen with amlodipine?"
        mock_collection.find.assert_called_with({"patient_id": patient_id, "agent_key": "pharma"})
        cursor.sort.assert_called_with("created_at", 1)

    def test_list_chats_invalid_patient_id(self, test_client: TestClient) -> None:
        response = test_client.get("/api/v1/patients/invalid-id/chats")
        assert response.status_code == 422


class TestClearPatientChats:
    def test_clear_chats_for_specific_agent(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
        sample_patient_doc: dict[str, Any],
    ) -> None:
        patient_id = str(sample_patient_doc["_id"])
        mock_collection.find_one.return_value = sample_patient_doc
        mock_collection.delete_many.return_value = MagicMock(deleted_count=4)

        response = test_client.delete(
            f"/api/v1/patients/{patient_id}/chats?agent_key=cardio"
        )

        assert response.status_code == 204
        mock_collection.delete_many.assert_called_with(
            {"patient_id": patient_id, "agent_key": "cardio"}
        )

    def test_clear_all_chats_for_patient(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
        sample_patient_doc: dict[str, Any],
    ) -> None:
        patient_id = str(sample_patient_doc["_id"])
        mock_collection.find_one.return_value = sample_patient_doc
        mock_collection.delete_many.return_value = MagicMock(deleted_count=8)

        response = test_client.delete(f"/api/v1/patients/{patient_id}/chats")

        assert response.status_code == 204
        mock_collection.delete_many.assert_called_with({"patient_id": patient_id})

    def test_clear_chats_patient_not_found(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
    ) -> None:
        mock_collection.find_one.return_value = None
        response = test_client.delete(f"/api/v1/patients/{ObjectId()}/chats")
        assert response.status_code == 404
