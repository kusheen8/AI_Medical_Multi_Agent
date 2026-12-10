"""
Integration tests for Vitals API endpoints.

Tests:
- POST /api/v1/vitals
- GET  /api/v1/patients/{patient_id}/vitals
"""

from datetime import datetime, timezone
from typing import Any
from unittest.mock import AsyncMock, MagicMock

from bson import ObjectId
from fastapi.testclient import TestClient


class TestCreateVitals:
    def test_create_vitals_success(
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
            "/api/v1/vitals",
            json={
                "patient_id": patient_id,
                "heart_rate": 76,
                "blood_pressure_sys": 122,
                "blood_pressure_dia": 80,
                "spo2": 98,
                "temperature": 98.6,
            },
        )

        assert response.status_code == 201
        data = response.json()
        assert data["patient_id"] == patient_id
        assert data["heart_rate"] == 76
        assert data["spo2"] == 98

    def test_create_vitals_invalid_patient_id(self, test_client: TestClient) -> None:
        response = test_client.post(
            "/api/v1/vitals",
            json={
                "patient_id": "invalid-id",
                "heart_rate": 72,
                "blood_pressure_sys": 120,
                "blood_pressure_dia": 80,
                "spo2": 98,
                "temperature": 98.6,
            },
        )
        assert response.status_code == 422

    def test_create_vitals_patient_not_found(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
    ) -> None:
        mock_collection.find_one.return_value = None
        response = test_client.post(
            "/api/v1/vitals",
            json={
                "patient_id": str(ObjectId()),
                "heart_rate": 72,
                "blood_pressure_sys": 120,
                "blood_pressure_dia": 80,
                "spo2": 98,
                "temperature": 98.6,
            },
        )
        assert response.status_code == 404


class TestListVitals:
    def test_list_vitals_success(
        self,
        test_client: TestClient,
        mock_collection: MagicMock,
        sample_patient_doc: dict[str, Any],
    ) -> None:
        patient_id = str(sample_patient_doc["_id"])
        now = datetime.now(timezone.utc)
        vitals_doc = {
            "_id": ObjectId(),
            "patient_id": patient_id,
            "heart_rate": 74,
            "blood_pressure_sys": 118,
            "blood_pressure_dia": 78,
            "spo2": 99,
            "temperature": 98.4,
            "created_at": now,
            "updated_at": now,
        }

        mock_collection.find_one.return_value = sample_patient_doc
        mock_collection.count_documents.return_value = 1

        cursor = MagicMock()
        cursor.sort.return_value = cursor
        cursor.skip.return_value = cursor
        cursor.limit.return_value = cursor
        cursor.to_list = AsyncMock(return_value=[vitals_doc])
        mock_collection.find.return_value = cursor

        response = test_client.get(f"/api/v1/patients/{patient_id}/vitals")

        assert response.status_code == 200
        data = response.json()
        assert len(data["items"]) == 1
        assert data["items"][0]["heart_rate"] == 74

    def test_list_vitals_invalid_patient_id(self, test_client: TestClient) -> None:
        response = test_client.get("/api/v1/patients/not-an-object-id/vitals")
        assert response.status_code == 422
