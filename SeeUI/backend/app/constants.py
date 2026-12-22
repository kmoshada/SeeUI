"""Shared design-canvas constants and validation."""

from __future__ import annotations

import math
from typing import Any

DEFAULT_CANVAS_WIDTH = 390.0
DEFAULT_CANVAS_HEIGHT = 844.0
MIN_CANVAS_SIZE = 100.0
MAX_CANVAS_SIZE = 10000.0
MIN_WIDGET_SIZE = 24.0

CANVAS_PRESETS = (
    {"id": "mobile_portrait", "label": "Mobile portrait", "width": 390, "height": 844},
    {"id": "mobile_landscape", "label": "Mobile landscape", "width": 844, "height": 390},
    {"id": "tablet", "label": "Tablet", "width": 768, "height": 1024},
    {"id": "desktop", "label": "Desktop", "width": 1440, "height": 900},
    {"id": "widescreen", "label": "Widescreen", "width": 1920, "height": 1080},
)


def validate_canvas_size(width: Any, height: Any) -> tuple[float, float]:
    """Validate arbitrary canvas dimensions and return ``(width, height)`` floats."""
    values: list[float] = []
    for label, raw in (("Canvas width", width), ("Canvas height", height)):
        if isinstance(raw, bool):
            raise ValueError(f"{label} must be a finite number")
        try:
            value = float(raw)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{label} must be a finite number") from exc
        if not math.isfinite(value):
            raise ValueError(f"{label} must be a finite number")
        if value < MIN_CANVAS_SIZE or value > MAX_CANVAS_SIZE:
            raise ValueError(
                f"{label} must be between {MIN_CANVAS_SIZE:g} and {MAX_CANVAS_SIZE:g}"
            )
        values.append(value)
    return values[0], values[1]
