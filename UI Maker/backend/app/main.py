import hmac
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from mcp.server.transport_security import TransportSecuritySettings
from starlette.datastructures import Headers

from app.mcp_server import mcp
from app.routes import catalog, export, live, projects, sessions, templates
from app.sessions import SessionError


def _mcp_transport_security() -> TransportSecuritySettings:
    hosts = [
        value.strip()
        for value in os.environ.get("UI_MAKER_MCP_ALLOWED_HOSTS", "").split(",")
        if value.strip()
    ]
    origins = [
        value.strip()
        for value in os.environ.get("UI_MAKER_MCP_ALLOWED_ORIGINS", "").split(",")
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
    async with mcp.session_manager.run():
        yield


class MCPAuthMiddleware:
    """Require a bearer token on /mcp when UI_MAKER_MCP_TOKEN is configured."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope.get("path", "")
            method = scope.get("method", "GET")
            border = path == "/mcp" or path.startswith("/mcp/")
            if border and method != "OPTIONS":
                token = os.environ.get("UI_MAKER_MCP_TOKEN", "").strip()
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
    title="UI Maker API",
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


@app.get("/", tags=["health"])
def root() -> dict[str, str]:
    return {
        "message": "UI Maker backend is running",
        "docs": "/docs",
        "mcp": "/mcp",
    }


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


# Mounted last so every API/WebSocket route above wins over the MCP catch-all.
app.mount("/", mcp_http_app)
