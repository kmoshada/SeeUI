from fastapi import APIRouter, Response

from app.generators.registry import GENERATORS
from app.models import GenerateRequest, GenerateResponse
from app.scaffolds import build_archive

router = APIRouter(prefix="/api", tags=["generate"])


@router.post("/generate", response_model=GenerateResponse)
def generate_code(request: GenerateRequest) -> GenerateResponse:
    generator = GENERATORS[request.target]
    files = generator(
        request.components,
        canvas_width=request.canvas_width,
        canvas_height=request.canvas_height,
    )
    return GenerateResponse(target=request.target, files=files)


@router.post("/generate/archive")
def generate_archive(request: GenerateRequest) -> Response:
    """Download a runnable project ZIP with scaffold files and design JSON."""
    filename, content = build_archive(
        request.target,
        request.components,
        request.canvas_width,
        request.canvas_height,
        name=request.name,
    )
    return Response(
        content=content,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
