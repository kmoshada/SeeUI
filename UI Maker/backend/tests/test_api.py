from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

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
    assert response.json()["message"] == "UI Maker backend is running"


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
