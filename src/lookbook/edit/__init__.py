"""Change the closet. Each function validates its input, takes the lock, writes, and logs the change."""

from lookbook.edit.log import activity, note
from lookbook.edit.outfits import day_outfit, delete_outfit, save_day, save_outfit, tucks
from lookbook.edit.pieces import add, change, got, label, place, remove, restore, retire
from lookbook.edit.setup import DEMOS, create, settings
from lookbook.edit.validation import review

__all__ = [
    "DEMOS",
    "activity",
    "add",
    "change",
    "create",
    "day_outfit",
    "delete_outfit",
    "got",
    "label",
    "note",
    "place",
    "remove",
    "restore",
    "retire",
    "review",
    "save_day",
    "save_outfit",
    "settings",
    "tucks",
]
