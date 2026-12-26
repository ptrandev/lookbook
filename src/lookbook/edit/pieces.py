"""Add, change, and remove garments."""

import datetime
import json
import re
from typing import Any, cast

from lookbook import closet
from lookbook.edit.log import note
from lookbook.edit.validation import review
from lookbook.types import Garment, JsonDict, Shelves

FILES = {"wardrobe": "the closet", "wishlist": "the wishlist", "retired": "the retired pieces"}


def label(g: Garment) -> str:
    """Return the brand, name, and color for a message."""
    name = " ".join(t for t in (g.get("brand"), closet.title(g)) if t)
    return name + (f", {g['color']}" if g.get("color") else "")


def _slug(g: JsonDict) -> str:
    text = " ".join(str(g.get(k) or "") for k in ("brand", "item", "color")).lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:80].strip("-")


def _today() -> str:
    return datetime.date.today().isoformat()


def place(gid: str, *files: str) -> tuple[str, Shelves, list[Garment], int]:
    """Find a garment. Return its file name, the file's data, the list that contains it, and its index."""
    for file in files or tuple(FILES):
        data: Shelves = closet.read(file)
        for items in data.values():
            if isinstance(items, list):
                for n, g in enumerate(items):
                    if isinstance(g, dict) and g.get("id") == gid:
                        return file, data, items, n
    searched = " or ".join(FILES[f] for f in files or FILES)
    raise closet.ClosetError(f"{gid} isn't in {searched}, so check the ID with `lookbook list <text>`")


def _key_of(data: Shelves, items: list[Garment]) -> str:
    """Return the key of a list in its file, which is the category in wardrobe.json."""
    return next(k for k, v in data.items() if v is items)


def add(pieces: JsonDict | list[JsonDict], wishlist: bool = False, by: str | None = None) -> list[str]:
    """Add one or more garments and return their ids. Adds nothing if one of them is invalid."""
    pieces = pieces if isinstance(pieces, list) else [pieces]
    if not pieces:
        raise closet.ClosetError("Add at least one piece to the input")
    with closet.lock():
        file = "wishlist" if wishlist else "wardrobe"
        # garments() leaves out dropped wishlist items, and their ids are taken too.
        taken = set(closet.garments()) | {g.get("id", "") for g in closet.read("wishlist")["items"]}
        data: Shelves = closet.read(file)
        added = [_new_record(g, taken, wishlist) for g in pieces]
        for g in added:
            data.setdefault("items" if wishlist else g.pop("category"), []).append(g)
        closet.write(file, data)
        for g in added:
            note("added", f"{'Put on the wishlist' if wishlist else 'Added'}: {label(g)}.", [g["id"]], by)
    return [g["id"] for g in added]


def _new_record(given: Any, taken: set[str], wishlist: bool) -> Garment:
    """Validate a new garment and add its id to `taken`."""
    record = {"id": _slug(given), **given} if isinstance(given, dict) else given
    review(record)
    gid = record["id"]
    if gid in taken:
        raise closet.ClosetError(
            f"The ID {gid} already exists, so edit it with `lookbook set {gid} key=value` "
            "or give the new piece a different `id`"
        )
    taken.add(gid)
    record = {k: v for k, v in record.items() if k not in ("owned", "retired", "photos")}
    record.setdefault("added", _today())
    if wishlist:
        record.setdefault("status", "hunting")
    return cast(Garment, record)


def _assign(record: JsonDict, key: str, value: Any) -> None:
    """Set a field by its dotted key, such as look.cut. None removes it."""
    *parents, last = key.split(".")
    target = record
    for name in parents:
        target = target.setdefault(name, {})
        if not isinstance(target, dict):
            raise closet.ClosetError(f"Make {name} an object before setting `{key}`")
    if value is None:
        target.pop(last, None)
    else:
        target[last] = value


def change(gid: str, changes: JsonDict, by: str | None = None) -> Garment:
    """Set fields of a garment by dotted key. None removes a field."""
    with closet.lock():
        file, data, items, n = place(gid)
        record: JsonDict = json.loads(json.dumps(items[n]))
        # wardrobe.json stores the category as the key of the list, the other files as a field.
        old = _key_of(data, items) if file == "wardrobe" else None
        new = old
        for key, value in changes.items():
            if key in ("id", "photos", "owned", "retired"):
                hint = ". Use `lookbook photo`" if key == "photos" else ""
                raise closet.ClosetError(f"`{key}` can't be changed with `lookbook set`{hint}")
            if old and key == "category":
                new = value
            else:
                _assign(record, key, value)
        review({**record, "category": new} if old else record)
        g = cast(Garment, record)
        items[n] = g
        if new and new != old:
            items.pop(n)
            data.setdefault(new, []).append(g)
        closet.write(file, data)
        note("changed", f"Changed {label(g)}: {', '.join(changes)}.", [gid], by)
    return g


def retire(gid: str, why: str = "", by: str | None = None) -> None:
    """Move a garment to retired.json. Its photos and saved outfits stay."""
    with closet.lock():
        file, data, items, n = place(gid, "wardrobe", "wishlist")
        category = _key_of(data, items) if file == "wardrobe" else items[n].get("category")
        g: Any = {**items.pop(n), "category": category, "from": file, "retired_on": _today()}
        if why:
            g["why"] = why
        retired = closet.read("retired")
        retired["items"].append(g)
        closet.write("retired", retired)  # first, so a crash between the writes leaves a duplicate and loses nothing
        closet.write(file, data)
        note("retired", f"Retired {label(g)}{f': {why}' if why else ''}.", [gid], by)


def restore(gid: str, by: str | None = None) -> None:
    """Move a retired garment back to the file it came from."""
    with closet.lock():
        _, retired, items, n = place(gid, "retired")
        g: Any = {k: v for k, v in items.pop(n).items() if k not in ("retired_on", "why")}
        file = g.pop("from", "wardrobe")
        data: Shelves = closet.read(file)
        data.setdefault(g.pop("category") if file == "wardrobe" else "items", []).append(g)
        closet.write(file, data)
        closet.write("retired", retired)
        note("restored", f"Put back {label(g)}.", [gid], by)


def got(gid: str, by: str | None = None) -> None:
    """Move a wishlist item to the closet after it was bought."""
    with closet.lock():
        _, wishlist, items, n = place(gid, "wishlist")
        review(items[n])
        dropped = ("status", "priority", "target", "sources")
        g: Any = {k: v for k, v in items.pop(n).items() if k not in dropped} | {"added": _today()}
        wardrobe = closet.read("wardrobe")
        wardrobe.setdefault(g.pop("category"), []).append(g)
        closet.write("wardrobe", wardrobe)
        closet.write("wishlist", wishlist)
        note("added", f"Bought from the wishlist: {label(g)}.", [gid], by)


def remove(gid: str, by: str | None = None) -> None:
    """Delete a garment with its photos and cutout, and take it out of the outfits. Deletes outfits left empty."""
    with closet.lock():
        file, data, items, n = place(gid)
        g = items.pop(n)
        _remove_references(gid)
        closet.write(file, data)
        for f in [*(closet.home() / p["file"] for p in g.get("photos", [])), closet.cutout(gid)]:
            if f.resolve().is_relative_to(closet.home()):
                f.unlink(missing_ok=True)
        note("removed", f"Deleted {label(g)} for good.", [], by)


def _remove_references(gid: str) -> None:
    saved, worn = closet.read("outfits"), closet.read("worn")
    for o in saved["outfits"]:
        o["ids"] = [i for i in o["ids"] if i != gid]
        if isinstance(o.get("tucked"), dict):
            o["tucked"].pop(gid, None)
    saved["outfits"] = [o for o in saved["outfits"] if o["ids"]]
    for p in worn["photos"]:
        p["ids"] = [i for i in p["ids"] if i != gid]
        p["likely"] = [i for i in p.get("likely", []) if i != gid]
        p["tucked"] = [i for i in p.get("tucked", []) if i != gid]
    if closet.path("outfits").exists():
        closet.write("outfits", saved)
    if closet.path("worn").exists():
        closet.write("worn", worn)
