"""
Server-side record provenance.

The records API accepts a free-text clinician name from the client, so that
name proves nothing. A prescription is treated as clinician-issued only when
the server saw a signed-in doctor create it and its content is unchanged.
"""

from __future__ import annotations

import hashlib
import json
from typing import Any

_SIGNED_FIELDS = ("patient_id", "record_type", "title", "physician_name", "notes", "entities")


def content_hash(record: dict[str, Any]) -> str:
    payload = {field: record.get(field) for field in _SIGNED_FIELDS}
    encoded = json.dumps(payload, sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def is_clinician_issued(record: dict[str, Any]) -> bool:
    return (
        record.get("created_by_role") == "doctor"
        and bool(record.get("created_by_name"))
        and record.get("issued_content_hash") == content_hash(record)
    )
