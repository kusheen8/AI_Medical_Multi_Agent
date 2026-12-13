"""
Care Assistant chat history API endpoints.

Provides:
- POST   /api/v1/chats                       — Persist a chat message (201)
- GET    /api/v1/patients/{patient_id}/chats — List chat messages for patient (chronological)
- DELETE /api/v1/patients/{patient_id}/chats — Clear chat history for patient (all or per agent)
"""

from typing import Any

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.v1.dependencies import (
    ensure_patient_exists,
    get_chat_repository,
    get_patient_repository,
)
from app.db.repositories.chat_repository import ChatRepository
from app.db.repositories.patient_repository import PatientRepository
from app.models.chat import ChatAgentKey, ChatMessageCreate, ChatMessageResponse

router = APIRouter(prefix="/api/v1", tags=["chats"])


@router.post(
    "/chats",
    response_model=ChatMessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Persist a Care Assistant chat message",
    description="Save a user or AI message for a patient's Care Assistant specialist thread.",
)
async def create_chat_message(
    message: ChatMessageCreate,
    patient_repo: PatientRepository = Depends(get_patient_repository),
    chat_repo: ChatRepository = Depends(get_chat_repository),
) -> ChatMessageResponse:
    """Persist a single chat message."""
    await ensure_patient_exists(message.patient_id, patient_repo)

    doc = message.model_dump()
    doc["agent_key"] = (
        doc["agent_key"].value if hasattr(doc["agent_key"], "value") else doc["agent_key"]
    )
    doc["role"] = doc["role"].value if hasattr(doc["role"], "value") else doc["role"]

    created = await chat_repo.create(doc)
    return ChatMessageResponse.from_mongo(created)


@router.get(
    "/patients/{patient_id}/chats",
    summary="List Care Assistant chat history",
    description="Returns paginated chat messages for a patient in chronological order.",
)
async def list_patient_chats(
    patient_id: str,
    agent_key: ChatAgentKey | None = Query(
        default=None, description="Optional specialist agent filter"
    ),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(100, ge=1, le=100, description="Results per page"),
    patient_repo: PatientRepository = Depends(get_patient_repository),
    chat_repo: ChatRepository = Depends(get_chat_repository),
) -> dict[str, Any]:
    """List persisted chat messages for a patient."""
    await ensure_patient_exists(patient_id, patient_repo)

    result = await chat_repo.list_by_patient_id(
        patient_id,
        agent_key=agent_key.value if agent_key else None,
        page=page,
        page_size=page_size,
    )
    result["items"] = [
        ChatMessageResponse.from_mongo(doc).model_dump() for doc in result["items"]
    ]
    return result


@router.delete(
    "/patients/{patient_id}/chats",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Clear Care Assistant chat history",
    description="Delete persisted chat messages for a patient (all or scoped to one specialist).",
)
async def clear_patient_chats(
    patient_id: str,
    agent_key: ChatAgentKey | None = Query(
        default=None, description="Optional specialist agent to clear"
    ),
    patient_repo: PatientRepository = Depends(get_patient_repository),
    chat_repo: ChatRepository = Depends(get_chat_repository),
) -> Response:
    """Clear persisted chat messages for a patient."""
    await ensure_patient_exists(patient_id, patient_repo)

    await chat_repo.clear_for_patient(
        patient_id,
        agent_key=agent_key.value if agent_key else None,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
