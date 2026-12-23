"""Environment helpers with legacy UI_MAKER_* fallback."""

from __future__ import annotations

import os
from pathlib import Path


def get_env(name: str, default: str | None = None) -> str | None:
    """Return SEEUI_<name>, falling back to legacy UI_MAKER_<name>."""
    value = os.environ.get(f"SEEUI_{name}")
    if value is None:
        value = os.environ.get(f"UI_MAKER_{name}")
    return default if value is None else value


def public_app_url() -> str:
    """Return the public frontend base URL used to build share and live links."""
    raw = (get_env("PUBLIC_URL", "http://localhost:3000") or "").strip()
    return (raw or "http://localhost:3000").rstrip("/")


def default_data_dir() -> Path | None:
    """Return the configured data directory, or the backend-local .data folder."""
    raw = get_env("DATA_DIR")
    if raw is None:
        return Path(__file__).resolve().parent.parent / ".data"
    raw = raw.strip()
    if raw.lower() in {"", "none", "off", "0"}:
        return None
    return Path(raw).expanduser()
