import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.projects_store import ProjectStore
from app.routes import projects as projects_routes

client = TestClient(app)


@pytest.fixture(autouse=True)
def isolated_projects(tmp_path, monkeypatch):
    store = ProjectStore(tmp_path)
    monkeypatch.setattr(projects_routes, "project_store", store)
    yield
    store.close()

COMPONENTS = [
    {
        "id": "c1",
        "type": "Button",
        "x": 24,
        "y": 32,
        "width": 140,
        "height": 48,
        "props": {"label": "Click me", "background": "#8a2be2"},
    }
]


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["message"] == "SeeUI backend is running"


def test_generate_all_targets():
    for target, filename in (
        ("kivy", "main.py"),
        ("react", "App.jsx"),
        ("flutter", "main.dart"),
        ("flet", "main.py"),
    ):
        response = client.post(
            "/api/generate",
            json={"target": target, "components": COMPONENTS},
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["target"] == target
        assert filename in payload["files"]
        assert payload["files"][filename].strip()


def test_generate_accepts_new_widget_types():
    components = [
        {"id": "s1", "type": "Switch", "props": {"value": True}},
        {"id": "s2", "type": "Checkbox", "props": {"label": "Remember me"}},
        {"id": "s3", "type": "Slider", "props": {"value": 25}},
        {"id": "s4", "type": "ProgressBar", "props": {"value": 70}},
        {"id": "s5", "type": "Image", "props": {"src": "https://example.com/a.png"}},
        {"id": "s6", "type": "Card", "props": {"title": "Hello"}},
        {"id": "s7", "type": "FloatingActionButton", "props": {"icon": "add"}},
        {"id": "s8", "type": "Avatar", "props": {"initials": "KM"}},
        {"id": "s9", "type": "Divider", "props": {}},
        {"id": "s10", "type": "Icon", "props": {"icon": "home"}},
        {"id": "s11", "type": "Dropdown", "props": {"options": ["A", "B"]}},
        {"id": "s12", "type": "AppBar", "props": {"title": "Home"}},
        {"id": "s13", "type": "TextArea", "props": {"placeholder": "Notes"}},
        {"id": "s14", "type": "RadioButton", "props": {"label": "Yes"}},
        {"id": "s15", "type": "SearchBar", "props": {"placeholder": "Find"}},
        {"id": "s16", "type": "Badge", "props": {"label": "New"}},
        {"id": "s17", "type": "Link", "props": {"text": "Docs"}},
        {"id": "s18", "type": "Alert", "props": {"message": "Heads up"}},
        {"id": "s19", "type": "Circle", "props": {"borderWidth": 2}},
    ]
    for target in ("kivy", "react", "flutter", "flet"):
        response = client.post(
            "/api/generate",
            json={"target": target, "components": components},
        )
        assert response.status_code == 200
        assert response.json()["files"]


def test_generate_rejects_unknown_target():
    response = client.post(
        "/api/generate",
        json={"target": "swift", "components": []},
    )
    assert response.status_code == 422


def test_project_roundtrip():
    project = {
        "id": "demo-project",
        "name": "Demo",
        "target": "react",
        "components": COMPONENTS,
    }
    saved = client.post("/api/projects", json=project)
    assert saved.status_code == 201

    loaded = client.get("/api/projects/demo-project")
    assert loaded.status_code == 200
    assert loaded.json()["name"] == "Demo"

    listed = client.get("/api/projects")
    assert listed.status_code == 200
    assert any(item["id"] == "demo-project" for item in listed.json())


def test_missing_project_returns_404():
    response = client.get("/api/projects/does-not-exist")
    assert response.status_code == 404


def test_project_versions_restore_delete_and_share(monkeypatch):
    monkeypatch.setenv("SEEUI_PUBLIC_URL", "http://editor.test")
    project = {
        "id": "versioned-project",
        "name": "First name",
        "target": "react",
        "canvas_width": 500,
        "canvas_height": 700,
        "components": COMPONENTS,
    }
    first = client.post("/api/projects", json=project)
    assert first.status_code == 201
    assert first.json()["version"] == 1

    updated = {**project, "name": "Second name"}
    second = client.post("/api/projects", json=updated)
    assert second.status_code == 201
    assert second.json()["version"] == 2

    loaded = client.get("/api/projects/versioned-project").json()
    assert loaded["name"] == "Second name"
    assert loaded["canvas_width"] == 500
    assert loaded["canvas_height"] == 700
    assert loaded["created_at"]
    assert loaded["updated_at"]

    versions = client.get("/api/projects/versioned-project/versions").json()
    assert [item["version"] for item in versions] == [2, 1]
    assert versions[0]["name"] == "Second name"

    old = client.get("/api/projects/versioned-project/versions/1").json()
    assert old["name"] == "First name"

    restored = client.post("/api/projects/versioned-project/versions/1/restore")
    assert restored.status_code == 201
    assert restored.json()["version"] == 3
    assert client.get("/api/projects/versioned-project").json()["name"] == "First name"

    share = client.post("/api/projects/versioned-project/share")
    assert share.status_code == 201
    share_payload = share.json()
    assert share_payload["share_url"].startswith("http://editor.test/?project=")
    shared = client.get(f"/api/projects/shares/{share_payload['share_id']}")
    assert shared.status_code == 200
    assert shared.json()["project"]["name"] == "First name"

    deleted = client.delete("/api/projects/versioned-project")
    assert deleted.status_code == 200
    assert client.get("/api/projects/versioned-project").status_code == 404
    assert client.get(f"/api/projects/shares/{share_payload['share_id']}").status_code == 404


def test_project_store_persists_across_instances(tmp_path):
    from app.models import Project
    from app.projects_store import ProjectStore

    store = ProjectStore(tmp_path)
    saved, version = store.save_project(
        Project(id="disk-project", name="Disk", target="kivy", components=[])
    )
    assert saved.id == "disk-project"
    assert version == 1
    store.close()

    reopened = ProjectStore(tmp_path)
    loaded = reopened.get_project("disk-project")
    assert loaded is not None
    assert loaded.name == "Disk"
    assert len(reopened.list_versions("disk-project")) == 1
    reopened.close()


def test_templates_catalog_and_detail():
    listed = client.get("/api/templates")
    assert listed.status_code == 200
    templates = listed.json()["templates"]
    ids = {template["id"] for template in templates}
    assert {"login", "dashboard", "profile"} <= ids
    for template in templates:
        assert template["canvas_width"] >= 100
        assert template["canvas_height"] >= 100
        assert template["component_count"] > 0

    detail = client.get("/api/templates/login")
    assert detail.status_code == 200
    payload = detail.json()
    assert payload["id"] == "login"
    assert len(payload["components"]) == payload["component_count"]
    assert any(component["type"] == "Button" for component in payload["components"])


def test_templates_unknown_returns_404():
    response = client.get("/api/templates/not-a-template")
    assert response.status_code == 404


def test_generate_archive_for_all_targets():
    import io
    import json
    import zipfile

    for target, expected_paths in (
        ("kivy", {"main.py", "requirements.txt", "seeui.design.json", "README.md"}),
        ("flet", {"main.py", "requirements.txt", "seeui.design.json", "README.md"}),
        (
            "react",
            {
                "package.json",
                "index.html",
                "src/main.jsx",
                "src/App.jsx",
                "src/index.css",
                "vite.config.js",
                "seeui.design.json",
            },
        ),
        ("flutter", {"pubspec.yaml", "lib/main.dart", "seeui.design.json"}),
    ):
        response = client.post(
            "/api/generate/archive",
            json={
                "target": target,
                "name": "Checkout Flow",
                "canvas_width": 500,
                "canvas_height": 700,
                "components": COMPONENTS,
            },
        )
        assert response.status_code == 200, response.text
        assert response.headers["content-type"] == "application/zip"
        assert "checkout-flow" in response.headers["content-disposition"]
        archive = zipfile.ZipFile(io.BytesIO(response.content))
        names = set(archive.namelist())
        assert expected_paths <= names, (target, names)
        assert "seeui.design.json" in names
        design = json.loads(archive.read("seeui.design.json"))
        assert design["target"] == target
        assert design["name"] == "Checkout Flow"
        assert design["canvas_width"] == 500
        assert design["canvas_height"] == 700
        assert design["components"][0]["type"] == "Button"
