---
name: seeui-live-design
description: Build and iteratively edit UI designs live in SeeUI through its MCP server. Use when the user asks to create, redesign, or change a UI in SeeUI, or when a SeeUI MCP server is available. Always keeps edits in the same live session and browser tab across follow-up requests.
---

# SeeUI Live Design

SeeUI exposes a self-hosted MCP server (Streamable HTTP at `/mcp`) that edits a
live browser canvas. The user watches widgets appear and change in real time
and can co-edit the same canvas.

## Core rules

1. **Always call `open_ui_session` first**, even for follow-up requests.
   - With no arguments it reuses the active live session, returning the same
     `session_id` and `live_url`, so the user keeps watching the same browser
     tab.
   - Pass `session_id` to explicitly reopen a known session.
   - Pass `new_session: true` **only** when the user asks for a brand-new,
     unrelated design. Never use it for edits or follow-ups.
2. **Keep using the same `session_id`** returned by `open_ui_session` for every
   later tool call. Do not call `open_ui_session` again mid-task.
3. **The browser opens/attaches automatically when possible**, but always
   include `live_url` in your reply as a markdown link so the user can open it
   manually if needed (for example with a remote or Docker backend).
4. **Wait for the viewer when the user wants to watch**: after sharing the
   link, call `wait_for_viewer(session_id)` before making edits. If it times
   out, continue building and remind the user of the link.
5. **Build incrementally** (a few widgets per call, grouped by section) so the
   user can see the UI being built live instead of receiving one final dump.
6. **Never write generated files before approval.** Only `get_approved_code`
   after `wait_for_review` returns `approved` provides the accepted files.

## Standard live workflow

1. `open_ui_session()` — reuses the active session or creates one if none
   exists. Save `session_id` and `live_url` from the response.
   - For a new design, call `open_ui_session(name="...", target="react")` or
     `open_ui_session(new_session=True, ...)`.
   - Optional initial widgets can be passed only when creating a session.
2. Reply to the user with the `live_url` link (markdown link is fine).
3. Optional: `wait_for_viewer(session_id, timeout_seconds=30)`.
4. `list_widgets()` (and `list_templates()` if starting from a template) to
   get valid widget types, defaults, and property names.
5. Build or edit the design with `add_widget`, `add_widgets`, `update_widget`,
   `delete_widget`, `set_target`, `set_canvas`, `apply_template`.
6. Inspect the current state with `get_session(session_id)` if needed.
7. `request_review(session_id, message="...")`.
8. `wait_for_review(session_id, timeout_seconds=50)`:
   - `approved` → call `get_approved_code(session_id)` and write the returned
     `files` into the user's codebase.
   - `rejected` → read `review_comment`, update widgets in the **same**
     session, then call `request_review` and `wait_for_review` again.
   - `pending_review` (timeout) → call `wait_for_review` again; do not create a
     new session.
9. After writing approved files, if the user asks for more changes, go back to
   step 1 (`open_ui_session()` reuses the same session), edit live, and request
   review again.

## Follow-up changes in the same session

When the user says "make the button blue", "move it down", or "same changes
again", this is a follow-up:

- Call `open_ui_session()` with no arguments (or pass the known `session_id`).
  It returns the existing active session with `reused: true`.
- Keep using that returned `session_id` for `update_widget` / `add_widget` /
  `delete_widget` / etc.
- The open browser tab updates live over WebSocket; do not hand the user a new
  link or create a new session.
- If the user explicitly wants a separate design ("start a new screen", "new
  unrelated design"), pass `new_session: true`.

## Tool reference

| Tool | Purpose |
| --- | --- |
| `open_ui_session` | Open/reuse active live session (`session_id`, `new_session`, optional `name`, `target`, `canvas_width`, `canvas_height`, initial `widgets`) |
| `wait_for_viewer` | Wait for at least one browser viewer to connect (`timeout_seconds` 0–120, default 30) |
| `list_widgets` | Widget catalog: types, defaults, editable fields, targets, icons, canvas limits |
| `list_templates` / `apply_template` | Browse starter templates (`login`, `dashboard`, `profile`) and apply one to a session |
| `list_sessions` / `get_session` | List sessions (with viewer counts and `active` flag) or inspect one session |
| `add_widget` / `add_widgets` | Add one or many widgets with defaults merged and geometry clamped |
| `update_widget` | Move/resize a widget and merge props (or replace props with `replace_props: true`) |
| `delete_widget` / `clear_canvas` | Remove one widget or clear all widgets |
| `set_target` | Switch code target: `kivy`, `react`, `flutter`, or `flet` |
| `set_canvas` | Resize canvas (`width`/`height` 100–10000 px) and clamp widgets |
| `generate_code` | Preview generated code for the current design without approval |
| `request_review` | Show the review banner in the browser (`pending_review`) |
| `wait_for_review` | Wait up to 120 s for `approved` or `rejected` |
| `get_approved_code` | Return approved files; fails unless the session is approved at the current revision |

## Canvas and widget rules

- Canvas default: `390 × 844` px. Any size from `100` to `10000` px is valid.
- Coordinates use a top-left origin; geometry is clamped to the canvas.
- Widget types include `Button`, `TextField`, `TextArea`, `Label`, `Rectangle`,
  `Circle`, `Switch`, `Checkbox`, `RadioButton`, `Slider`, `ProgressBar`,
  `Image`, `Card`, `FloatingActionButton`, `Avatar`, `Divider`, `Icon`,
  `Dropdown`, `AppBar`, `SearchBar`, `Badge`, `Link`, and `Alert`.
- Always check `list_widgets` for the exact property names before setting
  props. `update_widget` merges props by default; use `replace_props: true`
  when removing keys.
- `apply_template` replaces all widgets and may rename/resize the session.
- Any design or target edit after approval invalidates the approval and resets
  the session to `draft`; a rename does not invalidate approval.

## Error handling and recovery

- **`Session not found`**: call `list_sessions` or `open_ui_session()` to find
  or reuse an existing session; do not silently create duplicates if the user
  expects the same canvas.
- **`An active live session already exists`** (when passing initial `widgets`):
  use `add_widgets(session_id=..., widgets=...)` on the active session, or
  `open_ui_session(new_session=True, widgets=...)` for a genuinely new design.
- **`wait_for_viewer` timed out**: include `live_url` in your reply and continue
  building in the same session; edits still appear when the user opens it.
- **`wait_for_review` still `pending_review`**: call it again with the same
  `session_id`.
- **`get_approved_code` fails**: the design was not approved or was edited after
  approval; request review again on the current revision.
- **No browser opened automatically** (Docker/remote/headless): the backend and
  an already-open SeeUI tab attach automatically via `/api/sessions/active` when
  possible; otherwise share `live_url` with the user.

## Example: new design

User: "Build a login screen in React and show me."

1. `open_ui_session(name="Login screen", target="react")` → returns `id`,
   `live_url`.
2. Reply with `[Open the live canvas](live_url)`.
3. `wait_for_viewer(id, timeout_seconds=30)`.
4. `list_widgets()`.
5. Add widgets in small batches: title `Label`, `TextField`s, `Button`, etc.
6. `request_review(id, message="Login screen is ready for review.")`.
7. `wait_for_review(id)` → on approval, `get_approved_code(id)` → write files.

## Example: follow-up edit

User: "Make the primary button blue and move it down 20px."

1. `open_ui_session()` → returns the active session with `reused: true` and its
   `session_id`.
2. `get_session(session_id)` if the widget id/props are not already known.
3. `update_widget(session_id=..., widget_id=..., y=..., props={"background": "#2563eb"})`.
4. Confirm the change is live on the same canvas; no new session or new link.

## Anti-patterns

- Calling `open_ui_session` without checking/reusing the active session and
  producing a new `live_url` for follow-up edits.
- Using `new_session: true` for tweaks to an existing design.
- Building the entire UI in one huge batch before sharing the link.
- Writing generated code from `generate_code` without user approval.
- Calling `apply_template` to "reset" a session unless the user asked for a
  template; it replaces all widgets.
- Treating a `wait_for_review` timeout as rejection; keep waiting on the same
  session.
