"""Find broken data in the closet files."""

from lookbook.closet.files import read
from lookbook.closet.folder import cutout, home
from lookbook.closet.pieces import DRAWN, ID, KINDS, drawable, flatlay_photo, garments
from lookbook.closet.svg import marks
from lookbook.types import Garment


def problems() -> list[str]:
    """Return one line per problem."""
    lists = {k: v for k, v in read("wardrobe").items() if isinstance(v, list)}
    found = [
        f"wardrobe.json: unknown category {category}. Use one of {', '.join(DRAWN)}"
        for category in lists
        if category not in DRAWN
    ]
    records = [g for items in lists.values() for g in items] + read("wishlist")["items"] + read("retired")["items"]
    ids: set[str] = set()
    for g in records:
        found += _check_record(g, ids)
    if not all(g.get("id") and g.get("item") for g in records):
        return found  # garments() needs both keys
    for g in garments().values():
        found += _check_pictures(g)
    return found + _check_files(ids) + _check_outfits(ids) + _check_worn(ids)


def _check_record(g: Garment, ids: set[str]) -> list[str]:
    """Check one record and add its id to `ids`."""
    gid = g.get("id")
    if not gid:
        return [f"Add an ID for {g.get('brand', '')} {g.get('item', '')}"]
    found = []
    if not ID.fullmatch(gid):
        found.append(f"{gid}: use only lowercase letters, digits, and hyphens in the ID")
    if gid in ids:
        found.append(f"{gid}: give each piece a unique ID")
    ids.add(gid)
    if not g.get("item"):
        found.append(f"{gid}: `item` is missing. Give the type of garment in plain words")
    for p in g.get("photos", []):
        if p["kind"] not in KINDS:
            found.append(f"{gid}: replace the unknown photo kind {p['kind']} with one from `lookbook vocabulary`")
        if not (home() / p["file"]).exists():
            found.append(f"{gid}: restore the missing photo {p['file']}")
    return found


def _check_pictures(g: Garment) -> list[str]:
    gid, category, found = g["id"], g.get("category", ""), []
    if category not in DRAWN:
        found.append(f"{gid}: category must be one of {', '.join(DRAWN)}")
    elif not drawable(g):
        found.append(
            f"{gid}: `draw` needs a kind `k` ({' or '.join(DRAWN[category])}) and a color `col` such as #1a2b3c. "
            "Until then it's drawn as a plain gray piece"
        )
    if flatlay_photo(g) and not cutout(gid).exists():
        found.append(f"{gid}: its cutout is missing. Run `lookbook photo {gid} --recut`")
    elif cutout(gid).exists() and not flatlay_photo(g):
        found.append(f"{gid}: mark the cutout's source photo with `flatlay: true`")
    return found


def _check_files(ids: set[str]) -> list[str]:
    safe = marks()
    found = [f"marks.json, {k}: use only plain SVG shapes" for k in read("marks") if k not in safe]
    cutouts = (home() / "cutouts").glob("*.webp")
    return found + [
        f"cutouts/{f.name}: no piece has this ID, so remove the cutout if the piece was deleted"
        for f in cutouts
        if f.stem not in ids
    ]


def _check_outfits(ids: set[str]) -> list[str]:
    outfits = read("outfits")["outfits"]
    return [f'outfit "{o["name"]}": unknown id {i}' for o in outfits for i in o["ids"] if i not in ids]


def _check_worn(ids: set[str]) -> list[str]:
    found = []
    for p in read("worn")["photos"]:
        shown, tucked = p["ids"] + p.get("likely", []), p.get("tucked", [])
        found += [f"worn.json, {p['file']}: unknown id {i}" for i in shown if i not in ids]
        found += [f"worn.json, {p['file']}: add tucked ID {i} to `ids` or `likely`" for i in tucked if i not in shown]
        if not (home() / p["file"]).exists():
            found.append(f"worn.json: restore the missing photo {p['file']}")
    return found
