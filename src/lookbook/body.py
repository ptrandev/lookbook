"""The owner's body: the `body` settings in lookbook.json, and the sizes that the photo view and the drawing use.

"body": {"height_in": 68, "build": "slim", "shape": "straight", "chest_in": 34, "waist_in": 26, "hips_in": 34.5,
         "skin": "#f4d3b5", "hair": {"style": "tousled", "color": "#1c191b"}}

All keys are optional. Without a measured chest, waist, or hips, `build` and `shape` set the default.
Sizes are in inches. Chest, waist, and hips are circumferences.
"""

import contextlib
from collections.abc import Iterator, Mapping
from contextvars import ContextVar
from typing import Any

from lookbook import closet
from lookbook.types import BodySettings, Frame, Profile

FRAME = 68  # inches. draw.js draws this height, and clothes are scaled to it for other heights
BUILDS = ("slim", "regular", "broad", "full")
SHAPES = ("straight", "curved")  # curved: a bust, a narrower waist, and wider hips
HAIR = ("tousled", "short", "buzz", "curly", "bob", "long", "bun", "none")
SKIN = {
    "light": "#f7dcc6",
    "fair": "#f4d3b5",
    "medium": "#dba982",
    "tan": "#c08a5e",
    "brown": "#8f5d3b",
    "deep": "#5b3a29",
}
HAIR_COLORS = {
    "black": "#1c191b",
    "dark brown": "#3a271d",
    "brown": "#5d3f2b",
    "auburn": "#7c3a22",
    "blond": "#c9a066",
    "gray": "#8e8c8a",
    "white": "#dcd9d4",
}
# Default chest, waist, and hips at a height of 68 inches.
AROUND: dict[tuple[str, str], tuple[float, float, float]] = {
    ("slim", "straight"): (34, 27, 35),
    ("regular", "straight"): (38, 32, 38.5),
    ("broad", "straight"): (42, 36, 41.5),
    ("full", "straight"): (46, 42, 46),
    ("slim", "curved"): (33, 25, 35.5),
    ("regular", "curved"): (37, 29, 40),
    ("broad", "curved"): (41, 33.5, 44),
    ("full", "curved"): (46, 39, 49),
}
DEFAULT: BodySettings = {
    "height_in": FRAME,
    "build": "regular",
    "shape": "straight",
    "skin": SKIN["fair"],
    "hair": {"style": "short", "color": HAIR_COLORS["dark brown"]},
}
RANGE = {"height_in": (54, 84), "chest_in": (26, 64), "waist_in": (20, 64), "hips_in": (28, 68)}

_draft: ContextVar[BodySettings | None] = ContextVar("draft", default=None)


@contextlib.contextmanager
def draft(settings: BodySettings) -> Iterator[None]:
    """Use unsaved settings inside the `with` block, for the current thread or task."""
    token = _draft.set(settings)
    try:
        yield
    finally:
        _draft.reset(token)


def problems(settings: Mapping[str, Any]) -> list[str]:
    """Return one line per problem in a `body` entry."""
    found = [f"body: unknown key {k}" for k in settings if k not in (*DEFAULT, *RANGE)]
    for k, (low, high) in RANGE.items():
        v = settings.get(k)
        number = isinstance(v, (int, float)) and not isinstance(v, bool)
        if v is not None and not (number and low <= v <= high):
            found.append(f"body: {k} must be a number from {low} to {high}")
    for k, allowed in (("build", BUILDS), ("shape", SHAPES)):
        if settings.get(k, allowed[0]) not in allowed:
            found.append(f"body: {k} must be one of {', '.join(allowed)}")
    hair = settings.get("hair", {})
    if not isinstance(hair, dict) or hair.get("style", "short") not in HAIR:
        found.append(f"body: hair.style must be one of {', '.join(HAIR)}")
        hair = {}
    for k, v in (("skin", settings.get("skin")), ("hair.color", hair.get("color"))):
        if v is not None and not closet.COLOR.fullmatch(str(v)):
            found.append(f"body: {k} must be a color such as #1a2b3c")
    return found


def profile() -> Profile:
    """Return the body settings with defaults filled in. Raises ClosetError if they are invalid."""
    draft_settings = _draft.get()
    settings = closet.read("lookbook").get("body", {}) if draft_settings is None else draft_settings
    if errors := problems(settings):
        prefix = "lookbook.json, " if draft_settings is None else ""
        raise closet.ClosetError(prefix + ". ".join(errors))
    out: Any = {**DEFAULT, **settings, "hair": {**DEFAULT["hair"], **settings.get("hair", {})}}
    k = out["height_in"] / FRAME
    defaults = AROUND[out["build"], out["shape"]]
    for name, inches in zip(("chest_in", "waist_in", "hips_in"), defaults, strict=True):
        out.setdefault(name, round(inches * k, 1))
    complete: Profile = out
    return complete


def scale() -> float:
    """Return the owner's height divided by the frame height."""
    return profile()["height_in"] / FRAME


def frame() -> Frame:
    """Return the argument for `Draw.body()`, with sizes scaled to the frame height."""
    p = profile()
    k = p["height_in"] / FRAME
    return {
        "chest": round(p["chest_in"] / k, 2),
        "waist": round(p["waist_in"] / k, 2),
        "hips": round(p["hips_in"] / k, 2),
        "shape": p["shape"],
        "skin": p["skin"],
        "hair": p["hair"]["style"],
        "hairColor": p["hair"]["color"],
    }
