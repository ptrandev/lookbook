"""Compose garment cutouts into a picture of an outfit.

rules.py           layer order and tuck styles
sizes.py           garment sizes in inches
pieces.py          the image of one garment, from its cutout or its drawing
photo_edits.py     open fronts and tucked hems on cutouts
front_tuck.py      front and half tucks on cutouts
full_tuck.py       full tucks with some slack on cutouts
rolled_sleeves.py  rolled sleeves on cutouts
masks.py           masks for layers that sit under other layers
layers.py          tops stacked on the body
layout.py          a full outfit on a transparent canvas
sheet.py           text and colors for the labels and legend
"""

from lookbook.flatlay.layers import dressed, hidden
from lookbook.flatlay.layout import spread
from lookbook.flatlay.pieces import above_neck, picture
from lookbook.flatlay.rules import (
    LAYER,
    STYLES,
    TOP_ORDER,
    choose,
    has_long_sleeves,
    has_open_buttons,
    has_open_collar,
    rank,
    read_tuck,
    settle,
    sleeve,
    styles,
    tuck_style,
)
from lookbook.flatlay.sheet import INK, PAPER, SOFT, describe, font, in_order, remark, views, wrap
from lookbook.flatlay.sizes import CROTCH, HEMS, NATURAL, PPI, TOP, WIDE, inches, rise, waistband

__all__ = [
    "CROTCH",
    "HEMS",
    "INK",
    "LAYER",
    "NATURAL",
    "PAPER",
    "PPI",
    "SOFT",
    "STYLES",
    "TOP",
    "TOP_ORDER",
    "WIDE",
    "above_neck",
    "choose",
    "describe",
    "dressed",
    "font",
    "has_long_sleeves",
    "has_open_buttons",
    "has_open_collar",
    "hidden",
    "in_order",
    "inches",
    "picture",
    "rank",
    "read_tuck",
    "remark",
    "rise",
    "settle",
    "sleeve",
    "spread",
    "styles",
    "tuck_style",
    "views",
    "waistband",
    "wrap",
]
