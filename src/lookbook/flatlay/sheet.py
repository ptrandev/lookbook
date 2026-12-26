"""Text and colors for the labels and legend of an outfit image."""

from collections.abc import Sequence

from PIL import ImageFont

from lookbook import closet
from lookbook.flatlay.rules import LAYER, TOP_ORDER
from lookbook.types import Garment

PAPER, INK, SOFT = "#f6f6f6", "#111111", "#595959"  # same as the web page


def views(tops: Sequence[Garment], each_layer: bool = False) -> list[tuple[int, str]]:
    """Return (number of tops shown, label) for each figure."""
    if not each_layer or len(tops) < 2:
        return [(len(tops), "")]
    off = [(n, f"{LAYER[tops[n]['category']].capitalize()} off") for n in range(len(tops) - 1, 0, -1)]
    return [(len(tops), "All layers"), *off]


def in_order(pieces: Sequence[Garment]) -> list[Garment]:
    """Sort garments for the legend: tops from the outside in, then the rest."""
    return sorted(pieces, key=lambda g: (-TOP_ORDER.get(g["category"], -1), g["category"]))


def describe(g: Garment) -> str:
    """Return the brand, name, and color of a garment."""
    brand = g.get("brand") or ("" if g["owned"] or g["retired"] else "Wishlist")
    return ", ".join(t for t in (f"{brand} {closet.title(g)}".strip(), g.get("color")) if t)


def remark(g: Garment) -> str:
    """Return a note about ownership and photo accuracy."""
    photo = closet.flatlay_photo(g)
    state = "" if g["owned"] else "retired" if g["retired"] else "not owned yet"
    match = {"stand-in": "photo of a similar item", "retail-close": "photo is a close match"}
    source = match.get(photo["kind"], "") if photo else ""
    return " · ".join(t for t in (state, source) if t)


def font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    return ImageFont.load_default(size)


def wrap(text: str, f: ImageFont.FreeTypeFont | ImageFont.ImageFont, width: int) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        if line and f.getlength(f"{line} {word}") > width:
            lines.append(line)
            line = word
        else:
            line = f"{line} {word}".strip()
    return [*lines, line]
