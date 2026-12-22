"""Shared widget catalog, defaults, and geometry helpers."""

from __future__ import annotations

import copy
import uuid
from typing import Any

from app.constants import (
    CANVAS_PRESETS,
    DEFAULT_CANVAS_HEIGHT,
    DEFAULT_CANVAS_WIDTH,
    MAX_CANVAS_SIZE,
    MIN_CANVAS_SIZE,
    MIN_WIDGET_SIZE,
)
from app.generators.utils import ICON_NAMES, number
from app.models import Component

MIN_SIZE = MIN_WIDGET_SIZE

TARGET_IDS = ("kivy", "react", "flutter", "flet")
TARGET_FILES = {
    "kivy": "main.py",
    "react": "App.jsx",
    "flutter": "main.dart",
    "flet": "main.py",
}
TARGET_META = {
    "kivy": {"label": "Kivy", "language": "Python", "file": "main.py"},
    "react": {"label": "React", "language": "JSX", "file": "App.jsx"},
    "flutter": {"label": "Flutter", "language": "Dart", "file": "main.dart"},
    "flet": {"label": "Flet", "language": "Python", "file": "main.py"},
}

# Keep these defaults in sync with frontend/src/lib/constants.js.
WIDGET_SPECS: dict[str, dict[str, Any]] = {
    "Button": {
        "description": "Raised action button.",
        "width": 140,
        "height": 48,
        "props": {
            "label": "Button",
            "background": "#8a2be2",
            "color": "#ffffff",
            "fontSize": 16,
            "borderRadius": 8,
        },
        "fields": {
            "label": "text",
            "background": "color",
            "color": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "TextField": {
        "description": "Single-line text input with placeholder.",
        "width": 220,
        "height": 48,
        "props": {
            "placeholder": "Type here...",
            "background": "#2a003a",
            "color": "#e0e0e0",
            "borderColor": "#6a0dad",
            "fontSize": 15,
            "borderRadius": 6,
        },
        "fields": {
            "placeholder": "text",
            "background": "color",
            "color": "color",
            "borderColor": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "Label": {
        "description": "Plain text label.",
        "width": 160,
        "height": 32,
        "props": {"text": "Label", "color": "#e0e0e0", "fontSize": 16},
        "fields": {"text": "text", "color": "color", "fontSize": "number"},
    },
    "Rectangle": {
        "description": "Filled rounded rectangle / shape.",
        "width": 120,
        "height": 120,
        "props": {"background": "#8a2be2", "borderRadius": 12},
        "fields": {"background": "color", "borderRadius": "number"},
    },
    "Switch": {
        "description": "On/off toggle switch.",
        "width": 64,
        "height": 36,
        "props": {
            "value": True,
            "activeColor": "#8a2be2",
            "inactiveColor": "#3a3a5c",
            "thumbColor": "#ffffff",
        },
        "fields": {
            "value": "boolean",
            "activeColor": "color",
            "inactiveColor": "color",
            "thumbColor": "color",
        },
    },
    "Checkbox": {
        "description": "Checkbox with a text label.",
        "width": 160,
        "height": 36,
        "props": {
            "label": "Checkbox",
            "checked": True,
            "activeColor": "#8a2be2",
            "color": "#e0e0e0",
            "fontSize": 15,
        },
        "fields": {
            "label": "text",
            "checked": "boolean",
            "activeColor": "color",
            "color": "color",
            "fontSize": "number",
        },
    },
    "Slider": {
        "description": "Horizontal value slider with min/max range.",
        "width": 200,
        "height": 40,
        "props": {
            "value": 50,
            "min": 0,
            "max": 100,
            "activeColor": "#8a2be2",
            "inactiveColor": "#3a3a5c",
        },
        "fields": {
            "value": "number",
            "min": "number",
            "max": "number",
            "activeColor": "color",
            "inactiveColor": "color",
        },
    },
    "ProgressBar": {
        "description": "Horizontal progress indicator with value 0-100.",
        "width": 200,
        "height": 24,
        "props": {
            "value": 60,
            "color": "#8a2be2",
            "trackColor": "#2a2a4a",
            "borderRadius": 6,
        },
        "fields": {
            "value": "number",
            "color": "color",
            "trackColor": "color",
            "borderRadius": "number",
        },
    },
    "Image": {
        "description": "Network image with cover/contain fit.",
        "width": 200,
        "height": 140,
        "props": {
            "src": "https://picsum.photos/seed/uimaker/400/300",
            "fit": "cover",
            "borderRadius": 12,
        },
        "fields": {"src": "text", "fit": "select:cover|contain", "borderRadius": "number"},
    },
    "Card": {
        "description": "Material-style card with title, subtitle, and elevation.",
        "width": 280,
        "height": 140,
        "props": {
            "title": "Card title",
            "subtitle": "Supporting text goes here",
            "background": "#1e1e3a",
            "color": "#e0e0e0",
            "subtitleColor": "#9a9ab5",
            "fontSize": 16,
            "borderRadius": 16,
            "elevation": 4,
        },
        "fields": {
            "title": "text",
            "subtitle": "text",
            "background": "color",
            "color": "color",
            "subtitleColor": "color",
            "fontSize": "number",
            "borderRadius": "number",
            "elevation": "number",
        },
    },
    "FloatingActionButton": {
        "description": "Circular floating action button with an icon.",
        "width": 56,
        "height": 56,
        "props": {
            "icon": "add",
            "background": "#8a2be2",
            "color": "#ffffff",
            "borderRadius": 16,
        },
        "fields": {
            "icon": "icon",
            "background": "color",
            "color": "color",
            "borderRadius": "number",
        },
    },
    "Avatar": {
        "description": "Circular avatar showing initials.",
        "width": 64,
        "height": 64,
        "props": {
            "initials": "AB",
            "background": "#8a2be2",
            "color": "#ffffff",
            "fontSize": 22,
        },
        "fields": {
            "initials": "text",
            "background": "color",
            "color": "color",
            "fontSize": "number",
        },
    },
    "Divider": {
        "description": "Horizontal divider line.",
        "width": 280,
        "height": 24,
        "props": {"color": "#3a3a5c", "thickness": 2},
        "fields": {"color": "color", "thickness": "number"},
    },
    "Icon": {
        "description": "Standalone icon from the canonical icon set.",
        "width": 48,
        "height": 48,
        "props": {"icon": "star", "color": "#e0e0e0", "size": 36},
        "fields": {"icon": "icon", "color": "color", "size": "number"},
    },
    "Dropdown": {
        "description": "Dropdown selector with a list of string options.",
        "width": 220,
        "height": 48,
        "props": {
            "options": ["Option 1", "Option 2", "Option 3"],
            "value": "Option 1",
            "background": "#1e1e3a",
            "color": "#e0e0e0",
            "borderColor": "#3a3a5c",
            "borderRadius": 8,
            "fontSize": 14,
        },
        "fields": {
            "options": "list",
            "value": "select",
            "background": "color",
            "color": "color",
            "borderColor": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "AppBar": {
        "description": "Website header / top app bar with a title.",
        "width": 320,
        "height": 64,
        "props": {
            "title": "App title",
            "background": "#1e1e3a",
            "color": "#ffffff",
            "fontSize": 20,
            "borderRadius": 12,
        },
        "fields": {
            "title": "text",
            "background": "color",
            "color": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "TextArea": {
        "description": "Multi-line text input area.",
        "width": 240,
        "height": 120,
        "props": {
            "placeholder": "Write a message...",
            "background": "#2a003a",
            "color": "#e0e0e0",
            "borderColor": "#6a0dad",
            "fontSize": 15,
            "borderRadius": 8,
        },
        "fields": {
            "placeholder": "text",
            "background": "color",
            "color": "color",
            "borderColor": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "RadioButton": {
        "description": "Radio button with a text label.",
        "width": 160,
        "height": 36,
        "props": {
            "label": "Radio option",
            "checked": True,
            "activeColor": "#8a2be2",
            "color": "#e0e0e0",
            "fontSize": 15,
        },
        "fields": {
            "label": "text",
            "checked": "boolean",
            "activeColor": "color",
            "color": "color",
            "fontSize": "number",
        },
    },
    "SearchBar": {
        "description": "Search input with a leading search icon.",
        "width": 240,
        "height": 44,
        "props": {
            "placeholder": "Search...",
            "background": "#1e1e3a",
            "color": "#e0e0e0",
            "borderColor": "#3a3a5c",
            "fontSize": 14,
            "borderRadius": 999,
        },
        "fields": {
            "placeholder": "text",
            "background": "color",
            "color": "color",
            "borderColor": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "Badge": {
        "description": "Compact pill badge for labels and status.",
        "width": 72,
        "height": 28,
        "props": {
            "label": "New",
            "background": "#8a2be2",
            "color": "#ffffff",
            "fontSize": 12,
            "borderRadius": 999,
        },
        "fields": {
            "label": "text",
            "background": "color",
            "color": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "Link": {
        "description": "Inline text link with optional underline.",
        "width": 120,
        "height": 28,
        "props": {
            "text": "Learn more",
            "color": "#a855f7",
            "fontSize": 15,
            "underline": True,
        },
        "fields": {
            "text": "text",
            "color": "color",
            "fontSize": "number",
            "underline": "boolean",
        },
    },
    "Alert": {
        "description": "Inline alert banner with an accent bar.",
        "width": 280,
        "height": 64,
        "props": {
            "message": "This is an alert message.",
            "background": "#2a1f4a",
            "color": "#e0e0e0",
            "accentColor": "#fbbf24",
            "fontSize": 14,
            "borderRadius": 12,
        },
        "fields": {
            "message": "text",
            "background": "color",
            "color": "color",
            "accentColor": "color",
            "fontSize": "number",
            "borderRadius": "number",
        },
    },
    "Circle": {
        "description": "Filled circle / ellipse shape with optional border.",
        "width": 96,
        "height": 96,
        "props": {
            "background": "#8a2be2",
            "borderColor": "#a855f7",
            "borderWidth": 0,
        },
        "fields": {
            "background": "color",
            "borderColor": "color",
            "borderWidth": "number",
        },
    },
}

WIDGET_TYPES = tuple(WIDGET_SPECS.keys())


def get_widget_spec(widget_type: str) -> dict[str, Any]:
    spec = WIDGET_SPECS.get(widget_type)
    if spec is None:
        raise ValueError(
            f"Unknown widget type {widget_type!r}. Available: {', '.join(WIDGET_TYPES)}"
        )
    return copy.deepcopy(spec)


def widget_defaults(widget_type: str) -> dict[str, Any]:
    return get_widget_spec(widget_type)["props"]


def merge_default_props(widget_type: str, props: dict[str, Any] | None) -> dict[str, Any]:
    merged = widget_defaults(widget_type)
    if props:
        merged.update(copy.deepcopy(props))
    return merged


def normalize_component(
    component: Component,
    canvas_width: float = DEFAULT_CANVAS_WIDTH,
    canvas_height: float = DEFAULT_CANVAS_HEIGHT,
) -> Component:
    max_width = max(number(canvas_width, DEFAULT_CANVAS_WIDTH, minimum=MIN_SIZE), MIN_SIZE)
    max_height = max(number(canvas_height, DEFAULT_CANVAS_HEIGHT, minimum=MIN_SIZE), MIN_SIZE)
    width = min(max(number(component.width, 100), MIN_SIZE), max_width)
    height = min(max(number(component.height, 40), MIN_SIZE), max_height)
    x = min(max(number(component.x, 0), 0), max_width - width)
    y = min(max(number(component.y, 0), 0), max_height - height)
    return component.model_copy(
        update={
            "x": x,
            "y": y,
            "width": width,
            "height": height,
            "props": copy.deepcopy(component.props),
        }
    )


def normalize_with_defaults(
    component: Component,
    canvas_width: float = DEFAULT_CANVAS_WIDTH,
    canvas_height: float = DEFAULT_CANVAS_HEIGHT,
) -> Component:
    spec = WIDGET_SPECS[component.type]
    updates: dict[str, Any] = {
        "props": merge_default_props(component.type, component.props)
    }
    if "width" not in component.model_fields_set:
        updates["width"] = spec["width"]
    if "height" not in component.model_fields_set:
        updates["height"] = spec["height"]
    return normalize_component(
        component.model_copy(update=updates),
        canvas_width=canvas_width,
        canvas_height=canvas_height,
    )


def new_component_id(existing_ids: set[str] | None = None) -> str:
    existing = existing_ids or set()
    while True:
        candidate = f"w-{uuid.uuid4().hex[:8]}"
        if candidate not in existing:
            return candidate


def build_component(
    widget_type: str,
    *,
    x: float | None = None,
    y: float | None = None,
    width: float | None = None,
    height: float | None = None,
    props: dict[str, Any] | None = None,
    component_id: str | None = None,
    existing_ids: set[str] | None = None,
    existing_count: int = 0,
    canvas_width: float = DEFAULT_CANVAS_WIDTH,
    canvas_height: float = DEFAULT_CANVAS_HEIGHT,
) -> Component:
    spec = get_widget_spec(widget_type)
    final_width = width if width is not None else spec["width"]
    final_height = height if height is not None else spec["height"]
    canvas_w = max(number(canvas_width, DEFAULT_CANVAS_WIDTH, minimum=MIN_SIZE), MIN_SIZE)
    canvas_h = max(number(canvas_height, DEFAULT_CANVAS_HEIGHT, minimum=MIN_SIZE), MIN_SIZE)
    offset = (existing_count % 6) * 16
    final_x = (
        x
        if x is not None
        else (canvas_w - number(final_width, spec["width"])) / 2 + offset - 40
    )
    final_y = (
        y
        if y is not None
        else (canvas_h - number(final_height, spec["height"])) / 2 + offset - 80
    )
    existing = existing_ids or set()
    cid = component_id or new_component_id(existing)
    if cid in existing:
        raise ValueError(f"Component id {cid!r} already exists")
    component = Component(
        id=cid,
        type=widget_type,
        x=final_x,
        y=final_y,
        width=final_width,
        height=final_height,
        props=merge_default_props(widget_type, props),
    )
    return normalize_component(component, canvas_width=canvas_w, canvas_height=canvas_h)


def get_widget_catalog() -> dict[str, Any]:
    return {
        "canvas": {
            "width": DEFAULT_CANVAS_WIDTH,
            "height": DEFAULT_CANVAS_HEIGHT,
            "min_size": MIN_SIZE,
            "min_canvas_size": MIN_CANVAS_SIZE,
            "max_canvas_size": MAX_CANVAS_SIZE,
            "presets": list(CANVAS_PRESETS),
        },
        "targets": [
            {"id": target, **TARGET_META[target]} for target in TARGET_IDS
        ],
        "icons": list(ICON_NAMES),
        "widget_types": list(WIDGET_TYPES),
        "widgets": {
            widget_type: {
                "description": spec["description"],
                "width": spec["width"],
                "height": spec["height"],
                "default_props": spec["props"],
                "fields": spec["fields"],
            }
            for widget_type, spec in WIDGET_SPECS.items()
        },
    }
