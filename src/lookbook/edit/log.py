"""The activity log, activity.jsonl."""

import datetime
import json
import os
from collections.abc import Iterable
from typing import cast

from lookbook import closet
from lookbook.types import Activity


def note(did: str, text: str, ids: Iterable[str] = (), by: str | None = None) -> Activity:
    """Append an entry. `by` defaults to LOOKBOOK_ACTOR, then "agent"."""
    entry: Activity = {
        "at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "by": by or os.environ.get("LOOKBOOK_ACTOR") or "agent",
        "did": did,
        "ids": list(ids),
        "text": text,
    }
    with (closet.home() / "activity.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    return entry


def activity(last: int = 100) -> list[Activity]:
    """Return the latest entries, newest first. Skips invalid lines, which a Git merge can leave behind."""
    file = closet.home() / "activity.jsonl"
    lines = file.read_text(encoding="utf-8").splitlines() if file.exists() else []
    entries: list[Activity] = []
    for line in reversed(lines):
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if isinstance(entry, dict) and {"at", "text"} <= entry.keys():
            entries.append(cast(Activity, entry))
        if len(entries) == last:
            break
    return entries
