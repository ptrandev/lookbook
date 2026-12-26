"""Request checks and security headers that wrap the whole FastAPI app."""

import asyncio
from collections.abc import Mapping
from urllib.parse import urlsplit

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from lookbook.server.auth import Auth, Rejection, require_auth
from lookbook.server.hosts import HostCheck

MAX_BODY_BYTES = 64 * 1024
# Bodies up to this size are read and discarded. Closing the connection earlier can reset it before the client
# reads the error.
MAX_DISCARDED_BYTES = 1024 * 1024
REQUEST_TIMEOUT = 20.0  # seconds
SECURITY_HEADERS = {
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
    "connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Cross-Origin-Opener-Policy": "same-origin",
}


class ClientDisconnected(Exception):
    """The client closed the connection before it sent the whole request."""


class SecurityMiddleware:
    """Limits request size and time, checks host, origin, and login, and adds security headers.

    This wraps FastAPI from the outside because Starlette sends 500 responses outside its own middleware."""

    def __init__(self, app: ASGIApp, auth: Auth | None, check_host: HostCheck | None) -> None:
        self.app = app
        self.auth = auth
        self.check_host = check_host

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return
        send = add_default_headers(send)
        try:
            body, rejection = await self._check(scope, receive)
        except ClientDisconnected:
            return
        if rejection:
            await rejection_response(rejection)(scope, receive, send)
            return
        if scope["method"] == "HEAD":
            # FastAPI routes don't handle HEAD. uvicorn drops the body.
            scope = {**scope, "method": "GET"}
        await self.app(scope, replay_body(body, receive), send)

    async def _check(self, scope: Scope, receive: Receive) -> tuple[bytes, Rejection | None]:
        headers = Headers(scope=scope)
        # Read the body before rejecting, because browsers send it all before they read the response.
        try:
            async with asyncio.timeout(REQUEST_TIMEOUT):
                body = await read_body(headers, receive)
        except TimeoutError:
            return b"", Rejection(408, "The request timed out. Check your connection and try again.")
        if body is None:
            return b"", Rejection(413, "The request is too large. Reduce it to 64 KB or less and try again.")
        address = scope["client"][0] if scope.get("client") else ""
        rejection = check_origin(headers) or (self.check_host(headers) if self.check_host else None)
        return body, rejection or await require_auth(self.auth, scope["path"], headers, address)


def check_origin(headers: Headers) -> Rejection | None:
    """Reject requests that a page on another site sends."""
    origin = headers.get("origin")
    if origin is None:
        return None
    try:
        host = urlsplit(origin).netloc.lower()
    except ValueError:
        host = ""
    if host and host == headers.get("host", "").lower():
        return None
    return Rejection(403, "Open Lookbook directly to send this request.")


async def read_body(headers: Headers, receive: Receive) -> bytes | None:
    """Return the request body, or None if it's too large."""
    if int(headers.get("content-length", 0)) > MAX_DISCARDED_BYTES:
        return None
    body, size, more = b"", 0, True
    while more and size <= MAX_DISCARDED_BYTES:
        message = await receive()
        if message["type"] == "http.disconnect":
            raise ClientDisconnected
        chunk = message.get("body", b"")
        size += len(chunk)
        if size <= MAX_BODY_BYTES:
            body += chunk
        more = message.get("more_body", False)
    return body if size <= MAX_BODY_BYTES else None


def replay_body(body: bytes, receive: Receive) -> Receive:
    """Return a `receive` that yields a body that was already read."""
    pending = [body]

    async def replay() -> Message:
        return {"type": "http.request", "body": pending.pop(), "more_body": False} if pending else await receive()

    return replay


def add_default_headers(send: Send) -> Send:
    async def send_with_headers(message: Message) -> None:
        if message["type"] == "http.response.start":
            headers = MutableHeaders(scope=message)
            headers.update(SECURITY_HEADERS)
            headers.setdefault("Cache-Control", "no-store")
        await send(message)

    return send_with_headers


def rejection_response(rejection: Rejection) -> JSONResponse:
    headers = {"Retry-After": str(rejection.retry_after)} if rejection.retry_after else {}
    if rejection.status in (408, 413):
        # The rest of the body is still unread, so the connection can't be reused.
        headers["Connection"] = "close"
    return error_response(rejection.status, rejection.message, headers)


def error_response(status: int, message: str, headers: Mapping[str, str] | None = None) -> JSONResponse:
    """Return an error as described by `models.Error`."""
    content: dict[str, str | int] = {"error": message}
    if headers and "Retry-After" in headers:
        content["wait"] = int(headers["Retry-After"])
    return JSONResponse(content, status, headers)
