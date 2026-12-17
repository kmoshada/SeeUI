from fastapi import APIRouter

from app.generators.registry import GENERATORS
from app.models import GenerateRequest, GenerateResponse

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
