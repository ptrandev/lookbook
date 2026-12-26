"""Front tuck on a cutout: gathered behind the trouser button, with the sides loose over the waistband.

`edge_drop` is the shared shape of the lower edge. The drawing uses the same numbers.
"""

import functools
import math

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

from lookbook.flatlay.masks import Mask, Size
from lookbook.flatlay.pieces import Picture, Waist
from lookbook.flatlay.rules import opens
from lookbook.flatlay.sizes import PPI
from lookbook.types import Garment

GATHER_TOP = 6  # inches above the waistband where the gathers start
CORNER = 1.1  # radius of the lower corners in inches
LOOSE_CORNER = 0.9  # the same for the loose side of a half tuck
CELL = 6  # pixels per mesh cell
FOLD_LENGTH = 7  # inches
BACK_BAND = 0.4  # photos show the inside of the back waistband above the front one


def edge_drop(x: float) -> float:
    """Return how far the edge is below the top of the waistband, `x` inches from the center line."""
    v = max(0, abs(x) - 0.7)
    return 0.1 + 1.8 * (1 - math.exp(-((v / 2.1) ** 1.4))) + 0.1 * v


def tuck_front(im: Picture, g: Garment, waist: Waist, edges: dict[int, list[float]], half: bool = False) -> None:
    """Apply the front tuck, or with `half` the half tuck of the right side, in place.

    `edges` has the body edge of each row for the left (-1) and right (1).
    """
    belt = (waist[1] + BACK_BAND) * PPI
    sides = {side: body_side(im, belt, side, rows) for side, rows in edges.items()}
    body = body_strip(im, edges)
    cloth = Image.composite(gather(im, g, belt, sides, half), im, body)
    below = below_edge(im.size, belt, sides, loose_hem(im) if half else None)
    dark, light = (placed(patch, im.size, belt) for patch in folds())
    shadow = ImageEnhance.Brightness(ImageEnhance.Color(cloth.convert("RGB")).enhance(1.25)).enhance(0.3)
    shades = ((lip(below), shadow), (dark, shadow), (light, Image.new("RGB", im.size, "white")))
    color = cloth.convert("RGB")
    for mask, tint in shades:
        color.paste(tint, (0, 0), ImageChops.multiply(body, mask))
    gone = ImageChops.multiply(body, below).filter(ImageFilter.GaussianBlur(0.8))
    alpha = cloth.getchannel("A")
    # below the edge, the pulled cloth can reach past the original outline
    alpha.paste(ImageChops.darker(alpha, im.getchannel("A")), (0, 0), below)
    color.putalpha(ImageChops.multiply(alpha, ImageChops.invert(gone)))
    im.paste(color, (0, 0))


def body_side(im: Picture, belt: float, side: int, edges: list[float]) -> float:
    """Return half the width of the body at the waistband, without the sleeve."""
    alpha, middle, found = im.getchannel("A"), im.width // 2, []
    for y in range(max(0, int(belt - PPI)), min(im.height, int(belt + 2 * PPI))):
        half = alpha.crop((middle, y, im.width, y + 1) if side > 0 else (0, y, middle, y + 1))
        box = half.point(lambda a: 255 if a > 40 else 0).getbbox()
        if box:
            found.append(min(edges[y], box[2] if side > 0 else middle - box[0]))
    return sorted(found)[len(found) // 2] if found else 9 * PPI


def body_strip(im: Picture, edges: dict[int, list[float]]) -> Mask:
    """Return a mask of the body without the sleeves."""
    mask, middle, data = Image.new("L", im.size, 0), im.width // 2, im.getchannel("A").tobytes()
    d = ImageDraw.Draw(mask)
    for side, rows in edges.items():
        for y, edge in enumerate(rows):
            # reach the gap beside the body if it is close, so no sliver is left
            near = range(int(edge), int(edge + 0.6 * PPI))
            gap = next(
                (r for r in near if not 0 <= middle + side * r < im.width or not solid(data, im, r * side, y)), edge
            )
            d.line((middle, y, middle + side * (gap + 2), y), fill=255)
    return mask


def solid(data: bytes, im: Picture, x: int, y: int) -> bool:
    return data[y * im.width + im.width // 2 + x] > 40


def clean_length(im: Picture, g: Garment, belt: float, sides: dict[int, float]) -> float:
    """Return the lowest row above the hem stitching, the ribbed band, or the pockets of a cardigan."""
    middle, alpha = im.width / 2, im.getchannel("A")
    inner = [s * (sides[s] - PPI) for s in sides]
    boxes = [alpha.crop((round(middle + x) - 3, 0, round(middle + x) + 3, im.height)).getbbox() for x in (*inner, 0)]
    hem = min((box[3] for box in boxes if box), default=im.height)
    if g["category"] not in ("knitwear", "fleece"):
        return hem - 1.2 * PPI
    return min(hem - 3 * PPI, belt + 1.2 * PPI if opens(g) else im.height)


def gather(im: Picture, g: Garment, belt: float, sides: dict[int, float], half: bool) -> Picture:
    """Pull the cloth towards the center of the waistband, and stretch a short top so that its hem is out of view."""
    middle, start = im.width / 2, belt - GATHER_TOP * PPI
    end = belt + (edge_drop(max(sides.values()) / PPI) + 0.3) * PPI
    stretch = min(1, max(0.3, (clean_length(im, g, belt, sides) - start) / (end - start)))

    def source(x: float, y: float) -> tuple[float, float]:
        r, down = abs(x - middle) / PPI, max(0, min(1, (y - start) / (belt - start)))
        pull = 0.8 * down**3 * r / 1.5 * math.exp(1 - r / 1.5)
        tucked = max(0, min(1, (x - middle) / (2 * PPI) + 0.5)) if half else 1
        return x + math.copysign(pull * PPI, x - middle), y - max(0, y - start) * (1 - stretch) * tucked

    mesh = []
    for top in range(max(0, int(start)), im.height, CELL):
        for left in range(0, im.width, CELL):
            box = left, top, min(im.width, left + CELL), min(im.height, top + CELL)
            corners = (box[0], box[1]), (box[0], box[3]), (box[2], box[3]), (box[2], box[1])
            mesh.append((box, tuple(v for corner in corners for v in source(*corner))))
    out = im.convert("RGBa")
    moved = out.transform(im.size, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)
    out.paste(moved.crop((0, max(0, int(start)), im.width, im.height)), (0, max(0, int(start))))
    return out.convert("RGBA")


def below_edge(size: Size, belt: float, sides: dict[int, float], hem: float | None) -> Mask:
    """Return a mask of everything below the edge, with rounded corners at the sides of the body.

    `hem` is the bottom row of the loose left side in a half tuck.
    """
    (w, h), r = size, CORNER * PPI
    middle = w / 2

    def row(x: float) -> float:
        side = sides[-1 if x < 0 else 1]
        over = min(r, max(0, abs(x) - (side - r)))
        return belt + edge_drop(min(abs(x), side) / PPI) * PPI - r + math.sqrt(r * r - over * over)

    line: list[tuple[float, float]] = [(x, row(x - middle)) for x in range(round(middle) if hem else 0, w + 1)]
    if hem:
        line = [(middle - loose_edge(y - belt, hem - belt), y) for y in range(h, int(belt), -1)] + line
    else:
        line = [(0, h), *line]
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon([*line, (w, h)], fill=255)
    return mask


def loose_edge(down: float, hem: float) -> float:
    """Return how far the inner edge of the loose side is from the center, in pixels. Its lower corner is rounded."""
    r = LOOSE_CORNER * PPI
    over = min(r, max(0, down - (hem - r)))
    return PPI * (0.5 + 1.4 * (1 - math.exp(-down / (2.5 * PPI)))) + r - math.sqrt(r * r - over * over)


def loose_hem(im: Picture) -> int:
    """Return the bottom row of the left side next to its inner corner."""
    x = im.width // 2 - round(2.8 * PPI)
    box = im.getchannel("A").crop((x - 3, 0, x + 3, im.height)).point(lambda a: 255 if a > 128 else 0).getbbox()
    return box[3] if box else im.height


def lip(below: Mask) -> Mask:
    """Return the shadow on the cloth just above the edge, where it turns under."""
    near = below.filter(ImageFilter.GaussianBlur(0.4 * PPI))
    return near.point(lambda a: round(min(a, 128) * 0.7))


@functools.cache
def folds() -> tuple[Mask, Mask]:
    """Return the shadows and highlights of the folds around the gathered spot, as masks of the same small size."""
    w, h = round(2 * FOLD_LENGTH * PPI), round((FOLD_LENGTH + 1) * PPI)
    dark, light = Image.new("L", (w, h), 0), Image.new("L", (w, h), 0)
    for py in range(h):
        for px in range(w):
            x, y = px / PPI - FOLD_LENGTH, FOLD_LENGTH - py / PPI
            r, side = math.hypot(x, y), 0.9 if x < 0 else 0
            fade = max(0, 1 - r / FOLD_LENGTH) ** 1.4 * min(1, r / 0.8) * max(0, min(1, 1 + y / 0.8))
            # the folds bend upwards as they run out, and their spacing is uneven
            angle = math.atan2(y, abs(x)) - 0.3 * (r / FOLD_LENGTH) ** 2
            ridge = math.sin(7.5 * angle + 1.1 * math.sin(2.3 * angle + side) + side)
            if ridge < 0:
                dark.putpixel((px, py), round(110 * fade * (-ridge) ** 1.6))
            else:
                light.putpixel((px, py), round(48 * fade * ridge**1.3))
    return dark, light


def placed(patch: Mask, size: Size, belt: float) -> Mask:
    """Return a mask of this size with the folds around the gathered spot."""
    out = Image.new("L", size, 0)
    out.paste(patch, (round(size[0] / 2 - patch.width / 2), round(belt - FOLD_LENGTH * PPI)))
    return out
