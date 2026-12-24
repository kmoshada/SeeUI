"""Shared live design sessions used by the browser editor and MCP tools."""

from __future__ import annotations

import asyncio
import copy
import itertools
import json
import logging
import secrets
import threading
import time
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.constants import (
    DEFAULT_CANVAS_HEIGHT,
    DEFAULT_CANVAS_WIDTH,
    validate_canvas_size,
)
from app.env import default_data_dir, public_app_url
from app.generators.registry import GENERATORS
from app.models import (
    Component,
    SessionOperation,
    SessionState,
    SessionSummary,
    SessionView,
    Target,
)
from app.widgets import (
    TARGET_IDS,
    WIDGET_SPECS,
    normalize_component,
    normalize_with_defaults,
    widget_defaults,
)

logger = logging.getLogger(__name__)

_UNSET = object()


class SessionError(Exception):
    """Domain error mapped to an HTTP status or MCP tool failure."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def utcnow() -> datetime:
    return datetime.now(UTC)


def _public_app_url() -> str:
    return public_app_url()


def _default_data_dir() -> Path | None:
    return default_data_dir()


def validate_target(target: str) -> Target:
    if target not in TARGET_IDS:
        raise SessionError(
            f"Unknown target {target!r}. Choose one of: {', '.join(TARGET_IDS)}", 422
        )
    return target  # type: ignore[return-value]


def validate_widget_type(widget_type: str) -> str:
    if widget_type not in WIDGET_SPECS:
        raise SessionError(
            f"Unknown widget type {widget_type!r}. Choose one of: "
            f"{', '.join(WIDGET_SPECS)}",
            422,
        )
    return widget_type


class SessionManager:
    """Thread-safe session store with JSON persistence and live broadcast."""

    def __init__(self, data_dir: Path | None | object = _UNSET):
        if data_dir is _UNSET:
            self.data_dir = _default_data_dir()
        else:
            self.data_dir = data_dir if isinstance(data_dir, Path) else None
        self._sessions: dict[str, SessionState] = {}
        self._subscribers: dict[
            str, dict[int, tuple[asyncio.AbstractEventLoop, asyncio.Queue]]
        ] = {}
        self._sub_ids = itertools.count(1)
        self._lock = threading.RLock()
        self._active_session_id: str | None = None
        self._active_opened_at: datetime | None = None
        self._load()

    # ------------------------------------------------------------------ storage

    @property
    def sessions_dir(self) -> Path | None:
        if self.data_dir is None:
            return None
        return self.data_dir / "sessions"

    def _load(self) -> None:
        directory = self.sessions_dir
        if directory is None or not directory.exists():
            return
        for path in sorted(directory.glob("*.json")):
            try:
                state = SessionState.model_validate_json(path.read_text(encoding="utf-8"))
            except Exception as exc:  # pragma: no cover - defensive against bad files
                logger.warning("Skipping unreadable session file %s: %s", path, exc)
                continue
            self._sessions[state.id] = state

    def _save(self, state: SessionState) -> None:
        directory = self.sessions_dir
        if directory is None:
            return
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{state.id}.json"
        tmp_path = directory / f".{state.id}.json.tmp"
        tmp_path.write_text(state.model_dump_json(indent=2), encoding="utf-8")
        tmp_path.replace(path)

    def _delete_file(self, session_id: str) -> None:
        directory = self.sessions_dir
        if directory is None:
            return
        path = directory / f"{session_id}.json"
        try:
            path.unlink()
        except FileNotFoundError:
            pass

    def reset(self) -> None:
        """Clear in-memory state and persisted files (used by tests)."""
        with self._lock:
            self._sessions.clear()
            self._subscribers.clear()
            self._active_session_id = None
            self._active_opened_at = None
            directory = self.sessions_dir
            if directory is not None and directory.exists():
                for path in directory.glob("*.json"):
                    try:
                        path.unlink()
                    except FileNotFoundError:
                        pass

    # ------------------------------------------------------------------ views

    def _live_url(self, session_id: str) -> str:
        return f"{_public_app_url()}/?session={session_id}"

    def _view(self, state: SessionState) -> SessionView:
        return SessionView(**state.model_dump(), live_url=self._live_url(state.id))

    def _summary(self, state: SessionState, *, active: bool = False) -> SessionSummary:
        return SessionSummary(
            id=state.id,
            name=state.name,
            target=state.target,
            canvas_width=state.canvas_width,
            canvas_height=state.canvas_height,
            revision=state.revision,
            status=state.status,
            component_count=len(state.components),
            updated_at=state.updated_at,
            live_url=self._live_url(state.id),
            viewers=self.viewer_count(state.id),
            active=active,
        )

    @staticmethod
    def _session_payload(view: SessionView) -> dict[str, Any]:
        return view.model_dump(mode="json")

    def _require(self, session_id: str) -> SessionState:
        state = self._sessions.get(session_id)
        if state is None:
            raise SessionError("Session not found", 404)
        return state

    # ------------------------------------------------------------------ broadcast

    def subscribe(self, session_id: str) -> tuple[int, asyncio.Queue]:
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue = asyncio.Queue()
        with self._lock:
            self._require(session_id)
            sub_id = next(self._sub_ids)
            self._subscribers.setdefault(session_id, {})[sub_id] = (loop, queue)
        return sub_id, queue

    def unsubscribe(self, session_id: str, sub_id: int) -> None:
        with self._lock:
            subs = self._subscribers.get(session_id)
            if subs is not None:
                subs.pop(sub_id, None)
                if not subs:
                    self._subscribers.pop(session_id, None)

    def viewer_count(self, session_id: str) -> int:
        with self._lock:
            return len(self._subscribers.get(session_id, {}))

    def _dispatch(self, session_id: str, message: dict[str, Any]) -> None:
        with self._lock:
            subscribers = list(self._subscribers.get(session_id, {}).values())
        for loop, queue in subscribers:
            try:
                if loop.is_closed():
                    continue
                loop.call_soon_threadsafe(queue.put_nowait, message)
            except RuntimeError:
                continue

    def broadcast_presence(self, session_id: str) -> None:
        self._dispatch(
            session_id,
            {
                "type": "presence",
                "session_id": session_id,
                "viewers": self.viewer_count(session_id),
            },
        )

    def _broadcast_session(
        self,
        view: SessionView,
        *,
        event: str,
        actor: str,
        client_id: str | None = None,
    ) -> None:
        self._dispatch(
            view.id,
            {
                "type": "session",
                "event": event,
                "actor": actor,
                "client_id": client_id,
                "session": self._session_payload(view),
            },
        )

    # ------------------------------------------------------------------ CRUD

    def create_session(
        self,
        *,
        name: str | None = None,
        target: str = "react",
        canvas_width: float = DEFAULT_CANVAS_WIDTH,
        canvas_height: float = DEFAULT_CANVAS_HEIGHT,
        components: Iterable[Component] | None = None,
        session_id: str | None = None,
    ) -> SessionView:
        final_target = validate_target(target)
        try:
            final_width, final_height = validate_canvas_size(canvas_width, canvas_height)
        except ValueError as exc:
            raise SessionError(str(exc), 422) from exc
        now = utcnow()
        with self._lock:
            sid = session_id or secrets.token_urlsafe(12)
            if not sid:
                raise SessionError("Session id cannot be empty", 422)
            if sid in self._sessions:
                raise SessionError(f"Session id {sid!r} already exists", 409)
            normalized: list[Component] = []
            seen: set[str] = set()
            for component in components or []:
                comp = normalize_with_defaults(
                    component,
                    canvas_width=final_width,
                    canvas_height=final_height,
                )
                if comp.id in seen:
                    raise SessionError(f"Duplicate component id {comp.id!r}", 422)
                seen.add(comp.id)
                normalized.append(comp)
            cleaned_name = (name or "").strip() or "Untitled design"
            state = SessionState(
                id=sid,
                name=cleaned_name,
                target=final_target,
                canvas_width=final_width,
                canvas_height=final_height,
                components=normalized,
                revision=1,
                status="draft",
                created_at=now,
                updated_at=now,
            )
            self._sessions[sid] = state
            self._save(state)
            return self._view(state)

    def _active_session_id_locked(self, *, fallback_latest: bool) -> str | None:
        if not self._sessions:
            return None
        viewed = [
            state
            for state in self._sessions.values()
            if self._subscribers.get(state.id)
        ]
        if viewed:
            viewed.sort(key=lambda state: state.updated_at, reverse=True)
            return viewed[0].id
        if self._active_session_id in self._sessions:
            return self._active_session_id
        if not fallback_latest:
            return None
        latest = max(self._sessions.values(), key=lambda state: state.updated_at)
        return latest.id

    def resolve_active_session_id(self) -> str | None:
        """Return the session an agent should edit by default."""
        with self._lock:
            return self._active_session_id_locked(fallback_latest=True)

    def mark_active_session(self, session_id: str) -> None:
        """Mark a session as the active target for future MCP calls."""
        with self._lock:
            self._require(session_id)
            self._active_session_id = session_id
            self._active_opened_at = utcnow()

    def active_session_info(self) -> dict[str, Any] | None:
        """Describe the live session the browser should attach to, if any."""
        with self._lock:
            session_id = self._active_session_id_locked(fallback_latest=False)
            if session_id is None:
                return None
            state = self._sessions[session_id]
            opened_at = (
                self._active_opened_at
                if self._active_session_id == session_id and self._active_opened_at
                else state.updated_at
            )
            return {
                "session_id": session_id,
                "name": state.name,
                "revision": state.revision,
                "status": state.status,
                "live_url": self._live_url(session_id),
                "opened_at": opened_at.isoformat(),
                "updated_at": state.updated_at.isoformat(),
                "viewers": len(self._subscribers.get(session_id, {})),
            }

    def list_sessions(self) -> list[SessionSummary]:
        with self._lock:
            active_id = self._active_session_id_locked(fallback_latest=True)
            states = sorted(
                self._sessions.values(), key=lambda state: state.updated_at, reverse=True
            )
            return [
                self._summary(state, active=state.id == active_id)
                for state in states
            ]

    def get_session(self, session_id: str) -> SessionView:
        with self._lock:
            return self._view(self._require(session_id))

    def get_session_state(self, session_id: str) -> SessionState:
        with self._lock:
            return self._require(session_id).model_copy(deep=True)

    def delete_session(self, session_id: str) -> None:
        with self._lock:
            if session_id not in self._sessions:
                raise SessionError("Session not found", 404)
            del self._sessions[session_id]
            self._delete_file(session_id)
            if self._active_session_id == session_id:
                self._active_session_id = None
                self._active_opened_at = None
            subscribers = self._subscribers.pop(session_id, {})
        for loop, queue in subscribers.values():
            try:
                if loop.is_closed():
                    continue
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "closed", "session_id": session_id},
                )
            except RuntimeError:
                continue

    # ------------------------------------------------------------------ operations

    def _invalidate_for_design_change(self, state: SessionState) -> None:
        if state.status == "approved":
            state.status = "draft"
            state.approved_revision = None
            state.approved_files = None
            state.review_message = ""
            state.review_comment = ""
            state.review_requested_at = None
            state.review_decided_at = None
        elif state.status == "rejected":
            state.status = "draft"
            state.review_message = ""
            state.review_comment = ""
            state.review_requested_at = None
            state.review_decided_at = None
        # Note: edits while pending_review keep the review pending so the user
        # can adjust the live design and approve the latest revision.

    @staticmethod
    def _apply_update(state: SessionState, operation: Any) -> bool:
        index = next(
            (i for i, component in enumerate(state.components) if component.id == operation.id),
            None,
        )
        if index is None:
            raise SessionError(f"Widget not found: {operation.id}", 404)
        component = state.components[index]
        updates: dict[str, Any] = {}
        for field in ("x", "y", "width", "height"):
            value = getattr(operation, field)
            if value is not None:
                updates[field] = value
        if operation.props is not None:
            if operation.replace_props:
                updates["props"] = copy.deepcopy(operation.props)
            else:
                updates["props"] = {**component.props, **copy.deepcopy(operation.props)}
        if not updates:
            return False
        updated = normalize_component(
            component.model_copy(update=updates),
            canvas_width=state.canvas_width,
            canvas_height=state.canvas_height,
        )
        if updated == component:
            return False
        state.components[index] = updated
        return True

    def _apply_operation(self, state: SessionState, operation: SessionOperation) -> bool:
        """Apply one operation in place. Returns True if the design changed."""
        op = operation.op

        if op == "add":
            component = operation.component
            if any(existing.id == component.id for existing in state.components):
                raise SessionError(f"Component id {component.id!r} already exists", 409)
            state.components.append(
                normalize_with_defaults(
                    component,
                    canvas_width=state.canvas_width,
                    canvas_height=state.canvas_height,
                )
            )
            return True

        if op == "update":
            return self._apply_update(state, operation)

        if op == "delete":
            index = next(
                (i for i, c in enumerate(state.components) if c.id == operation.id), None
            )
            if index is None:
                raise SessionError(f"Widget not found: {operation.id}", 404)
            state.components.pop(index)
            return True

        if op == "duplicate":
            index = next(
                (i for i, c in enumerate(state.components) if c.id == operation.id), None
            )
            if index is None:
                raise SessionError(f"Widget not found: {operation.id}", 404)
            original = state.components[index]
            existing_ids = {component.id for component in state.components}
            if operation.new_id:
                if operation.new_id in existing_ids:
                    raise SessionError(
                        f"Component id {operation.new_id!r} already exists", 409
                    )
                new_id = operation.new_id
            else:
                new_id = secrets.token_urlsafe(6)
                while new_id in existing_ids:
                    new_id = secrets.token_urlsafe(6)
            copy_component = normalize_component(
                original.model_copy(
                    update={
                        "id": new_id,
                        "x": original.x + 20,
                        "y": original.y + 20,
                        "props": copy.deepcopy(original.props),
                    }
                ),
                canvas_width=state.canvas_width,
                canvas_height=state.canvas_height,
            )
            state.components.insert(index + 1, copy_component)
            return True

        if op == "reorder":
            index = next(
                (i for i, c in enumerate(state.components) if c.id == operation.id), None
            )
            if index is None:
                raise SessionError(f"Widget not found: {operation.id}", 404)
            target_index = index + (1 if operation.direction == "forward" else -1)
            if target_index < 0 or target_index >= len(state.components):
                return False
            components = list(state.components)
            moved = components.pop(index)
            components.insert(target_index, moved)
            state.components = components
            return True

        if op == "replace_all":
            normalized: list[Component] = []
            seen: set[str] = set()
            for component in operation.components:
                comp = normalize_with_defaults(
                    component,
                    canvas_width=state.canvas_width,
                    canvas_height=state.canvas_height,
                )
                if comp.id in seen:
                    raise SessionError(f"Duplicate component id {comp.id!r}", 422)
                seen.add(comp.id)
                normalized.append(comp)
            if normalized == state.components:
                return False
            state.components = normalized
            return True

        if op == "clear":
            if not state.components:
                return False
            state.components = []
            return True

        if op == "set_target":
            target = validate_target(operation.target)
            if state.target == target:
                return False
            state.target = target
            return True

        if op == "set_canvas":
            if operation.width is None and operation.height is None:
                raise SessionError("Canvas width and/or height is required", 422)
            width = state.canvas_width if operation.width is None else operation.width
            height = state.canvas_height if operation.height is None else operation.height
            try:
                final_width, final_height = validate_canvas_size(width, height)
            except ValueError as exc:
                raise SessionError(str(exc), 422) from exc
            if (
                final_width == state.canvas_width
                and final_height == state.canvas_height
            ):
                return False
            state.canvas_width = final_width
            state.canvas_height = final_height
            state.components = [
                normalize_component(
                    component,
                    canvas_width=final_width,
                    canvas_height=final_height,
                )
                for component in state.components
            ]
            return True

        raise SessionError(f"Unsupported operation: {op}", 422)

    def apply_operations(
        self,
        session_id: str,
        operations: Iterable[SessionOperation],
        *,
        actor: str = "user",
        client_id: str | None = None,
    ) -> SessionView:
        ops = list(operations)
        if not ops:
            raise SessionError("At least one operation is required", 422)
        with self._lock:
            current = self._require(session_id)
            state = current.model_copy(deep=True)
            design_changed = False
            changed = False

            for operation in ops:
                if operation.op == "set_name":
                    new_name = operation.name.strip()
                    if not new_name:
                        raise SessionError("Session name cannot be empty", 422)
                    if new_name != state.name:
                        state.name = new_name
                        changed = True
                    continue
                if self._apply_operation(state, operation):
                    changed = True
                    if operation.op != "set_name":
                        design_changed = True

            if not changed:
                return self._view(current)

            if design_changed:
                self._invalidate_for_design_change(state)
            state.revision += 1
            state.updated_at = utcnow()
            self._sessions[session_id] = state
            self._save(state)
            view = self._view(state)
            self._broadcast_session(
                view, event="operation", actor=actor, client_id=client_id
            )
            return view

    # ------------------------------------------------------------------ review workflow

    def request_review(
        self,
        session_id: str,
        *,
        message: str = "",
        actor: str = "agent",
    ) -> SessionView:
        with self._lock:
            current = self._require(session_id)
            state = current.model_copy(deep=True)
            now = utcnow()
            state.status = "pending_review"
            state.review_message = (message or "").strip()
            state.review_comment = ""
            state.review_requested_at = now
            state.review_decided_at = None
            state.approved_revision = None
            state.approved_files = None
            state.revision += 1
            state.updated_at = now
            self._sessions[session_id] = state
            self._save(state)
            view = self._view(state)
            self._broadcast_session(view, event="review", actor=actor)
            return view

    def approve_session(
        self,
        session_id: str,
        *,
        comment: str = "",
        actor: str = "user",
    ) -> SessionView:
        with self._lock:
            current = self._require(session_id)
            if current.status != "pending_review":
                raise SessionError("Session is not awaiting review", 409)
            try:
                files = GENERATORS[current.target](
                    current.components,
                    canvas_width=current.canvas_width,
                    canvas_height=current.canvas_height,
                )
            except Exception as exc:  # pragma: no cover - defensive
                raise SessionError(f"Code generation failed: {exc}", 500) from exc
            state = current.model_copy(deep=True)
            now = utcnow()
            state.status = "approved"
            state.review_comment = (comment or "").strip()
            state.review_decided_at = now
            state.revision += 1
            state.approved_revision = state.revision
            state.approved_files = files
            state.updated_at = now
            self._sessions[session_id] = state
            self._save(state)
            view = self._view(state)
            self._broadcast_session(view, event="review", actor=actor)
            return view

    def reject_session(
        self,
        session_id: str,
        *,
        comment: str = "",
        actor: str = "user",
    ) -> SessionView:
        with self._lock:
            current = self._require(session_id)
            if current.status != "pending_review":
                raise SessionError("Session is not awaiting review", 409)
            state = current.model_copy(deep=True)
            now = utcnow()
            state.status = "rejected"
            state.review_comment = (comment or "").strip()
            state.review_decided_at = now
            state.approved_revision = None
            state.approved_files = None
            state.revision += 1
            state.updated_at = now
            self._sessions[session_id] = state
            self._save(state)
            view = self._view(state)
            self._broadcast_session(view, event="review", actor=actor)
            return view

    async def wait_for_review(
        self,
        session_id: str,
        *,
        timeout_seconds: float = 30.0,
        poll_interval: float = 0.2,
    ) -> SessionView:
        view = self.get_session(session_id)  # fail fast if missing
        if view.status == "draft":
            raise SessionError(
                "Session is not awaiting review. Call request_review first.", 409
            )
        if view.status == "rejected":
            raise SessionError(
                "The previous review was rejected. Address the feedback and call "
                "request_review again.",
                409,
            )
        if view.status == "approved":
            return view
        deadline = time.monotonic() + max(timeout_seconds, 0.0)
        while view.status == "pending_review":
            if time.monotonic() >= deadline:
                return view
            await asyncio.sleep(poll_interval)
            view = self.get_session(session_id)
        return view

    async def wait_for_viewer(
        self,
        session_id: str,
        *,
        timeout_seconds: float = 30.0,
        poll_interval: float = 0.2,
    ) -> int:
        """Wait until at least one browser viewer is connected; return viewer count."""
        self.get_session(session_id)  # fail fast if missing
        deadline = time.monotonic() + max(timeout_seconds, 0.0)
        while True:
            viewers = self.viewer_count(session_id)
            if viewers > 0 or time.monotonic() >= deadline:
                return viewers
            await asyncio.sleep(poll_interval)

    def get_approved_code(self, session_id: str) -> dict[str, Any]:
        view = self.get_session(session_id)
        if view.status != "approved" or not view.approved_files:
            raise SessionError(
                "Design has not been approved. Request review, then wait for the user "
                "to approve the live design before writing code.",
                409,
            )
        return {
            "session_id": view.id,
            "target": view.target,
            "revision": view.revision,
            "files": view.approved_files,
            "live_url": view.live_url,
        }

    def generate_session_code(
        self, session_id: str, target: str | None = None
    ) -> tuple[str, dict[str, str], int]:
        view = self.get_session(session_id)
        final_target = validate_target(target) if target else view.target
        files = GENERATORS[final_target](
            view.components,
            canvas_width=view.canvas_width,
            canvas_height=view.canvas_height,
        )
        return final_target, files, view.revision


def _json_default(value: Any) -> Any:  # pragma: no cover - helper for debugging
    if isinstance(value, datetime):
        return value.isoformat()
    return json.JSONEncoder.default(json.JSONEncoder(), value)


# Default manager used by the API and MCP server.
manager = SessionManager()
__all__ = [
    "SessionError",
    "SessionManager",
    "manager",
    "utcnow",
    "validate_target",
    "validate_widget_type",
    "widget_defaults",
]
