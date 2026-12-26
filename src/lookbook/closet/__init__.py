"""Read and write the closet: one private folder of plain files, outside this repository.

lookbook.json   settings: the body, and the city for the weather
wardrobe.json   {"shirts": [garment, ...], "trousers": [...], ...}
wishlist.json   {"items": [garment, ...]}
retired.json    {"items": [garment, ...]}
outfits.json    {"outfits": [{"name", "ids", "tucked", "added"}, ...]}
worn.json       {"photos": [{"file", "ids", "likely", "tucked", "other"}, ...]}, photos of the owner
marks.json      {"name": "<path .../>"}, private logos and prints as SVG
profile.md      style and sizes, written for the agent
days/           2026-12-25.json, the outfits suggested for that day
photos/, cutouts/
activity.jsonl  one line per change

wardrobe.json is required, the rest is optional. See lookbook.types for the data.
"""

from lookbook.closet.checks import problems
from lookbook.closet.files import EMPTY, lock, pretty, put, read, write
from lookbook.closet.folder import ClosetError, cutout, days, find, home, path, use
from lookbook.closet.pieces import COLOR, DRAWN, ID, KINDS, drawable, flatlay_photo, garments, title
from lookbook.closet.svg import marks, safe_mark

__all__ = [
    "COLOR",
    "DRAWN",
    "EMPTY",
    "ID",
    "KINDS",
    "ClosetError",
    "cutout",
    "days",
    "drawable",
    "find",
    "flatlay_photo",
    "garments",
    "home",
    "lock",
    "marks",
    "path",
    "pretty",
    "problems",
    "put",
    "read",
    "safe_mark",
    "title",
    "use",
    "write",
]
