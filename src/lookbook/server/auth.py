"""Password login, sessions, and login rate limiting."""

import hashlib
import hmac
import secrets
from asyncio import Lock, sleep
from dataclasses import dataclass
from time import monotonic

from starlette.datastructures import Headers

SESSION_COOKIE = "lookbook"
KNOWN_BROWSER_COOKIE = "lookbook_known"
SESSION_SECONDS = 30 * 24 * 3600
KNOWN_BROWSER = "known"

PRIVATE_PREFIXES = ("/api", "/photos", "/cutouts")
PUBLIC_API_PATHS = ("/api/session", "/api/login")


@dataclass(frozen=True)
class Rejection:
    """The error response for a request that isn't allowed."""

    status: int
    message: str
    retry_after: int | None = None


class SessionStore:
    """In-memory sessions. They end when the server restarts."""

    def __init__(self) -> None:
        self._expires: dict[str, float] = {}

    def create(self) -> str:
        now, token = monotonic(), secrets.token_urlsafe(32)
        self._expires = {t: end for t, end in self._expires.items() if end > now}
        self._expires[token] = now + SESSION_SECONDS
        return token

    def is_valid(self, token: str) -> bool:
        return self._expires.get(token, 0) > monotonic()

    def revoke(self, token: str) -> None:
        self._expires.pop(token, None)


class LoginThrottle:
    """Delays logins after failed attempts, per client and in total.

    Delays are capped at MAX_DELAY, so an attacker can't lock out the owner."""

    FREE_ATTEMPTS = 5
    MAX_DELAY = 30
    RESET_AFTER = 900
    # After this many failures from all clients together, attempts run one at a time.
    GLOBAL_LIMIT = 50
    GLOBAL_DELAY = 0.5
    ALL_CLIENTS = "all"

    def __init__(self) -> None:
        self._failures: dict[str, tuple[int, float]] = {}
        self._queue = Lock()

    def failures(self, client: str) -> int:
        count, last = self._failures.get(client, (0, 0.0))
        return count if monotonic() - last < self.RESET_AFTER else 0

    def delay(self, client: str) -> int:
        """Return the delay in seconds after the client's last failure."""
        extra = self.failures(client) - self.FREE_ATTEMPTS
        return min(self.MAX_DELAY, 2 ** min(extra + 1, 10)) if extra >= 0 else 0

    def seconds_left(self, client: str) -> int:
        delay = self.delay(client)
        if not delay:
            return 0
        left = self._failures[client][1] + delay - monotonic()
        return int(left) + 1 if left > 0 else 0

    def record_failure(self, client: str) -> None:
        now = monotonic()
        counts = {c: self.failures(c) + 1 for c in (client, self.ALL_CLIENTS)}
        self._failures = {c: f for c, f in self._failures.items() if now - f[1] < self.RESET_AFTER}
        self._failures |= {c: (count, now) for c, count in counts.items()}

    def reset(self, client: str) -> None:
        self._failures.pop(client, None)

    async def wait_for_turn(self, client: str) -> None:
        if client != KNOWN_BROWSER and self.failures(self.ALL_CLIENTS) >= self.GLOBAL_LIMIT:
            async with self._queue:
                await sleep(self.GLOBAL_DELAY)


class Auth:
    """Checks the shared password and keeps track of who is logged in."""

    def __init__(self, password: str) -> None:
        self._password = password
        self.sessions = SessionStore()
        self.throttle = LoginThrottle()
        # Marks a browser that has logged in before. It doesn't grant access.
        self.known_browser_token = hmac.new(
            password.encode(), b"lookbook: a browser that logged in before", hashlib.sha256
        ).hexdigest()

    async def verify(self, password: str, client: str) -> tuple[bool, int]:
        """Return (whether the password is correct, seconds until the next attempt is allowed)."""
        if seconds := self.throttle.seconds_left(client):
            return False, seconds
        await self.throttle.wait_for_turn(client)
        # Other attempts from this client may have failed in the meantime.
        if seconds := self.throttle.seconds_left(client):
            return False, seconds
        if verify_password(password, self._password):
            self.throttle.reset(client)
            return True, 0
        self.throttle.record_failure(client)
        return False, self.throttle.delay(client)

    def is_authenticated(self, headers: Headers) -> bool:
        return self.sessions.is_valid(get_cookie(headers, SESSION_COOKIE))

    def client_id(self, headers: Headers, address: str) -> str:
        """Return the key for rate limiting: a known browser has its own, others share one per address."""
        known = verify_password(get_cookie(headers, KNOWN_BROWSER_COOKIE), self.known_browser_token)
        return KNOWN_BROWSER if known else address


def verify_password(given: str, expected: str) -> bool:
    """Compare in constant time. Hashing first hides the length too."""
    digests = [hashlib.sha256(text.encode("utf-8", "surrogatepass")).digest() for text in (given, expected)]
    return hmac.compare_digest(*digests)


def get_cookie(headers: Headers, name: str) -> str:
    pairs = (pair.strip().partition("=") for pair in headers.get("cookie", "").split(";"))
    return next((value for key, _, value in pairs if key == name), "")


def format_cookie(name: str, value: str, max_age: int, secure: bool) -> str:
    return f"{name}={value}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Strict{'; Secure' if secure else ''}"


def is_private(path: str) -> bool:
    return any(path == prefix or path.startswith(f"{prefix}/") for prefix in PRIVATE_PREFIXES)


async def require_auth(auth: Auth | None, path: str, headers: Headers, address: str) -> Rejection | None:
    """Reject requests for closet data without a session or a bearer password."""
    if auth is None or not is_private(path) or path in PUBLIC_API_PATHS or auth.is_authenticated(headers):
        return None
    scheme, _, token = headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer":
        # Starlette decodes headers as Latin-1.
        password = token.strip().encode("latin-1").decode("utf-8", "replace")
        ok, retry_after = await auth.verify(password, address)
        if ok:
            return None
        if retry_after:
            return Rejection(429, f"Too many failed attempts. Try again in {retry_after} seconds.", retry_after)
    return Rejection(401, "Log in, or send the password as `Authorization: Bearer <password>`.")
