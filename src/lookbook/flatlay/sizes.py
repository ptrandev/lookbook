"""Garment sizes and positions, in frame inches.

The figure is always drawn 68 inches tall. Real measurements are divided by `body.scale()` to fit it.
Default sizes are already frame inches.
"""

from typing import Literal, TypeAlias

from lookbook import body
from lookbook.flatlay.rules import TOP_ORDER, get_look
from lookbook.types import Garment

Axis: TypeAlias = Literal["length", "height", "width"]

PPI = 17  # pixels per frame inch
WIDE, TOP, BOTTOM = 33, -14.2, 62  # canvas edges in inches; TOP and BOTTOM match draw.js
# Inches below the neck point at the shoulder. Waistbands sit one front rise above CROTCH and
# no higher than NATURAL, the natural waist.
CROTCH, NATURAL, SOLE = 29, 16.6, 61.5
GLASSES_Y, HAT_Y = -6.2, -6.6

RISES = {"low": 8.5, "mid": 10, "high": 11.5}  # defaults for `front_rise`
LENGTHS = {  # defaults for `body_length`
    "cropped": 22,
    "waist": 24,
    "hip": 27,
    "below hip": 29.5,
    "long": 31,
    "mid-thigh": 33,
    "knee": 40,
    "below knee": 46,
}
HEMS = {"mini": 34, "knee": 40.5, "midi": 47, "maxi": 56}  # hem height of skirts and dresses below the neck point
WIDTHS = {
    "footwear": 11.5,
    "hats": 8.5,
    "eyewear": 5.6,
    "belts": 11,
    "scarves": 11,
    "ties": 4,
    "watches": 3.4,  # twice the real size, to stay visible
}


def measured(g: Garment, *keys: str) -> float | None:
    """Return the first numeric measurement in frame inches, or None."""
    m = g.get("measurements")
    if isinstance(m, dict):
        for k in keys:
            if isinstance(v := m.get(k), (int, float)):
                return float(v / body.scale())
    return None


def rise(g: Garment) -> float:
    return measured(g, "front_rise") or RISES.get(get_look(g).get("rise", ""), 11.5)


def waistband(g: Garment) -> float:
    """Return the waistband height of trousers or a skirt, in inches below the neck point."""
    return max(NATURAL, CROTCH - rise(g))


def inches(g: Garment) -> tuple[float, Axis]:
    """Return the size of a garment and the axis it is measured on.

    `length` runs from the neck point to the hem. `height` and `width` cover the whole image.
    """
    category, length = g["category"], get_look(g).get("length") or get_look(g).get("body_length") or ""
    if category in TOP_ORDER:
        usual = HEMS.get(length, HEMS["knee"]) if category == "dresses" else LENGTHS.get(length, 27)
        return measured(g, "body_length", "back_length", "body_length_front") or usual, "length"
    if category == "trousers":  # front rise is measured along the body, so subtract the curve
        return rise(g) - 1 + (measured(g, "inseam") or 29.5), "height"
    if category == "skirts":
        return measured(g, "length") or HEMS.get(length, HEMS["knee"]) - waistband(g), "height"
    return WIDTHS[category], "width"
