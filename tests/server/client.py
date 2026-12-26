"""A test server, an HTTP client with cookies, and sample garments."""

import http.client
import json
import threading
import time
from collections.abc import Callable, Collection
from typing import Any

from lookbook.server.app import create_app, host_check
from lookbook.server.auth import Auth
from lookbook.server.outfit_images import OutfitImageCache
from lookbook.server.protocol import create_server

PASSWORD = "correct horse <&> battery"
TEE = {
    "category": "tshirts",
    "id": "tee-navy",
    "item": "tee",
    "brand": "Demo",
    "color": "navy",
    "warmth": 1,
    "look": {"sleeve": "short", "neckline_collar": "crew", "tuck": "either"},
    "draw": {"k": "tee", "col": "#223355"},
}
SHIRT = {
    "category": "shirts",
    "id": "shirt-white",
    "item": "shirt",
    "color": "white",
    "easy_off": True,
    "look": {"sleeve": "long", "neckline_collar": "point", "tuck": "either"},
    "draw": {"k": "shirt", "col": "#f8f8f8"},
}
CHINO = {
    "category": "trousers",
    "id": "chino-sand",
    "item": "chinos",
    "color": "sand",
    "draw": {"k": "chino", "col": "#c9b48a"},
    "measurements": {"type": "garment", "waist_flat": 16, "inseam": 30, "source": "tape"},
}
SKIRT = {
    "category": "skirts",
    "id": "skirt-gray",
    "item": "pleated skirt",
    "color": "gray",
    "look": {"length": "midi"},
    "draw": {"k": "skirt", "col": "#777777"},
}
DRESS = {
    "category": "dresses",
    "id": "dress-green",
    "item": "dress",
    "color": "green",
    "look": {"length": "midi"},
    "draw": {"k": "dress", "col": "#335544"},
}


def wait_until(condition: Callable[[], object]) -> None:
    deadline = time.monotonic() + 5
    while not condition():
        assert time.monotonic() < deadline
        time.sleep(0.005)


class TestServer:
    """A real uvicorn server in a thread."""

    __test__ = False  # not a test class

    def __init__(self) -> None:
        self.app: Any = create_app()
        self.uvicorn = create_server(self.app)
        self.uvicorn.config.port = 0
        self.thread = threading.Thread(target=self.uvicorn.run, daemon=True)
        self.thread.start()
        while not self.uvicorn.started:
            time.sleep(0.01)
        self.port: int = self.uvicorn.servers[0].sockets[0].getsockname()[1]

    def reset(self, password: str | None, open_access: bool = False, extra_hosts: Collection[str] = ()) -> None:
        """Change the options and drop all sessions and cached images, like a restart."""
        self.app.check_host = host_check(password, open_access, extra_hosts)
        self.app.auth = self.app.app.state.auth = Auth(password) if password else None
        self.app.app.state.images = OutfitImageCache()

    def stop(self) -> None:
        self.uvicorn.should_exit = True
        self.thread.join(5)


class Response:
    def __init__(self, r: http.client.HTTPResponse) -> None:
        self.status, self.headers, self.body = r.status, r.headers, r.read()

    @property
    def json(self) -> Any:
        return json.loads(self.body)


class Client:
    def __init__(self, port: int) -> None:
        self.port = port
        self.cookies: dict[str, str] = {}

    def request(self, method: str, path: str, body: Any = None, **headers: str) -> Response:
        """Send a request. Bodies that aren't text are sent as JSON. `X_Name="v"` sets the header X-Name."""
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=20)
        headers = {k.replace("_", "-"): v for k, v in headers.items()}
        if self.cookies:
            headers.setdefault("Cookie", "; ".join(f"{k}={v}" for k, v in self.cookies.items()))
        if body is not None:
            headers.setdefault("Content-Type", "application/json")
            body = body if isinstance(body, (str, bytes)) else json.dumps(body)
        connection.request(method, path, body, headers)
        response = Response(connection.getresponse())
        connection.close()
        for line in response.headers.get_all("Set-Cookie") or []:
            name, _, value = line.split(";")[0].partition("=")
            self.cookies[name] = value
        return response

    def get(self, path: str, **headers: str) -> Response:
        return self.request("GET", path, **headers)

    def post(self, path: str, body: Any = None, **headers: str) -> Response:
        return self.request("POST", path, body, **headers)

    def login(self, password: str = PASSWORD, **headers: str) -> Response:
        return self.post("/api/login", {"password": password}, **headers)
