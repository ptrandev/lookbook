"""Tests for Host header checks and access without a login."""

import pytest

from lookbook.server.hosts import parse_host

OUTFIT = {"name": "x", "ids": ["tee-navy"]}


@pytest.mark.parametrize(
    "host",
    [
        "127.0.0.1:8765",
        "192.168.1.5:8765",
        "100.101.102.103:8765",
        "[::1]:8765",
        "[fd7a:115c:a1e0::1]",
        "localhost:8765",
        "tower",
        "Tower:8765",
        "my_nas",
        "tower.local",
        "tower.local.",
        "tower.lan:8765",
        "tower.home.arpa",
        "tower.tail1234.ts.net",
        "closet.example.com:443",
        "Closet.Example.com",
    ],
)
def test_no_login_accepts_private_hosts(open_client, host):
    assert open_client.get("/api/state", Host=host).status == 200


@pytest.mark.parametrize(
    "host",
    [
        "evil.example",
        "evil.example:8765",
        "evil.example.",
        "closet.example.com.evil.example",
        "www.closet.example.com",
        "127.0.0.1.evil.example",
        "192.168.1.5.nip.io",
        "localhost@evil.example",
        "evil.example#localhost",
        "evillan.example",
        "notlocal.evil",
        "ts.net",
        "",
        "[::1",
        "a:b:c",
        "..",
    ],
)
def test_no_login_rejects_public_hosts(open_client, host):
    for path in ("/api/state", "/", "/health", "/cutouts/tee-navy.webp"):
        response = open_client.get(path, Host=host)
        assert response.status == 403, path
        assert "LOOKBOOK_HOSTS" in response.json["error"], path


def test_no_login_needs_no_session(open_client):
    assert open_client.get("/api/session").json == {"login_needed": False, "logged_in": True}
    assert open_client.get("/api/state").json["login"] is False
    assert open_client.post("/api/outfits", OUTFIT, Host="tower.local").status == 200


@pytest.mark.parametrize("origin", ["https://evil.example", "null", "http://other.local", "http://tower.local:1"])
def test_no_login_rejects_cross_origin(open_client, origin):
    host = "tower.local"
    assert open_client.get("/api/state", Host=host, Origin=origin).status == 403
    assert open_client.post("/api/outfits", OUTFIT, Host=host, Origin=origin).status == 403
    assert open_client.request("PUT", "/api/avatar", {"settings": {}}, Host=host, Origin=origin).status == 403
    assert open_client.request("DELETE", "/api/outfits/x", Host=host, Origin=origin).status == 403


def test_no_login_allows_same_origin(open_client):
    headers = {"Host": "tower.local:8765", "Origin": "http://tower.local:8765"}
    assert open_client.post("/api/outfits", OUTFIT, **headers).status == 200


@pytest.mark.parametrize("host", ["tower.local", "192.168.1.5", "tower", "closet.example.com"])
def test_private_hosts_need_no_login_mode(client, host):
    response = client.get("/api/state", Host=host)
    assert response.status == 403
    assert "LOOKBOOK_PASSWORD" in response.json["error"]


@pytest.mark.parametrize(
    ("value", "host"),
    [
        ("Tower:80", "tower"),
        (" tower. ", "tower"),
        ("[::1]:80", "::1"),
        ("::1", None),
        ("a b", None),
        ("a/b", None),
        ("a..b", None),
        ("", None),
    ],
)
def test_parse_host(value, host):
    assert parse_host(value) == host
