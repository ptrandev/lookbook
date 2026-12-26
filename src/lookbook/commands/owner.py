"""init, body, city, and weather."""

import datetime
import re
import sys
from collections.abc import Mapping

from lookbook import body, closet, edit
from lookbook.commands.base import Args, Commands, print_result
from lookbook.types import Hour, JsonDict


def register(commands: Commands) -> None:
    c = commands.add("init", init, "create a closet folder")
    c.add_argument("folder")
    c.add_argument(
        "--demo",
        nargs="?",
        const="drawn",
        choices=list(edit.DEMOS),
        help="use --demo for the drawn closet or --demo city-boy for product photos (needs [photos])",
    )

    c = commands.add("body", set_body, "show or change avatar settings")
    c.add_argument("--height", help="5'8\", 68, or 173cm")
    c.add_argument(
        "--build",
        choices=body.BUILDS,
        help="set the build and reset measurements you don't pass with --chest, --waist, or --hips",
    )
    c.add_argument(
        "--shape",
        choices=body.SHAPES,
        help="set the shape and reset measurements, as --build does. curved: a bust, a narrower waist, and wider hips",
    )
    for k in ("chest", "waist", "hips"):
        c.add_argument(f"--{k}", help="circumference, for example 34 or 86cm")
    c.add_argument("--skin", help=f"{', '.join(body.SKIN)}, or a color such as #dba982")
    c.add_argument("--hair", choices=body.HAIR)
    c.add_argument("--hair-color", help=f"{', '.join(body.HAIR_COLORS)}, or a color such as #3a271d")

    c = commands.add("city", set_city, "show or set the city for forecasts")
    c.add_argument("name", nargs="*")

    c = commands.add("weather", show_weather, "show the forecast for your saved city or a city you name")
    c.add_argument("name", nargs="*")
    c.add_argument("--date", type=_parse_date, help="a day in the next two weeks, such as 2026-12-25")


def init(args: Args) -> None:
    from lookbook import demo_photos, photo

    if args.demo == "city-boy":
        photo.check_ready()  # before the folder exists
    folder = edit.create(args.folder, args.demo)
    kind = "the demo closet" if args.demo else "an empty closet"
    text = f"Created {kind}: {folder}"
    missing: list[str] = []
    if args.demo == "city-boy":
        print("Downloading City Boy photos from shops and removing their backgrounds locally.", file=sys.stderr)
        missing = demo_photos.attach_all()
        if missing:
            text += "\nUsing drawings for these pieces because their photos couldn't be added.\n"
            text += "\n".join(f"  {gid}" for gid in missing)
    print_result(args, {"closet": str(folder), "without_photo": missing}, text)


def set_body(args: Args) -> None:
    given: JsonDict = {
        "height_in": args.height and parse_height(args.height),
        "build": args.build,
        "shape": args.shape,
        "chest_in": args.chest and parse_length(args.chest),
        "waist_in": args.waist and parse_length(args.waist),
        "hips_in": args.hips and parse_length(args.hips),
        "skin": args.skin and _parse_color(args.skin, body.SKIN),
    }
    hair = {"style": args.hair, "color": args.hair_color and _parse_color(args.hair_color, body.HAIR_COLORS)}
    given["hair"] = {k: v for k, v in hair.items() if v}
    changes = {k: v for k, v in given.items() if v}
    if args.build or args.shape:  # saved measurements would hide the new build or shape
        changes = {"chest_in": None, "waist_in": None, "hips_in": None, **changes}
    if changes:
        edit.settings({"body": changes})
    profile = body.profile()
    print_result(args, profile, "\n".join(f"{k}: {v}" for k, v in profile.items()))


def set_city(args: Args) -> None:
    from lookbook import weather

    if args.name:
        edit.settings({"city": {**weather.city(" ".join(args.name))}})
    city = closet.read("lookbook").get("city")
    print_result(args, city, city["name"] if city else "Run `lookbook city <name>` to set a city for forecasts.")


def show_weather(args: Args) -> None:
    from lookbook import weather

    d = weather.day(" ".join(args.name), args.date)
    summary = (
        f"{d['city']}, {d['date']}: {d['sky']}, {d['low_c']} to {d['high_c']} C, "
        f"feels like {d['feels_low_c']} to {d['feels_high_c']} C, rain chance {d['rain_chance_percent']}%"
    )
    print_result(args, d, "\n".join([summary, *map(_format_hour, d["hours"])]))


def _format_hour(h: Hour) -> str:
    rain, wind = f"rain {h['rain_chance_percent']}%", f"gusts {h['gusts_kmh']} km/h"
    return f"{h['at']}  feels {h['feels_c']} C  {rain}  {wind}  {h['sky']}"


def parse_height(text: str) -> float:
    """Parse 5'8", 68, 68in, 173cm, or 1.73m to inches."""
    t = text.strip().lower()
    for typographic, plain in (("\u2033", '"'), ("\u201d", '"'), ("\u2032", "'"), ("\u2019", "'")):
        t = t.replace(typographic, plain)
    if m := re.fullmatch(r"(\d)\s*(?:'|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:\"|in|inches)?)?", t):
        return int(m[1]) * 12 + float(m[2] or 0)
    return parse_length(t)


def parse_length(text: str) -> float:
    """Parse 34, 34in, 34", 86cm, or 0.86m to inches."""
    m = re.fullmatch(r"(\d+(?:\.\d+)?)\s*(cm|m|in|inches|\")?", text.strip().lower())
    if not m:
        raise closet.ClosetError(f"Replace {text!r} with a measurement like 34 or 86cm")
    return round(float(m[1]) * {"cm": 1 / 2.54, "m": 100 / 2.54}.get(m[2], 1), 1)


def _parse_color(text: str, names: Mapping[str, str]) -> str:
    return names.get(text.lower(), text.lower())


def _parse_date(text: str) -> str:
    return datetime.date.fromisoformat(text).isoformat()
