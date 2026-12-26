"""Starts the web server for `lookbook serve`.

By default, the page is available on this computer only. Other devices need either a password in LOOKBOOK_PASSWORD
or a server without a login (`--no-login` or LOOKBOOK_LOGIN=off)."""

import errno
import os
import signal
import socket
import sys
import webbrowser
from types import FrameType

from lookbook import closet
from lookbook.server.app import create_app
from lookbook.server.hosts import LOCAL_HOSTS, parse_host
from lookbook.server.protocol import create_server

ALL_ADDRESSES = ("", "0.0.0.0", "::")  # noqa: S104


def main(host: str = "127.0.0.1", port: int = 8765, open_page: bool = True, no_login: bool = False) -> None:
    open_access = no_login or login_is_off()
    password = os.environ.get("LOOKBOOK_PASSWORD")
    check_access(host, password, open_access)
    extra_hosts = load_extra_hosts()
    home = closet.home()
    sock = bind(host, port)
    port = sock.getsockname()[1]
    print(f"Lookbook: {page_url(host, port, '<this computer>')}   Closet: {home}   (Ctrl-C to stop)", flush=True)
    if open_access:
        print(
            "Anyone who can reach this page can see the closet and change outfits and the avatar while login is off.",
            flush=True,
        )
    for signum in (signal.SIGTERM, signal.SIGINT):
        signal.signal(signum, exit_now)
    if open_page:
        webbrowser.open(page_url(host, port, "127.0.0.1"))
    app = create_app(password, open_access=open_access, extra_hosts=extra_hosts, prerender=True)
    create_server(app).run([sock])


def login_is_off() -> bool:
    value = os.environ.get("LOOKBOOK_LOGIN", "").strip().lower()
    if value not in ("", "on", "off"):
        raise closet.ClosetError(f"Replace LOOKBOOK_LOGIN={value!r} with on or off")
    return value == "off"


def check_access(host: str, password: str | None, open_access: bool) -> None:
    if password and open_access:
        raise closet.ClosetError(
            "To resolve the login conflict, remove LOOKBOOK_PASSWORD "
            "or turn login back on by removing --no-login and LOOKBOOK_LOGIN=off"
        )
    if host not in LOCAL_HOSTS and not password and not open_access:
        raise closet.ClosetError(
            f"--host {host or repr('')} makes the closet available to other devices. Set LOOKBOOK_PASSWORD to require "
            "a login, or pass --no-login (or set LOOKBOOK_LOGIN=off) if everyone on the network may see the closet"
        )


def load_extra_hosts() -> set[str]:
    """Return the names in LOOKBOOK_HOSTS, which is separated by commas."""
    hosts = set()
    for name in filter(None, map(str.strip, os.environ.get("LOOKBOOK_HOSTS", "").split(","))):
        host = parse_host(name)
        if not host:
            raise closet.ClosetError(
                f"Replace the invalid LOOKBOOK_HOSTS entry {name!r} with a name like closet.example.com"
            )
        hosts.add(host)
    return hosts


def page_url(host: str, port: int, any_address: str) -> str:
    """Return the page's address. `any_address` replaces a host that means all addresses."""
    if host in LOCAL_HOSTS:
        host = "127.0.0.1"
    elif host in ALL_ADDRESSES:
        host = any_address
    return f"http://{f'[{host}]' if ':' in host else host}:{port}"


def bind(host: str, port: int) -> socket.socket:
    family = socket.AF_INET6 if ":" in host else socket.AF_INET
    try:
        return socket.create_server((host, port), family=family, backlog=128)
    except OSError as e:
        reason = (e.strerror or str(e)).split(" (while")[0]  # create_server appends the address
        advice = "Use another --port"
        if e.errno == errno.EADDRNOTAVAIL:
            advice = (
                "This computer doesn't have that address now. If it's a Tailscale address, check that Tailscale is on"
            )
        raise closet.ClosetError(f"can't listen on {host}, port {port}: {reason}. {advice}") from e


def exit_now(_signum: int, _frame: FrameType | None) -> None:
    """Exit without waiting for threads that are still rendering images.

    uvicorn handles the signal first. After its own shutdown, it raises the signal again and this runs."""
    sys.stdout.flush()
    os._exit(0)
