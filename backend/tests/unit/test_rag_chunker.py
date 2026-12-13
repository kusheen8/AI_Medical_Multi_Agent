"""Unit tests for RAG document extraction, chunking, and lexical tokenization."""

import base64
from datetime import datetime, timezone
import io
import json

from pypdf import PdfWriter

from app.services.rag.chunker import (
    chunk_text,
    compute_content_hash,
    extract_attachment_text,
    extract_record_text,
    extract_vitals_summary_text,
    tokenize_for_lexical,
)


def test_tokenize_for_lexical_preserves_clinical_units() -> None:
    tokens = tokenize_for_lexical("BP 120/80 mmHg, SpO2 98%, Amlodipine 5mg, HbA1c 6.4%")
    assert "120/80" in tokens
    assert "spo2" in tokens
    assert "5mg" in tokens
    assert "6.4" in tokens


def test_extract_record_text_and_txt_attachment() -> None:
    note_bytes = b"Follow-up cardiology plan: continue amlodipine 5mg daily."
    data_url = "data:text/plain;base64," + base64.b64encode(note_bytes).decode()

    text, source_type = extract_record_text(
        {
            "title": "Cardiology Follow-up",
            "record_type": "consultation",
            "symptoms": "Mild palpitations",
            "analysis_result": "Sinus rhythm normal",
            "attachment_name": "plan.txt",
            "attachment_mime": "text/plain",
            "attachment_data": data_url,
            "created_at": datetime(2026, 2, 10, tzinfo=timezone.utc),
        }
    )

    assert source_type == "attachment"
    assert "Cardiology Follow-up" in text
    assert "amlodipine 5mg" in text
    assert "Sinus rhythm normal" in text


def test_extract_attachment_text_json_and_pdf() -> None:
    json_b64 = base64.b64encode(
        json.dumps({"ldl": "112 mg/dL", "hdl": "48 mg/dL"}).encode()
    ).decode()
    json_text = extract_attachment_text(
        f"data:application/json;base64,{json_b64}", "application/json"
    )
    assert "ldl: 112 mg/dL" in json_text

    # Build minimal empty/valid PDF stream via pypdf
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    writer.write(buf)
    pdf_b64 = base64.b64encode(buf.getvalue()).decode()
    pdf_text = extract_attachment_text(f"data:application/pdf;base64,{pdf_b64}", "application/pdf")
    assert pdf_text == ""


def test_extract_vitals_summary_text() -> None:
    summary = extract_vitals_summary_text(
        [
            {
                "heart_rate": 84,
                "blood_pressure_sys": 148,
                "blood_pressure_dia": 92,
                "spo2": 95,
                "temperature": 98.6,
                "created_at": datetime(2026, 3, 1, tzinfo=timezone.utc),
            },
            {
                "heart_rate": 72,
                "blood_pressure_sys": 124,
                "blood_pressure_dia": 80,
                "spo2": 98,
                "temperature": 98.4,
                "created_at": datetime(2026, 2, 20, tzinfo=timezone.utc),
            },
        ]
    )
    assert "Longitudinal Vitals Summary (2 recent readings)" in summary
    assert "148/92" in summary
    assert "SpO2: latest 95.0%" in summary


def test_chunk_text_respects_bounds_and_hash_is_deterministic() -> None:
    long_text = ". ".join(f"Clinical observation sentence number {i}" for i in range(40))
    chunks = chunk_text(long_text, chunk_size=220, overlap=40)
    assert len(chunks) > 2
    assert all(len(c) <= 220 for c in chunks)
    assert compute_content_hash(long_text) == compute_content_hash(long_text)
