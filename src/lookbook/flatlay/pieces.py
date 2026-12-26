"""Load the image of one garment, from its cutout or its drawing.

Images returned here are cached, so callers must not modify them.
"""

import functools
import json
from pathlib import Path
from typing import TypeAlias, cast

from PIL import Image

from lookbook import body, closet
from lookbook.flatlay.rules import TOP_ORDER, TUCKS, get_look, sleeve
from lookbook.flatlay.sizes import PPI, Axis, inches
from lookbook.types import DrawEntry, Garment

Picture: TypeAlias = Image.Image
Waist: TypeAlias = tuple[float, float]  # half width in pixels, height in inches below the neck point
# Arguments for `figure.alone`: style, waistband height, and whether to draw the back lining.
DrawStyle: TypeAlias = tuple[str, float | None, bool]
CLOSED: DrawStyle = ("out", None, True)


def has_cutout(g: Garment) -> bool:
    return bool(closet.cutout(g["id"]).exists())


def hood_ratio(g: Garment) -> float:
    """Return the part of the cutout's height that is above the neck point."""
    photo = closet.flatlay_photo(g)
    return photo.get("neck", 0) if photo else 0


@functools.lru_cache(maxsize=64)
def load_cutout(path: Path, changed: int, px: float, axis: Axis, neck: float, hat: bool) -> Picture:
    """Load a cutout at its display size. `changed` is the file's mtime and is part of the cache key."""
    im = Image.open(path).convert("RGBA")
    if hat:  # caps are wide and beanies are tall, so fit both in one box
        ratio = min(px / im.width, 7.5 * PPI / im.height)
    elif axis == "length":  # long sleeves can hang below the hem, so measure the center
        column = im.crop((int(im.width * 0.46), 0, int(im.width * 0.54), im.height)).getchannel("A")
        # The center is empty if the photo shows an open front.
        box = column.point(lambda a: 255 if a > 90 else 0).getbbox() or (0, 0, 0, im.height)
        ratio = px / (box[3] - round(neck * im.height))
    else:
        ratio = px / (im.height if axis == "height" else im.width)
    size = max(1, round(im.width * ratio)), max(1, round(im.height * ratio))
    return im.resize(size, Image.Resampling.LANCZOS)


@functools.lru_cache(maxsize=128)
def render_drawing(garment: str, owner: str, worn: DrawStyle) -> tuple[Picture, int, int]:
    """Render a garment's drawing. `owner` holds the body and marks and is part of the cache key."""
    from lookbook import figure  # circular import

    g: Garment = json.loads(garment)
    try:
        return figure.alone(g, PPI, *worn)
    except ValueError:  # invalid `draw` entry, so use the gray default
        g.pop("draw", None)
        return figure.alone(g, PPI, *worn)


def get_drawing(g: Garment, worn: DrawStyle = CLOSED) -> tuple[Picture, int, int]:
    """Return (image, left, top) for a drawing, relative to the center line and the neck point."""
    return render_drawing(json.dumps(g), json.dumps([body.profile(), closet.marks()]), worn)


def picture(g: Garment) -> Picture:
    """Return a garment's image at its display size. Tops are centered on the body."""
    if has_cutout(g):
        size, axis = inches(g)
        path = closet.cutout(g["id"])
        return load_cutout(path, path.stat().st_mtime_ns, size * PPI, axis, hood_ratio(g), g["category"] == "hats")
    im, left, _ = get_drawing(g)
    return center_on_body(im, left) if g["category"] in TOP_ORDER else im


def center_on_body(im: Picture, left: int) -> Picture:
    """Pad one side so that the body's center line is in the middle. `left` is the left edge relative to that line."""
    half = max(-left, im.width + left)
    out = Image.new("RGBA", (2 * half, im.height), (0, 0, 0, 0))
    out.paste(im, (half + left, 0))
    return out


def above_neck(g: Garment, im: Picture) -> int:
    """Return the height in pixels of the part above the neck point."""
    return round(hood_ratio(g) * im.height) if has_cutout(g) else max(0, -get_drawing(g)[2])


def split_at_neck(g: Garment, worn: DrawStyle = CLOSED) -> tuple[Picture, Picture]:
    """Split a top into the parts above and below the neck point. Photos ignore `style`."""
    if has_cutout(g):
        im = picture(g)
        up = above_neck(g, im)
    else:
        im, left, top = get_drawing(g, worn)
        im, up = center_on_body(im, left), max(0, -top)
    return im.crop((0, 0, im.width, up)), im.crop((0, up, im.width, im.height))


def draw_style(style: str, waist: Waist | None, back: bool = True) -> DrawStyle:
    """Return how to draw a top. A tuck becomes `out` if there is no waistband."""
    name = style.partition("+")[0]
    if name in TUCKS and not waist:
        style = name = "out"
    return style, waist[1] if waist and name in (*TUCKS, "roll") else None, back


def short_sleeved(g: Garment) -> Picture:
    """Return the drawing with short sleeves, which is used to measure the body."""
    if sleeve(g).startswith("long") or g["category"] == "outerwear":
        g = {**g, "look": {**get_look(g), "sleeve": "short"}}
        if draw := g.get("draw"):
            g["draw"] = cast(DrawEntry, {**draw, "long": False})  # `long` is a draw.js option
    return split_at_neck(g)[1]
