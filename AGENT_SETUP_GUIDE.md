# SeeUI — AI Agent Setup, Skill & Update Guide

This guide explains how to install **SeeUI**, configure the **`seeui-live-design`** skill and MCP server for AI agents, and check for or apply updates.

---

## 1. Prerequisites

- **Docker & Docker Compose** (recommended for single-port self-hosting), **or**
- **Local development tools**:
  - Python 3.12+ and [`uv`](https://docs.astral.sh/uv/)
  - Node.js 20+ and `npm`
- **Git**

---

## 2. Install & Run SeeUI

Clone the repository:

```bash
git clone https://github.com/kmoshada/Python_UI_Maker.git seeUI
cd seeUI
```

### Option A: Single-Container Self-Hosting (Recommended)

Serves the React editor, REST API, WebSockets, and MCP endpoint on a **single port (`8000`)**:

```bash
cd SeeUI
docker compose up -d --build
```

Verify health:

```bash
curl http://localhost:8000/health
```

- **Web Editor**: `http://localhost:8000`
- **MCP Endpoint**: `http://localhost:8000/mcp`
- **API Docs**: `http://localhost:8000/docs`

> **Security**: Before exposing SeeUI beyond `localhost`, set `SEEUI_MCP_TOKEN` (and optionally `SEEUI_MCP_ALLOWED_HOSTS` / `SEEUI_MCP_ALLOWED_ORIGINS`) in your environment or `.env` file. If `SEEUI_MCP_TOKEN` is empty, the server logs a startup warning and `/mcp` accepts unauthenticated requests.

Example `.env` inside `SeeUI/`:

```env
SEEUI_PUBLIC_URL=http://localhost:8000
SEEUI_AUTO_OPEN=0
SEEUI_MCP_TOKEN=your-strong-random-token
SEEUI_MCP_ALLOWED_HOSTS=localhost:8000
SEEUI_MCP_ALLOWED_ORIGINS=http://localhost:8000
```

### Option B: Local Development (Separate Frontend & Backend)

Terminal 1 (backend):

```bash
cd SeeUI/backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Terminal 2 (frontend):

```bash
cd SeeUI/frontend
npm install
npm run dev
```

---

## 3. Set Up the MCP Connection for AI Agents

Add SeeUI as a **Streamable HTTP** MCP server in your AI IDE or agent tool (Antigravity, Claude Code, Codex, OpenCode, Cursor, Windsurf, Cline, etc.):

### Standard JSON config (Antigravity, Cursor, Windsurf, Claude Desktop, and most MCP clients)

```json
{
  "mcpServers": {
    "seeui": {
      "url": "http://localhost:8000/mcp"
    }
  }
}
```

If `SEEUI_MCP_TOKEN` is configured, include the bearer header:

```json
{
  "mcpServers": {
    "seeui": {
      "url": "http://localhost:8000/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_SEEUI_MCP_TOKEN"
      }
    }
  }
}
```

### Tool-specific quick commands / formats

- **Claude Code**:
  ```bash
  claude mcp add --transport http seeui http://localhost:8000/mcp
  # With auth token:
  claude mcp add --transport http seeui http://localhost:8000/mcp \
    --header "Authorization: Bearer YOUR_SEEUI_MCP_TOKEN"
  ```
- **Codex CLI** (`~/.codex/config.toml`):
  ```toml
  [mcp_servers.seeui]
  url = "http://localhost:8000/mcp"
  # Optional if SEEUI_MCP_TOKEN is set:
  # http_headers = { Authorization = "Bearer YOUR_SEEUI_MCP_TOKEN" }
  ```
- **Any other MCP-compatible IDE/agent**: Configure a Streamable HTTP server pointing to `http://localhost:8000/mcp` (and add the `Authorization: Bearer <token>` header when `SEEUI_MCP_TOKEN` is set).

---

## 4. Install the `seeui-live-design` Skill

The skill instructions are maintained in this repository at:

- Root source: `SKILL.md`
- Project skill copies:
  - `.agents/skills/seeui-live-design/SKILL.md`
  - `.opencode/skills/seeui-live-design/SKILL.md`

### Workspace-level setup

If your agent runs inside this repository, the skill is already present under `.agents/skills/seeui-live-design/` and `.opencode/skills/seeui-live-design/`.

### Using the skill in another project (Antigravity, Claude Code, Codex, OpenCode, or any AI tool)

Copy `SKILL.md` into the skills/instructions directory used by your AI IDE or agent tool:

```bash
# Generic / Antigravity / Codex (.agents/skills/)
mkdir -p /path/to/your-project/.agents/skills/seeui-live-design
cp SKILL.md /path/to/your-project/.agents/skills/seeui-live-design/SKILL.md

# Claude Code (.claude/skills/)
mkdir -p /path/to/your-project/.claude/skills/seeui-live-design
cp SKILL.md /path/to/your-project/.claude/skills/seeui-live-design/SKILL.md

# OpenCode (.opencode/skills/)
mkdir -p /path/to/your-project/.opencode/skills/seeui-live-design
cp SKILL.md /path/to/your-project/.opencode/skills/seeui-live-design/SKILL.md
```

- **Global / user-level installs**: Copy `seeui-live-design/SKILL.md` into your tool's global skills folder (e.g., `~/.agents/skills/`, `~/.claude/skills/`, `~/.codex/skills/`, or equivalent).
- **Tools without a `SKILL.md` loader** (e.g., Cursor, Windsurf, Cline, or custom agents): Copy the contents of `SKILL.md` into your tool's project rules/instructions file (such as `.cursor/rules/`, `.windsurfrules`, `AGENTS.md`, or system prompt).

Once installed, restart or reload your AI IDE/agent so it picks up both the MCP server and the `seeui-live-design` skill.

---

## 5. Check for Updates & Update SeeUI

### Check if updates are available

```bash
cd /path/to/seeUI
git fetch origin
git status
git log --oneline HEAD..origin/$(git rev-parse --abbrev-ref HEAD)
```

If `git log` outputs commits, updates are available.

### Update the repository

```bash
git pull origin $(git rev-parse --abbrev-ref HEAD)
```

### Rebuild / restart SeeUI

**If using Docker Compose (single-container):**

```bash
cd SeeUI
docker compose up -d --build
curl http://localhost:8000/health
```

**If running locally:**

```bash
cd SeeUI/backend && uv sync
cd ../frontend && npm install && npm run build
```

Then restart the backend (and frontend dev server if used).

### Refresh copied skill files

If you copied `SKILL.md` into other projects or global skill directories (for Antigravity, Claude Code, Codex, OpenCode, or any other AI tool), re-copy the updated file:

```bash
cp SKILL.md /path/to/your-project/.agents/skills/seeui-live-design/SKILL.md
cp SKILL.md /path/to/your-project/.claude/skills/seeui-live-design/SKILL.md
cp SKILL.md /path/to/your-project/.opencode/skills/seeui-live-design/SKILL.md
```

### Verify after updating (optional)

```bash
cd SeeUI/backend && uv run pytest && uv run ruff check app tests
cd ../frontend && npm test -- --run && npm run build
```

---

## 6. Quick Troubleshooting

| Issue | Fix |
| --- | --- |
| `401 Invalid or missing MCP token` | Ensure the agent sends `Authorization: Bearer <SEEUI_MCP_TOKEN>` matching the server env. |
| Browser does not open on `open_ui_session` | Set `SEEUI_AUTO_OPEN=0` in Docker/remote setups and open the returned `live_url` manually. |
| API/WebSocket calls hit `localhost:8000` on a custom domain | Use the single-container Docker image (built with `VITE_API_URL=""` for same-origin relative URLs). |
| Agent uses stale instructions after updating | Re-copy `SKILL.md` into the agent's skill directory and reload the agent. |
