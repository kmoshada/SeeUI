from fastapi import APIRouter, HTTPException

from app.templates import get_template, get_template_catalog

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.get("")
def list_templates() -> dict:
    """Return starter template summaries."""
    return {"templates": get_template_catalog()}


@router.get("/{template_id}")
def load_template(template_id: str) -> dict:
    """Return a starter template with its canvas size and components."""
    try:
        template = get_template(template_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    payload = template.copy()
    payload["components"] = [
        component.model_dump(mode="json") for component in template["components"]
    ]
    return payload
