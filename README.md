# UI Maker

A web-based visual UI builder. Drag widgets onto a configurable canvas, edit
their content, style, and layout, then export the same design as source code
for **Kivy (Python)**, **React (JSX)**, **Flutter (Dart)**, or **Flet (Python)**.

![stack](https://img.shields.io/badge/stack-FastAPI%20%2B%20React%20%2B%20uv-8a2be2)

## Features

- **Visual editor** — freeform canvas with drag-and-drop from the toolbox,
  drag-to-move, corner resize handles, and selection.
- **Any canvas size** — set custom width and height from 100 to 10000 px using
  the canvas size bar (with mobile, tablet, desktop, and widescreen presets);
  widgets are clamped to the new bounds and generated code matches the size.
- **23 widgets** — Button, TextField, TextArea, Label, Rectangle, Circle,
  Switch, Checkbox, RadioButton, Slider, ProgressBar, Image, Card,
  FloatingActionButton, Avatar, Divider, Icon, Dropdown, AppBar, SearchBar,
  Badge, Link, and Alert.
- **Figma-like workspace** — zoom controls from 25% to 200% (buttons, Fit to
  screen, `Ctrl` + mouse wheel, `Ctrl+`/`Ctrl-`/`Ctrl+0`), a Layers panel for
  selecting and reordering widgets, align-to-canvas controls, preview mode, and
  grid snapping.
- **Properties inspector** — data-driven per-widget content and style fields:
  labels, placeholders, colors, font sizes, corner radius, slider ranges,
  progress values, card copy and elevation, image URL/fit, icon picker,
  comma-separated dropdown options, plus X/Y/width/height, z-order, duplicate,
  and delete.
- **Undo / redo** with coalesced edits and a 60-step history.
- **Four code targets** — switch targets in the toolbar and generate code from
  the same design:
  - **Kivy** → `main.py` (Python 3 + KivyMD)
  - **React** → `App.jsx` (React function component with inline styles)
  - **Flutter** → `main.dart` (Flutter stateless widget using a `Stack`)
  - **Flet** → `main.py` (Python + Flet 1.x)
- **MCP live design sessions** — self-hosted MCP server (Streamable HTTP at
  `/mcp`) so AI agents can create and edit the design live in the same browser
  canvas you use. You can co-edit, then **Approve** (freezing the current
  revision and generating code for the target) or **Request changes** with a
  comment; the agent only receives code after approval.
- **Starter templates** — open ready-made screens (Login, Analytics dashboard,
  Profile & settings) from the Templates modal and edit them for any target.
- **Projects & portable JSON** — save and load designs in browser storage, or
  export/import a design JSON file (also compatible with the generated
  `ui-maker.design.json` archive file).
- **Preview & grid snapping** — toggle a chrome-free preview of the canvas, and
  snap drag/drop and resize operations to an 8px grid.
- **Runnable project export (.zip)** — download the generated code with
  framework scaffolding (`package.json` + Vite entry for React, `pubspec.yaml`
  for Flutter, `requirements.txt` for Kivy/Flet, README, and design JSON).
- **Code viewer** — file tabs, line count, copy to clipboard, single-file or
  project ZIP download, and a stale indicator when the design changes after
  generating.
- **uv-powered backend** — `pyproject.toml` + `uv.lock`, Python 3.12.
- **Docker Compose** — backend on `:8000`, nginx-served frontend on `:3000`,
  and a persisted `ui-maker-data` volume for live sessions.

## Architecture

```text
Python_UI_Maker/
├── docker-compose.yml
├── LICENSE
├── README.md
└── UI Maker/
    ├── backend/                  # FastAPI + uv + MCP server
    │   ├── pyproject.toml
    │   ├── uv.lock
    │   ├── Dockerfile
    │   ├── app/
    │   │   ├── main.py           # FastAPI app, CORS, MCP mount/auth, lifespan
    │   │   ├── models.py         # Component, session, operation, review models
    │   │   ├── widgets.py        # widget catalog/defaults shared with frontend
    │   │   ├── templates.py      # starter templates shared by REST + MCP
    │   │   ├── scaffolds.py      # runnable project scaffolds + ZIP archives
    │   │   ├── sessions.py       # live session store, review workflow, WS broadcast
    │   │   ├── mcp_server.py     # MCPServer tools exposed at /mcp
    │   │   ├── routes/
    │   │   │   ├── export.py     # POST /api/generate + /api/generate/archive
    │   │   │   ├── projects.py   # /api/projects (in-memory demo)
    │   │   │   ├── templates.py  # GET /api/templates
    │   │   │   ├── catalog.py    # GET /api/widgets
    │   │   │   ├── sessions.py   # /api/sessions + review workflow
    │   │   │   └── live.py       # /ws/sessions/{id} WebSocket
    │   │   └── generators/
    │   │       ├── registry.py   # target -> generator
    │   │       ├── kivy_gen.py
    │   │       ├── react_gen.py
    │   │       ├── flutter_gen.py
    │   │       ├── flet_gen.py
    │   │       └── utils.py      # colors, numbers, icons, escaping
    │   └── tests/                # pytest
    └── frontend/                 # React 19 (CRA) + @dnd-kit
        ├── src/
        │   ├── components/
        │   │   ├── Editor.jsx        # state, drag/drop, shortcuts, live sync
        │   │   ├── Toolbar.jsx
        │   │   ├── LiveBar.jsx       # live status bar + review banner
        │   │   ├── Toolbox.jsx
        │   │   ├── LayersPanel.jsx  # layer list, select and reorder
        │   │   ├── Canvas.jsx
        │   │   ├── CanvasItem.jsx
        │   │   ├── PropertiesPanel.jsx
        │   │   ├── CodeViewer.jsx
        │   │   ├── WidgetRenderer.jsx
        │   │   └── widgets/          # previews for all 23 widgets
        │   ├── hooks/{useDocumentHistory,useLiveSession}.js
        │   └── lib/{api,constants,icons,utils}.js
        └── Dockerfile + nginx.conf
```

### How generation works

1. The frontend holds a list of components with absolute geometry:

   ```json
   {
     "id": "c1",
     "type": "Button",
     "x": 24,
     "y": 32,
     "width": 140,
     "height": 48,
     "props": { "label": "Click me", "background": "#8a2be2" }
   }
   ```

2. Clicking **Generate** calls `POST /api/generate` with `{ target, components }`.
3. The backend picks the generator from the registry and returns a map of file
   names to source code.
4. The code panel shows the generated files for copying or download.

## Quick start (Docker)

Prerequisites: Docker with the `compose` plugin.

```bash
cd "UI Maker"
docker compose up --build
```

- Frontend: <http://localhost:3000>
- Backend API docs: <http://localhost:8000/docs>
- Self-hosted MCP endpoint: <http://localhost:8000/mcp> (Streamable HTTP)
- Session JSON files are persisted in the `ui-maker-data` Docker volume
  mounted at `/data` inside the backend container.

For a shared deployment, set environment variables when starting Compose:

```bash
UI_MAKER_PUBLIC_URL=http://localhost:3000 \
UI_MAKER_MCP_TOKEN=change-me \
docker compose up --build
```

The token is sent as `Authorization: Bearer change-me` to `/mcp` only. The
browser editor, REST API, and WebSocket are not authenticated — keep them on
localhost or behind your own reverse-proxy/auth layer.

### Run only the MCP server (Docker)

If you only need the MCP server (without the frontend UI), you can run just the
`backend` service:

**Option A: Docker Compose (recommended)**

```bash
cd "UI Maker"
docker compose up --build backend
```

Run in the background with `-d`, and optionally set a bearer token:

```bash
cd "UI Maker"
UI_MAKER_MCP_TOKEN=change-me docker compose up -d --build backend
```

**Option B: Standalone Docker (without Compose)**

```bash
cd "UI Maker/backend"
docker build -t ui-maker-mcp .
docker run -d --name ui-maker-mcp \
  -p 8000:8000 \
  -v ui-maker-data:/data \
  -e UI_MAKER_DATA_DIR=/data \
  -e UI_MAKER_MCP_TOKEN=change-me \
  ui-maker-mcp
```

*(Omit `-e UI_MAKER_MCP_TOKEN=change-me` if you do not want bearer-token auth.)*

**Connect your MCP client:**

- **Endpoint:** `http://localhost:8000/mcp` (Streamable HTTP)

- **Claude Code:**
  ```bash
  claude mcp add --transport http ui-maker http://localhost:8000/mcp \
    --header "Authorization: Bearer change-me"
  ```

- **Codex** (`~/.codex/config.toml`):
  ```toml
  [mcp_servers.ui-maker]
  url = "http://localhost:8000/mcp"
  bearer_token_env_var = "UI_MAKER_MCP_TOKEN"
  ```
  *(Omit `bearer_token_env_var` if `UI_MAKER_MCP_TOKEN` is not set.)*

- **Antigravity** (`~/.gemini/antigravity/mcp_config.json`):
  ```json
  {
    "mcpServers": {
      "ui-maker": {
        "serverUrl": "http://localhost:8000/mcp",
        "headers": {
          "Authorization": "Bearer change-me"
        }
      }
    }
  }
  ```

- **OpenCode** (`opencode.json` or `~/.config/opencode/opencode.json`):
  ```json
  {
    "mcp": {
      "ui-maker": {
        "type": "remote",
        "url": "http://localhost:8000/mcp",
        "headers": {
          "Authorization": "Bearer change-me"
        }
      }
    }
  }
  ```

- **Other MCP clients (generic JSON):**
  ```json
  {
    "mcpServers": {
      "ui-maker": {
        "type": "http",
        "url": "http://localhost:8000/mcp",
        "headers": { "Authorization": "Bearer change-me" }
      }
    }
  }
  ```

## Local development

### Backend (uv)

Prerequisites: [uv](https://docs.astral.sh/uv/) (it will fetch Python 3.12 if
needed).

```bash
cd "UI Maker/backend"
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Tests and lint:

```bash
uv run pytest
uv run ruff check .
```

### Frontend (npm)

Prerequisites: Node.js 18+.

```bash
cd "UI Maker/frontend"
npm install
npm start
```

The app calls the backend at `http://localhost:8000` by default. Override with
`REACT_APP_API_URL` if needed:

```bash
REACT_APP_API_URL=http://localhost:9000 npm start
```

Build and tests:

```bash
npm run build
npm test -- --watchAll=false
```

## Using the editor

1. **Add a widget** — drag a tile from the Widgets panel onto the canvas, or
   press `+` on a tile to add it near the center.
2. **Select / move / resize** — click a widget to select it; drag it to move;
   drag the corner handle to resize.
3. **Edit properties** — the right panel edits widget-specific content and
   style, plus X/Y/width/height. Use the Arrange buttons for z-order,
   duplicate, and delete.
4. **Resize the canvas** — enter any width/height from 100 to 10000 px in the
   canvas size bar and click **Apply**, or choose a preset (mobile portrait,
   mobile landscape, tablet, desktop, widescreen). Widgets outside the new
   bounds are clamped automatically.
5. **Pick a target** — Kivy, React, Flutter, or Flet in the toolbar.
6. **Or start from a template** — click **Templates**, choose a screen, and the
   canvas is replaced with editable widgets sized for that template.
7. **Save or transfer work** — click **Projects** to save designs in this
   browser, load them later, or export/import portable design JSON.
8. **Generate** — click **Generate \<target>**; the Code tab opens with the file
   tabs, Copy, and Download. **Project .zip** downloads a runnable project
   scaffold with the generated code and design JSON. Changing the design or
   canvas size afterwards marks the code as stale with a **Regenerate** button.
9. **Preview / snap** — use **Preview** to hide the editor chrome and inspect the
   canvas, and the **Snap 8px** toggle to snap drag/drop and resize operations
   to the grid.

### Live MCP sessions (self-hosted)

UI Maker exposes an MCP server over Streamable HTTP at
`http://localhost:8000/mcp`. Point any MCP-capable agent at it. Example
client configuration:

```json
{
  "mcpServers": {
    "ui-maker": {
      "type": "http",
      "url": "http://localhost:8000/mcp",
      "headers": { "Authorization": "Bearer change-me" }
    }
  }
}
```

Omit `headers` when `UI_MAKER_MCP_TOKEN` is not set. For Claude Code:

```bash
claude mcp add --transport http ui-maker http://localhost:8000/mcp \
  --header "Authorization: Bearer change-me"
```

Live workflow:

1. The agent calls `open_ui_session` (optionally with `name`, `target`,
   `canvas_width`, `canvas_height`, and initial `widgets`) and gets back a
   `live_url` such as `http://localhost:3000/?session=<id>`. The canvas
   defaults to 390 × 844 and can be resized later from the browser or with
   `set_canvas`.
2. Open that link. Every agent edit streams into the browser canvas in real
   time, and your own edits (drag, resize, properties, add/delete, target
   changes) stream back to the same session. Undo/redo is local-only when a
   live session is selected because the server is authoritative.
3. When ready, the agent calls `request_review`. A review banner appears in
   the browser. You can keep editing before deciding.
4. Click **Approve** (optionally with a comment) or **Request changes** with a
   comment. Approval freezes the current revision, generates code for the
   session target, and stores the approved files. Any later design or target
   edit resets the session to `draft` and clears the approval; renaming does
   not invalidate approval.
5. The agent calls `wait_for_review`; on `approved` it calls
   `get_approved_code` to receive the files and suggested filenames, then writes
   them into your codebase with its own tools. On `rejected` it reads
   `review_comment`, updates the design, and requests review again.

MCP tools:

| Tool | Purpose |
| --- | --- |
| `list_widgets` | Widget catalog: types, defaults, editable fields, targets, icons, canvas defaults/limits/presets |
| `list_templates` | Starter template summaries (`login`, `dashboard`, `profile`) |
| `apply_template` | Replace a session canvas with a template and resize it |
| `open_ui_session` | Create a session (or reopen by `session_id`); returns `live_url` |
| `list_sessions` / `get_session` | Discover sessions and inspect full live state |
| `add_widget` / `add_widgets` | Add widgets with defaults merged and geometry clamped |
| `update_widget` | Move/resize and merge props (or `replace_props`) |
| `delete_widget` / `clear_canvas` | Remove one widget or all widgets |
| `set_target` | Switch code target: `kivy`, `react`, `flutter`, or `flet` |
| `set_canvas` | Resize the canvas (`width` and/or `height`, 100–10000 px) and clamp widgets |
| `generate_code` | Preview generated files without recording approval |
| `request_review` | Mark the session `pending_review` and show the approve banner |
| `wait_for_review` | Wait up to 120 s for `approved` / `rejected` (or timeout) |
| `get_approved_code` | Return approved files; fails unless the session is approved |

A full example prompt for an agent:

> Open a UI Maker live session for a login screen in React, share the live link
> with me, wait for me to review and approve it, then write the approved file
> into my project.

Frontend live mode is URL-driven: `http://localhost:3000/?session=<id>` shows a
live bar with connection state, viewers, agent activity, session status,
revision, and **Copy link**, plus the review banner. Without `?session=...` the
editor remains the standalone builder.

#### Self-host configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `UI_MAKER_PUBLIC_URL` | `http://localhost:3000` | Frontend base URL used to build `live_url` links |
| `UI_MAKER_MCP_TOKEN` | empty (no auth) | Optional bearer token required on `/mcp` |
| `UI_MAKER_DATA_DIR` | `UI Maker/backend/.data` (Docker: `/data`) | JSON session persistence directory; set `off` to disable persistence |
| `UI_MAKER_MCP_ALLOWED_HOSTS` | empty (DNS rebinding check off) | Comma-separated `Host` headers allowed on `/mcp`, e.g. `localhost:8000,ui.example.com` |
| `UI_MAKER_MCP_ALLOWED_ORIGINS` | empty | Comma-separated `Origin` headers allowed on `/mcp`, e.g. `https://ui.example.com` |

Notes:

- Run a single backend worker. Live sessions use in-memory locks plus
  in-process WebSocket broadcast and JSON files; multi-replica setups would
  need a shared store/pubsub.
- For a public deployment, terminate TLS and add authentication in front of the
  frontend/REST/WebSocket, set `UI_MAKER_PUBLIC_URL` and `REACT_APP_API_URL` to
  your public URLs, and set `UI_MAKER_MCP_TOKEN` (plus allowed hosts/origins if
  you want MCP DNS-rebinding protection).
- Session JSON is saved under `UI_MAKER_DATA_DIR/sessions/` on every mutation
  and reloaded on backend restart.
- Frontend/backend REST contract: `POST /api/sessions/{id}/operations` accepts
  a batch of operations (`add`, `update`, `delete`, `duplicate`, `reorder`,
  `replace_all`, `clear`, `set_target`, `set_name`, `set_canvas`) and broadcasts full session
  snapshots with monotonically increasing `revision`; `GET /api/widgets` serves
  the shared catalog; `GET /api/sessions/{id}/review/wait?timeout=30` polls a
  review decision; `WS /ws/sessions/{id}` streams snapshots, operations,
  presence, and review events.

### Widgets and properties

| Widget | Content / behavior props | Style props |
| --- | --- | --- |
| `Button` | `label` | `background`, `color`, `fontSize`, `borderRadius` |
| `TextField` | `placeholder` | `background`, `color`, `borderColor`, `fontSize`, `borderRadius` |
| `Label` | `text` | `color`, `fontSize` |
| `Rectangle` | — | `background`, `borderRadius` |
| `Switch` | `value` | `activeColor`, `inactiveColor`, `thumbColor` |
| `Checkbox` | `label`, `checked` | `activeColor`, `color`, `fontSize` |
| `Slider` | `value`, `min`, `max` | `activeColor`, `inactiveColor` |
| `ProgressBar` | `value` (0–100) | `color`, `trackColor`, `borderRadius` |
| `Image` | `src`, `fit` (`cover` / `contain`) | `borderRadius` |
| `Card` | `title`, `subtitle` | `background`, `color`, `subtitleColor`, `fontSize`, `borderRadius`, `elevation` |
| `FloatingActionButton` | `icon` | `background`, `color`, `borderRadius` |
| `Avatar` | `initials` | `background`, `color`, `fontSize` |
| `Divider` | — | `color`, `thickness` |
| `Icon` | `icon` | `color`, `size` |
| `Dropdown` | `options` (list or comma-separated), `value` | `background`, `color`, `borderColor`, `fontSize`, `borderRadius` |

Icon props use canonical names: `add`, `home`, `settings`, `favorite`, `star`,
`check`, `close`, `edit`, `delete`, `search`, `menu`, `notifications`,
`arrow_forward`, `person`. Each generator maps them to the target's native
icon set (or an inline Material-style SVG path for React).

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Delete` / `Backspace` | Delete selected widget |
| `Ctrl/Cmd + D` | Duplicate selected widget |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` or `Ctrl/Cmd + Y` | Redo |
| `Arrow keys` | Nudge 1px |
| `Shift + Arrow keys` | Nudge 10px |
| `Esc` | Deselect |

Shortcuts are ignored while typing in an input, select, or other editable
field.

## API

### `POST /api/generate`

Request body:

```json
{
  "target": "flet",
  "canvas_width": 390,
  "canvas_height": 844,
  "components": [
    {
      "id": "c1",
      "type": "Switch",
      "x": 24,
      "y": 32,
      "width": 64,
      "height": 36,
      "props": { "value": true, "activeColor": "#8a2be2" }
    }
  ]
}
```

- `target` is one of `kivy`, `react`, `flutter`, `flet`.
- Component `type` is one of `Button`, `TextField`, `Label`, `Rectangle`,
  `Switch`, `Checkbox`, `Slider`, `ProgressBar`, `Image`, `Card`,
  `FloatingActionButton`, `Avatar`, `Divider`, `Icon`, `Dropdown`.
- `canvas_width` and `canvas_height` are optional (default 390 × 844, range
  100–10000). Geometry is clamped to the supplied canvas size. The standalone
  editor sends its current canvas dimensions when generating.
- `name` is optional and used for archive naming and the embedded design JSON.

Response:

```json
{
  "target": "flet",
  "files": { "main.py": "..." }
}
```

Output files: `kivy` → `main.py`, `react` → `App.jsx`, `flutter` →
`main.dart`, `flet` → `main.py`.

### `POST /api/generate/archive`

Same request body as `/api/generate`. Returns an `application/zip` project archive:

- **Kivy / Flet** — `main.py`, `requirements.txt`, `README.md`,
  `ui-maker.design.json`
- **React** — `package.json`, `index.html`, `src/main.jsx`, `src/App.jsx`,
  `src/index.css`, `vite.config.js`, `.gitignore`, `README.md`,
  `ui-maker.design.json`
- **Flutter** — `pubspec.yaml`, `lib/main.dart`, `.gitignore`, `README.md`,
  `ui-maker.design.json`

### Templates

- `GET /api/templates` — list starter template summaries
- `GET /api/templates/{id}` — load a template (`login`, `dashboard`, `profile`)
  with `canvas_width`, `canvas_height`, and `components`

### Projects (demo)

- `POST /api/projects` — save a project object (`id`, `name`, `target`, `components`)
- `GET /api/projects` — list saved projects
- `GET /api/projects/{id}` — load one project

Projects are stored **in memory** only and are lost when the backend restarts.
The browser editor's **Projects** modal uses `localStorage` plus JSON
export/import instead of these demo endpoints.

## Generated code notes

- **Kivy** (`main.py`) — uses `MDApp`, `FloatLayout`, `MDRaisedButton`,
  `MDTextField`, `MDLabel` helpers, `MDSwitch`, `MDCheckbox`, `MDSlider`,
  `MDProgressBar`, `FitImage`, `MDCard`, `MDFloatingActionButton`, `MDIcon`,
  `Spinner`, and a custom `Rectangle` widget. Run with
  `pip install kivy kivymd` then `python main.py`. Canvas X/Y is top-left
  based; the generator converts Y to Kivy's bottom-left origin and sets
  `Window.size` to the design canvas width and height.
- **React** (`App.jsx`) — a self-contained React component using inline styles,
  inline SVG icons, and absolute positioning inside a container sized to the
  design canvas. Paste it into a React project as `src/App.jsx`.
- **Flutter** (`main.dart`) — a self-contained `MaterialApp` with a `Stack` of
  `Positioned` widgets (`ElevatedButton`, `TextField`, `Switch`, `Checkbox`,
  `Slider`, `LinearProgressIndicator`, `Image.network`, `Card`, `Center`,
  `Icon`, `DropdownButton`, and more). Run with `flutter run`.
- **Flet** (`main.py`) — a Python Flet 1.x app with an `ft.Stack` sized to the
  design canvas containing positioned `ft.Button`, `ft.TextField`, `ft.Switch`,
  `ft.Checkbox`, `ft.Slider`, `ft.ProgressBar`, `ft.Image`, `ft.Card`,
  `ft.FloatingActionButton`, `ft.CircleAvatar`, `ft.Divider`, `ft.Icon`, and
  `ft.Dropdown` controls. Run with `pip install flet` then `python main.py`.

All targets use the same top-left canvas coordinates and the session's canvas
width/height. Invalid colors fall back
to safe defaults, numeric props are clamped/sanitized, dropdown options are
deduplicated, and text is escaped for each target language.

## Current limitations / roadmap

- Generated output targets a single screen with absolute positioning; there are
  no layout managers (flex/grid/constraints) or multi-screen/page navigation yet.
- Previews are non-interactive (widgets cannot be typed into or toggled on the
  canvas); exported interactive controls use placeholder no-op handlers.
- Browser projects are stored locally in `localStorage` (not synced across
  devices); use live sessions for server-persisted workflows.
- The starter template and widget catalogue is intentionally small compared with
  larger commercial builders (no chart/table/map plugins).
- Code handoff is MCP-driven: `get_approved_code` returns approved files and
  the agent writes them; there is no server-side commit or filesystem write
  tool.
- Live sessions support one backend worker (JSON files + in-process
  WebSocket broadcast); multi-replica coordination is not implemented.
- The browser editor, REST API, and WebSocket have no built-in auth; only
  `/mcp` supports an optional bearer token. Put public deployments behind a
  trusted network or authenticating reverse proxy.
- Demo `/api/projects` storage remains in-memory; live sessions are the
  persisted workflow.
- Icon choices come from the shared 14-icon canonical set.

## License

GPL-3.0 — see [LICENSE](LICENSE).
