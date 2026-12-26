"""Garment data as labeled text for the details view."""

import re
from collections.abc import Mapping
from typing import Any

from lookbook import closet
from lookbook.types import Garment

Row = tuple[str, str]
RawRow = tuple[str, Any]

WARMTH = {1: "hot days", 2: "warm days", 3: "mild days", 4: "cold days", 5: "the coldest days"}
FORMALITY = {1: "Casual", 2: "Smart-casual", 3: "Dressy"}
PHOTO_KINDS = {
    "retail-exact": "Shop photo of this item",
    "retail-close": "Close match. Color or details may differ.",
    "stand-in": "Photo of a similar item",
    "mine": "Your own photo",
}
# Labels for keys in `look`, `measurements`, and `target` whose own name doesn't read well.
LABELS = {
    "neckline_collar": "Collar or neck",
    "seat_thigh": "Seat and thigh",
    "length_break": "Length at the shoe",
    "knit_or_weave": "Knit or weave",
    "collar_hood": "Collar or hood",
    "layering_room": "Room for layers",
    "pairs_with_leg": "Goes with trousers",
    "width_mm": "Width",
    "body_length": "Length",
    "body_length_front": "Front length",
    "chest_circumference": "Chest, around",
    "waist_circ": "Waist, around",
    "hem_circumference": "Hem, around",
    "sleeve_from_centre_back": "Sleeve from center back",
    "sleeve_cb": "Sleeve from center back",
    "inseam_unhemmed": "Unhemmed inseam",
    "upper_leg_flat": "Thigh, laid flat",
    "listing_length_size_M_garment": "Length of a size M",
    "listing_back_length_size_M_garment": "Back length of a size M",
    "body_length_size_M_in": "Length of a size M",
    "size_S_body_chart": "Body that a size S fits",
    "price_ceiling_usd": "Maximum price",
    "price_ceiling_cad": "Maximum price",
    "price_note": "About the price",
}
LABEL_SUFFIXES = (
    ("_flat", ", laid flat"),
    ("_body_chart", " of the body"),
    ("_body", " of the body"),
    ("_mm", ""),
    ("_in", ""),
)
MEASUREMENT_NOTES = ("note", "status", "size_conversion", "leg_opening_status")
NOT_MEASUREMENTS = ("type", "source", "proxy", "cm", *MEASUREMENT_NOTES)


def format_label(key: str) -> str:
    if key in LABELS:
        return LABELS[key]
    for end, more in LABEL_SUFFIXES:
        if key.endswith(end):
            return key[: -len(end)].replace("_", " ").capitalize() + more
    return key.replace("_", " ").capitalize()


def format_value(v: Any) -> str:
    """Format any JSON value as text."""
    if isinstance(v, bool):
        return "Yes" if v else "No"
    if isinstance(v, dict):
        return ", ".join(f"{format_label(k)}: {format_value(b)}" for k, b in v.items())
    return ", ".join(map(format_value, v)) if isinstance(v, list) else str(v)


def is_number(v: Any) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def format_measurement(key: str, v: Any) -> str:
    """Format a measurement. Plain numbers are inches unless the key ends in `_mm`."""
    if isinstance(v, dict) and "in" in v:
        return f"{v['in']} in" + (f" ({v['cm']} cm)" if "cm" in v else "")
    if is_number(v):
        return f"{v:g} mm" if key.endswith("_mm") else f"{v:g} in ({v * 2.54:.0f} cm)"
    return f"{v} in" if isinstance(v, str) and re.fullmatch(r"[\d.\s-]+", v) else format_value(v)


def format_price(key: str, v: Any) -> Any:
    """Add the currency from a key such as `price_ceiling_usd`."""
    return f"${v} {key[-3:].upper()}" if key.startswith("price_ceiling") and is_number(v) else v


def get_section(garment: Garment, key: str) -> Mapping[str, Any]:
    """Return a nested object such as `look`, or an empty one."""
    v = garment.get(key)
    return v if isinstance(v, dict) else {}


def retired_rows(garment: Garment) -> list[RawRow]:
    return [("Since", garment.get("retired_on")), ("Why", garment.get("why"))] if garment.get("retired") else []


def target_rows(garment: Garment) -> list[RawRow]:
    return [(format_label(k), format_price(k, v)) for k, v in get_section(garment, "target").items()]


def size_rows(garment: Garment) -> list[RawRow]:
    on = get_section(garment, "on_me")
    return [
        ("Size", garment.get("size")),
        ("Tag size", garment.get("size_label")),
        ("Fit on you", on.get("fit")),
        ("Length on you", on.get("length")),
    ]


def measurement_rows(garment: Garment) -> list[RawRow]:
    m = garment.get("measurements") or {}
    if isinstance(m, str):
        return [("Size", m)]
    keys = [k for k, v in m.items() if v is not None and k not in NOT_MEASUREMENTS and not k.endswith("_cm")]
    sizes = [(format_label(k), format_measurement(k, m[k])) for k in keys]
    return [*sizes, *(("Note", m.get(k)) for k in MEASUREMENT_NOTES), ("Source", m.get("source"))]


def look_rows(garment: Garment) -> list[RawRow]:
    return [(format_label(k), f"{v} mm" if k == "width_mm" else v) for k, v in get_section(garment, "look").items()]


def fabric_rows(garment: Garment) -> list[RawRow]:
    warmth, rows = garment.get("warmth"), [("Fabric", garment.get("fabric"))]
    formality: list[RawRow] = [("Formality", FORMALITY.get(garment.get("formality") or 0))]
    if warmth not in WARMTH:
        return [*rows, *formality]
    return [
        *rows,
        ("Warmth", f"{warmth} of 5, for {WARMTH[warmth]}"),
        ("Keeps rain out", bool(garment.get("waterproof"))),
        ("Blocks wind", bool(garment.get("windproof"))),
        ("Breathes well", bool(garment.get("breathable"))),
        *formality,
    ]


def notes_rows(garment: Garment) -> list[RawRow]:
    r = get_section(garment, "research")
    return [
        ("Details", r.get("notes")),
        ("How to wear it", garment.get("notes") if garment.get("owned") else None),
        ("Why", garment.get("style_rationale")),
        ("To confirm", r.get("corrections")),
    ]


def photo_rows(garment: Garment) -> list[RawRow]:
    photo = closet.flatlay_photo(garment)
    return [("Shows", PHOTO_KINDS.get(photo["kind"])), ("Note", photo.get("note"))] if photo else []


def garment_specs(garment: Garment) -> list[tuple[str, list[Row]]]:
    """Return the filled-in details as [(section title, [(label, text), ...]), ...]."""
    chart = get_section(garment, "measurements").get("type") == "body"
    parts = [
        ("Retired", retired_rows(garment)),
        ("Wishlist target", target_rows(garment)),
        ("Size", size_rows(garment)),
        ("Size chart for body measurements" if chart else "Measurements", measurement_rows(garment)),
        ("Cut", look_rows(garment)),
        ("Fabric and weather", fabric_rows(garment)),
        ("About", notes_rows(garment)),
        ("Photo", photo_rows(garment)),
    ]
    empty: tuple[Any, ...] = (None, "", [], {})
    filled = [(title, [(label, format_value(v)) for label, v in rows if v not in empty]) for title, rows in parts]
    return [(title, rows) for title, rows in filled if rows]


def product_url(garment: Garment) -> str | None:
    """Return the product page, if known. The source of a stand-in photo is a different product."""
    photo = closet.flatlay_photo(garment)
    source = photo.get("source") if photo and photo.get("kind") != "stand-in" else None
    for text in (source, get_section(garment, "research").get("basis")):
        if found := re.search(r"https?://[^\s;,)]+", format_value(text or "")):
            return found[0]
    return None
