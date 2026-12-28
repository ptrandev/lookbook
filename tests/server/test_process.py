"""Tests for startup, shutdown, logging, and slow clients."""

import asyncio
import http.client
import os
import signal
import socket
import subprocess
import sys
import time

import pytest
from client import wait_until

from lookbook import closet, serve
from lookbook.server import middleware
from lookbook.server.outfit_images import OutfitImageCache, Rendered


def connect(port):
    sock = socket.create_connection(("127.0.0.1", port), timeout=5)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
    return sock


def read_all(sock):
    data = b""
    try:
        while part := sock.recv(65536):
            data += part
    except ConnectionResetError:
        pass
    return data


@pytest.fixture
def short_timeout(monkeypatch):
    monkeypatch.setattr(middleware, "REQUEST_TIMEOUT", 0.2)


@pytest.mark.parametrize(
    "data",
    [b"", b"GET / HTTP/1.1\r\nHost: 127.0", b"GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\nGET /"],
)
def test_closes_connection_without_complete_headers(client, short_timeout, data):
    sock = connect(client.port)
    sock.sendall(data)
    started = time.monotonic()
    read_all(sock)
    assert time.monotonic() - started < 2


def test_partial_headers_dont_extend_timeout(client, short_timeout):
    sock = connect(client.port)
    sock.sendall(b"GET /health HTTP/1.1\r\n")
    started = time.monotonic()
    try:
        while time.monotonic() - started < 3:
            sock.sendall(b"X-Slow: 1\r\n")
            time.sleep(0.05)
    except (BrokenPipeError, ConnectionResetError):
        pass
    assert time.monotonic() - started < 2


def test_incomplete_body_times_out(client, short_timeout):
    sock = connect(client.port)
    sock.sendall(b"POST /api/outfits HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 50\r\n\r\nhalf")
    started = time.monotonic()
    assert read_all(sock).startswith(b"HTTP/1.1 408")
    assert time.monotonic() - started < 2


def test_client_that_stops_reading_is_disconnected(client, small_closet, short_timeout, server):
    (small_closet / "photos").mkdir(exist_ok=True)
    (small_closet / "photos" / "large.png").write_bytes(b"x" * 20_000_000)
    connections = server.uvicorn.server_state.connections
    sock = connect(client.port)
    sock.sendall(b"GET /photos/large.png HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n")
    port = sock.getsockname()[1]

    def is_connected():
        return any(c.client and c.client[1] == port for c in list(connections))

    wait_until(is_connected)
    wait_until(lambda: not is_connected())
    assert len(read_all(sock)) < 20_000_000


def test_slow_download_completes(client, small_closet, short_timeout):
    (small_closet / "photos").mkdir(exist_ok=True)
    (small_closet / "photos" / "large.png").write_bytes(b"x" * 20_000_000)
    assert len(client.get("/photos/large.png").body) == 20_000_000


def test_client_disconnects_during_upload(client, server, capfd):
    sock = connect(client.port)
    sock.sendall(b"POST /api/outfits HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 50\r\n\r\nhalf")
    time.sleep(0.05)
    sock.close()
    time.sleep(0.05)
    assert client.get("/health").status == 200
    wait_until(lambda: not server.uvicorn.server_state.tasks)
    assert capfd.readouterr().err == ""


def test_slow_response_is_not_cut_off(client, short_timeout, monkeypatch):
    async def slow(*_):
        await asyncio.sleep(0.5)
        return Rendered(b"image", b"card")

    monkeypatch.setattr(OutfitImageCache, "get_async", slow)
    assert client.get("/api/outfit/image?id=tee-navy").body == b"image"


def test_keep_alive(client):
    connection = http.client.HTTPConnection("127.0.0.1", client.port, timeout=5)
    connection.connect()
    sock = connection.sock
    for path in ("/health", "/api/version", "/", "/api/nothing"):
        connection.request("GET", path)
        assert connection.getresponse().read()
    assert connection.sock is sock
    connection.close()


@pytest.fixture
def no_env(monkeypatch):
    for name in ("LOOKBOOK_PASSWORD", "LOOKBOOK_LOGIN", "LOOKBOOK_HOSTS"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def started(no_env, monkeypatch):
    """Replace the server with a fake. Returns the options that main passes to create_app."""
    options = {}

    class FakeServer:
        def run(self, sockets):
            options["address"] = sockets[0].getsockname()[0]
            sockets[0].close()

    monkeypatch.setattr(serve, "create_app", lambda password, **kwargs: options.update(password=password, **kwargs))
    monkeypatch.setattr(serve, "create_server", lambda app: FakeServer())
    monkeypatch.setattr(serve.signal, "signal", lambda *args: None)
    monkeypatch.setattr(serve.webbrowser, "open", lambda url: options.update(opened=url))
    return options


@pytest.mark.parametrize("password", [None, ""])
@pytest.mark.parametrize("host", ["0.0.0.0", "", "192.168.1.5", "100.64.0.1", "::"])  # noqa: S104
def test_public_host_requires_password_or_no_login(no_env, monkeypatch, host, password):
    if password is not None:
        monkeypatch.setenv("LOOKBOOK_PASSWORD", password)
    with pytest.raises(closet.ClosetError, match=r"LOOKBOOK_PASSWORD.*--no-login.*LOOKBOOK_LOGIN=off"):
        serve.main(host, 0, False)


def test_no_login_flag(small_closet, started, capsys):
    serve.main("0.0.0.0", 0, False, no_login=True)  # noqa: S104
    assert (started["password"], started["open_access"], started["address"]) == (None, True, "0.0.0.0")  # noqa: S104
    lines = capsys.readouterr().out.splitlines()
    assert "http://<this computer>:" in lines[0]
    assert lines[1].startswith("Anyone who can reach this page")


def test_no_login_environment(small_closet, started, monkeypatch):
    monkeypatch.setenv("LOOKBOOK_LOGIN", "OFF")
    monkeypatch.setenv("LOOKBOOK_HOSTS", "Closet.example.com, nas.example.org:8443,")
    serve.main("0.0.0.0", 0, False)  # noqa: S104
    assert started["open_access"] is True
    assert started["extra_hosts"] == {"closet.example.com", "nas.example.org"}


@pytest.mark.parametrize("login", ["", "on"])
def test_login_is_on_by_default(small_closet, started, monkeypatch, capsys, login):
    monkeypatch.setenv("LOOKBOOK_LOGIN", login)
    serve.main("127.0.0.1", 0, False)
    assert started["open_access"] is False
    assert "while login is off" not in capsys.readouterr().out


@pytest.mark.parametrize("host", ["127.0.0.1", "0.0.0.0"])  # noqa: S104
def test_password_with_login_off(no_env, monkeypatch, host):
    monkeypatch.setenv("LOOKBOOK_PASSWORD", "secret")
    with pytest.raises(closet.ClosetError, match="resolve the login conflict"):
        serve.main(host, 0, False, no_login=True)
    monkeypatch.setenv("LOOKBOOK_LOGIN", "off")
    with pytest.raises(closet.ClosetError, match="resolve the login conflict"):
        serve.main(host, 0, False)


@pytest.mark.parametrize(
    ("name", "value"),
    [("LOOKBOOK_LOGIN", "false"), ("LOOKBOOK_HOSTS", "https://a.example"), ("LOOKBOOK_HOSTS", "*.a.b")],
)
def test_invalid_environment(no_env, monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(closet.ClosetError, match=name):
        serve.main("127.0.0.1", 0, False)


@pytest.mark.parametrize(
    ("host", "url"),
    [
        ("127.0.0.1", "http://127.0.0.1:80"),
        ("localhost", "http://127.0.0.1:80"),
        ("0.0.0.0", "http://any:80"),  # noqa: S104
        ("", "http://any:80"),
        ("::", "http://any:80"),
        ("100.101.102.103", "http://100.101.102.103:80"),
        ("fd7a:115c:a1e0::1", "http://[fd7a:115c:a1e0::1]:80"),
    ],
)
def test_page_url(host, url):
    assert serve.page_url(host, 80, "any") == url


def test_unavailable_address():
    # 192.0.2.0/24 is reserved for documentation.
    with pytest.raises(closet.ClosetError, match="Tailscale"):
        serve.bind("192.0.2.1", 0)


def test_port_in_use(client, no_env):
    with pytest.raises(closet.ClosetError, match="--port"):
        serve.main("127.0.0.1", client.port, False)


class ServeProcess:
    """Runs `lookbook serve` with the password hunter22. `setup` is Python code that runs first."""

    def __init__(self, folder, setup=""):
        code = f"import time\nfrom lookbook import cli\n{setup}\ncli.main(['serve', '--port', '0', '--no-open'])"
        env = {**os.environ, "LOOKBOOK_PASSWORD": "hunter22", "LOOKBOOK_LOGIN": "on", "LOOKBOOK_CLOSET": str(folder)}
        pipe = subprocess.PIPE
        self.process = subprocess.Popen([sys.executable, "-c", code], env=env, stdout=pipe, stderr=pipe, text=True)
        self.first_line = self.process.stdout.readline()
        self.port = int(self.first_line.split("   ")[0].rsplit(":", 1)[1])

    def stop(self, signum=signal.SIGTERM):
        """Return (exit code, seconds until exit, output)."""
        started = time.monotonic()
        self.process.send_signal(signum)
        stdout, stderr = self.process.communicate(timeout=10)
        return self.process.returncode, time.monotonic() - started, self.first_line + stdout + stderr


@pytest.mark.parametrize("signum", [signal.SIGTERM, signal.SIGINT])
def test_stops_quickly_while_rendering(small_closet, signum):
    setup = (
        "from lookbook.server.outfit_images import OutfitImage\n"
        "OutfitImage.render = lambda _: print('rendering', flush=True) or time.sleep(60)"
    )
    server = ServeProcess(small_closet, setup)
    idle, busy = connect(server.port), connect(server.port)
    busy.sendall(
        b"GET /api/outfit/image?id=tee-navy HTTP/1.1\r\nHost: a\r\nAuthorization: Bearer hunter22\r\n\r\n",
    )
    assert server.process.stdout.readline() == "rendering\n"
    code, seconds, _ = server.stop(signum)
    assert code == 0
    assert seconds < 1
    assert (read_all(idle), read_all(busy)) == (b"", b"")


def test_password_and_urls_are_not_logged(small_closet):
    server = ServeProcess(small_closet, "from lookbook import edit\nedit.activity = None")
    connection = http.client.HTTPConnection("127.0.0.1", server.port, timeout=5)

    def request(method, path, body=None, **headers):
        connection.request(method, path, body, {"Content-Type": "application/json", **headers})
        response = connection.getresponse()
        return response.status, response.read()

    assert request("POST", "/api/login", '{"password": "hunter22"}')[0] == 204
    assert request("POST", "/api/login", '{"password": "hunter2"}')[0] == 401
    assert request("POST", "/api/login", '{"password": ["hunter2"]}')[0] == 400
    assert request("GET", "/api/outfit/image?id=tee-secret", Authorization="Bearer hunter22")[0] == 400
    assert request("GET", "/api/state", Authorization="Bearer hunter22")[0] == 500
    code, _, output = server.stop()
    assert code == 0
    assert "Traceback" in output
    assert "hunter2" not in output
    assert "tee-secret" not in output
