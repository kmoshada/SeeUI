from fastapi import APIRouter

from app.widgets import get_widget_catalog

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/widgets")
def list_widgets() -> dict:
    """Return the canonical widget catalog, defaults, targets, and icon names."""
    return get_widget_catalog()
