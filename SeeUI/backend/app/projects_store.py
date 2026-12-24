"""SQLite-backed project store with version history and share links."""

from __future__ import annotations

import secrets
import sqlite3
import threading
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.env import default_data_dir, public_app_url
from app.models import Project, ProjectShare, ProjectVersion

_UNSET = object()


class ProjectStore:
    """Persistent project storage backed by SQLite.

    Each save creates an immutable version snapshot. Shares are read-only
    public tokens that resolve to the latest saved project.
    """

    def __init__(self, data_dir: Path | None | object = _UNSET):
        if data_dir is _UNSET:
            data_dir = default_data_dir()
        self.data_dir: Path | None = data_dir if isinstance(data_dir, Path) else None
        self._lock = threading.RLock()
        if self.data_dir is None:
            db_target = ":memory:"
        else:
            self.data_dir.mkdir(parents=True, exist_ok=True)
            db_target = str(self.data_dir / "projects.sqlite3")
        self._conn = sqlite3.connect(db_target, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._create_schema()

    def _create_schema(self) -> None:
        with self._lock:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    data TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS project_versions (
                    project_id TEXT NOT NULL,
                    version INTEGER NOT NULL,
                    data TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY (project_id, version)
                );
                CREATE TABLE IF NOT EXISTS project_shares (
                    share_id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            self._conn.commit()

    @staticmethod
    def _now() -> datetime:
        return datetime.now(UTC)

    def reset(self) -> None:
        """Delete all persisted projects, versions, and shares (used by tests)."""
        with self._lock:
            self._conn.execute("DELETE FROM project_shares")
            self._conn.execute("DELETE FROM project_versions")
            self._conn.execute("DELETE FROM projects")
            self._conn.commit()

    def list_projects(self) -> list[Project]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT data FROM projects ORDER BY updated_at DESC"
            ).fetchall()
        return [Project.model_validate_json(row["data"]) for row in rows]

    def get_project(self, project_id: str) -> Project | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT data FROM projects WHERE id = ?", (project_id,)
            ).fetchone()
        return Project.model_validate_json(row["data"]) if row else None

    def save_project(self, project: Project) -> tuple[Project, int]:
        now = self._now()
        with self._lock:
            existing = self.get_project(project.id)
            created_at = (
                project.created_at or (existing.created_at if existing else None) or now
            )
            saved = project.model_copy(
                update={
                    "created_at": created_at,
                    "updated_at": now,
                }
            )
            row = self._conn.execute(
                "SELECT COALESCE(MAX(version), 0) AS version "
                "FROM project_versions WHERE project_id = ?",
                (saved.id,),
            ).fetchone()
            version = int(row["version"]) + 1
            payload = saved.model_dump_json()
            self._conn.execute(
                """
                INSERT INTO projects (id, data, created_at, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    data = excluded.data,
                    updated_at = excluded.updated_at
                """,
                (saved.id, payload, created_at.isoformat(), now.isoformat()),
            )
            self._conn.execute(
                """
                INSERT INTO project_versions (project_id, version, data, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (saved.id, version, payload, now.isoformat()),
            )
            self._conn.commit()
        return saved, version

    def delete_project(self, project_id: str) -> bool:
        with self._lock:
            cursor = self._conn.execute(
                "DELETE FROM projects WHERE id = ?", (project_id,)
            )
            self._conn.execute(
                "DELETE FROM project_versions WHERE project_id = ?", (project_id,)
            )
            self._conn.execute(
                "DELETE FROM project_shares WHERE project_id = ?", (project_id,)
            )
            self._conn.commit()
        return cursor.rowcount > 0

    def list_versions(self, project_id: str) -> list[ProjectVersion]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT version, data, created_at FROM project_versions
                WHERE project_id = ? ORDER BY version DESC
                """,
                (project_id,),
            ).fetchall()
        versions: list[ProjectVersion] = []
        for row in rows:
            project = Project.model_validate_json(row["data"])
            versions.append(
                ProjectVersion(
                    version=int(row["version"]),
                    name=project.name,
                    target=project.target,
                    canvas_width=project.canvas_width,
                    canvas_height=project.canvas_height,
                    component_count=len(project.components),
                    created_at=project.updated_at or datetime.fromisoformat(row["created_at"]),
                )
            )
        return versions

    def get_version(self, project_id: str, version: int) -> Project | None:
        with self._lock:
            row = self._conn.execute(
                """
                SELECT data FROM project_versions
                WHERE project_id = ? AND version = ?
                """,
                (project_id, version),
            ).fetchone()
        return Project.model_validate_json(row["data"]) if row else None

    def restore_version(self, project_id: str, version: int) -> tuple[Project, int] | None:
        snapshot = self.get_version(project_id, version)
        if snapshot is None:
            return None
        restored = snapshot.model_copy(update={"id": project_id, "updated_at": None})
        return self.save_project(restored)

    def create_share(self, project_id: str) -> ProjectShare | None:
        if self.get_project(project_id) is None:
            return None
        now = self._now()
        share_id = secrets.token_urlsafe(9)
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO project_shares (share_id, project_id, created_at)
                VALUES (?, ?, ?)
                """,
                (share_id, project_id, now.isoformat()),
            )
            self._conn.commit()
        share_url = f"{public_app_url()}/?project={share_id}"
        return ProjectShare(
            share_id=share_id,
            project_id=project_id,
            share_url=share_url,
            created_at=now,
        )

    def get_share(self, share_id: str) -> tuple[Project, ProjectShare] | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT project_id, created_at FROM project_shares WHERE share_id = ?",
                (share_id,),
            ).fetchone()
        if row is None:
            return None
        project = self.get_project(row["project_id"])
        if project is None:
            return None
        share = ProjectShare(
            share_id=share_id,
            project_id=row["project_id"],
            share_url=f"{public_app_url()}/?project={share_id}",
            created_at=datetime.fromisoformat(row["created_at"]),
        )
        return project, share

    def close(self) -> None:  # pragma: no cover - lifecycle helper
        with self._lock:
            self._conn.close()


def project_payload(project: Project) -> dict[str, Any]:
    return project.model_dump(mode="json")


project_store = ProjectStore()
