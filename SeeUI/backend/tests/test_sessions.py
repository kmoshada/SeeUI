import asyncio

import pytest
from fastapi.testclient import TestClient
from mcp.server.mcpserver.exceptions import ToolError
from starlette.websockets import WebSocketDisconnect

from app.env import get_env
from app.main import app
from app.mcp_server import mcp
from app.models import Component, UpdateOperation
from app.sessions import SessionError, SessionManager, manager
from app.widgets import WIDGET_SPECS

client = TestClient(app)


def test_env_prefers_seeui_and_falls_back_to_legacy(monkeypatch):
    monkeypatch.delenv("SEEUI_TEST_SETTING", raising=False)
    monkeypatch.delenv("UI_MAKER_TEST_SETTING", raising=False)
    assert get_env("TEST_SETTING", "default") == "default"
    monkeypatch.setenv("UI_MAKER_TEST_SETTING", "legacy")
    assert get_env("TEST_SETTING") == "legacy"
    monkeypatch.setenv("SEEUI_TEST_SETTING", "new")
    assert get_env("TEST_SETTING") == "new"


@pytest.fixture(autouse=True)
def isolated_sessions(tmp_path, monkeypatch):
    monkeypatch.setenv("SEEUI_PUBLIC_URL", "http://editor.test")
    monkeypatch.setattr("app.mcp_server._open_browser", lambda url: False)
    monkeypatch.setattr(manager, "data_dir", tmp_path / "sessions-data")
    manager.reset()
    yield
    manager.reset()


def make_session(**overrides):
    payload = {"name": "Checkout", "target": "react", **overrides}
    response = client.post("/api/sessions", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def add_button(session_id, component_id="b1", **overrides):
    component = {
        "id": component_id,
        "type": "Button",
        "x": 24,
        "y": 40,
        "width": 140,
        "height": 48,
        "props": {"label": "Continue"},
        **overrides,
    }
    response = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "add", "component": component}]},
    )
    assert response.status_code == 200, response.text
    return response.json()


def run_tool(name, arguments):
    return asyncio.run(mcp.call_tool(name, arguments))


def test_widget_catalog():
    response = client.get("/api/widgets")
    assert response.status_code == 200
    data = response.json()
    canvas = data["canvas"]
    assert canvas["width"] == 390
    assert canvas["height"] == 844
    assert canvas["min_size"] == 24
    assert canvas["min_canvas_size"] == 100
    assert canvas["max_canvas_size"] == 10000
    assert any(
        preset["id"] == "desktop" and preset["width"] == 1440
        for preset in canvas["presets"]
    )
    assert data["widget_types"] == list(WIDGET_SPECS)
    assert len(data["widget_types"]) == 23
    assert [target["id"] for target in data["targets"]] == [
        "kivy",
        "react",
        "flutter",
        "flet",
    ]
    assert data["widgets"]["Button"]["default_props"]["label"] == "Button"
    assert data["widgets"]["Dropdown"]["fields"]["options"] == "list"
    assert data["widgets"]["AppBar"]["default_props"]["title"] == "App title"
    assert data["widgets"]["Circle"]["fields"]["borderWidth"] == "number"
    assert "add" in data["icons"]


def test_session_crud_and_batch_operations():
    created = make_session(name="  Demo  ", target="react")
    session_id = created["id"]
    assert created["name"] == "Demo"
    assert created["status"] == "draft"
    assert created["revision"] == 1
    assert created["canvas_width"] == 390
    assert created["canvas_height"] == 844
    assert created["components"] == []
    assert created["live_url"] == f"http://editor.test/?session={session_id}"

    listed = client.get("/api/sessions")
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [session_id]
    assert listed.json()[0]["component_count"] == 0
    assert listed.json()[0]["canvas_width"] == 390
    assert listed.json()[0]["canvas_height"] == 844

    response = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "client_id": "tab-1",
            "operations": [
                {
                    "op": "add",
                    "component": {
                        "id": "b1",
                        "type": "Button",
                        "x": -50,
                        "y": 900,
                        "width": 10,
                        "height": 48,
                        "props": {"label": "Save"},
                    },
                },
                {
                    "op": "add",
                    "component": {
                        "id": "l1",
                        "type": "Label",
                        "x": 20,
                        "y": 30,
                        "props": {"text": "Hello"},
                    },
                },
            ],
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["revision"] == 2
    assert [component["id"] for component in data["components"]] == ["b1", "l1"]

    button, label = data["components"]
    assert button["x"] == 0
    assert button["y"] == 844 - 48
    assert button["width"] == 24
    assert button["height"] == 48
    assert button["props"]["label"] == "Save"
    assert button["props"]["background"] == "#8a2be2"
    assert label["width"] == 160
    assert label["height"] == 32
    assert label["props"]["color"] == "#e0e0e0"
    assert label["props"]["fontSize"] == 16

    # Update merges props, clamps geometry, and bumps revision once.
    response = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "operations": [
                {
                    "op": "update",
                    "id": "b1",
                    "x": 15,
                    "props": {"background": "#ff0000"},
                }
            ]
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["revision"] == 3
    button = data["components"][0]
    assert button["x"] == 15
    assert button["y"] == 796
    assert button["props"]["label"] == "Save"
    assert button["props"]["background"] == "#ff0000"

    # Duplicate with explicit id, reorder, rename, and clear.
    response = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "operations": [
                {"op": "duplicate", "id": "l1", "new_id": "l2"},
                {"op": "reorder", "id": "l1", "direction": "forward"},
                {"op": "set_name", "name": "Renamed"},
            ]
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["revision"] == 4
    assert data["name"] == "Renamed"
    assert [component["id"] for component in data["components"]] == ["b1", "l2", "l1"]
    l2 = data["components"][1]
    assert l2["x"] == 40
    assert l2["y"] == 50

    generated = client.post(f"/api/sessions/{session_id}/generate", json={})
    assert generated.status_code == 200
    assert "App.jsx" in generated.json()["files"]

    preview_flutter = client.post(
        f"/api/sessions/{session_id}/generate", json={"target": "flutter"}
    )
    assert preview_flutter.status_code == 200
    assert preview_flutter.json()["target"] == "flutter"
    assert "main.dart" in preview_flutter.json()["files"]

    response = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "clear"}]},
    )
    assert response.status_code == 200
    assert response.json()["components"] == []
    assert response.json()["revision"] == 5

    deleted = client.delete(f"/api/sessions/{session_id}")
    assert deleted.status_code == 200
    assert client.get(f"/api/sessions/{session_id}").status_code == 404
    assert client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "clear"}]},
    ).status_code == 404


def test_session_operation_errors():
    session = make_session()
    session_id = session["id"]
    add_button(session_id)

    assert client.get("/api/sessions/missing").status_code == 404
    assert client.post(
        "/api/sessions/missing/operations",
        json={"operations": [{"op": "clear"}]},
    ).status_code == 404

    missing_widget = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "delete", "id": "nope"}]},
    )
    assert missing_widget.status_code == 404

    duplicate = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "operations": [
                {
                    "op": "add",
                    "component": {"id": "b1", "type": "Label"},
                }
            ]
        },
    )
    assert duplicate.status_code == 409

    bad_target = client.post(
        "/api/sessions", json={"name": "Bad", "target": "swift"}
    )
    assert bad_target.status_code == 422

    bad_canvas = client.post(
        "/api/sessions",
        json={"name": "Bad", "canvas_width": 50, "canvas_height": 900},
    )
    assert bad_canvas.status_code == 422
    too_wide = client.post(
        "/api/sessions",
        json={"name": "Bad", "canvas_width": 10001, "canvas_height": 900},
    )
    assert too_wide.status_code == 422

    assert client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "set_canvas", "width": 99}]},
    ).status_code == 422
    assert client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "set_canvas"}]},
    ).status_code == 422

    empty_batch = client.post(
        f"/api/sessions/{session_id}/operations", json={"operations": []}
    )
    assert empty_batch.status_code == 422

    # Failed batches must not partially mutate the session.
    failed = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "operations": [
                {"op": "update", "id": "b1", "x": 100},
                {"op": "delete", "id": "missing"},
            ]
        },
    )
    assert failed.status_code == 404
    still = client.get(f"/api/sessions/{session_id}").json()
    assert still["components"][0]["x"] == 24
    assert still["revision"] == 2


def test_review_approval_rejection_and_invalidation():
    session_id = make_session(target="flutter")["id"]
    add_button(session_id)

    requested = client.post(
        f"/api/sessions/{session_id}/review/request",
        json={"message": "Please review this screen"},
    )
    assert requested.status_code == 200
    assert requested.json()["status"] == "pending_review"
    assert requested.json()["review_message"] == "Please review this screen"

    # Edits while pending review keep the review pending.
    edited = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "update", "id": "b1", "x": 30}]},
    )
    assert edited.json()["status"] == "pending_review"
    pending_revision = edited.json()["revision"]

    approved = client.post(
        f"/api/sessions/{session_id}/review/approve",
        json={"comment": "Ship it"},
    )
    assert approved.status_code == 200
    approved_data = approved.json()
    assert approved_data["status"] == "approved"
    assert approved_data["approved_revision"] == approved_data["revision"]
    assert approved_data["approved_revision"] > pending_revision
    assert approved_data["review_comment"] == "Ship it"
    assert "main.dart" in approved_data["approved_files"]
    assert approved_data["approved_files"]["main.dart"].strip()

    code = manager.get_approved_code(session_id)
    assert code["target"] == "flutter"
    assert code["files"]["main.dart"] == approved_data["approved_files"]["main.dart"]

    # Renaming does not invalidate approval or clear approved files.
    renamed = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "set_name", "name": "Renamed after approval"}]},
    )
    assert renamed.status_code == 200
    assert renamed.json()["status"] == "approved"
    assert renamed.json()["approved_files"] is not None
    assert manager.get_approved_code(session_id)["revision"] == renamed.json()["revision"]

    # Any design edit after approval resets to draft and clears approval.
    changed = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "update", "id": "b1", "x": 40}]},
    )
    changed_data = changed.json()
    assert changed_data["status"] == "draft"
    assert changed_data["approved_revision"] is None
    assert changed_data["approved_files"] is None
    assert changed_data["review_message"] == ""
    assert changed_data["review_comment"] == ""
    with pytest.raises(SessionError):
        manager.get_approved_code(session_id)

    # Rejecting stores feedback; a later design edit clears it.
    assert client.post(
        f"/api/sessions/{session_id}/review/approve", json={"comment": ""}
    ).status_code == 409
    assert client.post(
        f"/api/sessions/{session_id}/review/reject", json={"comment": ""}
    ).status_code == 409

    pending = client.post(
        f"/api/sessions/{session_id}/review/request", json={"message": "Second look"}
    )
    assert pending.json()["status"] == "pending_review"
    wait_timeout = client.get(
        f"/api/sessions/{session_id}/review/wait", params={"timeout": 0}
    )
    assert wait_timeout.status_code == 200
    assert wait_timeout.json()["status"] == "pending_review"

    rejected = client.post(
        f"/api/sessions/{session_id}/review/reject",
        json={"comment": "Make the button larger"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"
    assert rejected.json()["review_comment"] == "Make the button larger"
    assert rejected.json()["approved_files"] is None

    with pytest.raises(SessionError):
        manager.get_approved_code(session_id)
    wait_rejected = client.get(
        f"/api/sessions/{session_id}/review/wait", params={"timeout": 0}
    )
    assert wait_rejected.status_code == 409

    reset = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "update", "id": "b1", "x": 50}]},
    )
    reset_data = reset.json()
    assert reset_data["status"] == "draft"
    assert reset_data["review_comment"] == ""
    assert reset_data["review_message"] == ""

    draft_wait = client.get(
        f"/api/sessions/{session_id}/review/wait", params={"timeout": 0}
    )
    assert draft_wait.status_code == 409


def test_websocket_snapshots_presence_and_broadcasts():
    session_id = make_session()["id"]

    with client.websocket_connect(f"/ws/sessions/{session_id}") as ws1:
        snapshot = ws1.receive_json()
        assert snapshot["type"] == "session"
        assert snapshot["event"] == "snapshot"
        assert snapshot["session"]["revision"] == 1
        assert ws1.receive_json() == {
            "type": "presence",
            "session_id": session_id,
            "viewers": 1,
        }

        ws1.send_json({"type": "ping"})
        assert ws1.receive_json() == {"type": "pong"}

        response = client.post(
            f"/api/sessions/{session_id}/operations",
            json={
                "client_id": "tab-1",
                "operations": [
                    {
                        "op": "add",
                        "component": {
                            "id": "b1",
                            "type": "Button",
                            "props": {"label": "Live"},
                        },
                    }
                ],
            },
        )
        assert response.status_code == 200
        broadcast = ws1.receive_json()
        assert broadcast["type"] == "session"
        assert broadcast["event"] == "operation"
        assert broadcast["actor"] == "user"
        assert broadcast["client_id"] == "tab-1"
        assert broadcast["session"]["revision"] == 2
        assert broadcast["session"]["components"][0]["props"]["label"] == "Live"

        with client.websocket_connect(f"/ws/sessions/{session_id}") as ws2:
            snapshot2 = ws2.receive_json()
            assert snapshot2["event"] == "snapshot"
            assert snapshot2["session"]["revision"] == 2
            assert ws1.receive_json()["viewers"] == 2
            assert ws2.receive_json()["viewers"] == 2

        assert ws1.receive_json()["viewers"] == 1


def test_websocket_missing_session_closes_with_4404():
    with pytest.raises(WebSocketDisconnect) as excinfo:
        with client.websocket_connect("/ws/sessions/does-not-exist") as ws:
            ws.receive_json()
    assert excinfo.value.code == 4404


def test_custom_canvas_sizes_clamp_widgets_and_invalidate_approval():
    created = make_session(
        name="Desktop",
        target="react",
        canvas_width=1280,
        canvas_height=720,
    )
    session_id = created["id"]
    assert created["canvas_width"] == 1280
    assert created["canvas_height"] == 720

    response = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "operations": [
                {
                    "op": "add",
                    "component": {
                        "id": "wide",
                        "type": "Rectangle",
                        "x": 1200,
                        "y": 650,
                        "width": 200,
                        "height": 150,
                        "props": {"background": "#123456"},
                    },
                },
                {
                    "op": "add",
                    "component": {
                        "id": "button",
                        "type": "Button",
                        "props": {"label": "Desktop CTA"},
                    },
                },
            ]
        },
    )
    assert response.status_code == 200
    data = response.json()
    wide = data["components"][0]
    assert (wide["x"], wide["y"], wide["width"], wide["height"]) == (1080, 570, 200, 150)
    button = data["components"][1]
    assert button["x"] + button["width"] <= 1280
    assert button["y"] + button["height"] <= 720

    # Preview generation uses the session canvas dimensions.
    generated = client.post(f"/api/sessions/{session_id}/generate", json={})
    assert generated.status_code == 200
    code = generated.json()["files"]["App.jsx"]
    assert "const CANVAS_WIDTH = 1280;" in code
    assert "const CANVAS_HEIGHT = 720;" in code

    # Partial canvas updates keep the other dimension and clamp widgets.
    resized = client.post(
        f"/api/sessions/{session_id}/operations",
        json={
            "operations": [
                {"op": "set_canvas", "width": 320, "height": 480},
                {"op": "set_target", "target": "flutter"},
            ]
        },
    )
    assert resized.status_code == 200
    resized_data = resized.json()
    assert resized_data["canvas_width"] == 320
    assert resized_data["canvas_height"] == 480
    assert resized_data["revision"] == data["revision"] + 1
    wide = resized_data["components"][0]
    assert wide["width"] <= 320 and wide["height"] <= 480
    assert wide["x"] + wide["width"] <= 320
    assert wide["y"] + wide["height"] <= 480
    assert resized_data["components"][1]["x"] + resized_data["components"][1]["width"] <= 320

    # Approve at custom size, then confirm a canvas-only edit invalidates approval.
    assert client.post(
        f"/api/sessions/{session_id}/review/request", json={"message": "Check desktop"}
    ).status_code == 200
    approved = client.post(
        f"/api/sessions/{session_id}/review/approve", json={"comment": "ok"}
    )
    assert approved.status_code == 200
    assert "const double canvasWidth = 320;" in approved.json()["approved_files"]["main.dart"]
    assert "const double canvasHeight = 480;" in approved.json()["approved_files"]["main.dart"]

    resized_after_approval = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "set_canvas", "height": 600}]},
    )
    assert resized_after_approval.status_code == 200
    assert resized_after_approval.json()["status"] == "draft"
    assert resized_after_approval.json()["approved_files"] is None
    assert resized_after_approval.json()["canvas_width"] == 320
    assert resized_after_approval.json()["canvas_height"] == 600

    # No-op resizes do not bump the revision.
    revision = resized_after_approval.json()["revision"]
    same = client.post(
        f"/api/sessions/{session_id}/operations",
        json={"operations": [{"op": "set_canvas", "width": 320, "height": 600}]},
    )
    assert same.status_code == 200
    assert same.json()["revision"] == revision


def test_session_persistence_roundtrip(tmp_path):
    data_dir = tmp_path / "persisted"
    first = SessionManager(data_dir=data_dir)
    first.reset()
    view = first.create_session(
        name="Persisted",
        target="flet",
        canvas_width=1440,
        canvas_height=900,
        components=[
            Component(
                id="b1",
                type="Button",
                x=12,
                y=24,
                width=140,
                height=48,
                props={"label": "Saved"},
            )
        ],
    )
    first.apply_operations(view.id, [UpdateOperation(id="b1", x=50)])
    first.request_review(view.id, message="Saved review")

    second = SessionManager(data_dir=data_dir)
    loaded = second.get_session(view.id)
    assert loaded.name == "Persisted"
    assert loaded.target == "flet"
    assert loaded.canvas_width == 1440
    assert loaded.canvas_height == 900
    assert loaded.status == "pending_review"
    assert loaded.review_message == "Saved review"
    assert loaded.revision == 3
    assert loaded.components[0].x == 50
    assert loaded.components[0].props["label"] == "Saved"
    assert (data_dir / "sessions" / f"{view.id}.json").exists()

    approved = second.approve_session(view.id, comment="ok")
    assert approved.approved_files is not None
    assert "main.py" in approved.approved_files


def test_mcp_tools_live_workflow():
    catalog = run_tool("list_widgets", {}).structured_content
    assert catalog["widget_types"] == list(WIDGET_SPECS)

    opened = run_tool(
        "open_ui_session",
        {
            "name": "MCP Demo",
            "target": "react",
            "widgets": [
                {
                    "type": "Button",
                    "x": 24,
                    "y": 40,
                    "props": {"label": "Continue"},
                }
            ],
        },
    ).structured_content
    assert opened["opened"] is True
    assert opened["live_url"] == f"http://editor.test/?session={opened['id']}"
    assert len(opened["components"]) == 1
    session_id = opened["id"]
    assert opened["components"][0]["props"]["label"] == "Continue"
    assert opened["components"][0]["props"]["background"] == "#8a2be2"

    reopened = run_tool(
        "open_ui_session", {"session_id": session_id}
    ).structured_content
    assert reopened["existing"] is True
    assert reopened["id"] == session_id

    added = run_tool(
        "add_widget",
        {
            "session_id": session_id,
            "widget_type": "TextField",
            "x": 24,
            "y": 120,
            "props": {"placeholder": "Email"},
        },
    ).structured_content
    text_field_id = added["component"]["id"]
    assert added["component"]["props"]["placeholder"] == "Email"
    assert added["component"]["props"]["borderColor"] == "#6a0dad"
    assert added["component_count"] == 2

    batch = run_tool(
        "add_widgets",
        {
            "session_id": session_id,
            "widgets": [
                {"type": "Label", "props": {"text": "Welcome"}},
                {"type": "Divider", "x": 20, "y": 200},
            ],
        },
    ).structured_content
    assert len(batch["components"]) == 2
    assert batch["component_count"] == 4

    updated = run_tool(
        "update_widget",
        {
            "session_id": session_id,
            "widget_id": text_field_id,
            "width": 300,
            "props": {"placeholder": "Work email"},
        },
    ).structured_content
    assert updated["component"]["width"] == 300
    assert updated["component"]["props"]["placeholder"] == "Work email"
    assert updated["component"]["props"]["background"] == "#2a003a"

    deleted = run_tool(
        "delete_widget", {"session_id": session_id, "widget_id": text_field_id}
    ).structured_content
    assert deleted["deleted"] == text_field_id
    assert deleted["component_count"] == 3

    target = run_tool(
        "set_target", {"session_id": session_id, "target": "flutter"}
    ).structured_content
    assert target["target"] == "flutter"

    preview = run_tool("generate_code", {"session_id": session_id}).structured_content
    assert preview["target"] == "flutter"
    assert "main.dart" in preview["files"]

    review = run_tool(
        "request_review",
        {"session_id": session_id, "message": "Ready for review"},
    ).structured_content
    assert review["status"] == "pending_review"
    assert review["review_message"] == "Ready for review"

    timed_out = run_tool(
        "wait_for_review", {"session_id": session_id, "timeout_seconds": 0}
    ).structured_content
    assert timed_out["status"] == "pending_review"
    assert timed_out["timed_out"] is True

    with pytest.raises(ToolError) as excinfo:
        run_tool("get_approved_code", {"session_id": session_id})
    assert "has not been approved" in str(excinfo.value)

    async def wait_for_approval():
        waiter = asyncio.create_task(
            mcp.call_tool(
                "wait_for_review",
                {"session_id": session_id, "timeout_seconds": 5},
            )
        )
        await asyncio.sleep(0.1)
        approved = client.post(
            f"/api/sessions/{session_id}/review/approve",
            json={"comment": "Approved in browser"},
        )
        assert approved.status_code == 200
        return (await waiter).structured_content

    waited = asyncio.run(wait_for_approval())
    assert waited["status"] == "approved"
    assert waited["timed_out"] is False
    assert "get_approved_code" in waited["next_step"]

    approved_code = run_tool(
        "get_approved_code", {"session_id": session_id}
    ).structured_content
    assert approved_code["target"] == "flutter"
    assert "main.dart" in approved_code["files"]
    assert approved_code["session_id"] == session_id

    listed = run_tool("list_sessions", {}).structured_content
    assert listed["sessions"][0]["id"] == session_id
    assert listed["sessions"][0]["status"] == "approved"

    fetched = run_tool("get_session", {"session_id": session_id}).structured_content
    assert fetched["approved_revision"] == fetched["revision"]

    cleared = run_tool("clear_canvas", {"session_id": session_id}).structured_content
    assert cleared["component_count"] == 0
    assert cleared["status"] == "draft"

    with pytest.raises(ToolError) as missing_exc:
        run_tool("add_widget", {"session_id": "missing", "widget_type": "Button"})
    assert "Session not found" in str(missing_exc.value)

    with pytest.raises(ToolError) as bad_widget_exc:
        run_tool(
            "add_widget",
            {"session_id": session_id, "widget_type": "Spaceship"},
        )
    assert "Unknown widget type" in str(bad_widget_exc.value)


def test_mcp_canvas_tools():
    tool_names = {
        tool.name for tool in asyncio.run(mcp.list_tools())
    }
    assert "set_canvas" in tool_names

    opened = run_tool(
        "open_ui_session",
        {
            "name": "Wide",
            "target": "react",
            "canvas_width": 1440,
            "canvas_height": 900,
            "widgets": [
                {
                    "type": "Button",
                    "x": 1200,
                    "y": 800,
                    "props": {"label": "Wide CTA"},
                }
            ],
        },
    ).structured_content
    assert opened["canvas_width"] == 1440
    assert opened["canvas_height"] == 900
    session_id = opened["id"]
    assert opened["components"][0]["x"] + opened["components"][0]["width"] <= 1440
    assert opened["components"][0]["y"] + opened["components"][0]["height"] <= 900

    added = run_tool(
        "add_widget",
        {"session_id": session_id, "widget_type": "Label"},
    ).structured_content
    assert added["component"]["x"] > 390

    resized = run_tool(
        "set_canvas",
        {"session_id": session_id, "width": 400, "height": 300},
    ).structured_content
    assert resized["canvas_width"] == 400
    assert resized["canvas_height"] == 300

    session = run_tool("get_session", {"session_id": session_id}).structured_content
    assert session["canvas_width"] == 400
    assert session["canvas_height"] == 300
    for component in session["components"]:
        assert component["x"] + component["width"] <= 400
        assert component["y"] + component["height"] <= 300

    partial = run_tool(
        "set_canvas", {"session_id": session_id, "height": 500}
    ).structured_content
    assert partial["canvas_width"] == 400
    assert partial["canvas_height"] == 500

    code = run_tool("generate_code", {"session_id": session_id}).structured_content
    assert "const CANVAS_WIDTH = 400;" in code["files"]["App.jsx"]
    assert "const CANVAS_HEIGHT = 500;" in code["files"]["App.jsx"]

    with pytest.raises(ToolError) as no_dims:
        run_tool("set_canvas", {"session_id": session_id})
    assert "width and/or height" in str(no_dims.value)

    with pytest.raises(ToolError) as invalid:
        run_tool(
            "set_canvas", {"session_id": session_id, "width": 50, "height": 300}
        )
    assert "Canvas width" in str(invalid.value)

    with pytest.raises(ToolError) as invalid_open:
        run_tool(
            "open_ui_session",
            {"canvas_width": 5, "canvas_height": 900},
        )
    assert "Canvas width" in str(invalid_open.value)


def test_mcp_open_session_cleans_up_on_invalid_widgets():
    with pytest.raises(ToolError):
        run_tool(
            "open_ui_session",
            {
                "name": "Broken",
                "target": "react",
                "widgets": [{"type": "NotAWidget"}],
            },
        )
    assert manager.list_sessions() == []


def test_mcp_http_bearer_token(monkeypatch):
    monkeypatch.setenv("SEEUI_MCP_TOKEN", "secret-token")
    init_body = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-03-26",
            "capabilities": {},
            "clientInfo": {"name": "pytest", "version": "1.0"},
        },
    }
    headers = {"Accept": "application/json, text/event-stream"}

    with TestClient(app) as http:
        assert http.get("/health").status_code == 200
        unauthorized = http.post("/mcp", json=init_body, headers=headers)
        assert unauthorized.status_code == 401
        assert unauthorized.json()["detail"] == "Invalid or missing MCP token"

        wrong = http.post(
            "/mcp",
            json=init_body,
            headers={**headers, "Authorization": "Bearer wrong"},
        )
        assert wrong.status_code == 401

        authorized = http.post(
            "/mcp",
            json=init_body,
            headers={**headers, "Authorization": "Bearer secret-token"},
        )
        assert authorized.status_code == 200
        assert "seeui" in authorized.text
        assert "live design canvas" in authorized.text

        # Without a configured token, the MCP endpoint is open.
        monkeypatch.delenv("SEEUI_MCP_TOKEN", raising=False)
        open_response = http.post("/mcp", json=init_body, headers=headers)
        assert open_response.status_code == 200
        assert "seeui" in open_response.text


def test_mcp_open_reuses_active_session_and_auto_opens(monkeypatch):
    opened_urls: list[str] = []
    monkeypatch.setattr(
        "app.mcp_server._open_browser",
        lambda url: opened_urls.append(url) or True,
    )

    first = run_tool("open_ui_session", {}).structured_content
    first_id = first["id"]
    assert first["existing"] is False
    assert first["reused"] is False
    assert first["browser_opened"] is True
    assert first["viewers"] == 0
    assert opened_urls == [first["live_url"]]

    added = run_tool(
        "add_widget",
        {
            "session_id": first_id,
            "widget_type": "Button",
            "props": {"label": "Live"},
        },
    ).structured_content
    assert added["component"]["props"]["label"] == "Live"

    reused = run_tool("open_ui_session", {}).structured_content
    assert reused["id"] == first_id
    assert reused["existing"] is True
    assert reused["reused"] is True
    assert reused["browser_opened"] is True
    assert reused["live_url"] == first["live_url"]
    assert reused["components"][0]["props"]["label"] == "Live"
    assert len(opened_urls) == 2

    fresh = run_tool(
        "open_ui_session", {"name": "Second design", "new_session": True}
    ).structured_content
    assert fresh["id"] != first_id
    assert fresh["existing"] is False
    assert fresh["reused"] is False

    reused_fresh = run_tool("open_ui_session", {}).structured_content
    assert reused_fresh["id"] == fresh["id"]
    assert reused_fresh["reused"] is True

    listed = client.get("/api/sessions").json()
    assert {item["id"] for item in listed} == {first_id, fresh["id"]}
    assert next(item for item in listed if item["id"] == fresh["id"])["active"] is True
    assert next(item for item in listed if item["id"] == first_id)["active"] is False


def test_mcp_active_session_endpoint_viewers_and_wait(monkeypatch):
    opened_urls: list[str] = []
    monkeypatch.setattr(
        "app.mcp_server._open_browser",
        lambda url: opened_urls.append(url) or True,
    )
    assert client.get("/api/sessions/active").json() == {"active": None}

    opened = run_tool("open_ui_session", {"name": "Viewed"}).structured_content
    session_id = opened["id"]
    assert opened["browser_opened"] is True

    active = client.get("/api/sessions/active").json()["active"]
    assert active["session_id"] == session_id
    assert active["live_url"] == opened["live_url"]
    assert active["viewers"] == 0
    assert active["opened_at"]

    timed_out = run_tool(
        "wait_for_viewer", {"session_id": session_id, "timeout_seconds": 0}
    ).structured_content
    assert timed_out["ready"] is False
    assert timed_out["timed_out"] is True
    assert timed_out["viewers"] == 0

    opened_urls.clear()
    with client.websocket_connect(f"/ws/sessions/{session_id}") as ws:
        assert ws.receive_json()["event"] == "snapshot"
        assert ws.receive_json()["viewers"] == 1

        ready = run_tool(
            "wait_for_viewer", {"session_id": session_id, "timeout_seconds": 0}
        ).structured_content
        assert ready["ready"] is True
        assert ready["timed_out"] is False
        assert ready["viewers"] == 1
        assert ready["live_url"] == opened["live_url"]

        reused = run_tool("open_ui_session", {}).structured_content
        assert reused["id"] == session_id
        assert reused["reused"] is True
        assert reused["browser_opened"] is False
        assert reused["viewers"] == 1
        assert opened_urls == []

        active = client.get("/api/sessions/active").json()["active"]
        assert active["session_id"] == session_id
        assert active["viewers"] == 1

        summary = next(
            item
            for item in client.get("/api/sessions").json()
            if item["id"] == session_id
        )
        assert summary["viewers"] == 1
        assert summary["active"] is True


def test_wait_for_viewer_returns_when_viewer_connects():
    opened = run_tool("open_ui_session", {"name": "Wait"}).structured_content
    session_id = opened["id"]

    async def scenario():
        waiter = asyncio.create_task(
            mcp.call_tool(
                "wait_for_viewer",
                {"session_id": session_id, "timeout_seconds": 2},
            )
        )
        await asyncio.sleep(0.1)
        sub_id, _queue = manager.subscribe(session_id)
        try:
            return (await waiter).structured_content
        finally:
            manager.unsubscribe(session_id, sub_id)

    result = asyncio.run(scenario())
    assert result["ready"] is True
    assert result["timed_out"] is False
    assert result["viewers"] >= 1


def test_mcp_edits_and_followups_stream_to_same_live_session(monkeypatch):
    opened_urls: list[str] = []
    monkeypatch.setattr(
        "app.mcp_server._open_browser",
        lambda url: opened_urls.append(url) or True,
    )
    opened = run_tool("open_ui_session", {"name": "Live build"}).structured_content
    session_id = opened["id"]
    opened_urls.clear()

    with client.websocket_connect(f"/ws/sessions/{session_id}") as ws:
        assert ws.receive_json()["event"] == "snapshot"
        assert ws.receive_json()["type"] == "presence"

        added = run_tool(
            "add_widget",
            {
                "session_id": session_id,
                "widget_type": "Button",
                "props": {"label": "First"},
            },
        ).structured_content
        broadcast = ws.receive_json()
        assert broadcast["type"] == "session"
        assert broadcast["event"] == "operation"
        assert broadcast["actor"] == "agent"
        assert broadcast["session"]["id"] == session_id
        assert broadcast["session"]["revision"] == added["revision"]
        assert broadcast["session"]["components"][0]["props"]["label"] == "First"

        follow_up = run_tool("open_ui_session", {}).structured_content
        assert follow_up["id"] == session_id
        assert follow_up["reused"] is True
        assert follow_up["browser_opened"] is False
        assert opened_urls == []

        updated = run_tool(
            "update_widget",
            {
                "session_id": session_id,
                "widget_id": added["component"]["id"],
                "props": {"label": "Changed live"},
            },
        ).structured_content
        broadcast = ws.receive_json()
        assert broadcast["session"]["id"] == session_id
        assert broadcast["session"]["revision"] == updated["revision"]
        assert broadcast["session"]["components"][0]["props"]["label"] == "Changed live"
        assert updated["live_url"] == opened["live_url"]


def test_auto_open_env_controls_browser_launch(monkeypatch):
    import sys

    import app.mcp_server as mcp_module

    monkeypatch.setattr(sys, "platform", "linux")
    monkeypatch.setenv("DISPLAY", ":99")
    monkeypatch.delenv("WAYLAND_DISPLAY", raising=False)
    monkeypatch.setenv("SEEUI_AUTO_OPEN", "0")
    assert mcp_module._can_open_browser() is False
    monkeypatch.setenv("SEEUI_AUTO_OPEN", "1")
    assert mcp_module._can_open_browser() is True
    monkeypatch.delenv("DISPLAY", raising=False)
    assert mcp_module._can_open_browser() is False


def test_mcp_template_tools():
    session = make_session(target="react", name="Agent draft")
    listing = run_tool("list_templates", {}).structured_content
    assert any(item["id"] == "dashboard" for item in listing["templates"])

    result = run_tool(
        "apply_template",
        {"session_id": session["id"], "template_id": "login"},
    )
    payload = result.structured_content
    assert payload["name"] == "Login screen"
    assert payload["canvas_width"] == 390
    assert payload["canvas_height"] == 844
    assert payload["component_count"] > 5
    assert any(item["type"] == "Button" for item in payload["components"])

    with pytest.raises(ToolError):
        run_tool("apply_template", {"session_id": session["id"], "template_id": "missing"})
