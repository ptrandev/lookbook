"""Rolled sleeves on a cutout. draw.js handles these for drawn garments.

A sleeve in a photo hangs at an angle, so the cut and the folded band follow its middle line.
"""

import math
from dataclasses import dataclass

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

from lookbook.flatlay.masks import ARMPIT, CENTER, Mask, body_side
from lookbook.flatlay.pieces import Picture
from lookbook.flatlay.sizes import PPI

SHOULDER, FOREARM = 3, (20, 24)  # inches below the neck point
ROLLED = 0.62  # share of the sleeve that is left, measured from the shoulder. The drawing has about the same
CUFF = 1.9  # height of the folded band in inches
WIDER = 1.07  # width of the band, compared with the sleeve
FOLDED = 1.2  # inches that a sleeve folded over the body reaches out less than the other one
SHADE = (20, 20, 25)


@dataclass
class Sleeve:
    """The part of one sleeve below the armpit."""

    mask: Mask
    end: tuple[float, float]  # where the rolled sleeve ends, on its middle line
    down: tuple[float, float]  # direction of the middle line, one pixel long

    def beyond(self, distance: float) -> Mask:
        """Return a mask of everything past a line across the sleeve, `distance` pixels below its new end."""
        (x, y), (dx, dy) = self.end, self.down
        x, y, far = x + dx * distance, y + dy * distance, 4 * max(self.mask.size)
        near = [(x + dy * far, y - dx * far), (x - dy * far, y + dx * far)]
        corners = [*near, *((a + dx * far, b + dy * far) for a, b in reversed(near))]
        fine = 3  # draw it larger to smooth the slanted edge
        out = Image.new("L", (self.mask.width * fine, self.mask.height * fine), 0)
        ImageDraw.Draw(out).polygon([(a * fine, b * fine) for a, b in corners], fill=255)
        return out.resize(self.mask.size, Image.Resampling.BOX)

    def across(self, start: float, height: float) -> Mask:
        """Return a mask of a strip across the sleeve, with soft edges."""
        strip = ImageChops.subtract(self.beyond(start), self.beyond(start + height))
        return strip.filter(ImageFilter.GaussianBlur(0.7))


def find_sleeve(closed: Picture, side: int) -> Sleeve | None:
    """Find the sleeve on the left (-1) or right (1) of a closed garment."""
    alpha, middle = closed.getchannel("A").point(lambda a: 255 if a > 40 else 0), closed.width // 2
    mask = Image.new("L", closed.size, 0)
    d = ImageDraw.Draw(mask)
    points = []
    for y, edge in enumerate(body_side(closed, side, long=True)):
        start = round(edge)
        half = (middle + start, y, closed.width, y + 1) if side > 0 else (0, y, middle - start, y + 1)
        box = alpha.crop(half).getbbox() if y >= ARMPIT * PPI and half[0] < half[2] else None
        if box:
            left, right = half[0] + box[0], half[0] + box[2]
            d.line((left, y, right, y), fill=255)
            if right - left > PPI:
                points.append(((left + right) / 2, y))
    lower = points[len(points) // 3 :]
    if len(lower) < 3 * PPI:
        return None
    x0, y0 = (sum(p[i] for p in lower) / len(lower) for i in (0, 1))
    slope = sum((x - x0) * (y - y0) for x, y in lower) / sum((y - y0) ** 2 for _, y in lower)
    low = lower[-1][1]
    end = SHOULDER * PPI + (low - SHOULDER * PPI) * ROLLED
    length = math.hypot(slope, 1)
    return Sleeve(mask, (x0 + slope * (end - y0), end), (slope / length, 1 / length))


def reach_of_forearm(closed: Picture, side: int) -> float:
    """Return how far the garment reaches from the center line beside the forearm, in pixels."""
    middle, rows = closed.width // 2, (round(FOREARM[0] * PPI), min(closed.height, round(FOREARM[1] * PPI)))
    found = []
    for y in range(*rows):
        half = (middle, y, closed.width, y + 1) if side > 0 else (0, y, middle, y + 1)
        box = closed.getchannel("A").crop(half).point(lambda a: 255 if a > 40 else 0).getbbox()
        found.append(0 if not box else box[2] if side > 0 else middle - box[0])
    return sum(found) / max(1, len(found))


def mirrored(im: Picture, side: int) -> Picture:
    """Return the picture with one half replaced by the mirror image of the other half, except near the center."""
    start = im.width / 2 + side * (CENTER + 0.5) * PPI
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rectangle((start, 0, im.width, im.height) if side > 0 else (0, 0, start, im.height), fill=255)
    soft = mask.filter(ImageFilter.GaussianBlur(0.25 * PPI))
    return Image.composite(ImageOps.mirror(im.convert("RGBa")), im.convert("RGBa"), soft).convert("RGBA")


def roll_sleeves(im: Picture, closed: Picture) -> None:
    """Roll both sleeves to just below the elbow, in place.

    `closed` is the untouched cutout. It has its top center at the top center of `im`.
    """
    at = round(im.width / 2 - closed.width / 2)
    part = im.crop((at, 0, at + closed.width, closed.height))
    left, right = (reach_of_forearm(closed, side) for side in (-1, 1))
    if abs(left - right) > FOLDED * PPI:
        folded = -1 if left < right else 1
        part, closed = mirrored(part, folded), mirrored(closed, folded)
    for side in (-1, 1):
        if sleeve := find_sleeve(closed, side):
            part = rolled(part, closed, sleeve)
    im.paste(part, (at, 0))


def rolled(im: Picture, closed: Picture, sleeve: Sleeve) -> Picture:
    """Return the picture with this sleeve cut off at its new end and the band folded over it."""
    gone = ImageChops.multiply(sleeve.mask.filter(ImageFilter.MaxFilter(3)), sleeve.beyond(0))
    out, top = im.copy(), -CUFF * PPI
    alpha = ImageChops.multiply(im.getchannel("A"), ImageChops.invert(gone.filter(ImageFilter.GaussianBlur(0.7))))
    shadow = ImageChops.multiply(sleeve.beyond(top).filter(ImageFilter.GaussianBlur(0.25 * PPI)), sleeve.mask)
    out.paste(SHADE, (0, 0), shadow.point(lambda a: min(a, 128) * 90 // 255))  # the band hides the rest of it
    out.putalpha(alpha)
    # The band is the cloth of the sleeve, folded up along the new end. It is a bit wider, and its wrong side is paler.
    cloth, shape = stretched(closed, sleeve), stretched(sleeve.mask, sleeve)
    band = ImageChops.multiply(shape, ImageChops.subtract(sleeve.beyond(top), sleeve.beyond(0)))
    rim = ImageChops.subtract(band, band.filter(ImageFilter.MinFilter(3)))
    color = cloth.convert("RGB")
    color.paste("white", (0, 0), Image.new("L", im.size, 16))
    color.paste(SHADE, (0, 0), sleeve.across(top / 2, 0.1 * PPI).point(lambda a: a * 70 // 255))
    color.paste(SHADE, (0, 0), rim.point(lambda a: a * 80 // 255))
    folded = color.convert("RGBA")
    folded.putalpha(ImageChops.multiply(band.filter(ImageFilter.GaussianBlur(0.6)), cloth.getchannel("A")))
    out.alpha_composite(folded)
    return out


def stretched(im: Image.Image, sleeve: Sleeve) -> Image.Image:
    """Return the image, widened across the sleeve around its middle line."""
    (x, y), (dx, dy) = sleeve.end, sleeve.down
    k, nx, ny = 1 / WIDER - 1, dy, -dx  # (nx, ny) points across the sleeve
    offset = k * (x * nx + y * ny)
    matrix = 1 + k * nx * nx, k * nx * ny, -offset * nx, k * nx * ny, 1 + k * ny * ny, -offset * ny
    return im.transform(im.size, Image.Transform.AFFINE, matrix, Image.Resampling.BICUBIC)
