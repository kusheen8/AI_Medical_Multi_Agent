"""PDF export: document content, provenance, authorization and endpoints."""

import io
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest
from bson import ObjectId
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.api.v1 import routes_exports
from app.api.v1.auth_dependencies import get_current_user
from app.api.v1.dependencies import get_medical_record_repository, get_patient_repository
from app.db.exceptions import NotFoundError
from app.models.user import TokenPayload, UserRole
from app.services.documents import builders
from app.services.documents.provenance import content_hash, is_clinician_issued

NOW = datetime(2026, 12, 16, 9, 30, tzinfo=timezone.utc)
PATIENT_ID = ObjectId()
PATIENT = {
    "_id": PATIENT_ID,
    "name": "Test Patient",
    "dob": "1970-01-02",
    "sex": "F",
    "allergies": ["penicillin"],
    "conditions": [],
    "medications": [],
}


def record(**extra):
    doc = {
        "_id": ObjectId(),
        "patient_id": str(PATIENT_ID),
        "symptoms": "Headache",
        "record_type": "consultation",
        "title": "Review",
        "analysis_result": "Stable. Temperature 98.6 °F, SpO2 98 %.",
        "created_at": NOW,
        "updated_at": NOW,
    }
    doc.update(extra)
    return doc


def prescription(role="doctor", **extra):
    doc = record(
        record_type="prescription",
        title="Prescription: Testmed 5mg",
        physician_name="Dr. Typed Name",
        entities={"medication": "Testmed", "dosage": "5mg", "frequency": "Once daily",
                  "duration": "7 days"},
        notes="After meals",
        **extra,
    )
    doc.update(created_by_role=role, created_by_name="Dr. Account Name")
    doc["issued_content_hash"] = content_hash(doc)
    return doc


def pages(pdf_bytes):
    reader = PdfReader(io.BytesIO(pdf_bytes))
    return [page.extract_text() for page in reader.pages]


def text(pdf_bytes):
    return "\n".join(pages(pdf_bytes))


# ── Documents ──────────────────────────────────────────────────────────


def test_a4_with_page_numbers_and_recorded_values():
    data = builders.build_record_report(PATIENT, record())
    box = PdfReader(io.BytesIO(data)).pages[0].mediabox
    assert (round(float(box.width)), round(float(box.height))) == (595, 842)
    body = text(data)
    assert "Clinical Assessment" in body and "Page 1 of 1" in body
    assert "98.6 °F" in body and "penicillin" in body
    assert "did not record who wrote this text" in body
    assert "Not recorded" in body  # blood group is missing, not invented


def test_long_content_flows_over_pages_without_loss():
    paragraphs = "\n\n".join(f"Finding number {i} " + "word " * 60 for i in range(80))
    out = pages(builders.build_record_report(PATIENT, record(analysis_result=paragraphs)))
    assert len(out) > 3
    for number, body in enumerate(out, 1):
        assert f"Page {number} of {len(out)}" in body
        assert "CareBridge" in body and "Test Patient" in body or number > 1
    joined = " ".join(out)
    assert all(f"Finding number {i} " in joined for i in (0, 40, 79))


def test_table_heading_repeats_across_pages():
    events = [{"date": "2026-01-01", "event": f"Event {i} " + "detail " * 20,
               "significance": "low"} for i in range(70)]
    task = {"_id": ObjectId(), "task_type": "history_summarization", "created_at": NOW,
            "payload": {}, "result": {"key_events": events, "record_count": 70}}
    out = pages(builders.build_analysis_report(PATIENT, task))
    with_rows = [p for p in out if "detail detail" in p]
    assert len(with_rows) > 1 and all("Significance" in p for p in with_rows)
    assert all("NOT REVIEWED BY A CLINICIAN" in p for p in out)


def test_hindi_kannada_and_unsupported_characters():
    body = text(builders.build_record_report(PATIENT, record(analysis_result="सिरदर्द ತಲೆನೋವು ok")))
    assert "ok" in body and "could not be displayed" not in body
    body = text(builders.build_record_report(PATIENT, record(analysis_result="pain 痛 here")))
    assert "could not be displayed" in body


@pytest.mark.parametrize("before", ["", "आपको सिरदर्द है।", "ತಲೆನೋವು ಇದೆ."])
def test_units_survive_after_other_scripts(before):
    line = "Mixed: 98.6 °F, SpO₂ 98 %, café, ±5 µg, ≥140 mmHg."
    body = text(builders.build_record_report(PATIENT, record(analysis_result=f"{before}\n\n{line}")))
    assert line in body


def test_prescription_issued_versus_draft():
    issued = text(builders.build_prescription(PATIENT, prescription()))
    assert "Dr. Account Name" in issued and "Dr. Typed Name" not in issued
    assert "DRAFT" not in issued and "Testmed" in issued
    assert "Registration number" in issued and "Not on file" in issued

    for doc in (record(record_type="prescription"), prescription(role="patient")):
        assert "DRAFT - NOT VERIFIED" in text(builders.build_prescription(PATIENT, doc))


def test_editing_a_prescription_voids_its_issued_status():
    doc = prescription()
    assert is_clinician_issued(doc)
    doc["entities"] = {**doc["entities"], "dosage": "500mg"}
    assert not is_clinician_issued(doc)


def test_prescription_never_shows_analysis_text():
    body = text(builders.build_prescription(PATIENT, prescription(analysis_result="AI SAYS X")))
    assert "AI SAYS X" not in body


def test_patient_summary_with_and_without_data():
    empty = text(builders.build_patient_summary(PATIENT, [], [], 0))
    assert "No vital signs recorded." in empty and "No medical records on file." in empty
    vitals = [{"created_at": NOW, "heart_rate": 72, "blood_pressure_sys": 120,
               "blood_pressure_dia": 80, "spo2": 98, "temperature": 98.6}]
    full = text(builders.build_patient_summary(PATIENT, [record()], vitals, 40))
    assert "120/80" in full and "most recent of 40" in full


# ── Endpoints and authorization ────────────────────────────────────────


class Repo:
    def __init__(self, *docs):
        self.docs = {str(d["_id"]): d for d in docs}

    async def get_by_id(self, doc_id):
        if doc_id not in self.docs:
            raise NotFoundError("x", doc_id)
        return self.docs[doc_id]


def client(account, role, rec, sub="user-1", require_auth=False, task=None):
    app = FastAPI()
    app.include_router(routes_exports.router)
    app.state.db_client = object()
    app.state.task_queue = AsyncMock(get_task=AsyncMock(return_value=task))
    app.dependency_overrides[get_current_user] = lambda: TokenPayload(
        sub=sub, role=role, scopes=[], exp=0, jti="j", token_type="access"
    )
    app.dependency_overrides[get_medical_record_repository] = lambda: Repo(rec)
    app.dependency_overrides[get_patient_repository] = lambda: Repo(PATIENT)
    users = AsyncMock(get_by_id=AsyncMock(return_value=account))
    patches = [
        patch.object(routes_exports, "UserRepository", lambda _db: users),
        patch.object(routes_exports, "get_settings",
                     lambda: type("S", (), {"REQUIRE_AUTH": require_auth})()),
    ]
    for p in patches:
        p.start()
    return TestClient(app)


@pytest.fixture(autouse=True)
def stop_patches():
    yield
    patch.stopall()


def test_download_headers_and_filename():
    rec = record()
    res = client({"patient_id": str(PATIENT_ID)}, UserRole.PATIENT, rec).get(
        f"/api/v1/exports/records/{rec['_id']}")
    assert res.status_code == 200 and res.content.startswith(b"%PDF")
    assert res.headers["cache-control"] == "no-store"
    name = res.headers["content-disposition"]
    assert f"Medical_Report_{PATIENT_ID}_" in name and "Test" not in name


@pytest.mark.parametrize(
    "account,role,require_auth,expected",
    [
        ({"patient_id": "someone-else"}, UserRole.PATIENT, False, 403),
        ({"full_name": "Other Person"}, UserRole.PATIENT, False, 403),
        ({"full_name": "Test Patient"}, UserRole.PATIENT, False, 200),
        ({"full_name": "Test Patient"}, UserRole.PATIENT, True, 403),
        ({"assigned_patient_ids": []}, UserRole.CAREGIVER, False, 403),
        ({"full_name": "Dr. A"}, UserRole.DOCTOR, True, 403),
        ({"assigned_patient_ids": [str(PATIENT_ID)]}, UserRole.DOCTOR, True, 200),
        ({"assigned_patient_ids": ["other"]}, UserRole.DOCTOR, False, 403),
        ({}, UserRole.ADMIN, True, 200),
    ],
)
def test_authorization(account, role, require_auth, expected):
    rec = record()
    res = client(account, role, rec, require_auth=require_auth).get(
        f"/api/v1/exports/records/{rec['_id']}")
    assert res.status_code == expected


def test_anonymous_is_refused_even_when_auth_is_off():
    rec = record()
    res = client({}, UserRole.ADMIN, rec, sub="anonymous").get(
        f"/api/v1/exports/records/{rec['_id']}")
    assert res.status_code == 401


def test_missing_and_unfinished():
    rec = record()
    c = client({}, UserRole.ADMIN, rec,
               task={"_id": ObjectId(), "patient_id": str(PATIENT_ID), "status": "processing"})
    assert c.get(f"/api/v1/exports/records/{ObjectId()}").status_code == 404
    assert c.get(f"/api/v1/exports/patients/{ObjectId()}").status_code == 404
    assert c.get(f"/api/v1/exports/analysis/{ObjectId()}").status_code == 409


def test_generation_failure_is_reported_without_detail():
    rec = record()
    with patch.object(builders, "build_record_report", side_effect=ValueError("secret text")):
        res = client({}, UserRole.ADMIN, rec).get(f"/api/v1/exports/records/{rec['_id']}")
    assert res.status_code == 500 and "secret" not in res.text
