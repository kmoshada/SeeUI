import hmac
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from mcp.server.transport_security import TransportSecuritySettings
from starlette.datastructures import Headers

from app.env import get_env
from app.mcp_server import mcp
from app.routes import catalog, export, live, projects, sessions, templates
from app.sessions import SessionError

logger = logging.getLogger(__name__)


def _static_dir() -> Path | None:
    configured = (get_env("STATIC_DIR", "") or "").strip()
    candidate = (
        Path(configured)
        if configured
        else Path(__file__).resolve().parent.parent / "static"
    )
    if candidate.is_dir() and (candidate / "index.html").is_file():
        return candidate
    return None


def _mcp_transport_security() -> TransportSecuritySettings:
    hosts = [
        value.strip()
        for value in (get_env("MCP_ALLOWED_HOSTS", "") or "").split(",")
        if value.strip()
    ]
    origins = [
        value.strip()
        for value in (get_env("MCP_ALLOWED_ORIGINS", "") or "").split(",")
        if value.strip()
    ]
    if hosts or origins:
        return TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=hosts,
            allowed_origins=origins,
        )
    return TransportSecuritySettings(enable_dns_rebinding_protection=False)


# Streamable HTTP MCP app; mounted at the root below so its /mcp route is served.
mcp_http_app = mcp.streamable_http_app(
    streamable_http_path="/mcp",
    transport_security=_mcp_transport_security(),
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    token = (get_env("MCP_TOKEN", "") or "").strip()
    if not token:
        logger.warning(
            "SEEUI_MCP_TOKEN is not set. /mcp is accessible without authentication. "
            "Set SEEUI_MCP_TOKEN before exposing this server beyond localhost."
        )
    async with mcp.session_manager.run():
        yield


class MCPAuthMiddleware:
    """Require a bearer token on /mcp when SEEUI_MCP_TOKEN is configured."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope.get("path", "")
            method = scope.get("method", "GET")
            border = path == "/mcp" or path.startswith("/mcp/")
            if border and method != "OPTIONS":
                token = (get_env("MCP_TOKEN", "") or "").strip()
                if token:
                    headers = Headers(scope=scope)
                    authorization = headers.get("authorization", "")
                    expected = f"Bearer {token}"
                    if not hmac.compare_digest(authorization, expected):
                        response = JSONResponse(
                            status_code=401,
                            content={"detail": "Invalid or missing MCP token"},
                            headers={"WWW-Authenticate": "Bearer"},
                        )
                        await response(scope, receive, send)
                        return
        await self.app(scope, receive, send)


app = FastAPI(
    title="SeeUI API",
    version="0.5.0",
    description=(
        "Turns a JSON design into Kivy, React, Flutter, or Flet source code, "
        "with live collaborative sessions and a self-hosted MCP endpoint at /mcp."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(MCPAuthMiddleware)


@app.exception_handler(SessionError)
async def session_error_handler(request: Request, exc: SessionError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


app.include_router(export.router)
app.include_router(projects.router)
app.include_router(templates.router)
app.include_router(catalog.router)
app.include_router(sessions.router)
app.include_router(live.router)


class _FallbackApp:
    """Route /mcp to the MCP Streamable HTTP app and serve static SPA files otherwise."""

    def __init__(self, mcp_app, static_dir: Path | None):
        self.mcp_app = mcp_app
        self.static_dir = static_dir.resolve() if static_dir is not None else None

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and self.static_dir is not None:
            path = scope.get("path", "")
            method = scope.get("method", "GET")
            is_mcp = path == "/mcp" or path.startswith("/mcp/")
            if not is_mcp and method in ("GET", "HEAD"):
                rel = path.lstrip("/")
                if rel:
                    candidate = (self.static_dir / rel).resolve()
                    if candidate.is_relative_to(self.static_dir) and candidate.is_file():
                        await FileResponse(candidate)(scope, receive, send)
                        return
                await FileResponse(self.static_dir / "index.html")(scope, receive, send)
                return
        await self.mcp_app(scope, receive, send)


static_dir = _static_dir()


@app.get("/health", tags=["health"])
@app.get("/api/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


if static_dir is None:

    @app.get("/", tags=["health"])
    def root() -> dict[str, str]:
        return {
            "message": "SeeUI backend is running",
            "docs": "/docs",
            "mcp": "/mcp",
        }


# Mounted last so every API/WebSocket route above wins over the catch-all.
app.mount("/", _FallbackApp(mcp_http_app, static_dir))
