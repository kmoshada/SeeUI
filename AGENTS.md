# seeUI

A web-based visual UI builder. Drag widgets onto a configurable canvas, edit
their content, style, and layout, then export the same design as source code
for **Kivy (Python)**, **React (JSX)**, **Flutter (Dart)**, or **Flet (Python)**.

## Architecture

```text
seeUI/
├── README.md
├── LICENSE
└── SeeUI/
    ├── docker-compose.yml
    ├── backend/    # FastAPI + uv + MCP server
    └── frontend/   # React 19 (CRA) + @dnd-kit
```

- **Backend (`SeeUI/backend/`)**
  - `app/main.py` — FastAPI app, CORS, MCP mount/auth, lifespan.
  - `app/{models,widgets,templates,scaffolds,sessions}.py` — shared data models, widget catalog, starter templates, project scaffolds, live sessions and review workflow.
  - `app/routes/` — REST endpoints (`/api/generate`, `/api/projects`, `/api/templates`, `/api/widgets`, `/api/sessions`) and the WebSocket route (`/ws/sessions/{id}`).
  - `app/mcp_server.py` — MCP tools exposed at `/mcp`.
  - `app/generators/` — code generators for Kivy, React, Flutter, and Flet (`registry.py` maps targets; `utils.py` holds shared helpers).
  - `tests/` — pytest suite.
- **Frontend (`SeeUI/frontend/`)**
  - `src/components/` — editor UI: toolbar, toolbox, layers, canvas, properties, code viewer, and widget previews.
  - `src/hooks/` — document history and live-session state.
  - `src/lib/` — API client, constants, icons, and utilities.
- **Deployment** — a Dockerfile per service, plus `nginx.conf` for the frontend and `docker-compose.yml` at the `SeeUI/` root.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
---

## Github

Rules: 
- DO not commite or push the code