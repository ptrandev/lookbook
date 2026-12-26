"""Save outfits, and the suggestions for a day."""

import datetime
from collections.abc import Iterable
from pathlib import Path

from lookbook import closet
from lookbook.edit.log import note
from lookbook.types import Day, DayOutfit, Outfit, Tucked


def tucks(ids: list[str], tucked: Tucked | None) -> Tucked:
    """Return the validated tuck style of each top."""
    from lookbook import flatlay

    return flatlay.choose(ids, tucked or {}, as_listed=True)[2]


def save_outfit(name: str, ids: Iterable[str], tucked: Tucked | None = None, by: str | None = None) -> Outfit:
    """Save an outfit. Replaces one with the same name."""
    name, ids = str(name).strip()[:80], [str(i) for i in ids]
    if not name.strip(".") or not ids:  # browsers drop "." and ".." from a URL, so the page could not delete these
        raise closet.ClosetError("Give the outfit a name and add at least one piece before saving")
    if len(set(ids)) != len(ids):
        raise closet.ClosetError("Remove duplicate pieces before saving the outfit")
    with closet.lock():
        today = datetime.date.today().isoformat()
        outfit: Outfit = {"name": name, "ids": ids, "tucked": tucks(ids, tucked), "added": today}
        data = closet.read("outfits")
        others = [o for o in data["outfits"] if o["name"] != name]
        closet.write("outfits", {**data, "outfits": [*others, outfit]})
        note("outfit saved", f"Saved {name}.", ids, by)
    return outfit


def delete_outfit(name: str, by: str | None = None) -> None:
    """Delete a saved outfit by name."""
    with closet.lock():
        data = closet.read("outfits")
        outfit = next((o for o in data["outfits"] if o["name"] == name), None)
        if not outfit:
            raise closet.ClosetError(f"Can't find outfit {name!r}, so check the name with `lookbook outfit list`")
        closet.write("outfits", {**data, "outfits": [o for o in data["outfits"] if o is not outfit]})
        note("outfit deleted", f"Deleted {name}.", outfit["ids"], by)


def day_outfit(outfit: DayOutfit | list[str]) -> DayOutfit:
    """Expand the short form of a day's outfit, a list of ids."""
    return {"ids": outfit} if isinstance(outfit, list) else outfit


def save_day(date: str, outfits: Day, by: str | None = None) -> Path:
    """Save the outfits for a day and return the file."""
    try:
        date = datetime.date.fromisoformat(date).isoformat()
    except ValueError as e:
        raise closet.ClosetError(f"Replace {date!r} with a date like 2026-12-25") from e
    if not isinstance(outfits, dict) or not outfits:
        raise closet.ClosetError('Supply outfits as JSON, for example {"Casual": {"ids": ["..."], "tucked": {}}, ...}')
    for title, o in outfits.items():
        if not isinstance(o, (dict, list)) or not day_outfit(o).get("ids"):
            raise closet.ClosetError(f"Add at least one piece ID to `ids` for {title!r}")
        tucks(day_outfit(o)["ids"], day_outfit(o).get("tucked"))
    file = closet.home() / "days" / f"{date}.json"
    ids = dict.fromkeys(i for o in outfits.values() for i in day_outfit(o)["ids"])
    with closet.lock():
        closet.put(file, closet.pretty(outfits))
        count = f"{len(outfits)} outfit{'s' if len(outfits) > 1 else ''}"
        note("day", f"Suggested {count} for {date}: {', '.join(outfits)}.", ids, by)
    return file
