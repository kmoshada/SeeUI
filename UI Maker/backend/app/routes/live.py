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

    receive_task: asyncio.Task[None] | None = None
    send_task: asyncio.Task[None] | None = None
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
    except WebSocketDisconnect:
        pass
    finally:
        for task in (receive_task, send_task):
            if task is not None and not task.done():
                task.cancel()
        # Always unregister and notify viewers synchronously so cancellation
        # during async task cleanup cannot skip the presence update.
        manager.unsubscribe(session_id, subscriber_id)
        manager.broadcast_presence(session_id)
        tasks = [task for task in (receive_task, send_task) if task is not None]
        if tasks:
            with contextlib.suppress(BaseException):
                await asyncio.gather(*tasks, return_exceptions=True)
