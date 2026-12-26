"""Validate a garment record before it's saved."""

import re
from typing import Any

from lookbook import closet


def review(g: Any) -> None:
    """Raise a ClosetError if the record is invalid."""
    if not isinstance(g, dict) or not str(g.get("item") or "").strip():
        raise closet.ClosetError(
            "Add `item` with the garment type in plain words and use `lookbook vocabulary` to see all fields"
        )
    if not closet.ID.fullmatch(str(g.get("id", ""))):
        raise closet.ClosetError(f"Replace ID {g.get('id')!r} with lowercase letters, digits, and hyphens")
    if g.get("category") not in closet.DRAWN:
        raise closet.ClosetError(f"Choose a `category` from {', '.join(closet.DRAWN)}")
    for key in ("look", "on_me", "measurements", "research", "draw"):
        is_note = key == "measurements" and isinstance(g.get(key), str)  # such as "one size"
        if key in g and not isinstance(g[key], dict) and not is_note:
            raise closet.ClosetError(f'Set `{key}` to an object like {{"cut": "regular"}}')
    for key, low, high in (("warmth", 0, 5), ("formality", 1, 3)):
        v = g.get(key)
        if v is not None and (isinstance(v, bool) or not isinstance(v, int) or not low <= v <= high):
            raise closet.ClosetError(f"Choose a whole number from {low} to {high} for `{key}`")
    if g.get("draw"):
        _review_draw(g)


def _review_draw(g: Any) -> None:
    if not closet.drawable(g):
        kinds = " or ".join(closet.DRAWN[g["category"]])
        raise closet.ClosetError(f"Set `draw` with `k` ({kinds}) and `col`, a lowercase hex color like #1a2b3c")
    # draw.js puts these values into SVG attributes.
    if any(isinstance(v, str) and re.search(r'[<>"&]', v) for v in g["draw"].values()):
        raise closet.ClosetError('Remove these characters from `draw` values: <, >, ", or &')
