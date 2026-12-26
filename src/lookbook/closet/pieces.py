"""Load garments, and the categories and values they can have."""

import re

from lookbook.closet.files import read
from lookbook.types import Garment, Photo

KINDS = {"retail-exact", "retail-close", "stand-in", "mine"}
KNITS = ("sweater", "cardigan", "vest", "shirt")
# The kinds draw.js can draw, by category. The first one is the fallback for a garment without a `draw` entry.
DRAWN: dict[str, tuple[str, ...]] = {
    "outerwear": ("jacket", "bomber", "coach", "puffer", "parka", "blazer"),
    "knitwear": KNITS,
    "fleece": KNITS,
    "shirts": ("shirt",),
    "polos": ("polo",),
    "tshirts": ("tee",),
    "underlayers": ("tank",),
    "dresses": ("dress",),
    "trousers": ("chino", "jeans", "fatigue"),
    "skirts": ("skirt",),
    "footwear": ("runner", "gat", "derby", "boat", "chelsea"),
    "hats": ("cap", "beanie"),
    "scarves": ("scarf",),
    "ties": ("tie",),
    "belts": ("belt",),
    "watches": ("watch",),
    "eyewear": ("glasses",),
}
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,79}")
COLOR = re.compile(r"#[0-9a-f]{6}")


def garments(wishlist: bool = True, retired: bool = True) -> dict[str, Garment]:
    """Return the garments by id, with `category`, `owned`, and `retired` filled in."""
    out: dict[str, Garment] = {}
    for category, items in read("wardrobe").items():
        if isinstance(items, list):  # skips a "_note" string next to the lists
            for g in items:
                out[g["id"]] = {**g, "category": category, "owned": True, "retired": False}
    if wishlist:
        for g in read("wishlist")["items"]:
            if g.get("status", "hunting") in ("hunting", "paused"):
                color = g.get("color") or str((g.get("target") or {}).get("color", ""))
                out[g["id"]] = {**g, "color": color, "owned": False, "retired": False}
    if retired:
        for g in read("retired")["items"]:
            out.setdefault(g["id"], {**g, "owned": False, "retired": True})
    return out


def title(g: Garment) -> str:
    """Return the shop's name for the garment, or its type."""
    return g.get("name") or g["item"]


def flatlay_photo(g: Garment) -> Photo | None:
    """Return the photo the cutout was made from."""
    return next((p for p in g.get("photos", []) if p.get("flatlay")), None)


def drawable(g: Garment) -> bool:
    """Return whether draw.js can draw the garment from its `draw` entry."""
    draw, category = g.get("draw") or {}, g.get("category", "")
    has_color = category in ("watches", "eyewear") or bool(COLOR.fullmatch(str(draw.get("col", ""))))
    return draw.get("k") in DRAWN.get(category, ()) and has_color
