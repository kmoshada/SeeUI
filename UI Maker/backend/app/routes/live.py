import asyncio
import contextlib
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.sessions import SessionError, manager

router = APIRouter(prefix="/ws", tags=["live"])


@router.websocket("/sessions/{session_id}")
async def session_socket(websocket: WebSocket, session_id: str) -> None:
    try:
        initial = manager.get_session(session_id)
    except SessionError:
        await websocket.accept()
        await websocket.close(code=4404)
        return

    await websocket.accept()
    try:
        subscriber_id, queue = manager.subscribe(session_id)
    except SessionError:
        await websocket.close(code=4404)
        return

    try:
        await websocket.send_json(
            {
                "type": "session",
                "event": "snapshot",
                "actor": "system",
                "session": initial.model_dump(mode="json"),
            }
        )
        manager.broadcast_presence(session_id)

        async def receive_loop() -> None:
            while True:
                raw = await websocket.receive_text()
                try:
                    message = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                if isinstance(message, dict) and message.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})

        async def send_loop() -> None:
            while True:
                message = await queue.get()
                await websocket.send_json(message)

        receive_task = asyncio.create_task(receive_loop())
        send_task = asyncio.create_task(send_loop())
        try:
            done, pending = await asyncio.wait(
                {receive_task, send_task},
                return_when=asyncio.FIRST_COMPLETED,
            )
            for task in pending:
                task.cancel()
            for task in done:
                with contextlib.suppress(
                    WebSocketDisconnect, asyncio.CancelledError, RuntimeError
                ):
                    task.result()
        finally:
            for task in (receive_task, send_task):
                if not task.done():
                    task.cancel()
            with contextlib.suppress(Exception):
                await asyncio.gather(receive_task, send_task, return_exceptions=True)
            manager.unsubscribe(session_id, subscriber_id)
            manager.broadcast_presence(session_id)
    except WebSocketDisconnect:
        manager.unsubscribe(session_id, subscriber_id)
        manager.broadcast_presence(session_id)
    except Exception:
        manager.unsubscribe(session_id, subscriber_id)
        manager.broadcast_presence(session_id)
        raise
