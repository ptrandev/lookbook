"""Compresses text responses with Brotli or gzip."""

import functools
import gzip

import brotli
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

TEXT_TYPES = ("text/", "application/json", "image/svg+xml")
MIN_BYTES = 1000  # smaller responses fit in one network packet anyway
ENCODINGS = ("br", "gzip")  # best first


def accepts(header: str, value: str) -> bool:
    """Return whether an Accept or Accept-Encoding header lists the value. Wildcards don't count."""
    for part in header.lower().split(","):
        name, _, options = part.partition(";")
        if name.strip() == value:
            return options.replace(" ", "") not in ("q=0", "q=0.0", "q=0.00", "q=0.000")
    return False


def encode(body: bytes, encoding: str, best: bool) -> bytes:
    if encoding == "br":
        return bytes(brotli.compress(body, quality=11 if best else 5))
    return gzip.compress(body, 9 if best else 6, mtime=0)


# The best Brotli quality takes about half a second for the page, so keep the results.
encode_file = functools.lru_cache(maxsize=32)(functools.partial(encode, best=True))


class CompressionMiddleware:
    """Compresses successful text responses. Images are compressed already, so they pass through.

    Responses with an ETag are files, which are compressed once. Cacheable ones need their own Vary header."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        accepted = Headers(scope=scope).get("accept-encoding", "") if scope["type"] == "http" else ""
        encoding = next((name for name in ENCODINGS if accepts(accepted, name)), None)
        await self.app(scope, receive, compressed(send, encoding) if encoding else send)


def compressed(send: Send, encoding: str) -> Send:
    """Return a `send` that collects the body of a text response and sends it compressed."""
    start: Message | None = None
    chunks: list[bytes] = []

    async def collect(message: Message) -> None:
        nonlocal start
        if message["type"] == "http.response.start" and is_compressible(message):
            start = message
            return
        if start is None:
            await send(message)
            return
        chunks.append(message.get("body", b""))
        if message.get("more_body"):
            return
        headers = MutableHeaders(scope=start)
        function = encode_file if "etag" in headers else functools.partial(encode, best=False)
        body = await run_in_threadpool(function, b"".join(chunks), encoding)
        headers["Content-Encoding"] = encoding
        headers["Content-Length"] = str(len(body))
        if "etag" in headers:
            headers["ETag"] = f"W/{headers['etag']}"  # a strong ETag promises identical bytes
        await send(start)
        await send({"type": "http.response.body", "body": body})

    return collect


def is_compressible(start: Message) -> bool:
    headers = Headers(raw=start["headers"])
    is_text = headers.get("content-type", "").startswith(TEXT_TYPES)
    return start["status"] == 200 and is_text and int(headers.get("content-length", 0)) >= MIN_BYTES
