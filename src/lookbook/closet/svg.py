"""Validate the owner's SVG marks. They are inserted into the page as markup, so scripts, links, and
events are blocked.
"""

import re

from lookbook.closet.files import read

TAG = re.compile(r"<(/?)([a-zA-Z]+)((?:\s+[a-z0-9-]+=\"[^\"<>]*\")*)\s*/?>")
ATTRIBUTE = re.compile(r'([a-z0-9-]+)="')
TAGS = {"path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "g"}
ATTRIBUTES = {
    *("d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "x2", "y1", "y2", "width", "height", "points", "transform"),
    *("stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "stroke-opacity"),
    *("fill", "fill-opacity", "fill-rule", "opacity"),
}


def safe_mark(svg: str) -> bool:
    """Return whether the SVG contains allowed shapes and attributes only."""
    rest = TAG.sub("", svg)
    return "<" not in rest and ">" not in rest and all(_is_allowed(m[2], m[3]) for m in TAG.finditer(svg))


def _is_allowed(tag: str, attributes: str) -> bool:
    return tag in TAGS and "url(" not in attributes and all(k in ATTRIBUTES for k in ATTRIBUTE.findall(attributes))


def marks() -> dict[str, str]:
    """Return the marks that pass `safe_mark`, by name."""
    return {k: v for k, v in read("marks").items() if isinstance(v, str) and safe_mark(v)}
