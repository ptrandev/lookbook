"""Photos for the City Boy demo.

The photos belong to the shops, so this project has only their addresses. Each user's computer gets them from the shops.
"""

import json
import tempfile
import urllib.request
from collections.abc import Mapping
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from lookbook import closet, edit, photo

SOURCES = edit.DEMOS["city-boy"] / "photos.json"
MAX_BYTES = 20 * 1024 * 1024
DOWNLOADS = 4  # at the same time


def attach_all() -> list[str]:
    """Attach a photo to each demo piece. Return the ids of the pieces whose photo isn't available."""
    sources: dict[str, dict[str, str]] = json.loads(SOURCES.read_text(encoding="utf-8"))
    log = closet.home() / "activity.jsonl"
    before = log.read_bytes() if log.exists() else b""
    missing = []
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(DOWNLOADS) as pool:
        files = pool.map(lambda gid: download(sources[gid]["image"], Path(folder) / gid), sources)
        for (gid, source), file in zip(sources.items(), files, strict=True):
            if not (file and attach(gid, file, source)):
                missing.append(gid)
    log.write_bytes(before)  # one entry instead of one for each photo
    added = [gid for gid in sources if gid not in missing]
    if added:
        edit.note("photo", f"Added {len(added)} photos from the shops.", added[:8])
    return missing


def download(url: str, file: Path) -> Path | None:
    """Save an image. Return None if the shop doesn't have it anymore."""
    request = urllib.request.Request(url, headers={"User-Agent": "lookbook"})  # noqa: S310
    try:
        with urllib.request.urlopen(request, timeout=30) as response:  # noqa: S310
            data = response.read(MAX_BYTES + 1)
    except (OSError, ValueError):
        return None
    if len(data) > MAX_BYTES:
        return None
    file.write_bytes(data)
    return file


def attach(gid: str, file: Path, source: Mapping[str, str]) -> bool:
    try:
        photo.attach(gid, file, kind="retail-exact", source=source["page"])
    except closet.ClosetError:
        return False
    return True
