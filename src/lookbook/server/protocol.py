"""uvicorn setup, with timeouts for slow clients that uvicorn doesn't have."""

import asyncio
from typing import Any

import uvicorn
from starlette.types import ASGIApp
from uvicorn.protocols.http.h11_impl import H11Protocol

from lookbook.server import middleware

SHUTDOWN_SECONDS = 0.5


class TimeoutProtocol(H11Protocol):
    """Closes connections that don't send complete headers or don't read the response.

    SecurityMiddleware has the timeout for request bodies."""

    _timeout: asyncio.TimerHandle | None = None

    def _update_timeout(self) -> None:
        """Run the timer while the server waits for the client. Partial data doesn't restart it."""
        responding = self.cycle is not None and not self.cycle.response_complete
        if responding and not self.flow.write_paused:
            self._cancel_timeout()
        elif self._timeout is None:
            self._timeout = self.loop.call_later(middleware.REQUEST_TIMEOUT, self.transport.abort)

    def _cancel_timeout(self) -> None:
        if self._timeout:
            self._timeout.cancel()
            self._timeout = None

    def connection_made(self, transport: asyncio.Transport) -> None:  # type: ignore[override]  # same as uvicorn
        super().connection_made(transport)
        self._update_timeout()

    def data_received(self, data: bytes) -> None:
        super().data_received(data)
        self._update_timeout()

    def on_response_complete(self) -> None:
        super().on_response_complete()
        self._update_timeout()

    def pause_writing(self) -> None:
        super().pause_writing()
        self._update_timeout()

    def resume_writing(self) -> None:
        super().resume_writing()
        self._cancel_timeout()
        self._update_timeout()

    def connection_lost(self, exc: Exception | None) -> None:
        super().connection_lost(exc)
        self._cancel_timeout()


def create_server(app: ASGIApp) -> uvicorn.Server:
    # uvicorn types this as an int, but passes it to asyncio.timeout, which takes a float.
    options: dict[str, Any] = {"timeout_graceful_shutdown": SHUTDOWN_SECONDS}
    config = uvicorn.Config(
        app,
        http=TimeoutProtocol,
        loop="asyncio",
        ws="none",
        lifespan="off",
        proxy_headers=False,  # clients can forge X-Forwarded-For to get around the login throttle
        server_header=False,
        access_log=False,
        log_config=None,
        log_level="warning",
        backlog=128,
        **options,
    )
    return uvicorn.Server(config)
