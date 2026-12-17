"""Framework project scaffolds and ZIP archive export."""

from __future__ import annotations

import io
import json
import re
import zipfile

from app.constants import validate_canvas_size
from app.generators.registry import GENERATORS
from app.models import Component

_SLUG_RE = re.compile(r"[^a-z0-9]+")


def _slugify(name: str | None, fallback: str = "ui-maker") -> str:
    slug = _SLUG_RE.sub("-", (name or "").strip().lower()).strip("-")
    return slug[:48] or fallback


def _design_payload(
    target: str,
    components: list[Component],
    canvas_width: float,
    canvas_height: float,
    name: str | None,
) -> str:
    payload = {
        "version": 1,
        "name": (name or "Untitled design").strip() or "Untitled design",
        "target": target,
        "canvas_width": canvas_width,
        "canvas_height": canvas_height,
        "components": [component.model_dump(mode="json") for component in components],
    }
    return json.dumps(payload, indent=2) + "\n"


def build_project_files(
    target: str,
    components: list[Component],
    canvas_width: float,
    canvas_height: float,
    name: str | None = None,
) -> dict[str, str]:
    """Return a runnable project tree for ``target`` as a path -> text mapping."""
    if target not in GENERATORS:
        raise ValueError(f"Unknown target {target!r}")
    width, height = validate_canvas_size(canvas_width, canvas_height)
    generated = GENERATORS[target](
        components,
        canvas_width=width,
        canvas_height=height,
    )
    design = _design_payload(target, components, width, height, name)
    project_name = (name or "UI Maker App").strip() or "UI Maker App"

    if target == "kivy":
        return {
            "main.py": generated["main.py"],
            "requirements.txt": "kivy>=2.3.0\nkivymd>=1.2.0\n",
            "README.md": (
                f"# {project_name}\n\n"
                "Generated with UI Maker for Kivy (Python 3 + KivyMD).\n\n"
                "## Run\n\n"
                "```bash\n"
                "python -m venv .venv\n"
                "source .venv/bin/activate\n"
                "pip install -r requirements.txt\n"
                "python main.py\n"
                "```\n\n"
                f"Canvas size: {width:g} × {height:g} px.\n"
            ),
            "ui-maker.design.json": design,
        }

    if target == "flet":
        return {
            "main.py": generated["main.py"],
            "requirements.txt": "flet>=1.0.0\n",
            "README.md": (
                f"# {project_name}\n\n"
                "Generated with UI Maker for Flet (Python).\n\n"
                "## Run\n\n"
                "```bash\n"
                "python -m venv .venv\n"
                "source .venv/bin/activate\n"
                "pip install -r requirements.txt\n"
                "python main.py\n"
                "```\n\n"
                f"Canvas size: {width:g} × {height:g} px.\n"
            ),
            "ui-maker.design.json": design,
        }

    if target == "react":
        package_json = json.dumps(
            {
                "name": _slugify(name, "ui-maker-react-app"),
                "private": True,
                "version": "0.0.0",
                "type": "module",
                "scripts": {
                    "dev": "vite",
                    "build": "vite build",
                    "preview": "vite preview",
                },
                "dependencies": {
                    "react": "^19.1.0",
                    "react-dom": "^19.1.0",
                },
                "devDependencies": {
                    "@vitejs/plugin-react": "^4.3.4",
                    "vite": "^6.0.0",
                },
            },
            indent=2,
        ) + "\n"
        return {
            "package.json": package_json,
            "index.html": (
                "<!doctype html>\n"
                '<html lang="en">\n'
                "  <head>\n"
                '    <meta charset="UTF-8" />\n'
                '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n'
                f"    <title>{project_name}</title>\n"
                "  </head>\n"
                "  <body>\n"
                '    <div id="root"></div>\n'
                '    <script type="module" src="/src/main.jsx"></script>\n'
                "  </body>\n"
                "</html>\n"
            ),
            "src/main.jsx": (
                "import React from 'react';\n"
                "import { createRoot } from 'react-dom/client';\n"
                "import App from './App.jsx';\n"
                "import './index.css';\n\n"
                "createRoot(document.getElementById('root')).render(\n"
                "  <React.StrictMode>\n"
                "    <App />\n"
                "  </React.StrictMode>\n"
                ");\n"
            ),
            "src/App.jsx": generated["App.jsx"],
            "src/index.css": (
                "html, body, #root {\n"
                "  margin: 0;\n"
                "  min-height: 100%;\n"
                "}\n\n"
                "body {\n"
                "  background: #0b0b18;\n"
                "}\n"
            ),
            "vite.config.js": (
                "import { defineConfig } from 'vite';\n"
                "import react from '@vitejs/plugin-react';\n\n"
                "export default defineConfig({\n"
                "  plugins: [react()],\n"
                "});\n"
            ),
            ".gitignore": "node_modules\ndist\n",
            "README.md": (
                f"# {project_name}\n\n"
                "Generated with UI Maker for React (Vite).\n\n"
                "## Run\n\n"
                "```bash\n"
                "npm install\n"
                "npm run dev\n"
                "```\n\n"
                f"Canvas size: {width:g} × {height:g} px.\n"
            ),
            "ui-maker.design.json": design,
        }

    # Flutter
    return {
        "pubspec.yaml": (
            "name: ui_maker_app\n"
            "description: UI generated with UI Maker for Flutter.\n"
            "publish_to: 'none'\n"
            "version: 1.0.0+1\n\n"
            "environment:\n"
            "  sdk: '>=3.0.0 <4.0.0'\n\n"
            "dependencies:\n"
            "  flutter:\n"
            "    sdk: flutter\n\n"
            "flutter:\n"
            "  uses-material-design: true\n"
        ),
        "lib/main.dart": generated["main.dart"],
        ".gitignore": ".dart_tool/\nbuild/\n.packages\n",
        "README.md": (
            f"# {project_name}\n\n"
            "Generated with UI Maker for Flutter.\n\n"
            "## Run\n\n"
            "```bash\n"
            "flutter pub get\n"
            "flutter run\n"
            "```\n\n"
            f"Canvas size: {width:g} × {height:g} px.\n"
        ),
        "ui-maker.design.json": design,
    }


def build_archive(
    target: str,
    components: list[Component],
    canvas_width: float,
    canvas_height: float,
    name: str | None = None,
) -> tuple[str, bytes]:
    """Build a ZIP archive and return ``(filename, bytes)``."""
    files = build_project_files(
        target,
        components,
        canvas_width,
        canvas_height,
        name=name,
    )
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(files):
            archive.writestr(path, files[path])
    filename = f"{_slugify(name)}-{target}.zip"
    return filename, buffer.getvalue()
