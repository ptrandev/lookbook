"""Read, write, and lock the closet files."""

import contextlib
import json
import os
import tempfile
import time
from collections.abc import Iterator, Mapping
from pathlib import Path
from typing import Any, Literal, overload

from lookbook.closet.folder import ClosetError, home, path
from lookbook.types import Json, JsonDict, Outfits, Settings, Shelves, Worn

EMPTY: dict[str, JsonDict] = {
    "lookbook": {},
    "wardrobe": {},
    "wishlist": {"items": []},
    "retired": {"items": []},
    "outfits": {"outfits": []},
    "worn": {"photos": []},
    "marks": {},
}


@overload
def read(name: Literal["wardrobe", "wishlist", "retired"]) -> Shelves: ...
@overload
def read(name: Literal["outfits"]) -> Outfits: ...
@overload
def read(name: Literal["worn"]) -> Worn: ...
@overload
def read(name: Literal["lookbook"]) -> Settings: ...
@overload
def read(name: Literal["marks"]) -> dict[str, Json]: ...
@overload
def read(name: str) -> Any: ...


def read(name: str) -> Any:
    """Return the parsed file. A missing optional file gives its empty value."""
    file = path(name)
    if not file.exists():
        if name == "wardrobe":
            raise ClosetError(f"Restore the missing closet file {file} and try again")
        return json.loads(json.dumps(EMPTY[name]))
    try:
        return json.loads(file.read_text(encoding="utf-8"))
    except ValueError as e:
        raise ClosetError(f"Fix the JSON in {file.name} ({e}) and try again") from e


def write(name: str, data: Mapping[str, object]) -> None:
    """Replace one closet file."""
    put(path(name), pretty(data))


def pretty(data: object) -> bytes:
    """Encode JSON the way the closet files store it."""
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()


def put(target: Path, data: bytes) -> None:
    """Write a file atomically and keep its mode."""
    target.parent.mkdir(parents=True, exist_ok=True)
    mode = target.stat().st_mode & 0o777 if target.exists() else 0o664
    handle, name = tempfile.mkstemp(dir=target.parent, prefix=f".{target.name}.", suffix=".tmp")
    temporary = Path(name)
    try:
        with os.fdopen(handle, "wb") as f:
            f.write(data)
        temporary.chmod(mode)
        temporary.replace(target)
    except BaseException:
        temporary.unlink(missing_ok=True)
        raise


@contextlib.contextmanager
def lock(wait: float = 15, stale: float = 120) -> Iterator[None]:
    """Hold the write lock of the closet.

    Uses an exclusively created file, because flock does not work on all network shares. A lock older than `stale`
    seconds is left over from a crash.
    """
    file = home() / ".lock"
    deadline = time.monotonic() + wait
    while True:
        try:
            os.close(os.open(file, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
            break
        except FileExistsError:
            with contextlib.suppress(FileNotFoundError):
                if time.time() - file.stat().st_mtime > stale:
                    file.unlink()
                    continue
            if time.monotonic() > deadline:
                raise ClosetError(f"Wait for the other closet update, or delete {file} if none is running") from None
            time.sleep(0.05)
    try:
        yield
    finally:
        file.unlink(missing_ok=True)
