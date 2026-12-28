import asyncio
import time

import pytest
from client import PASSWORD, Client
from starlette.datastructures import Headers

from lookbook import closet
from lookbook.server import auth, files, routes
from lookbook.server.auth import KNOWN_BROWSER, Auth, LoginThrottle

OUTFIT = {"name": "x", "ids": ["tee-navy"]}
PUBLIC_PATHS = {"/health", "/api/session", "/api/login"}
PRIVATE_ROUTES = [
    (method, route.path.replace("{name:path}", "x.png"))
    for route in [*routes.router.routes, *files.router.routes]
    for method in route.methods
    if route.path not in PUBLIC_PATHS and route.path != "/{name:path}"
]


@pytest.fixture
def clock(monkeypatch):
    """A fake clock that sleep() moves forward."""
    now = [1000.0]

    async def sleep(seconds):
        now[0] += seconds

    monkeypatch.setattr(auth, "monotonic", lambda: now[0])
    monkeypatch.setattr(auth, "sleep", sleep)
    return now


@pytest.mark.parametrize(("method", "path"), PRIVATE_ROUTES)
def test_private_routes_require_login(locked, method, path):
    body = OUTFIT if method in ("POST", "PUT") else None
    assert locked.request(method, path, body).status == 401
    assert closet.read("outfits")["outfits"] == []


def test_private_route_list_is_complete():
    assert len(PRIVATE_ROUTES) == 11


def test_unauthenticated_errors_are_identical(locked, small_closet):
    (small_closet / "outfits.json").write_text("{", encoding="utf-8")
    paths = ["/api/state", "/api/nothing", "/api", "/photos", "/photos/x.png", "/cutouts/tee-navy.webp"]
    responses = [locked.get(path) for path in [*paths, "/api/outfit/image?id=none"]]
    assert {r.status for r in responses} == {401}
    assert len({r.body for r in responses}) == 1
    assert str(small_closet) not in responses[0].json["error"]


@pytest.mark.parametrize("path", ["/", "/closet", "/health", "/api/session"])
def test_public_paths_have_no_closet_data(locked, path):
    response = locked.get(path)
    assert response.status == 200
    assert b"tee-navy" not in response.body


@pytest.mark.parametrize(
    "path",
    [
        "//api/state",
        "/API/state",
        "/api//state",
        "/./api/state",
        "/x/../api/state",
        "/api/state/",
        "/%61pi/state",
        "/api%2Fstate",
        "/cutouts/../cutouts/tee-navy.webp",
        "/%63utouts/tee-navy.webp",
        "//cutouts/tee-navy.webp",
    ],
)
def test_path_variants_dont_bypass_login(locked, path):
    response = locked.get(path)
    assert b"tee-navy" not in response.body
    assert response.headers.get_content_type() in ("text/html", "application/json")


def test_login_sets_cookies(locked):
    assert locked.get("/api/session").json == {"login_needed": True, "logged_in": False}
    response = locked.login()
    assert (response.status, response.body) == (204, b"")
    cookies = response.headers.get_all("Set-Cookie")
    assert len(cookies) == 2
    for cookie in cookies:
        assert "HttpOnly" in cookie
        assert "SameSite=Strict" in cookie
        assert "Secure" not in cookie
        assert PASSWORD not in cookie
    assert locked.get("/api/session").json == {"login_needed": True, "logged_in": True}
    assert locked.get("/api/state").json["login"] is True


def test_login_with_wrong_password(locked):
    response = locked.login("wrong")
    assert (response.status, response.json) == (401, {"error": "Wrong password. Check it and try again."})
    assert locked.cookies == {}


def test_logout_revokes_session(locked):
    locked.login()
    old_cookies = dict(locked.cookies)
    assert locked.post("/api/logout").status == 204
    assert locked.cookies["lookbook"] == ""
    locked.cookies = old_cookies
    assert locked.get("/api/state").status == 401


def test_secure_cookies_behind_https_proxy(locked):
    cookies = locked.login(X_Forwarded_Proto="https").headers.get_all("Set-Cookie")
    assert all("; Secure" in cookie for cookie in cookies)
    cookies = locked.login(X_Forwarded_Proto="http").headers.get_all("Set-Cookie")
    assert not any("Secure" in cookie for cookie in cookies)


def test_session_expires(locked, monkeypatch):
    locked.login()
    now = time.monotonic
    monkeypatch.setattr(auth, "monotonic", lambda: now() + auth.SESSION_SECONDS - 60)
    assert locked.get("/api/version").status == 200
    monkeypatch.setattr(auth, "monotonic", lambda: now() + auth.SESSION_SECONDS + 60)
    assert locked.get("/api/version").status == 401


def test_session_is_invalid_after_restart(locked, server):
    locked.login()
    server.reset(PASSWORD)
    assert locked.get("/api/state").status == 401


def test_bearer_password(locked):
    assert locked.get("/api/state", Authorization=f"Bearer {PASSWORD}").status == 200
    assert locked.post("/api/outfits", OUTFIT, Authorization=f"bearer {PASSWORD}").status == 200


def test_invalid_authorization_header(locked):
    for value in ("Bearer wrong", "Bearer ", f"Basic {PASSWORD}", PASSWORD):
        assert locked.get("/api/state", Authorization=value).status == 401, value


def test_unicode_password(locked, server):
    server.reset("pässwörd ☂")
    assert locked.login("pässwörd ☂").status == 204
    header = "Bearer pässwörd ☂".encode().decode("latin-1")
    assert Client(server.port).get("/api/version", Authorization=header).status == 200


def test_invalid_login_request_hides_password(locked):
    for body in ({"password": ["hunter2"]}, {"passwort": "hunter2"}, '{"password": "hunter2', '"hunter2"'):
        response = locked.post("/api/login", body)
        assert response.status == 400, body
        assert b"hunter2" not in response.body, body


def test_login_without_server_password(client):
    assert client.get("/api/session").json == {"login_needed": False, "logged_in": True}
    assert client.login().status == 404
    assert client.post("/api/logout").status == 204
    assert client.cookies == {}


def test_throttle_delays_repeated_failures(clock):
    checker = Auth("right")

    def verify(password, client):
        return asyncio.run(checker.verify(password, client))

    assert [verify("wrong", "a")[1] for _ in range(5)] == [0, 0, 0, 0, 2]
    # The right password has to wait as well. Otherwise the response would reveal it.
    assert verify("right", "a") == (False, 3)
    assert verify("right", "b") == (True, 0)
    assert verify("right", KNOWN_BROWSER) == (True, 0)
    for _ in range(40):
        clock[0] += 31
        assert verify("wrong", "a")[1] <= LoginThrottle.MAX_DELAY
    clock[0] += LoginThrottle.MAX_DELAY + 1
    assert verify("right", "a") == (True, 0)
    assert verify("wrong", "a") == (False, 0)


def test_throttle_global_limit(clock):
    checker = Auth("right")
    for n in range(LoginThrottle.GLOBAL_LIMIT + 20):
        asyncio.run(checker.verify("wrong", f"address {n}"))
    assert clock[0] == 1000 + 20 * LoginThrottle.GLOBAL_DELAY
    assert asyncio.run(checker.verify("right", "owner")) == (True, 0)
    before = clock[0]
    assert asyncio.run(checker.verify("right", KNOWN_BROWSER)) == (True, 0)
    assert clock[0] == before


def test_throttle_forgets_old_failures(clock):
    throttle = LoginThrottle()
    for n in range(10):
        throttle.record_failure(f"address {n}")
    clock[0] += LoginThrottle.RESET_AFTER
    throttle.record_failure("new")
    assert set(throttle._failures) == {"new", LoginThrottle.ALL_CLIENTS}


def test_throttle_counts_concurrent_attempts(monkeypatch):
    monkeypatch.setattr(LoginThrottle, "GLOBAL_DELAY", 0.001)
    monkeypatch.setattr(LoginThrottle, "GLOBAL_LIMIT", 0)
    checker = Auth("right")

    async def attempt_many():
        return await asyncio.gather(*(checker.verify("wrong", "a") for _ in range(30)))

    asyncio.run(attempt_many())
    assert checker.throttle.failures("a") == LoginThrottle.FREE_ATTEMPTS


def test_known_browser_has_its_own_limit(locked):
    locked.login()
    known = locked.cookies["lookbook_known"]
    locked.cookies = {}
    responses = [locked.login("wrong") for _ in range(6)]
    assert [r.status for r in responses] == [401] * 4 + [429] * 2
    assert responses[-1].json["wait"] == int(responses[-1].headers["Retry-After"]) > 0
    assert locked.login().status == 429
    assert locked.get("/api/state", Authorization=f"Bearer {PASSWORD}").status == 429
    locked.cookies = {"lookbook_known": "0" * 64}
    assert locked.login().status == 429
    locked.cookies = {"lookbook_known": known}
    assert locked.login().status == 204


def test_throttle_ignores_forwarded_address(locked):
    for n in range(5):
        address = f"10.0.0.{n}"
        locked.login("wrong", X_Forwarded_For=address, Forwarded=f"for={address}", X_Real_IP=address)
    assert locked.login(X_Forwarded_For="10.0.0.99").status == 429


def test_verify_password_compares_hashes(monkeypatch):
    compared = []
    monkeypatch.setattr(auth.hmac, "compare_digest", lambda a, b: compared.append((a, b)) or a == b)
    assert auth.verify_password("a", "a")
    assert not auth.verify_password("a", "much longer")
    assert all(len(a) == len(b) == 32 for a, b in compared)


def test_get_cookie_matches_whole_name():
    headers = Headers({"cookie": "xlookbook=1; lookbook_known=2;lookbook=3; lookbook=4"})
    assert auth.get_cookie(headers, "lookbook") == "3"
    assert auth.get_cookie(headers, "book") == ""
