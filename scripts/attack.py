"""Attack running `lookbook serve` processes with a disposable demo closet, and report what gets through.

    uv run python scripts/attack.py

Takes about 40 seconds. Set LAN_ADDRESS to an address of this computer to try passwords from a second address too.
"""

import http.client
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import threading
import time
from collections.abc import Mapping
from pathlib import Path

LOOKBOOK = Path(__file__).resolve().parent.parent / ".venv/bin/lookbook"
PASSWORD = "s3cret-Pass"  # made up for this script
JSON = {"Content-Type": "application/json"}
BEARER = {"Authorization": f"Bearer {PASSWORD}"}

Reply = tuple[int | str, bytes]  # the status, or the name of the error that ended the connection

PATHS = (
    "/photos/../wardrobe.json",
    "/photos/%2e%2e/wardrobe.json",
    "/photos/..%2fwardrobe.json",
    "/photos/%2e%2e%2f%2e%2e%2f%2e%2e%2f%2e%2e%2fetc/passwd",
    "/cutouts/..%5c..%5cwardrobe.json",
    "/photos//etc/passwd",
    "/photos/%2fetc%2fpasswd",
    "/..%2f..%2fserver/auth.py",
    "/assets/../../serve.py",
    "/%2e%2e/%2e%2e/closet.py",
    "/assets/%2e%2e%2f%2e%2e%2fserve.py",
    "/wardrobe.json",
    "/lookbook.json",
    "/activity.jsonl",
    "/.git/config",
    "/photos/%00",
    "/photos/%c0%ae%c0%ae/x.png",
    "/" + "../" * 30 + "etc/passwd.svg",
)
FOREIGN_HOSTS = (
    "evil.example",
    "127.0.0.1.evil.example",
    "localhost.evil.example",
    "evil.example:80",
    "[::1]",
    "0.0.0.0",
    "127.1",
    "2130706433",
    "",
    "localhost@evil.example",
    "evil.example#localhost",
)
FOREIGN_ORIGINS = (
    "https://evil.example",
    "null",
    "http://localhost",
    "file://",
    "http://127.0.0.1:1",
    "HTTP://evil",
)
BROKEN_REQUESTS = (
    b"POST /api/login HTTP/1.1\r\nHost: a\r\nContent-Length: 5\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n"
    b"GET /api/state HTTP/1.1\r\nHost: a\r\nConnection: close\r\n\r\n",
    b"POST /api/login HTTP/1.1\r\nHost: a\r\nContent-Length: 5\r\nContent-Length: 6\r\n\r\nhelloG",
    b"GET /api/state HTTP/1.1\r\nHost: a\r\nTransfer-Encoding: xchunked\r\n\r\n",
    b"GET /api/state HTTP/1.1\r\nHost : a\r\n\r\n",
    b"GET /api/state HTTP/1.1\r\nHost: a\r\n X: 1\r\nConnection: close\r\n\r\n",
    b"GET  /api/state HTTP/1.1\r\nHost: a\r\n\r\n",
    b"\x16\x03\x01\x02\x00\x01\x00",
)

failed: list[str] = []


def check(name: str, ok: bool, info: object = "") -> None:
    print("ok    " if ok else "FAIL  ", name, info)
    if not ok:
        failed.append(name)


class Server:
    def __init__(self, closet: Path, password: str = "", *options: str) -> None:
        env = {k: v for k, v in os.environ.items() if not k.startswith("LOOKBOOK_")}
        if password:
            env["LOOKBOOK_PASSWORD"] = password
        command = [str(LOOKBOOK), "--closet", str(closet), "serve", "--port", "0", "--no-open", *options]
        self.process = subprocess.Popen(command, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        assert self.process.stdout
        address = re.search(r":(\d+) ", self.process.stdout.readline())
        assert address, "The server didn't print its address."
        self.port = int(address[1])

    def ask(
        self,
        method: str,
        path: str,
        body: bytes | None = None,
        headers: Mapping[str, str] | None = None,
        address: str = "",
    ) -> Reply:
        headers = headers or {}
        source = (address, 0) if address else None
        connection = http.client.HTTPConnection(address or "127.0.0.1", self.port, timeout=15, source_address=source)
        try:
            connection.putrequest(method, path, skip_host="Host" in headers, skip_accept_encoding=True)
            for name, value in headers.items():
                connection.putheader(name, value)
            if body is not None:
                connection.putheader("Content-Length", str(len(body)))
            connection.endheaders(body)
            response = connection.getresponse()
            return response.status, response.read()
        except (OSError, http.client.HTTPException) as error:
            return type(error).__name__, b""
        finally:
            connection.close()

    def send(self, data: bytes) -> bytes:
        """Send raw bytes and return everything that comes back within three seconds."""
        received = b""
        with socket.create_connection(("127.0.0.1", self.port), timeout=3) as connection:
            try:
                connection.sendall(data)
                while part := connection.recv(65536):
                    received += part
            except OSError:
                return received
        return received

    def login(self, password: str, headers: Mapping[str, str] | None = None, address: str = "") -> int | str:
        body = json.dumps({"password": password}).encode()
        return self.ask("POST", "/api/login", body, {**JSON, **(headers or {})}, address)[0]

    def cookies(self) -> list[str]:
        connection = http.client.HTTPConnection("127.0.0.1", self.port)
        connection.request("POST", "/api/login", json.dumps({"password": PASSWORD}), JSON)
        response = connection.getresponse()
        response.read()
        connection.close()
        return [c.split(";")[0] for c in response.headers.get_all("Set-Cookie") or []]

    def stop(self) -> str:
        """Stop the server and return its output."""
        start = time.monotonic()
        self.process.terminate()
        output, errors = self.process.communicate(timeout=5)
        seconds = round(time.monotonic() - start, 2)
        check("server stops within a second", self.process.returncode == 0 and seconds < 1, seconds)
        return output + errors


def attack_paths(server: Server, name: str) -> None:
    replies = [server.ask("GET", path, headers=BEARER) for path in PATHS]
    is_page = all(status == 404 or (status == 200 and b"<!doctype html" in body.lower()) for status, body in replies)
    leaks = any(secret in body for _, body in replies for secret in (b"root:", b'"category"', b"import "))
    check(f"path traversal, {name}", is_page and not leaks, {status for status, _ in replies})


def attack_hosts(server: Server) -> None:
    headers = [{"Host": host} for host in FOREIGN_HOSTS]
    headers.append({"Host": "evil.example", "X-Forwarded-Host": "localhost"})
    headers.append({"Host": "evil.example", "Forwarded": "host=localhost"})
    statuses = {server.ask("GET", "/api/state", headers=h)[0] for h in headers}
    check("foreign Host headers without a password", statuses == {403}, statuses)


def attack_writes(server: Server, name: str, outfit: bytes) -> None:
    writes = (
        ("POST", "/api/outfits", outfit),
        ("PUT", "/api/avatar", b'{"settings":{}}'),
        ("DELETE", "/api/outfits/Office", None),
        ("POST", "/api/login", b'{"password":"x"}'),
    )
    statuses = {
        server.ask(method, path, body, {**JSON, **BEARER, "Origin": origin})[0]
        for origin in FOREIGN_ORIGINS
        for method, path, body in writes
    }
    check(f"writes from other origins, {name}", statuses == {403}, statuses)


def attack_forms(server: Server, outfit: bytes) -> None:
    types = ("text/plain", "multipart/form-data", "application/x-www-form-urlencoded")
    statuses = {server.ask("POST", "/api/outfits", outfit, {"Content-Type": t})[0] for t in types}
    statuses.add(server.ask("POST", "/api/outfits", outfit)[0])
    check("form posts without an origin", statuses == {400}, statuses)


def attack_bodies(server: Server) -> None:
    status = server.ask("POST", "/api/login", b"x" * 30_000_000, JSON)[0]
    check("30 MB body", status in (413, "BrokenPipeError", "ConnectionResetError"), status)

    sent = 0
    head = (
        b"POST /api/login HTTP/1.1\r\nHost: a\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n\r\n"
    )
    with socket.create_connection(("127.0.0.1", server.port), timeout=5) as connection:
        try:
            connection.sendall(head)
            for _ in range(2000):
                connection.sendall(b"4000\r\n" + b" " * 16384 + b"\r\n")
                sent += 16384
        except OSError as error:
            print("      endless body ended with", type(error).__name__)
    check("endless chunked body is cut off", sent < 8_000_000, sent)


def attack_requests(server: Server) -> None:
    replies = [server.send(request) for request in BROKEN_REQUESTS]
    statuses = [re.findall(rb"HTTP/1.1 (\d+)", reply) for reply in replies]
    check("request smuggling and broken requests", not any(b"200" in s for s in statuses), statuses)

    injections = (
        b'GET /photos/x%0d%0aSet-Cookie:%20a=b?v=%0d%0aX:1 HTTP/1.1\r\nHost: a\r\nIf-None-Match: "a"\rX: 1\r\n'
        b"X-Forwarded-Proto: https\rSet-Cookie: q=1\r\nConnection: close\r\n\r\n",
        b"GET /closet%0d%0aX-Evil:1 HTTP/1.1\r\nHost: a\r\nConnection: close\r\n\r\n",
    )
    injected = [re.search(rb"\r\n(x|x-evil|set-cookie):", server.send(i), re.IGNORECASE) for i in injections]
    check("header injection", not any(injected))


def attack_cookies(server: Server, other: Server) -> str:
    """Try real and made-up cookies, and return the one that marks a known browser."""
    session, known = server.cookies()
    cookies = {"Cookie": f"{session}; {known}"}
    check("cookie works on its own server", server.ask("GET", "/api/version", headers=cookies)[0] == 200)
    check("cookie of another server", other.ask("GET", "/api/version", headers=cookies)[0] == 401)
    fakes = (known, known.replace("_known", ""), "lookbook=", "lookbook=None", "lookbook='or 1=1", "; ;=;")
    statuses = {server.ask("GET", "/api/state", headers={"Cookie": fake})[0] for fake in fakes}
    check("known-browser and made-up cookies", statuses == {401}, statuses)
    return known


def attack_password(server: Server, known: str) -> None:
    tries: dict[str, list[int | str]] = {"": []}
    if address := os.environ.get("LAN_ADDRESS"):
        tries[address] = []

    def guess(address: str) -> None:
        end = time.monotonic() + 6
        while time.monotonic() < end:
            tries[address].append(server.login(f"guess{len(tries[address])}", address=address))

    threads = [threading.Thread(target=guess, args=(address,)) for address in tries for _ in range(4)]
    for thread in threads:
        thread.start()
    time.sleep(2)
    health = server.ask("GET", "/health")[0]
    known_browser = server.login(PASSWORD, {"Cookie": known})
    right = server.login(PASSWORD)
    for thread in threads:
        thread.join()

    compared = {address or "loopback": statuses.count(401) for address, statuses in tries.items()}
    check("few guesses are compared in 6 seconds", all(n <= 8 for n in compared.values()), compared)
    check("no guess logs in", not any(204 in statuses for statuses in tries.values()))
    check(
        "health and a known browser during the attack", (health, known_browser) == (200, 204), (health, known_browser)
    )
    check("right password from the attacking address waits", right == 429, right)
    forwarded = [server.login("x", {"X-Forwarded-For": f"9.9.9.{n}"}) for n in range(8)]
    check("X-Forwarded-For doesn't reset the count", forwarded[-1] == 429, forwarded)


def attack_connections(server: Server) -> None:
    connections = [socket.create_connection(("127.0.0.1", server.port)) for _ in range(200)]
    for connection in connections:
        connection.sendall(b"GET / HTTP/1.1\r\nX: ")
    status = server.ask("GET", "/health")[0]
    check("health answers with 200 half-open connections", status == 200, status)
    time.sleep(21)
    closed = 0
    for connection in connections:
        connection.settimeout(0.2)
        try:
            closed += connection.recv(1) == b""
        except ConnectionResetError:
            closed += 1
        except TimeoutError:
            continue
        finally:
            connection.close()
    check("half-open connections close after 20 seconds", closed == len(connections), closed)


def attack_docs(server: Server) -> None:
    for path in ("/docs", "/redoc", "/openapi.json"):
        body = server.ask("GET", path)[1].lower()
        check(f"no API docs at {path}", b"swagger" not in body and b"openapi" not in body)


def main() -> int:
    with tempfile.TemporaryDirectory() as folder:
        closet = Path(folder) / "demo"
        subprocess.run([LOOKBOOK, "init", closet, "--demo"], check=True, capture_output=True)
        outfits = (closet / "outfits.json").read_bytes()
        trousers = json.loads((closet / "wardrobe.json").read_bytes())["trousers"][0]["id"]
        outfit = json.dumps({"name": "evil", "ids": [trousers]}).encode()

        unlocked, locked, other = Server(closet), Server(closet, PASSWORD), Server(closet, PASSWORD)
        for server, name in ((unlocked, "no password"), (locked, "password")):
            attack_paths(server, name)
            attack_writes(server, name, outfit)
        attack_hosts(unlocked)
        attack_forms(unlocked, outfit)
        check("saved outfits are unchanged", (closet / "outfits.json").read_bytes() == outfits)
        attack_bodies(locked)
        attack_requests(locked)
        known = attack_cookies(locked, other)
        network = Server(closet, PASSWORD, "--host", "0.0.0.0")
        attack_password(network, known)
        attack_connections(locked)
        attack_docs(unlocked)
        output = "".join(server.stop() for server in (unlocked, locked, other, network))
        check("no password, guess, or path in the logs", not re.search(r"s3cret|guess\d|/api/|/photos", output))
    print("\nFailed:", ", ".join(failed) or "none")
    return int(bool(failed))


if __name__ == "__main__":
    sys.exit(main())
