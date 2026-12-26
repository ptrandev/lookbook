"""Checksums that tell the browser when closet data or an image changed."""

import json
import zlib
from pathlib import Path

from lookbook import WEB, body, closet
from lookbook.types import Garment

PACKAGE = Path(__file__).resolve().parents[1]


def file_signature(path: Path) -> str:
    """Return the name, modification time, and size of a file or folder."""
    try:
        stat = path.stat()
    except OSError:
        return path.name
    return f"{path.name} {stat.st_mtime_ns} {stat.st_size}"


def checksum(text: str) -> str:
    return f"{zlib.crc32(text.encode('utf-8', 'surrogatepass')):08x}"


# A new release can draw the same garment differently.
CODE_VERSION = checksum(" ".join(file_signature(f) for f in sorted([*PACKAGE.rglob("*.py"), *WEB.rglob("*")])))


def closet_version() -> str:
    """Return a checksum of the closet's file dates. The page polls this, so it doesn't read any files."""
    home = closet.home()
    files = [closet.path(name) for name in closet.EMPTY]
    files += [home / "activity.jsonl", home / "days", *closet.days()]
    files += [home / "cutouts", home / "photos", home / "photos" / "worn"]
    return checksum(CODE_VERSION + " ".join(map(file_signature, files)))


def drawing_context() -> str:
    """Return everything besides the garment itself that affects its image."""
    frame = body.frame()
    shape = [frame["chest"], frame["waist"], frame["hips"], frame["shape"]]
    return f"{CODE_VERSION} {body.scale()} {json.dumps([shape, closet.marks()])}"


def garment_version(garment: Garment, context: str) -> str:
    """Return a checksum of everything that affects a garment's image. `context` is from `drawing_context`."""
    return checksum(f"{context} {file_signature(closet.cutout(garment['id']))} {json.dumps(garment, sort_keys=True)}")
