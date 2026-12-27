"""Builds the data for the page from the closet files."""

import json
import re
import sys
from collections.abc import Callable, Iterable
from pathlib import Path
from typing import Any, TypeVar
from urllib.parse import quote

from pydantic import BaseModel

from lookbook import body, closet, edit, figure, flatlay
from lookbook.server import models
from lookbook.server.specs import format_value, garment_specs, is_number, product_url
from lookbook.server.versioning import checksum, closet_version, drawing_context, file_signature, garment_version
from lookbook.types import BodySettings, Garment

IMAGE_TYPES = {".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}
Model = TypeVar("Model", bound=BaseModel)


def log_skipped(name: str, error: Exception) -> None:
    print(f"Skipped {name}: {type(error).__name__}: {error}", file=sys.stderr)


def strip_markup(value: Any) -> Any:
    """Remove characters that could break out of an SVG attribute. draw.js puts these values into SVG source."""
    if isinstance(value, dict):
        return {k: strip_markup(v) for k, v in value.items()}
    if isinstance(value, list):
        return [strip_markup(v) for v in value]
    return re.sub(r"[<>\"&]", "", value) if isinstance(value, str) else value


def find_image(name: str) -> Path | None:
    """Return an image from the closet's `photos` or `cutouts`, or None if the path or a symlink leads elsewhere."""
    try:
        path = (closet.home() / name.lstrip("/")).resolve()
        allowed = any(path.is_relative_to(closet.home() / folder) for folder in ("photos", "cutouts"))
        return path if allowed and path.suffix.lower() in IMAGE_TYPES and path.is_file() else None
    except (OSError, ValueError):
        return None


def build_item(garment: Garment, context: str) -> models.Item:
    gid, category = garment["id"], garment["category"]
    is_top = category in flatlay.TOP_ORDER
    photo = closet.flatlay_photo(garment)
    version = garment_version(garment, context)
    warmth, formality = garment.get("warmth"), garment.get("formality")
    return models.Item(
        id=gid,
        category=category,
        name=format_value(garment.get("name") or ""),
        item=format_value(garment.get("item") or ""),
        brand=format_value(garment.get("brand") or ""),
        color=format_value(garment.get("color") or ""),
        owned=garment["owned"],
        retired=garment["retired"],
        always_worn=bool(garment.get("always_worn") and garment["owned"]),
        warmth=warmth if is_number(warmth) else None,
        formality=formality if is_number(formality) else None,
        stamp=version,
        cutout=f"/cutouts/{quote(gid)}.webp?v={version}" if closet.cutout(gid).exists() else None,
        kind=photo["kind"] if photo else None,
        shop=product_url(garment),
        specs=garment_specs(garment),
        part=strip_markup(figure.part(garment)),
        rank=flatlay.rank(garment) if is_top else None,
        tuck=flatlay.tuck_style(garment, None) if is_top else None,
        tuck_rule=(garment.get("look") or {}).get("tuck"),
        styles=flatlay.styles(garment) if is_top else [],
        collar=is_top and flatlay.has_open_collar(garment),
        sleeves=is_top and flatlay.has_long_sleeves(garment),
        buttons=is_top and flatlay.has_open_buttons(garment),
    )


def build_items() -> tuple[list[models.Item], list[str]]:
    """Return the garments, and the ids of garments with invalid data."""
    items, invalid, context = [], [], drawing_context()
    for gid, garment in closet.garments().items():
        try:
            items.append(build_item(garment, context))
        except Exception as e:
            invalid.append(gid)
            log_skipped(gid, e)
    return items, invalid


def parse_valid(name: str, rows: Iterable[Any], parse: Callable[[Any], Model | None]) -> list[Model]:
    """Parse the rows of a hand-edited file and skip the invalid ones."""
    parsed = []
    for row in rows:
        try:
            result = parse(row)
        except (AttributeError, KeyError, TypeError, ValueError) as e:
            log_skipped(f"an entry in {name}", e)
            continue
        if result:
            parsed.append(result)
    return parsed


def parse_outfit(outfit: dict[str, Any]) -> models.Outfit:
    return models.Outfit(name=str(outfit["name"]), ids=outfit["ids"], tucked=outfit.get("tucked") or {})


def saved_outfits() -> list[models.Outfit]:
    return parse_valid("outfits.json", closet.read("outfits")["outfits"], parse_outfit)


def parse_day_outfit(row: tuple[str, str, Any]) -> models.DayOutfit:
    date, name, outfit = row
    outfit = {"ids": outfit} if isinstance(outfit, list) else outfit
    return models.DayOutfit(date=date, name=name, ids=outfit["ids"], tucked=outfit.get("tucked") or {})


def daily_outfits() -> list[models.DayOutfit]:
    """Return the suggested outfits of the last few days, newest first."""
    outfits = []
    for file in closet.days():
        try:
            rows = [(file.stem, name, o) for name, o in json.loads(file.read_text(encoding="utf-8")).items()]
        except (AttributeError, OSError, ValueError) as e:
            log_skipped(file.name, e)
            continue
        outfits += parse_valid(file.name, rows, parse_day_outfit)
    return outfits


def parse_worn_photo(photo: dict[str, Any]) -> models.WornPhoto | None:
    path = find_image(photo["file"])
    if not path:
        return None
    lists = {key: photo.get(key) or [] for key in ("ids", "likely", "tucked", "other")}
    url = f"/{quote(photo['file'].lstrip('/'))}?v={checksum(file_signature(path))}"
    return models.WornPhoto(file=url, **lists)


def parse_activity(entry: dict[str, Any]) -> models.Activity:
    texts = {key: str(entry.get(key) or "") for key in ("at", "by", "did", "text")}
    return models.Activity.model_validate({**texts, "ids": entry.get("ids") or []})


def build_frame() -> models.Frame:
    return models.Frame.model_validate(body.frame())


def build_avatar() -> models.Avatar:
    around: dict[str, dict[str, models.Around]] = {build: {} for build in body.BUILDS}
    for (build, shape), (chest, waist, hips) in body.AROUND.items():
        around[build][shape] = models.Around(chest_in=chest, waist_in=waist, hips_in=hips)
    return models.Avatar(
        settings=models.BodySettings.model_validate(closet.read("lookbook").get("body", {})),
        profile=models.Profile.model_validate(body.profile()),
        choices=models.Choices(
            builds=list(body.BUILDS),
            shapes=list(body.SHAPES),
            hair=list(body.HAIR),
            hair_colors=body.HAIR_COLORS,
            skin=body.SKIN,
            around=around,
            frame_height_in=body.FRAME,
            ranges={key: (low, high) for key, (low, high) in body.RANGE.items()},
        ),
    )


def preview_avatar(settings: BodySettings) -> models.Preview:
    """Return the body and all garment parts for unsaved settings."""
    parts = {}
    with body.draft(settings):
        frame = build_frame()
        for gid, garment in closet.garments().items():
            try:
                parts[gid] = strip_markup(figure.part(garment))
            except Exception as e:
                log_skipped(gid, e)
    return models.Preview(frame=frame, parts=parts)


def build_state(login_needed: bool) -> models.State:
    # Get the version first. If the closet changes while this runs, the page then sees a new version and reloads.
    version = closet_version()
    items, invalid = build_items()
    return models.State(
        version=version,
        login=login_needed,
        body=build_frame(),
        avatar=build_avatar(),
        marks=closet.marks(),
        styles=flatlay.STYLES,
        items=items,
        wrong=invalid,
        outfits=saved_outfits(),
        days=daily_outfits(),
        worn=parse_valid("worn.json", closet.read("worn")["photos"], parse_worn_photo),
        activity=parse_valid("activity.jsonl", edit.activity(100), parse_activity),
    )
