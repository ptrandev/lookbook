import contextlib
import socket

import pytest
from client import PASSWORD, Client

from lookbook.server.middleware import MAX_BODY_BYTES, SECURITY_HEADERS

OUTFIT = {"name": "x", "ids": ["tee-navy"]}
POST_HEAD = b"POST /api/outfits HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\nContent-Type: application/json\r\n"


def send_raw(client, data):
    """Send bytes and return the whole response."""
    with socket.create_connection(("127.0.0.1", client.port), timeout=10) as sock:
        sock.sendall(data)
        response = b""
        while part := sock.recv(65536):
            response += part
    return response


def status_of(response):
    return int(response.split(b" ", 2)[1])


@pytest.mark.parametrize("host", ["evil.example", "192.168.1.5:8765", "127.0.0.1.evil.example", "", "[::1]"])
def test_rejects_other_hosts_without_password(client, host):
    for path in ("/api/state", "/", "/health"):
        response = client.get(path, Host=host)
        assert response.status == 403, path
        assert "LOOKBOOK_PASSWORD" in response.json["error"], path


def test_allows_localhost_without_password(client):
    assert client.get("/api/state", Host=f"localhost:{client.port}").status == 200


@pytest.mark.parametrize("password", [None, PASSWORD])
@pytest.mark.parametrize(
    "origin",
    ["https://evil.example", "null", "http://127.0.0.1:1", "http://127.0.0.1:{port}.evil.example", "", "http://["],
)
def test_rejects_cross_origin_requests(server, small_closet, password, origin):
    server.reset(password)
    client = Client(server.port)
    if password:
        assert client.login().status == 204
    origin = origin.replace("{port}", str(client.port))
    assert client.get("/api/state", Origin=origin).status == 403
    assert client.post("/api/outfits", OUTFIT, Origin=origin).status == 403
    assert client.request("PUT", "/api/avatar", {"settings": {}}, Origin=origin).status == 403
    assert client.request("DELETE", "/api/outfits/x", Origin=origin).status == 403


def test_allows_same_origin(client):
    assert client.post("/api/outfits", OUTFIT, Origin=f"http://127.0.0.1:{client.port}").status == 200


def test_allows_same_origin_behind_proxy(locked):
    locked.login()
    headers = {"Origin": "https://closet.example", "Host": "closet.example"}
    assert locked.post("/api/outfits", OUTFIT, **headers).status == 200


def test_no_cors_headers(client):
    response = client.request("OPTIONS", "/api/outfits", Access_Control_Request_Method="POST")
    assert response.status == 405
    assert not [name for name in response.headers if name.lower().startswith("access-control")]


def test_body_size_limit(client):
    response = client.post("/api/outfits", b"x" * (MAX_BODY_BYTES + 1))
    assert (response.status, response.headers["Connection"]) == (413, "close")
    assert client.post("/api/outfits", b"x" * MAX_BODY_BYTES).status == 400
    assert client.request("GET", "/api/version", b"x" * (MAX_BODY_BYTES + 1)).status == 413


def test_large_body_is_not_read_completely(client):
    head = POST_HEAD + b"Content-Length: 500000000\r\n\r\n"
    assert status_of(send_raw(client, head)) == 413


def test_endless_chunked_body_is_cut_off(client):
    chunk = b"4000\r\n" + b" " * 0x4000 + b"\r\n"
    sent = 0
    with socket.create_connection(("127.0.0.1", client.port), timeout=10) as sock, contextlib.suppress(OSError):
        sock.sendall(POST_HEAD + b"Transfer-Encoding: chunked\r\n\r\n")
        while sent < 50_000_000:
            sock.sendall(chunk)
            sent += len(chunk)
    assert sent < 20_000_000


def test_chunked_body_size_limit(client):
    chunk = b"1000\r\n" + b" " * 4096 + b"\r\n"
    head = POST_HEAD + b"Transfer-Encoding: chunked\r\n\r\n"
    assert status_of(send_raw(client, head + chunk * 17 + b"0\r\n\r\n")) == 413
    body = b'{"name": "x", "ids": ["tee-navy"]}'
    assert status_of(send_raw(client, head + chunk + b"%x\r\n%s\r\n0\r\n\r\n" % (len(body), body))) == 200


@pytest.mark.parametrize("length", [b"-5", b"many", b"1e3", b"9" * 30, b"9" * 6000])
def test_invalid_content_length(client, length):
    response = send_raw(client, POST_HEAD + b"Content-Length: " + length + b"\r\n\r\n")
    assert status_of(response) in (400, 413)


def test_missing_or_duplicate_host(client):
    assert status_of(send_raw(client, b"GET /api/state HTTP/1.1\r\n\r\n")) == 400
    hosts = b"Host: 127.0.0.1\r\nHost: evil.example\r\n"
    assert status_of(send_raw(client, b"GET /api/state HTTP/1.1\r\n" + hosts + b"\r\n")) == 400
    assert status_of(send_raw(client, b"GET /api/state HTTP/1.0\r\n\r\n")) == 403


def test_absolute_request_url(client):
    request = b"GET http://evil.example/api/state HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n"
    assert status_of(send_raw(client, request)) == 404


def test_header_injection(locked):
    response = send_raw(
        locked,
        b"GET /photos/a%0d%0aX-Bad:%201?v=%0d%0aX-Bad:%201 HTTP/1.1\r\nHost: a\r\nConnection: close\r\n"
        b"Cookie: lookbook=%0d%0aX-Bad\r\nX-Forwarded-Proto: https%0d%0aX-Bad: 1\r\n\r\n",
    )
    assert b"\r\nX-Bad" not in response


def test_security_headers_on_all_responses(locked):
    responses = [locked.get(path) for path in ("/", "/closet", "/x.js", "/api/state", "/api/session", "/health")]
    responses += [locked.login("wrong"), locked.login(), locked.request("PUT", "/api/state")]
    responses += [locked.get("/", Origin="null"), locked.post("/api/outfits", b"x" * (MAX_BODY_BYTES + 1))]
    responses += [
        locked.get(path) for path in ("/api/state", "/cutouts/tee-navy.webp", "/api/outfit/image?id=tee-navy")
    ]
    for response in responses:
        assert {name: response.headers[name] for name in SECURITY_HEADERS} == SECURITY_HEADERS
        assert "Server" not in response.headers


def test_csp_has_no_unsafe_sources():
    policy = SECURITY_HEADERS["Content-Security-Policy"]
    assert "default-src 'none'" in policy
    assert "script-src 'self';" in policy
    assert "unsafe" not in policy
