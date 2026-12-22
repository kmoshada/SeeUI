# UI Maker frontend

React editor for the UI Maker visual app builder. Drag widgets onto a
configurable canvas (default 390 × 844), edit their properties, and generate
code for **Kivy**, **React**, **Flutter**, or **Flet**.

## Features

- **Drag & drop toolbox** — 23 widget types: Button, TextField, TextArea,
  Label, Rectangle, Circle, Switch, Checkbox, RadioButton, Slider, ProgressBar,
  Image, Card, FloatingActionButton, Avatar, Divider, Icon, Dropdown, AppBar,
  SearchBar, Badge, Link, and Alert. Drag a tile onto the canvas (or press `+`
  to add at the center).
- **Figma-like canvas** — drag to move, corner handle to resize, snap-free
  absolute positioning shared by every code target. Zoom from 25% to 200% with
  the canvas zoom controls, `Fit` to screen, `Ctrl/Cmd` + mouse wheel,
  `Ctrl/Cmd` + `+`/`-`, or `Ctrl/Cmd + 0` to reset.
- **Layers & alignment** — switch the left sidebar to **Layers** to select,
  reorder, or delete widgets, and use the align-to-canvas buttons in the
  Inspector.
- **Any canvas size** — set width/height from 100 to 10000 px in the canvas
  size bar and click **Apply**, or pick a preset (mobile portrait/landscape,
  tablet, desktop, widescreen). Widgets and generated code follow the size.
- **Properties panel** — per-widget content and style fields (labels, colors,
  font size, corner radius, slider ranges, progress values, card copy/elevation,
  image URL/fit, icon picker, comma-separated dropdown options), plus X/Y,
  width/height, z-order, duplicate, and delete.
- **Undo / redo** and keyboard shortcuts:
  - `Delete` / `Backspace` — delete selected widget
  - `Ctrl/Cmd + D` — duplicate selected widget
  - `Ctrl/Cmd + Z` — undo, `Ctrl/Cmd + Shift + Z` / `Ctrl/Cmd + Y` — redo
  - `Arrow keys` — nudge 1px, `Shift + Arrows` — nudge 10px
  - `Esc` — deselect
- **Code panel** — target picker (Kivy / React / Flutter / Flet), generated file
  tabs, copy and download. A stale indicator appears when the design changes
  after generating.
- **Live MCP mode** — open `http://localhost:3000/?session=<id>` (the URL is
  returned by the MCP `open_ui_session` tool) to co-edit a shared session:
  - Live bar shows connection state (with reconnect/resync), viewers, agent
    edit activity, session status, revision, and **Copy link**.
  - Agent and browser edits stream over `WS /ws/sessions/{id}` and are sent as
    ordered REST operations; the server snapshot is reconciled when pending
    writes settle. Undo/redo is disabled while a live session is attached.
  - Review banner shows **Approve** / **Request changes** (comment required to
    request changes), and the approved/locked revision with generated files
    once approved. Approved files load into the Code tab.
  - Without `?session=...` the editor behaves as the standalone local builder.

## Development

```bash
npm install
npm start
```

Open <http://localhost:3000>. The backend is expected at
<http://localhost:8000>; override it with `REACT_APP_API_URL`:

```bash
REACT_APP_API_URL=http://localhost:8000 npm start
```

`REACT_APP_API_URL` is also used to derive the WebSocket URL
(`http://` → `ws://`, `https://` → `wss://`).

## Build & test

```bash
npm run build
npm test -- --watchAll=false
```
