"""Check the API and the startup options that the guides describe, without opening a port.

uv run python scripts/verify_api.py
"""

import asyncio
import json
import signal
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any
from unittest.mock import Mock, patch
from urllib.parse import urlsplit

from starlette.types import ASGIApp

from lookbook import closet, serve
from lookbook.server.app import create_app

PASSWORD = "doc-test-demo"
STARTUPS = (  # host, --no-login, LOOKBOOK_LOGIN, LOOKBOOK_PASSWORD
    ("127.0.0.1", False, "", ""),
    ("100.64.0.1", True, "", ""),
    ("0.0.0.0", False, "", PASSWORD),
    ("0.0.0.0", False, "off", ""),
)


async def request(
    app: ASGIApp, path: str, *, method: str = "GET", host: str = "127.0.0.1", authorization: str = "", data: Any = None
) -> tuple[int, bytes]:
    url = urlsplit(path)
    headers = {"host": host, "authorization": authorization, "content-type": "application/json"}
    scope = {
        "type": "http",
        "method": method,
        "scheme": "http",
        "path": url.path,
        "query_string": url.query.encode(),
        "root_path": "",
        "http_version": "1.1",
        "client": ("127.0.0.1", 1234),
        "server": (host, 8765),
        "headers": [(name.encode(), value.encode()) for name, value in headers.items()],
    }
    messages: list[Any] = []

    async def receive() -> dict[str, Any]:
        return {"type": "http.request", "body": json.dumps(data).encode() if data else b""}

    async def send(message: Any) -> None:
        messages.append(message)

    await app(scope, receive, send)
    assert messages[0]["type"] == "http.response.start"
    return messages[0]["status"], b"".join(m.get("body", b"") for m in messages[1:])


async def check_local() -> None:
    app = create_app()
    assert await request(app, "/health") == (200, b'{"ok":true}')
    assert (await request(app, "/api/state", host="closet.local"))[0] == 403


async def check_password() -> None:
    app = create_app(PASSWORD)
    assert await request(app, "/api/session") == (200, b'{"login_needed":true,"logged_in":false}')
    assert (await request(app, "/api/state"))[0] == 401
    assert (await request(app, "/api/state", authorization=f"Bearer {PASSWORD}"))[0] == 200
    assert (await request(app, "/api/login", method="POST", data={"password": "wrong"}))[0] == 401


async def check_open_access() -> None:
    app = create_app(open_access=True, extra_hosts={"closet.example.com"})
    session = await request(app, "/api/session", host="closet.ts.net")
    assert session == (200, b'{"login_needed":false,"logged_in":true}')
    for host in ("100.64.0.1", "closet.local", "closet.example.com"):
        assert (await request(app, "/api/state", host=host))[0] == 200
    assert (await request(app, "/health", host="other.example.com"))[0] == 403

    settings = {"settings": {"height_in": 71}}
    assert (await request(app, "/api/avatar", method="PUT", host="closet.local", data=settings))[0] == 200
    assert closet.read("lookbook")["body"]["height_in"] == 71
    outfit = {"name": "Test", "ids": ["shirt-white-oxford", "jeans-mid-blue-straight"]}
    assert (await request(app, "/api/outfits", method="POST", data=outfit))[0] == 200
    assert (await request(app, "/api/outfits/Test", method="DELETE"))[0] == 200


def check_startup(host: str, no_login: bool, login: str, password: str) -> None:
    listener = Mock()
    listener.getsockname.return_value = (host, 8765)
    with (
        patch.dict("os.environ", {"LOOKBOOK_LOGIN": login, "LOOKBOOK_PASSWORD": password}),
        patch.object(serve, "bind", return_value=listener) as bind,
        patch.object(serve, "create_app") as create,
        patch.object(serve, "create_server"),
        patch.object(signal, "signal"),
    ):
        serve.main(host, open_page=False, no_login=no_login)
    bind.assert_called_once_with(host, 8765)
    assert create.call_args.kwargs["open_access"] == (no_login or login == "off")


async def main() -> None:
    await check_local()
    await check_password()
    await check_open_access()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run([sys.executable, "-m", "lookbook.cli", "init", f"{folder}/demo", "--demo"], check=True)
        closet.use(Path(folder) / "demo")
        asyncio.run(main())
        for startup in STARTUPS:
            check_startup(*startup)
    print("The API and the startup options work as described.")
