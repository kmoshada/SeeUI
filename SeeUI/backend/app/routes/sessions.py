from typing import Any

from fastapi import APIRouter, Query

from app.models import (
    GenerateResponse,
    OperationRequest,
    ReviewDecision,
    ReviewRequest,
    SessionCreate,
    SessionGenerateRequest,
    SessionSummary,
    SessionView,
)
from app.sessions import manager

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.post("", response_model=SessionView, status_code=201)
def create_session(payload: SessionCreate) -> SessionView:
    return manager.create_session(
        name=payload.name,
        target=payload.target,
        canvas_width=payload.canvas_width,
        canvas_height=payload.canvas_height,
        components=payload.components,
    )


@router.get("", response_model=list[SessionSummary])
def list_sessions() -> list[SessionSummary]:
    return manager.list_sessions()


@router.get("/active")
def get_active_session() -> dict[str, Any]:
    info = manager.active_session_info()
    return {"active": info}


@router.get("/{session_id}", response_model=SessionView)
def get_session(session_id: str) -> SessionView:
    return manager.get_session(session_id)


@router.delete("/{session_id}")
def delete_session(session_id: str) -> dict[str, str]:
    manager.delete_session(session_id)
    return {"status": "deleted", "id": session_id}


@router.post("/{session_id}/operations", response_model=SessionView)
def apply_operations(session_id: str, payload: OperationRequest) -> SessionView:
    return manager.apply_operations(
        session_id,
        payload.operations,
        actor="user",
        client_id=payload.client_id,
    )


@router.post("/{session_id}/generate", response_model=GenerateResponse)
def generate_session_code(
    session_id: str, payload: SessionGenerateRequest
) -> GenerateResponse:
    target, files, _revision = manager.generate_session_code(session_id, payload.target)
    return GenerateResponse(target=target, files=files)  # type: ignore[arg-type]


@router.post("/{session_id}/review/request", response_model=SessionView)
def request_review(session_id: str, payload: ReviewRequest) -> SessionView:
    return manager.request_review(session_id, message=payload.message, actor="agent")


@router.post("/{session_id}/review/approve", response_model=SessionView)
def approve_review(session_id: str, payload: ReviewDecision) -> SessionView:
    return manager.approve_session(session_id, comment=payload.comment, actor="user")


@router.post("/{session_id}/review/reject", response_model=SessionView)
def reject_review(session_id: str, payload: ReviewDecision) -> SessionView:
    return manager.reject_session(session_id, comment=payload.comment, actor="user")


@router.get("/{session_id}/review/wait", response_model=SessionView)
async def wait_for_review(
    session_id: str,
    timeout: float = Query(default=30.0, ge=0, le=120),
) -> SessionView:
    return await manager.wait_for_review(session_id, timeout_seconds=timeout)
