"""Shared prompt formatting helper for local RAG context injection."""

from __future__ import annotations

from typing import Sequence

from app.models.rag import RetrievedChunk


def format_retrieved_context(
    chunks: Sequence[RetrievedChunk] | None,
    max_chars: int = 1400,
) -> tuple[str, list[dict[str, object]]]:
    """Format retrieved RAG chunks into a compact prompt block and citation list."""
    if not chunks:
        return "", []

    lines: list[str] = []
    citations: list[dict[str, object]] = []
    used = 0

    for idx, chunk in enumerate(chunks, 1):
        header_parts = [chunk.title or chunk.source_type]
        if chunk.record_date:
            header_parts.append(chunk.record_date)
        entry = f"[{idx}] ({' | '.join(header_parts)}): {chunk.text}"
        if used + len(entry) > max_chars:
            remaining = max_chars - used
            if remaining <= 40:
                break
            entry = entry[: remaining - 3].rstrip() + "..."
        lines.append(entry)
        used += len(entry) + 1
        citations.append(chunk.to_citation_dict())

    return "\n".join(lines), citations
