"""Masks for layers that sit under other layers.

All masks in a stack share one `size`, with the neck point at the top center. 255 is visible.
"""

from collections.abc import Sequence
from typing import TypeAlias

from PIL import Image, ImageChops, ImageDraw, ImageFilter

from lookbook.flatlay.pieces import Picture, has_cutout, short_sleeved
from lookbook.flatlay.rules import sleeve
from lookbook.flatlay.sizes import NATURAL, PPI
from lookbook.types import Garment

Mask: TypeAlias = Image.Image
Size: TypeAlias = tuple[int, int]

ARMPIT = 11  # inches below the neck point
CENTER = 3  # inches from the center line that are always part of the body
SHORTEST = 6  # inches from the center line to the side of a narrow body
USUAL_SIDE = 9.6  # the same for a body that the sleeves cover


def opaque_mask(im: Picture, above: int = 128) -> Mask:
    """Return a mask of the pixels with alpha above the threshold."""
    return im.getchannel("A").point(lambda a: 255 if a > above else 0)


def hem_row(im: Picture) -> int:
    """Return the bottom row of a closed garment, measured at its center."""
    box = im.getchannel("A").crop((im.width // 2 - 3, 0, im.width // 2 + 3, im.height)).getbbox()
    return box[3] if box else im.height


def half_width(im: Picture, height: float = 0.72) -> float:
    """Return half the width of the body at a relative height, without the sleeves."""
    middle, y = im.width // 2, int(im.height * height)
    row = im.getchannel("A").crop((0, y, im.width, y + 1)).tobytes()
    x = middle
    while x < im.width - 1 and row[x] > 60:
        x += 1
    return min(x - middle, 9.2 * PPI)


def body_spans(im: Picture) -> list[tuple[int, int]]:
    """Return the (first, last) opaque column around the center for each row."""
    data, w, middle = opaque_mask(im, 40).tobytes(), im.width, im.width // 2
    out = []
    for y in range(im.height):
        row = data[y * w : (y + 1) * w]
        gap = row.find(b"\0", middle)
        out.append((row.rfind(b"\0", 0, middle) + 1, (gap if gap >= 0 else w) - 1))
    return out


def body_side(im: Picture, side: int, long: bool) -> list[float]:
    """Return the distance from the center line to the side of the body for each row, without the sleeve.

    Where a long sleeve touches the body, this uses the closest row with a gap between them.
    Rows below the hem have the distance 0, or a short one beside a curved hem.
    """
    data, w, middle = opaque_mask(im, 40).tobytes(), im.width, im.width // 2
    reaches, gaps = [], []
    for y in range(im.height):
        row = data[y * w + middle : (y + 1) * w] if side > 0 else data[y * w : y * w + middle + 1][::-1]
        end = row.find(b"\0", CENTER * PPI)
        reaches.append(len(row) if end < 0 else 0 if end == CENTER * PPI else end)
        beside = row.count(b"\xff", reaches[y]) > PPI / 2
        if y > ARMPIT * PPI and reaches[y] > SHORTEST * PPI and beside == long:
            gaps.append(y)
    usual = min(USUAL_SIDE * PPI, 0.8 * max(reaches))
    first, last = (gaps[0], gaps[-1]) if gaps else (0, 0)

    def side_at(y: int) -> float:
        if reaches[y] < SHORTEST * PPI or not gaps:
            return min(reaches[y], usual)
        # A short sleeve ends above the last row of the body.
        return min(reaches[y], reaches[min(last, max(first, y))] if long else reaches[last] + PPI / 2)

    return [side_at(y) for y in range(im.height)]


def body_mask(g: Garment, im: Picture) -> Mask | None:
    """Return a mask of the garment without its sleeves, or None to use a strip as wide as the body."""
    if not has_cutout(g):
        return opaque_mask(short_sleeved(g), 0)
    if g["category"] != "dresses":
        return None
    if not sleeve(g).startswith("long"):
        return opaque_mask(im, 40)
    mask = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(mask)
    for y, (first, last) in enumerate(body_spans(im)):
        d.line((first, y, last, y), fill=255)
    return mask


def fill_neckline(im: Picture) -> Picture:
    """Return a drawing with its transparent neckline filled."""
    out = im.copy()
    out.paste((0, 0, 0, 255), (round(im.width / 2 - 3 * PPI), 0, round(im.width / 2 + 3 * PPI), hem_row(im)))
    return out


def centered_mask(im: Picture, size: Size) -> Mask:
    """Return the garment's opaque mask, centered on a canvas of this size."""
    out = Image.new("L", size, 0)
    out.paste(opaque_mask(im), (round(size[0] / 2 - im.width / 2), 0))
    return out


def mask_below_shoulders(outer: Picture, size: Size) -> Mask:
    """Return a mask of the area below the shoulder line of a short-sleeve layer."""
    left, alpha = round(size[0] / 2 - outer.width / 2), opaque_mask(outer)
    tops = {x + left: box[1] for x in range(outer.width) if (box := alpha.crop((x, 0, x + 1, outer.height)).getbbox())}
    first, end = min(tops), max(tops)
    mask = Image.new("L", size, 0)
    d = ImageDraw.Draw(mask)
    for x in range(size[0]):
        d.line((x, tops.get(min(max(x, first), end), 0) + 1, x, size[1]), fill=255)
    middle = size[0] / 2
    d.rectangle((middle - 2.2 * PPI, 0, middle + 2.2 * PPI, 8 * PPI), fill=255)  # neckline
    return mask


def mask_under_sleeveless(outer: Picture, size: Size, half: float, g: Garment, im: Picture) -> Mask:
    """Return a mask that hides the sides of a layer under a sleeveless one and keeps its sleeves.

    `half` is half the body width, used for drawings. Photos are measured row by row.
    """
    middle, hem = size[0] / 2, min(hem_row(outer), size[1])
    sides = Image.new("L", size, 0)
    d = ImageDraw.Draw(sides)
    if has_cutout(g):
        for y, left, right in body_extents(g, im, half, hem):
            for reach in (-left, right):
                if reach:
                    d.line((middle, y, middle + reach, y), fill=255)
    else:
        half += 0.15 * PPI
        d.rectangle((middle - half, 9.6 * PPI, middle + half, max(hem, 9.6 * PPI)), fill=255)
    return Image.composite(centered_mask(outer, size), Image.new("L", size, 255), sides)


def body_extents(g: Garment, im: Picture, half: float, hem: int) -> list[tuple[int, float, float]]:
    """Return (row, left, right) distances from the center to the sides of the body, below the armpit.

    A distance is 0 if a long sleeve touches the body in that row.
    """
    rows, data, long = body_spans(im), opaque_mask(im, 40), sleeve(g).startswith("long")
    center = im.width / 2
    widest = max([max(abs(x - center) for x in row) for row in rows[13 * PPI : 16 * PPI]] or [half])

    def reach(x: int, beyond: tuple[int, int, int, int]) -> float:
        out = abs(x - center) + 1
        if long:
            return out if data.crop(beyond).getbbox() else 0
        return out if out < widest + 0.5 * PPI else widest

    return [
        (y, reach(first, (0, y, first, y + 1)), reach(last + 1, (last + 1, y, im.width, y + 1)))
        for y, (first, last) in enumerate(rows[:hem])
        if y > 9.6 * PPI
    ]


def masks_under_sleeves(
    outer: Picture, size: Size, halves: Sequence[float], bodies: Sequence[Mask | None], loose: Sequence[bool]
) -> list[Mask]:
    """Return a mask for each layer under a garment with sleeves.

    `halves` holds half the body width of each layer, with the outer layer last. `loose` marks drawn dresses
    under a drawn jacket, which also stay visible beside the jacket.
    """
    middle, half, hem = size[0] / 2, min(halves) * 0.92, hem_row(outer)
    cover = centered_mask(outer, size)
    out = []
    for body, free in zip(bodies, loose, strict=True):
        mask = cover.copy()
        d = ImageDraw.Draw(mask)
        if body is None:
            d.rectangle((middle - half, hem - PPI, middle + half, size[1]), fill=255)
        d.rectangle((middle - 2.2 * PPI, 0.6 * PPI, middle + 2.2 * PPI, 8 * PPI), fill=255)  # open collar
        mask = mask.filter(ImageFilter.MinFilter(3))
        if body is not None:
            whole = Image.new("L", size, 0)
            whole.paste(body, (round(middle - body.width / 2), 0))
            mask = ImageChops.lighter(mask, ImageChops.multiply(flare_mask(size, halves[-1], hem, free), whole))
        out.append(mask)
    return out


def flare_mask(size: Size, half: float, hem: int, free: bool) -> Mask:
    """Return a mask that widens below the hem, for a skirt that is wider than the layer over it."""
    middle, low = size[0] / 2, size[1] - hem
    right = [(half * 0.95, hem - PPI), (half, hem), (half + 1.2 * low, size[1])]
    out = Image.new("L", size, 0)
    if free:
        out.paste(255, (0, round(NATURAL * PPI), *size))
    points = [(middle + x, y) for x, y in right] + [(middle - x, y) for x, y in reversed(right)]
    ImageDraw.Draw(out).polygon(points, fill=255)
    return out
