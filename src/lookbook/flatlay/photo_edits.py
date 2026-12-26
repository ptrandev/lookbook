"""Edits to a cutout: open fronts and tucked hems. draw.js handles these for drawn garments.

Cutouts show a closed garment laid flat, with the neck point at the top center.
"""

from collections.abc import Callable

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

from lookbook.flatlay.masks import half_width
from lookbook.flatlay.pieces import Picture, Waist
from lookbook.flatlay.rules import sleeve
from lookbook.flatlay.sizes import PPI
from lookbook.types import Garment

SHADE = (20, 20, 25, 255)
USUAL_WAIST: Waist = (5.3 * PPI, 17.5)
# (top, start of the taper, half width) in inches, measured from the neck point
OPENINGS = {"ralph": (1.1, 5, 2.1), "collar": (1.6, 2.6, 1.25), "mid": (1.2, 3.5, 1.7)}


def blend_shadow(im: Picture, mask: Image.Image) -> Picture:
    """Return the image with a shadow blended in where the mask is light."""
    return Image.composite(Image.new("RGBA", im.size, SHADE), im, mask)


def add_shadow(im: Picture, mask: Image.Image) -> None:
    """Darken the image in place and keep its alpha."""
    alpha = im.getchannel("A")
    im.paste(blend_shadow(im, mask), (0, 0))
    im.putalpha(alpha)


def open_gap(width: float) -> Callable[[float], float]:
    """Return a function for half the gap of an unbuttoned front, in inches, at a given height."""

    def gap(t: float) -> float:
        return 0 if t < 1.2 else width * (min(1, (t - 1.2) / 2.6) ** 0.6 * 1.5 + max(0, t - 4.6) * 0.075)

    return gap


def v_gap(opening: str, button: float) -> Callable[[float], float]:
    """Return a function for half the gap of a V-shaped opening that ends at `button` inches."""
    top, narrow, half = OPENINGS[opening]

    def gap(t: float) -> float:
        if t < top:
            return 0
        shape: float = max(0, min(1, (button - t) / (button - narrow))) ** 0.85
        rounded: float = min(1, (t - top) / 0.8) ** 0.4
        return rounded * half * shape

    return gap


def ralph_v(width: float, button: float) -> Callable[[float], float]:
    """Return a function for half the width of a V-neck that reaches down to `button` inches."""
    return lambda t: width / 2 * max(0, 1 - t / button) ** 0.85


def v_neck_gap(neck: tuple[float, float], opening: Callable[[float], float]) -> Callable[[float], float]:
    """Return a function for how far to move the edges of a V-neck to reach the half width in `opening`."""
    half, depth = neck[0] / 2, neck[1]

    def gap(t: float) -> float:
        # the neckline doesn't move, so the back of the neck stays in one piece
        return max(0, opening(t) - half * max(0, 1 - t / depth)) * min(1, max(0, (t - 1.2) / 2))

    return gap


def open_front(im: Picture, gap_at: Callable[[float], float]) -> Picture:
    """Move the front edges apart by `gap_at` and leave the sides and sleeves in place."""
    fine = 4  # supersample horizontally to smooth the slanted edges
    wide = im.convert("RGBa").resize((im.width * fine, im.height), Image.Resampling.BICUBIC)
    middle = wide.width / 2
    body = min(9.5 * PPI * fine, middle)
    left, right = int(middle - body), int(middle + body)
    mesh = []
    for y in range(im.height):
        gap = min(gap_at(y / PPI) * PPI * fine, body * 0.55)
        for box, a, b in (
            ((left, y, round(middle - gap), y + 1), left, middle),
            ((round(middle + gap), y, right, y + 1), middle, right),
        ):
            mesh.append((box, (a, y, a, y + 1, b, y + 1, b, y)))
    # Premultiplied alpha avoids fringes at the edges.
    moved = wide.transform(wide.size, Image.Transform.MESH, mesh, Image.Resampling.BILINEAR)
    hole = Image.new("L", wide.size, 255)
    ImageDraw.Draw(hole).rectangle((left, 0, right - 1, im.height), fill=0)
    return Image.composite(wide, moved, hole).resize(im.size, Image.Resampling.BOX).convert("RGBA")


def back_lining(closed: Picture, waist: Waist | None) -> Picture:
    """Return the inside of the back, which is visible through an open front with no layer under it."""
    plain = closed.convert("RGB")
    back = plain.filter(ImageFilter.GaussianBlur(1.2 * PPI))  # blur out buttons and pockets
    back = ImageEnhance.Brightness(ImageEnhance.Color(back).enhance(1.4)).enhance(0.84)
    top = Image.new("L", closed.size, 0)  # the photo already shows the back inside the collar
    ImageDraw.Draw(top).rectangle((0, 0, closed.width, 1.5 * PPI), fill=255)
    back.paste(plain, (0, 0), top.filter(ImageFilter.GaussianBlur(0.3 * PPI)))
    back.putalpha(closed.getchannel("A"))
    if waist:
        back.paste((0, 0, 0, 0), (0, int((waist[1] + 0.5) * PPI), back.width, back.height))
    return back


def apply_tuck(im: Picture, g: Garment, style: str, waist: Waist | None) -> None:
    """Apply a tuck style to a closed top, in place."""
    half, height = waist or USUAL_WAIST
    if style in ("full", "ralph"):
        tuck_in(im, g, (half, height))
    elif style == "half":
        tuck_in(im, g, (half, height), sides=(1,))
    elif style == "roll":
        roll_hem(im, g, (half, height))
    if style in ("front", "half"):
        cut_front(im, style, height * PPI)


def tuck_in(im: Picture, g: Garment, waist: Waist, sides: tuple[int, ...] = (-1, 1), narrow: bool = True) -> None:
    """Narrow the body into the waistband and remove what is below it, in place. Sleeves are kept.

    `sides` uses -1 for left and 1 for right. The body keeps its width if `narrow` is false.
    """
    half, height = waist
    middle, alpha = im.width // 2, im.getchannel("A")
    start, belt = int((height - 3.2) * PPI), int(height * PPI)
    rows = range(max(0, start), im.height)
    mask = Image.new("L", im.size, 255)
    d = ImageDraw.Draw(mask)
    for side in sides:
        for y, edge in zip(rows, body_edges(im, g, rows, side), strict=True):
            inner = 0.0
            if y < belt + (0.6 if narrow else 0.5) * PPI:
                t = min(1, max(0, (y - start) / (belt - start)))
                inner = half + max(0, 1 - t * t) ** 0.5 * 2.4 * PPI if narrow else im.width
            if edge > inner:
                d.line((middle + side * inner, y, middle + side * edge, y), fill=0)
    if narrow:
        im.paste(blend_shadow(im, waistband_shadow(im, half, belt, both=-1 in sides)), (0, 0))
    im.putalpha(ImageChops.multiply(alpha, mask.filter(ImageFilter.GaussianBlur(0.8))))


def body_edges(im: Picture, g: Garment, rows: range, side: int) -> list[float]:
    """Return the distance from the center to the side of the body for each row."""
    data, w, middle = im.getchannel("A").tobytes(), im.width, im.width // 2
    long = sleeve(g).startswith("long")
    if sleeve(g).startswith("sleeveless"):
        return [w for _ in rows]
    found: list[int | None] = []  # None if no gap separates the arm from the body
    touching = []
    for y in rows:
        x = middle
        while 0 <= x < w and data[y * w + x] > 40:
            x += side
        far = data[y * w + x : (y + 1) * w] if side > 0 else data[y * w : y * w + x + 1]
        reach = abs(x - middle)
        apart = reach > 6 * PPI and any(a > 40 for a in far)
        found.append(reach if apart else None)
        touching.append(not apart and reach > 11.2 * PPI)
    known = sorted(v for v in found if v is not None)
    usual = known[len(known) // 2] if known else 9.6 * PPI
    # Long sleeves hang below the waistband, so use the median edge for rows without a gap.
    return [
        reach if reach is not None else usual if long or touches else w
        for reach, touches in zip(found, touching, strict=True)
    ]


def waistband_shadow(im: Picture, half: float, belt: int, both: bool) -> Image.Image:
    """Return a mask for the shadow just above the waistband."""
    middle, shade = im.width // 2, Image.new("L", im.size, 0)
    d = ImageDraw.Draw(shade)
    left = middle - half + 0.7 * PPI if both else middle + 0.7 * PPI
    for y in range(max(0, int(belt - 1.2 * PPI)), min(im.height, int(belt + PPI) + 1)):
        depth: float = min(1, max(0, 1 - (belt - y) / (1.2 * PPI))) ** 1.5
        d.line((left, y, middle + half - 0.7 * PPI, y), fill=round(60 * depth))
    return shade.filter(ImageFilter.GaussianBlur(0.35 * PPI))


def roll_hem(im: Picture, g: Garment, waist: Waist) -> None:
    """Roll the hem up to just below the waistband, in place."""
    half, height = waist
    before, middle, low = im.getchannel("A"), im.width / 2, (height + 1.1) * PPI
    side = min(half_width(im, at / 100) for at in range(60, 86, 5))
    tuck_in(im, g, (half, height + 0.7), narrow=False)
    round_off = Image.new("L", im.size, 255)
    corner, d = 0.9 * PPI, ImageDraw.Draw(round_off)
    for s in (-1, 1):  # round the corners unless a sleeve touches them
        x = middle + s * side
        at = min(im.width - 1, max(0, round(x + s * 0.4 * PPI))), min(im.height - 1, round(low - 0.5 * PPI))
        if before.crop((*at, at[0] + 1, at[1] + 1)).tobytes()[0] > 128:
            continue
        a, b = x - s * corner, x + s * 0.2 * PPI
        d.rectangle((min(a, b), low - corner, max(a, b), low + 0.35 * PPI), fill=0)
        d.ellipse((a - corner, low - 2 * corner, a + corner, low), fill=255)
    round_off = round_off.filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(ImageChops.multiply(im.getchannel("A"), round_off))
    shade = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(shade)
    for y in range(int(low - 0.9 * PPI), min(im.height, int(low) + 2)):
        depth: float = max(0, min(1, 1 - (low - y) / (0.9 * PPI))) ** 1.6
        d.line((middle - side + 0.4 * PPI, y, middle + side - 0.4 * PPI, y), fill=round(75 * depth))
    add_shadow(im, shade.filter(ImageFilter.GaussianBlur(0.25 * PPI)))


def cut_front(im: Picture, style: str, belt: float) -> None:
    """Remove the tucked part of the front for the front and half tucks, in place."""
    low, bend = im.height, belt + 3 * PPI
    if style == "half":
        points = [(0, belt), (0, low), (-3, low), (-1.6, bend)]
    else:
        points = [(-2, belt + 0.5 * PPI), (2, belt + 0.5 * PPI), (3, bend), (4.2, low), (-4.2, low), (-3, bend)]
    gone = Image.new("L", im.size, 255)
    ImageDraw.Draw(gone).polygon([(im.width / 2 + x * PPI, y) for x, y in points], fill=0)
    im.putalpha(ImageChops.multiply(im.getchannel("A"), gone.filter(ImageFilter.GaussianBlur(0.8))))
