"""Create a closet, and change its settings."""

import shutil
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from lookbook import body, closet
from lookbook.edit.log import note
from lookbook.types import Settings

PACKAGE = Path(__file__).resolve().parent.parent
DEMOS = {"drawn": PACKAGE / "demo", "city-boy": PACKAGE / "demos" / "city-boy"}
# The outfit skill reads this file, and the agent fills it in.
PROFILE = """# Style and sizes

The agent keeps this file. It picks outfits and new pieces from it.

## Style

- Not known yet. Ask which clothes and outfits the owner likes, and which ones they never want to wear.

## Sizes

- Not known yet. Add one line for each brand or type of clothes.
"""
AVATAR_WORDS = {"height_in": "height", "chest_in": "chest", "waist_in": "waist", "hips_in": "hips"}
GITIGNORE = ".lock\n.cache/\n.*.tmp\n.DS_Store\n"
GITATTRIBUTES = "activity.jsonl merge=union\n"


def create(folder: str | Path, demo: str | None = None) -> Path:
    """Create a closet folder, empty or with the clothes of a demo in DEMOS."""
    folder = Path(folder).expanduser().resolve()
    if (folder / "wardrobe.json").exists():
        raise closet.ClosetError(f"{folder} already has a closet, so choose another folder")
    folder.mkdir(parents=True, exist_ok=True)
    if demo:
        shutil.copytree(DEMOS[demo], folder, dirs_exist_ok=True, ignore=shutil.ignore_patterns("photos.json"))
    closet.use(folder)
    if not demo:
        for part, empty in closet.EMPTY.items():
            closet.write(part, {c: [] for c in closet.DRAWN} if part == "wardrobe" else empty)
    for name, text in ((".gitignore", GITIGNORE), (".gitattributes", GITATTRIBUTES), ("profile.md", PROFILE)):
        if not (folder / name).exists():
            (folder / name).write_text(text, encoding="utf-8")
    if not demo:
        note("added", "Created an empty closet.")
    return folder


def settings(changes: Mapping[str, Mapping[str, Any]], by: str | None = None) -> Settings:
    """Change `body` or `city` in lookbook.json. None resets a value to its default."""
    with closet.lock():
        data: Any = closet.read("lookbook")
        for part, values in changes.items():
            saved = data.setdefault(part, {})
            for k, v in values.items():
                if isinstance(v, dict) and isinstance(saved.get(k), dict):
                    saved[k] = {**saved[k], **v}
                elif v is None:
                    saved.pop(k, None)
                else:
                    saved[k] = v
        if errors := body.problems(data.get("body", {})):
            raise closet.ClosetError(". ".join(errors))
        closet.write("lookbook", data)
        for part, values in changes.items():
            if part == "body":
                note("body", f"Changed the avatar: {', '.join(AVATAR_WORDS.get(k, k) for k in values)}.", [], by)
            else:
                note(
                    "changed",
                    f"Changed the {part} to {values['name']}." if values.get("name") else f"Changed the {part}.",
                    [],
                    by,
                )
    changed: Settings = data
    return changed
