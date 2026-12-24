from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field

from app.constants import (
    DEFAULT_CANVAS_HEIGHT,
    DEFAULT_CANVAS_WIDTH,
    MAX_CANVAS_SIZE,
    MIN_CANVAS_SIZE,
)

ComponentType = Literal[
    "Button",
    "TextField",
    "Label",
    "Rectangle",
    "Switch",
    "Checkbox",
    "Slider",
    "ProgressBar",
    "Image",
    "Card",
    "FloatingActionButton",
    "Avatar",
    "Divider",
    "Icon",
    "Dropdown",
    "AppBar",
    "TextArea",
    "RadioButton",
    "SearchBar",
    "Badge",
    "Link",
    "Alert",
    "Circle",
]
Target = Literal["kivy", "react", "flutter", "flet"]
SessionStatus = Literal["draft", "pending_review", "approved", "rejected"]
CanvasDimension = Annotated[
    float,
    Field(ge=MIN_CANVAS_SIZE, le=MAX_CANVAS_SIZE, allow_inf_nan=False),
]


class Component(BaseModel):
    """A single widget placed on the design canvas.

    Geometry is stored outside ``props`` so every code generator can position
    the widget identically using absolute coordinates.
    """

    id: str
    type: ComponentType
    x: float = 0
    y: float = 0
    width: float = 100
    height: float = 40
    props: dict[str, Any] = Field(default_factory=dict)


class GenerateRequest(BaseModel):
    target: Target
    components: list[Component] = Field(default_factory=list)
    canvas_width: CanvasDimension = DEFAULT_CANVAS_WIDTH
    canvas_height: CanvasDimension = DEFAULT_CANVAS_HEIGHT
    name: str | None = Field(default=None, max_length=120)


class GenerateResponse(BaseModel):
    target: Target
    files: dict[str, str]


class Project(BaseModel):
    id: str
    name: str
    target: Target = "react"
    canvas_width: CanvasDimension = DEFAULT_CANVAS_WIDTH
    canvas_height: CanvasDimension = DEFAULT_CANVAS_HEIGHT
    components: list[Component] = Field(default_factory=list)
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ProjectVersion(BaseModel):
    version: int
    name: str
    target: Target
    canvas_width: float
    canvas_height: float
    component_count: int
    created_at: datetime


class ProjectShare(BaseModel):
    share_id: str
    project_id: str
    share_url: str
    created_at: datetime


class SessionState(BaseModel):
    """Authoritative state of a shared live design session."""

    id: str
    name: str = "Untitled design"
    target: Target = "react"
    canvas_width: CanvasDimension = DEFAULT_CANVAS_WIDTH
    canvas_height: CanvasDimension = DEFAULT_CANVAS_HEIGHT
    components: list[Component] = Field(default_factory=list)
    revision: int = 1
    status: SessionStatus = "draft"
    review_message: str = ""
    review_comment: str = ""
    review_requested_at: datetime | None = None
    review_decided_at: datetime | None = None
    approved_revision: int | None = None
    approved_files: dict[str, str] | None = None
    created_at: datetime
    updated_at: datetime


class SessionView(SessionState):
    live_url: str


class SessionSummary(BaseModel):
    id: str
    name: str
    target: Target
    canvas_width: float
    canvas_height: float
    revision: int
    status: SessionStatus
    component_count: int
    updated_at: datetime
    live_url: str
    viewers: int = 0
    active: bool = False


class SessionCreate(BaseModel):
    name: str | None = None
    target: Target = "react"
    canvas_width: CanvasDimension = DEFAULT_CANVAS_WIDTH
    canvas_height: CanvasDimension = DEFAULT_CANVAS_HEIGHT
    components: list[Component] = Field(default_factory=list)


class AddOperation(BaseModel):
    op: Literal["add"] = "add"
    component: Component


class UpdateOperation(BaseModel):
    op: Literal["update"] = "update"
    id: str
    x: float | None = None
    y: float | None = None
    width: float | None = None
    height: float | None = None
    props: dict[str, Any] | None = None
    replace_props: bool = False


class DeleteOperation(BaseModel):
    op: Literal["delete"] = "delete"
    id: str


class DuplicateOperation(BaseModel):
    op: Literal["duplicate"] = "duplicate"
    id: str
    new_id: str | None = None


class ReorderOperation(BaseModel):
    op: Literal["reorder"] = "reorder"
    id: str
    direction: Literal["forward", "backward"]


class ReplaceAllOperation(BaseModel):
    op: Literal["replace_all"] = "replace_all"
    components: list[Component]


class ClearOperation(BaseModel):
    op: Literal["clear"] = "clear"


class SetTargetOperation(BaseModel):
    op: Literal["set_target"] = "set_target"
    target: Target


class SetNameOperation(BaseModel):
    op: Literal["set_name"] = "set_name"
    name: str


class SetCanvasOperation(BaseModel):
    op: Literal["set_canvas"] = "set_canvas"
    width: CanvasDimension | None = None
    height: CanvasDimension | None = None


SessionOperation = Annotated[
    AddOperation
    | UpdateOperation
    | DeleteOperation
    | DuplicateOperation
    | ReorderOperation
    | ReplaceAllOperation
    | ClearOperation
    | SetTargetOperation
    | SetNameOperation
    | SetCanvasOperation,
    Field(discriminator="op"),
]


class OperationRequest(BaseModel):
    operations: list[SessionOperation] = Field(min_length=1)
    client_id: str | None = None


class ReviewRequest(BaseModel):
    message: str = ""


class ReviewDecision(BaseModel):
    comment: str = ""


class SessionGenerateRequest(BaseModel):
    target: Target | None = None
