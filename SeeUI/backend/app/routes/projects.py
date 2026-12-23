from fastapi import APIRouter, HTTPException

from app.models import Project, ProjectShare, ProjectVersion
from app.projects_store import project_store

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("")
def list_projects() -> list[Project]:
    return project_store.list_projects()


@router.post("", status_code=201)
def save_project(project: Project) -> dict[str, str | int]:
    saved, version = project_store.save_project(project)
    return {"status": "saved", "id": saved.id, "version": version}


@router.get("/shares/{share_id}")
def get_shared_project(share_id: str) -> dict[str, object]:
    found = project_store.get_share(share_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Shared project not found")
    project, share = found
    return {"project": project.model_dump(mode="json"), "share": share.model_dump(mode="json")}


@router.get("/{project_id}")
def load_project(project_id: str) -> Project:
    project = project_store.get_project(project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.delete("/{project_id}")
def delete_project(project_id: str) -> dict[str, str]:
    if not project_store.delete_project(project_id):
        raise HTTPException(status_code=404, detail="Project not found")
    return {"status": "deleted", "id": project_id}


@router.get("/{project_id}/versions")
def list_project_versions(project_id: str) -> list[ProjectVersion]:
    if project_store.get_project(project_id) is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project_store.list_versions(project_id)


@router.get("/{project_id}/versions/{version}")
def get_project_version(project_id: str, version: int) -> Project:
    project = project_store.get_version(project_id, version)
    if project is None:
        raise HTTPException(status_code=404, detail="Project version not found")
    return project


@router.post("/{project_id}/versions/{version}/restore", status_code=201)
def restore_project_version(project_id: str, version: int) -> dict[str, str | int]:
    restored = project_store.restore_version(project_id, version)
    if restored is None:
        raise HTTPException(status_code=404, detail="Project version not found")
    project, new_version = restored
    return {"status": "restored", "id": project.id, "version": new_version}


@router.post("/{project_id}/share", status_code=201)
def create_project_share(project_id: str) -> ProjectShare:
    share = project_store.create_share(project_id)
    if share is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return share
