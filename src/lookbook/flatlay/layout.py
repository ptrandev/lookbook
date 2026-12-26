"""Lay out a full outfit from head to toe, using the same positions as the drawing."""

import math
from collections.abc import Callable, Mapping, Sequence

from PIL import Image, ImageFilter

from lookbook.flatlay.layers import dressed, hidden, neck_parts
from lookbook.flatlay.masks import half_width, opaque_mask
from lookbook.flatlay.pieces import Picture, get_drawing, has_cutout, picture
from lookbook.flatlay.rules import Tuck, settle
from lookbook.flatlay.sizes import BOTTOM, GLASSES_Y, HAT_Y, PPI, SOLE, TOP, WIDE, waistband
from lookbook.types import Garment

SHADOW = 14  # blurred edge around a piece, in pixels


def spread(
    pieces: Sequence[Garment], tops: Sequence[Garment], tuck: Tuck, show: int | None = None, beside: bool = True
) -> Picture:
    """Return one outfit on a transparent canvas.

    `show` limits how many tops are drawn. Hidden tops are laid beside the legs if `beside` is true.
    """
    show = len(tops) if show is None else show
    by: dict[str, list[Garment]] = {}
    for g in pieces:
        by.setdefault(g["category"], []).append(g)
    canvas = Image.new("RGBA", (room_for(pieces), round((BOTTOM - TOP) * PPI)), (0, 0, 0, 0))
    under = draw_figure(canvas, canvas.width / 2, -TOP * PPI, tops[:show], by, tuck)
    scarves = by.get("scarves", []) if show == len(tops) else []
    left, right = [*scarves, *by.get("ties", [])], [*by.get("belts", []), *by.get("watches", [])]
    for g in under if beside else []:
        (left if len(left) < len(right) else right).append(g)
    draw_side_items(canvas, left, right, wide_hem="skirts" in by or "dresses" in by)
    return canvas


def room_for(pieces: Sequence[Garment]) -> int:
    """Return the canvas width in pixels. Pieces wider than the usual canvas, such as long sleeves, make it grow."""
    widest = max((picture(g).width for g in pieces if has_cutout(g)), default=0)
    each_side = max(0, math.ceil((widest - WIDE * PPI) / 2 + SHADOW))
    return WIDE * PPI + 2 * each_side


def draw_figure(
    canvas: Picture, x: float, neck: float, tops: Sequence[Garment], by: Mapping[str, Sequence[Garment]], tuck: Tuck
) -> list[Garment]:
    """Draw the pieces that are worn on the body and return the tops that end up hidden.

    `x` is the center line and `neck` is the row of the neck point.
    """
    for g in by.get("footwear", []):
        draw_shoes(canvas, g, x, neck)
    bottoms = [*by.get("trousers", []), *by.get("skirts", [])]
    waist = max(((half_width(picture(g), 0.03), waistband(g)) for g in bottoms), default=None)
    worn = dressed(tops, tuck, waist) if tops else []
    hoods = [(im, x, neck - im.height) for im in neck_parts(tops, settle(tops, tuck), waist) if im.height]
    for hood in hoods:
        paste_centered(canvas, *hood)
    for im, tucked in worn:
        if tucked:
            paste_centered(canvas, im, x, neck)
    for g in bottoms:
        paste_centered(canvas, *locate(g, x, neck, neck + waistband(g) * PPI))
    for im, tucked in worn:
        if not tucked:
            paste_centered(canvas, im, x, neck)
    for hood in hoods:  # redraw above the coat's shadow
        paste_centered(canvas, *hood, shadow=False)
    for g in by.get("hats", []):
        paste_centered(canvas, *locate(g, x, neck, neck + HAT_Y * PPI, bottom=True))
    for g in by.get("eyewear", []):
        paste_centered(canvas, *locate(g, x, neck, neck + GLASSES_Y * PPI), shadow=False)
    return hidden(tops, [im for im, _ in worn])


def locate(g: Garment, x: float, neck: float, y: float, bottom: bool = False) -> tuple[Picture, float, float]:
    """Return (image, center x, top y) for a garment.

    `y` is the top edge of a photo, or its bottom edge if `bottom` is true.
    """
    if has_cutout(g):
        im = picture(g)
        return im, x, y - im.height if bottom else y
    im, left, top = get_drawing(g)
    return im, round(x) + left + im.width / 2, round(neck) + top


def draw_shoes(canvas: Picture, g: Garment, x: float, neck: float) -> None:
    if (g.get("flatlay") or {}).get("pair") or not has_cutout(g):  # the image already shows both shoes
        paste_centered(canvas, *locate(g, x, neck, neck + SOLE * PPI, bottom=True))
        return
    im = picture(g)
    paste_centered(canvas, im, x + 1.6 * PPI, neck + (SOLE - 1.6) * PPI - im.height)
    paste_centered(canvas, im, x - 1.6 * PPI, neck + SOLE * PPI - im.height)


def paste_centered(canvas: Picture, im: Picture, x: float, y: float, shadow: bool = True) -> None:
    """Paste an image with its top center at (x, y). Images wider than the canvas are cropped on both sides."""
    left, top = round(x - im.width / 2), round(y)
    wide = left < -2  # ignore rounding

    def paste(layer: Picture, at: int, down: int) -> None:
        canvas.alpha_composite(layer, (max(0, at), max(0, down)), (-at if wide else 0, 0))

    if shadow:
        dark = Image.new("RGBA", (im.width + 2 * SHADOW, im.height + 2 * SHADOW), (0, 0, 0, 0))
        dark.paste((20, 20, 20, 70), (SHADOW, SHADOW), im.getchannel("A"))
        paste(dark.filter(ImageFilter.GaussianBlur(6)), left - SHADOW + 2, top - SHADOW + 5)
    paste(im, left, top)


def draw_side_items(canvas: Picture, left: Sequence[Garment], right: Sequence[Garment], wide_hem: bool) -> None:
    """Draw a column of small items on each side of the legs, scaled to fit."""
    start, room = (36 - TOP) * PPI, (BOTTOM - 36.5) * PPI
    side, wide = 4.1, 7.2  # column center and width in inches
    if wide_hem and (left or right):
        box = opaque_mask(canvas).crop((0, round(start), *canvas.size)).getbbox() or (canvas.width, 0, 0, 0)
        wide = min(wide, max(4, min(box[0], canvas.width - box[2]) / PPI - 0.8))
        side = min(side, wide / 2 + 0.4)
    for x, column in ((side, left), (canvas.width / PPI - side, right)):
        ims = [picture(g) for g in column]
        ims = [scale_image(im, min(1, wide * PPI / im.width, 12 * PPI / im.height), round) for im in ims]
        need = sum(im.height + 14 for im in ims)
        y = start
        for im in ims:
            if need > room:
                im = scale_image(im, room / need, int)
            paste_centered(canvas, im, x * PPI, y)
            y += im.height + 14 * min(1, room / need)


def scale_image(im: Picture, by: float, to_int: Callable[[float], int]) -> Picture:
    """Resize an image, converting the new size to integers with `to_int`."""
    return im.resize((max(1, to_int(im.width * by)), max(1, to_int(im.height * by))), Image.Resampling.LANCZOS)
