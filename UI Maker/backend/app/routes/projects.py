from fastapi import APIRouter, HTTPException

from app.models import Project

router = APIRouter(prefix="/api/projects", tags=["projects"])

# Demo storage only: projects are lost when the server restarts.
projects_db: dict[str, Project] = {}


@router.get("")
def list_projects() -> list[Project]:
    return list(projects_db.values())


@router.post("", status_code=201)
def save_project(project: Project) -> dict[str, str]:
    projects_db[project.id] = project
    return {"status": "saved", "id": project.id}


@router.get("/{project_id}")
def load_project(project_id: str) -> Project:
    project = projects_db.get(project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project
