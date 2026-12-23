"""Shared helpers used by the code generators."""

from __future__ import annotations

import json
import math
import re

_HEX_RE = re.compile(r"^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")

ICON_NAMES = (
    "add",
    "home",
    "settings",
    "favorite",
    "star",
    "check",
    "close",
    "edit",
    "delete",
    "search",
    "menu",
    "notifications",
    "arrow_forward",
    "person",
)

_KIVY_ICONS = {
    "add": "plus",
    "home": "home",
    "settings": "cog",
    "favorite": "heart",
    "star": "star",
    "check": "check",
    "close": "close",
    "edit": "pencil",
    "delete": "delete",
    "search": "magnify",
    "menu": "menu",
    "notifications": "bell",
    "arrow_forward": "arrow-right",
    "person": "account",
}

_FLUTTER_ICONS = {
    "add": "Icons.add",
    "home": "Icons.home",
    "settings": "Icons.settings",
    "favorite": "Icons.favorite",
    "star": "Icons.star",
    "check": "Icons.check",
    "close": "Icons.close",
    "edit": "Icons.edit",
    "delete": "Icons.delete",
    "search": "Icons.search",
    "menu": "Icons.menu",
    "notifications": "Icons.notifications",
    "arrow_forward": "Icons.arrow_forward",
    "person": "Icons.person",
}

_FLET_ICONS = {
    "add": "ft.Icons.ADD",
    "home": "ft.Icons.HOME",
    "settings": "ft.Icons.SETTINGS",
    "favorite": "ft.Icons.FAVORITE",
    "star": "ft.Icons.STAR",
    "check": "ft.Icons.CHECK",
    "close": "ft.Icons.CLOSE",
    "edit": "ft.Icons.EDIT",
    "delete": "ft.Icons.DELETE",
    "search": "ft.Icons.SEARCH",
    "menu": "ft.Icons.MENU",
    "notifications": "ft.Icons.NOTIFICATIONS",
    "arrow_forward": "ft.Icons.ARROW_FORWARD",
    "person": "ft.Icons.PERSON",
}

_SVG_PATHS = {
    "add": "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
    "home": "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
    "settings": (
        "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58"
        "c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96"
        "c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84"
        "c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96"
        "c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58"
        "c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61"
        "l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54"
        "c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54"
        "c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32"
        "c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6"
        "s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"
    ),
    "favorite": (
        "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3"
        "c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5"
        "c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
    ),
    "star": (
        "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24"
        "l5.46 4.73L5.82 21z"
    ),
    "check": "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
    "close": (
        "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19"
        "12 13.41 17.59 19 19 17.59 13.41 12z"
    ),
    "edit": (
        "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04"
        "c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83"
        "3.75 3.75 1.83-1.83z"
    ),
    "delete": (
        "M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"
    ),
    "search": (
        "M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3"
        "S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99"
        "L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5"
        "11.99 14 9.5 14z"
    ),
    "menu": "M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z",
    "notifications": (
        "M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32"
        "V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5"
        "l-2 2v1h16v-1l-2-2z"
    ),
    "arrow_forward": "M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z",
    "person": (
        "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2"
        "c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
    ),
}


def normalize_hex(value: object, fallback: str = "#000000") -> str:
    """Return a lowercase ``#rrggbb`` color, falling back on invalid input."""
    if not isinstance(value, str):
        return fallback
    value = value.strip()
    if not value.startswith("#"):
        value = f"#{value}"
    if not _HEX_RE.match(value):
        return fallback
    if len(value) == 4:
        value = "#" + "".join(char * 2 for char in value[1:])
    return value.lower()


def hex_to_rgba(value: object, fallback: str = "#000000") -> tuple[float, float, float, float]:
    color = normalize_hex(value, fallback)
    red, green, blue = (int(color[index : index + 2], 16) / 255.0 for index in (1, 3, 5))
    return (red, green, blue, 1.0)


def flutter_color(value: object, fallback: str = "#000000") -> str:
    color = normalize_hex(value, fallback)
    return f"Color(0xFF{color[1:].upper()})"


def number(value: object, fallback: float, minimum: float | None = None) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return fallback
    if not math.isfinite(result):
        return fallback
    if minimum is not None:
        result = max(minimum, result)
    return result


def bounded(value: object, fallback: float, minimum: float, maximum: float) -> float:
    return min(max(number(value, fallback), minimum), maximum)


def boolean(value: object, fallback: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"1", "true", "yes", "on"}:
            return True
        if normalized in {"0", "false", "no", "off", ""}:
            return False
    return fallback


def format_number(value: object, fallback: float = 0.0, minimum: float | None = None) -> str:
    result = number(value, fallback, minimum)
    if result.is_integer():
        return str(int(result))
    return f"{result:.1f}"


def format_decimal(value: object, fallback: float = 0.0, digits: int = 3) -> str:
    """Format a float without trailing zeros, keeping up to ``digits`` decimals."""
    result = number(value, fallback)
    text = f"{result:.{digits}f}".rstrip("0").rstrip(".")
    return "0" if text in {"", "-0"} else text


def python_string(value: object) -> str:
    """A double-quoted Python string literal (JSON strings are valid Python)."""
    return json.dumps(str(value), ensure_ascii=False)


def python_list(values: list[str]) -> str:
    return "[" + ", ".join(python_string(value) for value in values) + "]"


def js_string(value: object) -> str:
    """A double-quoted JavaScript string literal."""
    return json.dumps(str(value), ensure_ascii=False)


def dart_string(value: object) -> str:
    """A single-quoted Dart string literal with interpolation escaped."""
    escaped = (
        str(value)
        .replace("\\", "\\\\")
        .replace("'", "\\'")
        .replace("$", "\\$")
        .replace("\r", "\\r")
        .replace("\n", "\\n")
        .replace("\t", "\\t")
    )
    return f"'{escaped}'"


def normalize_options(value: object, fallback: tuple[str, ...] = ()) -> list[str]:
    """Parse a comma-separated string or list into unique, non-empty options."""
    if isinstance(value, str):
        candidates = value.split(",")
    elif isinstance(value, (list, tuple)):
        candidates = [str(item) for item in value]
    else:
        candidates = []
    options: list[str] = []
    for candidate in candidates:
        cleaned = candidate.strip()
        if cleaned and cleaned not in options:
            options.append(cleaned)
    if not options:
        options = list(fallback) or ["Option 1", "Option 2", "Option 3"]
    return options


def normalize_choice(value: object, options: list[str]) -> str:
    if isinstance(value, str) and value in options:
        return value
    return options[0]


def normalize_icon(value: object, fallback: str = "star") -> str:
    if isinstance(value, str):
        key = value.strip().lower().replace("-", "_").replace(" ", "_")
        if key in ICON_NAMES:
            return key
    return fallback


def kivy_icon_name(value: object) -> str:
    return _KIVY_ICONS[normalize_icon(value)]


def flutter_icon_name(value: object) -> str:
    return _FLUTTER_ICONS[normalize_icon(value)]


def flet_icon_name(value: object) -> str:
    return _FLET_ICONS[normalize_icon(value)]


def svg_icon_path(value: object) -> str:
    return _SVG_PATHS[normalize_icon(value)]


def range_props(
    props: dict[str, object],
    default_min: float = 0,
    default_max: float = 100,
    default_value: float = 50,
) -> tuple[float, float, float]:
    """Return a valid ``(min, max, value)`` triple for slider-like widgets."""
    low = number(props.get("min"), default_min)
    high = number(props.get("max"), default_max)
    if high <= low:
        high = low + 1
    value = min(max(number(props.get("value"), default_value), low), high)
    return low, high, value


def format_source(text: str) -> str:
    """Normalize generated source line endings, whitespace, and final newline."""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in normalized.splitlines()]
    return "\n".join(lines).rstrip() + "\n"
