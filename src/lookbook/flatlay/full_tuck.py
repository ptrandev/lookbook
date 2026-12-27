"""Full tuck of the outer top on a cutout. The cloth has some slack, so it folds over the waistband at the sides.

`slack_drop` is the shape of the lower edge. The drawing has the same one, in `slackEdge` of web/src/draw/torso.ts.
"""

import functools
import math

from PIL import Image, ImageChops, ImageDraw, ImageFilter

from lookbook.flatlay.front_tuck import BACK_BAND, lip
from lookbook.flatlay.masks import Mask
from lookbook.flatlay.pieces import Picture, Waist
from lookbook.flatlay.sizes import PPI

BESIDE = 0.3  # inches that the slack hangs out beside the waistband at its lower edge
FRONT_BAND = BACK_BAND + 0.25  # the slack hides the inside of the back waistband in a photo of trousers
SHADE = (20, 20, 25)
ROUND = 3  # height in inches of the rounded side
FOLD_HEIGHT = 3.4  # inches


def slack_drop(x: float) -> float:
    """Return how far the edge is below the top of the waistband, `x` inches from the center line."""
    return 0.18 + 0.5 * (1 - math.exp(-((max(0, abs(x) - 0.8) / 1.6) ** 2)))


def tuck_with_slack(im: Picture, waist: Waist, edges: dict[int, list[float]]) -> None:
    """Tuck in the body all around and let some cloth hang over the waistband, in place. Sleeves are kept.

    `edges` has the side of the body in each row for the left (-1) and right (1).
    """
    half, belt, middle = waist[0], (waist[1] + FRONT_BAND) * PPI, im.width // 2
    low = belt + slack_drop(half / PPI) * PPI
    start = max(0, round(low - ROUND * PPI))
    body, gone = Image.new("L", im.size, 0), Image.new("L", im.size, 0)
    inside, outside = ImageDraw.Draw(body), ImageDraw.Draw(gone)
    end = half + BESIDE * PPI
    for side, rows in edges.items():
        edge = rows[min(start, len(rows) - 1)]
        for y in range(start, im.height):
            edge = max(edge, rows[y])  # the hem is narrower than the body, but all of it goes in
            inside.line((middle, y, middle + side * (edge + 3), y), fill=255)
            round_off = math.sqrt(max(0, 1 - ((y - start) / (low - start)) ** 2))
            width = end + max(0, rows[start] - end) * round_off
            if edge > width + 1:
                outside.line((middle + side * width, y, middle + side * (edge + 3), y), fill=255)
    line = [(x, belt + slack_drop((x - middle) / PPI) * PPI) for x in range(im.width + 1)]
    below = Image.new("L", im.size, 0)
    ImageDraw.Draw(below).polygon([(0, im.height), *line, (im.width, im.height)], fill=255)
    gone = ImageChops.lighter(gone, ImageChops.multiply(below, body)).filter(ImageFilter.GaussianBlur(0.8))
    alpha = ImageChops.multiply(im.getchannel("A"), ImageChops.invert(gone))
    shade = ImageChops.lighter(lip(below), placed_folds(im, belt)).point(lambda a: a // 2)
    im.paste(SHADE, (0, 0), ImageChops.multiply(shade, body))
    im.putalpha(alpha)


def placed_folds(im: Picture, belt: float) -> Mask:
    out = Image.new("L", im.size, 0)
    patch = folds()
    out.paste(patch, (round(im.width / 2 - patch.width / 2), round(belt + 0.7 * PPI - patch.height)))
    return out


@functools.cache
def folds() -> Mask:
    """Return the shadows of the soft folds above the waistband. They fade upward, and their spacing is uneven."""
    w, h = 18 * PPI, round(FOLD_HEIGHT * PPI)
    out = Image.new("L", (w, h), 0)
    for px in range(w):
        for py in range(h):
            x, up = px / PPI - 9, 1 - (py + 1) / h
            lean = x + math.copysign(0.7 * up * up, x)  # the folds lean inward as they rise
            ridge = max(0, math.sin(1.9 * lean + 1.5 * math.sin(0.8 * lean + 0.7)))
            tall = 0.7 + 0.3 * math.sin(1.3 * x + 0.4)  # some folds are shorter than others
            out.putpixel((px, py), round(64 * ridge**1.6 * max(0, 1 - up / tall) ** 1.2 * min(1, abs(x) / 1.2)))
    return out.filter(ImageFilter.GaussianBlur(0.12 * PPI))
