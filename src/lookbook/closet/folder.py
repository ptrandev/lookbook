"""Find the closet folder and the paths inside it."""

import os
from pathlib import Path

_folder: Path | None = None


class ClosetError(ValueError):
    """An error the owner or the agent can fix. The message says how."""


def use(folder: str | Path) -> Path:
    """Set the closet folder for this process."""
    global _folder
    _folder = Path(folder).expanduser().resolve()
    return _folder


def find(folder: str | Path | None = None) -> Path:
    """Find the closet and use it.

    Order: the argument, LOOKBOOK_CLOSET, the current folder and its parents, ~/lookbook-closet.
    """
    named = folder or os.environ.get("LOOKBOOK_CLOSET")
    cwd = Path.cwd()
    candidates = [Path(named).expanduser()] if named else [cwd, *cwd.parents, Path.home() / "lookbook-closet"]
    for candidate in candidates:
        if (candidate / "wardrobe.json").is_file():
            return use(candidate)
    problem = f"{candidates[0]} has no wardrobe.json" if named else "No closet found here or in ~/lookbook-closet"
    raise ClosetError(f"{problem}. Run `lookbook init <folder>` or select a closet with --closet or LOOKBOOK_CLOSET")


def home() -> Path:
    """Return the closet folder."""
    return _folder or find()


def path(name: str) -> Path:
    """Return the path of one closet file, for example path("outfits")."""
    return home() / f"{name}.json"


def cutout(gid: str) -> Path:
    """Return the path of a garment's cutout. The file may not exist."""
    return home() / "cutouts" / f"{gid}.webp"


def days(last: int = 7) -> list[Path]:
    """Return the most recent day files, newest first."""
    return sorted((home() / "days").glob("????-??-??.json"), reverse=True)[:last]
