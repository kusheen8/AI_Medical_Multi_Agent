"""
Document extraction, sentence-aware chunking, and lexical tokenization for RAG.

All extraction runs locally on the host.  Supports medical record text fields,
base64-encoded text/JSON/PDF attachments, and longitudinal vitals summaries.
"""

from __future__ import annotations

import base64
from datetime import datetime
import hashlib
import io
import json
import re
from typing import Any

import structlog

logger = structlog.get_logger(__name__)

_TOKEN_RE = re.compile(r"[a-z0-9]+(?:[./-][a-z0-9]+)*")
_SENTENCE_BREAK_RE = re.compile(r"(?<=[.!?])\s+|\n+")
_TEXT_MIME_TYPES = frozenset(
    {
        "text/plain",
        "text/markdown",
        "text/csv",
        "application/json",
    }
)


def compute_content_hash(text: str) -> str:
    """Return a deterministic SHA-256 hex digest for change detection."""
    return hashlib.sha256(text.encode("utf-8", errors="replace")).hexdigest()


def tokenize_for_lexical(text: str) -> list[str]:
    """Extract unique normalized tokens (preserving clinical units like 120/80, 5mg)."""
    seen: set[str] = set()
    tokens: list[str] = []
    for match in _TOKEN_RE.finditer(text.lower()):
        tok = match.group(0).strip(".-/")
        if len(tok) < 2 and not tok.isdigit():
            continue
        if tok not in seen:
            seen.add(tok)
            tokens.append(tok)
    return tokens


def _decode_base64_payload(raw_data: str) -> tuple[bytes | None, str | None]:
    """Decode a data URL or raw base64 string into bytes and detected MIME type."""
    if not raw_data:
        return None, None

    mime_from_header: str | None = None
    encoded = raw_data.strip()
    if encoded.startswith("data:") and "," in encoded:
        header, encoded = encoded.split(",", 1)
        mime_part = header[5:].split(";", 1)[0].strip().lower()
        if mime_part:
            mime_from_header = mime_part

    try:
        return base64.b64decode(encoded, validate=False), mime_from_header
    except Exception:
        return None, mime_from_header


def _extract_pdf_bytes(raw_bytes: bytes, max_pages: int) -> str:
    """Extract text from PDF bytes safely (synchronous; run via asyncio.to_thread)."""
    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(raw_bytes))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception:
                return ""

        pages_text: list[str] = []
        for page in reader.pages[:max_pages]:
            extracted = page.extract_text() or ""
            cleaned = " ".join(extracted.split())
            if cleaned:
                pages_text.append(cleaned)
        return "\n".join(pages_text)
    except Exception as exc:
        logger.warning("rag_pdf_extraction_failed", error=str(exc))
        return ""


def extract_attachment_text(
    attachment_data: str | None,
    attachment_mime: str | None = None,
    *,
    max_pdf_pages: int = 20,
) -> str:
    """Extract readable text from an uploaded base64 attachment."""
    if not attachment_data:
        return ""

    raw_bytes, header_mime = _decode_base64_payload(attachment_data)
    if not raw_bytes:
        return ""

    effective_mime = (attachment_mime or header_mime or "").split(";", 1)[0].strip().lower()
    if effective_mime == "application/pdf":
        return _extract_pdf_bytes(raw_bytes, max_pdf_pages)

    if effective_mime in _TEXT_MIME_TYPES or effective_mime.startswith("text/"):
        text = raw_bytes.decode("utf-8", errors="replace").strip()
        if effective_mime == "application/json":
            try:
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return "\n".join(f"{k}: {v}" for k, v in parsed.items() if v is not None)
            except (json.JSONDecodeError, TypeError):
                pass
        return text

    return ""


def _format_record_date(created_at: Any) -> str:
    """Normalize record timestamp to YYYY-MM-DD when possible."""
    if isinstance(created_at, datetime):
        return created_at.strftime("%Y-%m-%d")
    if isinstance(created_at, str) and created_at:
        return created_at[:10]
    return ""


def extract_record_text(
    record_doc: dict[str, Any],
    *,
    max_pdf_pages: int = 20,
) -> tuple[str, str]:
    """Build indexable text from a medical record and optional attachment.

    Returns:
        Tuple of ``(combined_text, source_type)``.
    """
    parts: list[str] = []
    record_date = _format_record_date(record_doc.get("created_at"))
    title = str(record_doc.get("title") or "").strip()
    record_type = str(record_doc.get("record_type") or "").strip()
    physician = str(record_doc.get("physician_name") or "").strip()
    symptoms = str(record_doc.get("symptoms") or "").strip()
    notes = str(record_doc.get("notes") or "").strip()
    analysis = str(record_doc.get("analysis_result") or "").strip()
    risk_level = str(record_doc.get("risk_level") or "").strip()
    entities = record_doc.get("entities")

    header_bits = [bit for bit in (title, record_type, record_date) if bit]
    if header_bits:
        parts.append(f"Record: {' | '.join(header_bits)}")
    if physician:
        parts.append(f"Clinician: {physician}")
    if symptoms:
        parts.append(f"Symptoms: {symptoms}")
    if risk_level:
        parts.append(f"Risk Level: {risk_level}")
    if isinstance(entities, dict) and entities:
        ent_str = ", ".join(f"{k}: {v}" for k, v in entities.items())
        parts.append(f"Clinical Entities: {ent_str}")
    if analysis:
        parts.append(f"Clinical Analysis: {analysis}")
    if notes:
        parts.append(f"Notes: {notes}")

    attachment_text = extract_attachment_text(
        record_doc.get("attachment_data"),
        record_doc.get("attachment_mime"),
        max_pdf_pages=max_pdf_pages,
    )
    source_type = "medical_record"
    if attachment_text:
        att_name = str(record_doc.get("attachment_name") or "attachment").strip()
        parts.append(f"Attachment ({att_name}):\n{attachment_text}")
        source_type = "attachment"

    return "\n".join(parts).strip(), source_type


def extract_vitals_summary_text(vitals_docs: list[dict[str, Any]]) -> str:
    """Aggregate recent vitals snapshots into a concise longitudinal summary."""
    if not vitals_docs:
        return ""

    hrs = [float(v["heart_rate"]) for v in vitals_docs if v.get("heart_rate") is not None]
    syss = [
        float(v["blood_pressure_sys"])
        for v in vitals_docs
        if v.get("blood_pressure_sys") is not None
    ]
    dias = [
        float(v["blood_pressure_dia"])
        for v in vitals_docs
        if v.get("blood_pressure_dia") is not None
    ]
    spo2s = [float(v["spo2"]) for v in vitals_docs if v.get("spo2") is not None]
    temps = [float(v["temperature"]) for v in vitals_docs if v.get("temperature") is not None]

    lines = [f"Longitudinal Vitals Summary ({len(vitals_docs)} recent readings):"]
    if hrs:
        lines.append(
            f"- Heart Rate: latest {hrs[0]:.0f} bpm (range {min(hrs):.0f}-{max(hrs):.0f}, avg {sum(hrs)/len(hrs):.1f})"
        )
    if syss and dias:
        lines.append(
            f"- Blood Pressure: latest {syss[0]:.0f}/{dias[0]:.0f} mmHg "
            f"(sys range {min(syss):.0f}-{max(syss):.0f}, dia range {min(dias):.0f}-{max(dias):.0f})"
        )
    if spo2s:
        lines.append(
            f"- SpO2: latest {spo2s[0]:.1f}% (min {min(spo2s):.1f}%, avg {sum(spo2s)/len(spo2s):.1f}%)"
        )
    if temps:
        lines.append(
            f"- Temperature: latest {temps[0]:.1f}°F (range {min(temps):.1f}-{max(temps):.1f}°F)"
        )

    lines.append("Recent Readings:")
    for doc in vitals_docs[:10]:
        dt = _format_record_date(doc.get("created_at")) or "unknown"
        lines.append(
            f"  * {dt}: HR {doc.get('heart_rate', '?')}, "
            f"BP {doc.get('blood_pressure_sys', '?')}/{doc.get('blood_pressure_dia', '?')}, "
            f"SpO2 {doc.get('spo2', '?')}%, Temp {doc.get('temperature', '?')}°F"
        )

    return "\n".join(lines)


def chunk_text(
    text: str,
    chunk_size: int = 700,
    overlap: int = 100,
) -> list[str]:
    """Split text into compact sentence-aware chunks with controlled overlap."""
    cleaned = text.strip()
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    safe_chunk_size = max(100, chunk_size)
    safe_overlap = max(0, min(overlap, safe_chunk_size // 2))

    segments = [seg.strip() for seg in _SENTENCE_BREAK_RE.split(cleaned) if seg.strip()]
    chunks: list[str] = []
    current = ""

    for segment in segments:
        if len(segment) > safe_chunk_size:
            if current:
                chunks.append(current)
                current = ""
            step = max(1, safe_chunk_size - safe_overlap)
            for idx in range(0, len(segment), step):
                part = segment[idx : idx + safe_chunk_size].strip()
                if part:
                    chunks.append(part)
            continue

        candidate = f"{current} {segment}".strip() if current else segment
        if len(candidate) <= safe_chunk_size:
            current = candidate
        else:
            if current:
                chunks.append(current)
            tail = current[-safe_overlap:].strip() if (current and safe_overlap > 0) else ""
            if tail and len(tail) + len(segment) + 1 <= safe_chunk_size:
                current = f"{tail} {segment}".strip()
            else:
                current = segment

    if current:
        chunks.append(current)

    return chunks
