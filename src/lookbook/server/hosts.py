"""Host header checks for servers without a login. They prevent DNS rebinding, where a website points its own
domain at this server to get around the browser's same-origin policy."""

import ipaddress
import re
from collections.abc import Callable, Collection

from starlette.datastructures import Headers

from lookbook.server.auth import Rejection

LOCAL_HOSTS = ("127.0.0.1", "localhost")
# Public DNS can't point these at a private address on behalf of a website.
PRIVATE_SUFFIXES = (".local", ".lan", ".home.arpa", ".ts.net")
HOST_NAME = re.compile(r"[a-z0-9_-]+(\.[a-z0-9_-]+)*")

HostCheck = Callable[[Headers], Rejection | None]


def parse_host(value: str) -> str | None:
    """Return the host name or IP address without its port, or None if it's invalid."""
    value = value.strip().lower()
    match = re.fullmatch(r"(\[[0-9a-f:.]+\]|[^:\[\]]+)(:\d*)?", value)
    if not match:
        return None
    host = match[1].strip("[]").removesuffix(".")
    return host if is_ip_address(host) or HOST_NAME.fullmatch(host) else None


def is_ip_address(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return False
    return True


def is_private_host(host: str) -> bool:
    return is_ip_address(host) or "." not in host or host.endswith(PRIVATE_SUFFIXES)


def check_local_host(headers: Headers) -> Rejection | None:
    if parse_host(headers.get("host", "")) in LOCAL_HOSTS:
        return None
    return Rejection(
        403,
        "Open 127.0.0.1 on the server. Set LOOKBOOK_PASSWORD for access from other devices.",
    )


def private_host_check(extra_hosts: Collection[str]) -> HostCheck:
    """Return a check that accepts private host names, IP addresses, and `extra_hosts`."""

    def check(headers: Headers) -> Rejection | None:
        host = parse_host(headers.get("host", ""))
        if host and (is_private_host(host) or host in extra_hosts):
            return None
        name = f" ({host})" if host else ""
        return Rejection(403, f"This host name{name} isn't allowed. Check the address or update LOOKBOOK_HOSTS.")

    return check
