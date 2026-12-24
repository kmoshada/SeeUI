"""Self-hosted MCP server (Streamable HTTP at /mcp) for live UI design."""

from __future__ import annotations

import os
import sys
import threading
import webbrowser
from collections.abc import Callable
from functools import wraps
from typing import Any

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

from app.constants import (
    DEFAULT_CANVAS_HEIGHT,
    DEFAULT_CANVAS_WIDTH,
    validate_canvas_size,
)
from app.env import get_env
from app.models import (
    AddOperation,
    ClearOperation,
    Component,
    DeleteOperation,
    ReplaceAllOperation,
    SetCanvasOperation,
    SetNameOperation,
    SetTargetOperation,
    UpdateOperation,
)
from app.sessions import (
    SessionError,
    manager,
    validate_target,
    validate_widget_type,
)
from app.templates import get_template, get_template_catalog
from app.widgets import WIDGET_TYPES, build_component, get_widget_catalog

MCP_INSTRUCTIONS = (
    "You are connected to a self-hosted SeeUI live design canvas. "
    "The user can watch the design being built live in their browser. Typical workflow:\n"
    "1. ALWAYS call open_ui_session first, including for follow-up requests. If a live "
    "session already exists it is reused by default, returning the same session_id and "
    "live_url, so the user keeps watching the same tab. Share live_url in your reply as a "
    "fallback; the browser tab is also opened/attached automatically when possible. Pass "
    "new_session=True ONLY when the user asks for a brand-new, unrelated design. Keep using "
    "the returned session_id for every later tool call.\n"
    "2. Optionally call wait_for_viewer(session_id) to wait until the user's browser is "
    "connected before making edits.\n"
    "3. Build and refine the UI with add_widget / add_widgets / update_widget / "
    "delete_widget / set_target / set_canvas. Use list_widgets to inspect valid widget types, "
    "defaults, and property names. The canvas defaults to 390x844 but can be any size "
    "from 100 to 10000 px using set_canvas(session_id, width, height); geometry uses a "
    "top-left origin and is clamped to the current canvas.\n"
    "   Optionally call list_templates and apply_template to start from a preset screen.\n"
    "4. When ready, call request_review(message) and then wait_for_review. "
    "The user can keep editing live before approving or requesting changes with a comment.\n"
    "5. If the review is rejected, apply the feedback in the SAME session and request review "
    "again. If approved, call get_approved_code and write the returned files into the user's "
    "codebase. Never treat code as final before the session status is approved at the current "
    "revision."
)


def _auto_open_enabled() -> bool:
    raw = (get_env("AUTO_OPEN", "1") or "1").strip().lower()
    return raw not in {"0", "false", "no", "off"}


def _can_open_browser() -> bool:
    if not _auto_open_enabled():
        return False
    if sys.platform.startswith("linux"):
        return bool(os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"))
    return True


def _launch_browser(url: str) -> None:
    try:
        webbrowser.open(url, new=2)
    except Exception:  # pragma: no cover - defensive against desktop launch errors
        pass


def _open_browser(url: str) -> bool:
    """Open a live session URL in the user's default browser when available."""
    if not _can_open_browser():
        return False
    try:
        threading.Thread(
            target=_launch_browser, args=(url,), daemon=True
        ).start()
    except Exception:  # pragma: no cover - defensive against thread errors
        return False
    return True


def _tool_errors(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        try:
            return fn(*args, **kwargs)
        except (SessionError, ValueError) as exc:
            raise ToolError(str(exc)) from exc

    return wrapper


def _tool_errors_async(fn: Callable) -> Callable:
    @wraps(fn)
    async def wrapper(*args: Any, **kwargs: Any) -> Any:
        try:
            return await fn(*args, **kwargs)
        except (SessionError, ValueError) as exc:
            raise ToolError(str(exc)) from exc

    return wrapper


def _session_result(view: Any, **extra: Any) -> dict[str, Any]:
    payload = view.model_dump(mode="json")
    payload.update(extra)
    payload["viewers"] = manager.viewer_count(view.id)
    return payload


def _opened_session_result(
    view: Any,
    *,
    existing: bool,
    reused: bool,
    guidance: str,
) -> dict[str, Any]:
    viewers = manager.viewer_count(view.id)
    browser_opened = False
    if viewers == 0:
        try:
            browser_opened = _open_browser(view.live_url)
        except Exception:  # pragma: no cover - defensive
            browser_opened = False
    manager.mark_active_session(view.id)
    return _session_result(
        view,
        opened=True,
        existing=existing,
        reused=reused,
        browser_opened=browser_opened,
        guidance=guidance,
    )


def _find_component(view: Any, component_id: str) -> Component | None:
    return next((c for c in view.components if c.id == component_id), None)


def _build_components(view: Any, specs: list[dict[str, Any]]) -> list[Component]:
    if not isinstance(specs, list) or not specs:
        raise SessionError("widgets must be a non-empty list of widget specs", 422)
    existing_ids = {component.id for component in view.components}
    count = len(view.components)
    built: list[Component] = []
    for index, spec in enumerate(specs):
        if not isinstance(spec, dict):
            raise SessionError(f"widgets[{index}] must be an object", 422)
        widget_type = spec.get("type") or spec.get("widget_type")
        if not widget_type:
            raise SessionError(f"widgets[{index}] is missing 'type'", 422)
        validate_widget_type(str(widget_type))
        component_id = spec.get("id") or spec.get("component_id")
        if component_id and component_id in existing_ids:
            raise SessionError(f"Component id {component_id!r} already exists", 409)
        props = spec.get("props") or {}
        if not isinstance(props, dict):
            raise SessionError(f"widgets[{index}].props must be an object", 422)
        component = build_component(
            str(widget_type),
            x=spec.get("x"),
            y=spec.get("y"),
            width=spec.get("width"),
            height=spec.get("height"),
            props=props,
            component_id=str(component_id) if component_id else None,
            existing_ids=existing_ids,
            existing_count=count,
            canvas_width=view.canvas_width,
            canvas_height=view.canvas_height,
        )
        built.append(component)
        existing_ids.add(component.id)
        count += 1
    return built


def build_mcp_server() -> MCPServer:
    mcp = MCPServer(
        name="seeui",
        title="SeeUI Live Design",
        version="0.5.0",
        instructions=MCP_INSTRUCTIONS,
    )

    @mcp.tool()
    @_tool_errors
    def list_widgets() -> dict[str, Any]:
        """List widget types, defaults, editable fields, targets, icons, and canvas limits."""
        return get_widget_catalog()

    @mcp.tool()
    @_tool_errors
    def list_templates() -> dict[str, Any]:
        """List starter UI templates (id, name, description, canvas size, widget count)."""
        return {"templates": get_template_catalog()}

    @mcp.tool()
    @_tool_errors
    def apply_template(
        session_id: str,
        template_id: str,
        rename: bool = True,
    ) -> dict[str, Any]:
        """Replace a live session's canvas with a starter template.

        Template ids come from list_templates (for example login, dashboard, profile).
        The canvas is resized to the template size and all existing widgets are replaced.
        When rename is true the session is renamed to the template name.
        """
        try:
            template = get_template(template_id)
        except ValueError as exc:
            raise SessionError(str(exc), 404) from exc
        operations: list[Any] = [
            SetCanvasOperation(
                width=template["canvas_width"],
                height=template["canvas_height"],
            ),
            ReplaceAllOperation(components=template["components"]),
        ]
        if rename:
            operations.append(SetNameOperation(name=template["name"]))
        updated = manager.apply_operations(session_id, operations, actor="agent")
        return _session_result(
            updated,
            template_id=template_id,
            component_count=len(updated.components),
            guidance=(
                "Template applied. Edit with update_widget/add_widget/delete_widget, "
                "then request_review and wait_for_review."
            ),
        )

    @mcp.tool()
    @_tool_errors
    def open_ui_session(
        session_id: str | None = None,
        name: str | None = None,
        target: str = "react",
        canvas_width: float | None = None,
        canvas_height: float | None = None,
        widgets: list[dict[str, Any]] | None = None,
        new_session: bool = False,
    ) -> dict[str, Any]:
        """Open or reuse the live UI design session (call this first, even on follow-ups).

        If `session_id` is provided, that exact session is reopened. Otherwise, unless
        `new_session=True`, the current active session is reused so follow-up edits stay
        in the same browser tab and live_url. Pass `new_session=True` only for a brand-new
        design. The user's browser is opened/attached automatically when possible; also
        share the returned live_url as a fallback.

        Returns the session id, live_url, revision, target, canvas size, components,
        status, viewers, and whether the browser was opened. `canvas_width` and
        `canvas_height` default to 390x844 and accept any size from 100 to 10000 px.
        Optional initial `widgets` (only when creating a new session) are objects like
        {"type": "Button", "x": 24, "y": 40, "width": 140, "height": 48,
         "props": {"label": "Save"}}.
        """
        if session_id:
            view = manager.get_session(session_id)
            return _opened_session_result(
                view,
                existing=True,
                reused=True,
                guidance=(
                    "Reopened the existing live session. Keep using this same session_id "
                    "for every edit. Share live_url if the user does not see the canvas."
                ),
            )
        if not new_session:
            validate_target(target)
            try:
                validate_canvas_size(
                    DEFAULT_CANVAS_WIDTH if canvas_width is None else canvas_width,
                    DEFAULT_CANVAS_HEIGHT if canvas_height is None else canvas_height,
                )
            except ValueError as exc:
                raise SessionError(str(exc), 422) from exc
            active_id = manager.resolve_active_session_id()
            if active_id is not None:
                if widgets:
                    raise SessionError(
                        "An active live session already exists. Use add_widgets with its "
                        "session_id, or pass new_session=True to start a separate design.",
                        409,
                    )
                view = manager.get_session(active_id)
                return _opened_session_result(
                    view,
                    existing=True,
                    reused=True,
                    guidance=(
                        "Reusing the active live session so the user keeps watching the same "
                        "tab. Use this session_id for every follow-up edit. Only pass "
                        "new_session=True for a brand-new design."
                    ),
                )
        validate_target(target)
        view = manager.create_session(
            name=name,
            target=target,
            canvas_width=(
                DEFAULT_CANVAS_WIDTH if canvas_width is None else canvas_width
            ),
            canvas_height=(
                DEFAULT_CANVAS_HEIGHT if canvas_height is None else canvas_height
            ),
        )
        if widgets:
            try:
                components = _build_components(view, widgets)
                view = manager.apply_operations(
                    view.id,
                    [AddOperation(component=component) for component in components],
                    actor="agent",
                )
            except Exception:
                manager.delete_session(view.id)
                raise
        return _opened_session_result(
            view,
            existing=False,
            reused=False,
            guidance=(
                "New live session created and the user's browser was opened/attached when "
                "possible. Share live_url as fallback, then build the UI in this session. "
                "Use this same session_id for all follow-up changes; pass new_session=True "
                "only for a brand-new design."
            ),
        )

    @mcp.tool()
    @_tool_errors_async
    async def wait_for_viewer(
        session_id: str,
        timeout_seconds: float = 30.0,
    ) -> dict[str, Any]:
        """Wait until the user's browser is connected to the live session.

        Use after open_ui_session and before building so the user can watch edits live.
        Polls until at least one viewer connects or timeout_seconds (0-120, default 30)
        elapses. Returns viewers, ready (true when connected), timed_out, and live_url.
        """
        bounded_timeout = min(max(float(timeout_seconds), 0.0), 120.0)
        viewers = await manager.wait_for_viewer(
            session_id, timeout_seconds=bounded_timeout
        )
        view = manager.get_session(session_id)
        ready = viewers > 0
        return {
            "session_id": view.id,
            "viewers": viewers,
            "ready": ready,
            "timed_out": not ready,
            "live_url": view.live_url,
            "revision": view.revision,
            "guidance": (
                "Viewer connected. Build or update widgets in this same session."
                if ready
                else "No browser viewer yet. Share live_url with the user and continue; "
                "edits still appear as soon as they open it."
            ),
        }

    @mcp.tool()
    @_tool_errors
    def list_sessions() -> dict[str, Any]:
        """List active live design sessions with ids, names, targets, statuses, and live URLs."""
        return {
            "sessions": [summary.model_dump(mode="json") for summary in manager.list_sessions()]
        }

    @mcp.tool()
    @_tool_errors
    def get_session(session_id: str) -> dict[str, Any]:
        """Get a live session's canvas size, components, target, revision, status, and URL."""
        return _session_result(manager.get_session(session_id))

    @mcp.tool()
    @_tool_errors
    def add_widget(
        session_id: str,
        widget_type: str,
        x: float | None = None,
        y: float | None = None,
        width: float | None = None,
        height: float | None = None,
        props: dict[str, Any] | None = None,
        widget_id: str | None = None,
    ) -> dict[str, Any]:
        """Add one widget to a live session. Missing geometry/props use widget defaults.

        Coordinates are top-left based on the session canvas (default 390x844; use set_canvas
        to change it). `props` merges over widget defaults. Use list_widgets to see available
        widget_type values and property names.
        """
        validate_widget_type(widget_type)
        view = manager.get_session(session_id)
        existing_ids = {component.id for component in view.components}
        if widget_id and widget_id in existing_ids:
            raise SessionError(f"Component id {widget_id!r} already exists", 409)
        if props is not None and not isinstance(props, dict):
            raise SessionError("props must be an object", 422)
        component = build_component(
            widget_type,
            x=x,
            y=y,
            width=width,
            height=height,
            props=props,
            component_id=widget_id,
            existing_ids=existing_ids,
            existing_count=len(view.components),
            canvas_width=view.canvas_width,
            canvas_height=view.canvas_height,
        )
        updated = manager.apply_operations(
            session_id, [AddOperation(component=component)], actor="agent"
        )
        created = _find_component(updated, component.id) or component
        return {
            "session_id": updated.id,
            "revision": updated.revision,
            "component": created.model_dump(mode="json"),
            "component_count": len(updated.components),
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def add_widgets(session_id: str, widgets: list[dict[str, Any]]) -> dict[str, Any]:
        """Add multiple widgets in one call.

        Each item: {"type": ..., "x": ..., "y": ..., "width": ...,
        "height": ..., "props": {...}}.
        """
        view = manager.get_session(session_id)
        components = _build_components(view, widgets)
        updated = manager.apply_operations(
            session_id,
            [AddOperation(component=component) for component in components],
            actor="agent",
        )
        ids = {component.id for component in components}
        added = [
            component.model_dump(mode="json")
            for component in updated.components
            if component.id in ids
        ]
        return {
            "session_id": updated.id,
            "revision": updated.revision,
            "components": added,
            "component_count": len(updated.components),
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def update_widget(
        session_id: str,
        widget_id: str,
        x: float | None = None,
        y: float | None = None,
        width: float | None = None,
        height: float | None = None,
        props: dict[str, Any] | None = None,
        replace_props: bool = False,
    ) -> dict[str, Any]:
        """Update a widget's geometry and/or props. Props merge unless replace_props is true."""
        if props is not None and not isinstance(props, dict):
            raise SessionError("props must be an object", 422)
        operation = UpdateOperation(
            id=widget_id,
            x=x,
            y=y,
            width=width,
            height=height,
            props=props,
            replace_props=replace_props,
        )
        updated = manager.apply_operations(session_id, [operation], actor="agent")
        component = _find_component(updated, widget_id)
        return {
            "session_id": updated.id,
            "revision": updated.revision,
            "component": component.model_dump(mode="json") if component else None,
            "component_count": len(updated.components),
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def delete_widget(session_id: str, widget_id: str) -> dict[str, Any]:
        """Delete a widget from the live session by its component id."""
        updated = manager.apply_operations(
            session_id, [DeleteOperation(id=widget_id)], actor="agent"
        )
        return {
            "session_id": updated.id,
            "deleted": widget_id,
            "revision": updated.revision,
            "component_count": len(updated.components),
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def clear_canvas(session_id: str) -> dict[str, Any]:
        """Remove all widgets from the live session."""
        updated = manager.apply_operations(session_id, [ClearOperation()], actor="agent")
        return {
            "session_id": updated.id,
            "revision": updated.revision,
            "component_count": len(updated.components),
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def set_target(session_id: str, target: str) -> dict[str, Any]:
        """Set the code generation target: kivy, react, flutter, or flet."""
        validate_target(target)
        updated = manager.apply_operations(
            session_id, [SetTargetOperation(target=target)], actor="agent"  # type: ignore[arg-type]
        )
        return {
            "session_id": updated.id,
            "revision": updated.revision,
            "target": updated.target,
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def set_canvas(
        session_id: str,
        width: float | None = None,
        height: float | None = None,
    ) -> dict[str, Any]:
        """Resize the live design canvas to any width/height between 100 and 10000 px.

        Provide width, height, or both; omitted dimensions keep their current value.
        Existing widgets are clamped to fit the new canvas. Generated code uses the new size.
        """
        if width is None and height is None:
            raise SessionError("width and/or height is required", 422)
        current = manager.get_session(session_id)
        try:
            validate_canvas_size(
                current.canvas_width if width is None else width,
                current.canvas_height if height is None else height,
            )
        except ValueError as exc:
            raise SessionError(str(exc), 422) from exc
        updated = manager.apply_operations(
            session_id,
            [SetCanvasOperation(width=width, height=height)],
            actor="agent",
        )
        return {
            "session_id": updated.id,
            "revision": updated.revision,
            "canvas_width": updated.canvas_width,
            "canvas_height": updated.canvas_height,
            "component_count": len(updated.components),
            "status": updated.status,
            "live_url": updated.live_url,
            "viewers": manager.viewer_count(updated.id),
        }

    @mcp.tool()
    @_tool_errors
    def generate_code(session_id: str, target: str | None = None) -> dict[str, Any]:
        """Preview generated code for the current design without requesting approval."""
        if target:
            validate_target(target)
        final_target, files, revision = manager.generate_session_code(session_id, target)
        return {
            "session_id": session_id,
            "target": final_target,
            "revision": revision,
            "files": files,
            "note": (
                "Preview only. Use request_review + wait_for_review + "
                "get_approved_code before writing code."
            ),
        }

    @mcp.tool()
    @_tool_errors
    def request_review(session_id: str, message: str = "") -> dict[str, Any]:
        """Ask the user to review the live design. Shows an approval banner in their browser.

        The user can keep editing the live canvas before approving or requesting changes.
        After calling this, call wait_for_review to wait for their decision.
        """
        view = manager.request_review(session_id, message=message, actor="agent")
        return _session_result(
            view,
            next_step=(
                "Call wait_for_review(session_id, timeout_seconds=50) "
                "to await the user's decision."
            ),
        )

    @mcp.tool()
    @_tool_errors_async
    async def wait_for_review(session_id: str, timeout_seconds: float = 50.0) -> dict[str, Any]:
        """Wait for the user to approve or request changes on a pending review.

        Polls until the session becomes approved/rejected or timeout_seconds (0-120, default 50)
        elapses. Returns status approved, rejected, or pending_review.
        If pending_review, call wait_for_review again. If rejected, read review_comment, update
        the widgets, then call request_review again. If approved, call get_approved_code.
        """
        bounded_timeout = min(max(float(timeout_seconds), 0.0), 120.0)
        view = await manager.wait_for_review(
            session_id, timeout_seconds=bounded_timeout
        )
        if view.status == "approved":
            next_step = (
                "User approved. Call get_approved_code to fetch the final files and write them "
                "to the user's codebase."
            )
        elif view.status == "rejected":
            next_step = (
                "User requested changes. Address review_comment with update_widget/add_widget/"
                "delete_widget, then call request_review again."
            )
        else:
            next_step = (
                "User has not decided yet. Call wait_for_review again to keep waiting."
            )
        return _session_result(
            view,
            timed_out=view.status == "pending_review",
            next_step=next_step,
        )

    @mcp.tool()
    @_tool_errors
    def get_approved_code(session_id: str) -> dict[str, Any]:
        """Return approved files for a session. Fails unless the user approved this revision."""
        return manager.get_approved_code(session_id)

    return mcp


mcp = build_mcp_server()

__all__ = ["MCP_INSTRUCTIONS", "build_mcp_server", "mcp", "WIDGET_TYPES"]
