"""Tests for the functions that change a closet."""

import json
import threading

import pytest
from samples import CHINO, TEE

from lookbook import closet, edit


@pytest.fixture
def pieces(empty_closet):
    """Add a tee and chinos, and return their ids."""
    return edit.add([TEE, CHINO])


def test_create_empty_closet(empty_closet):
    assert closet.problems() == []
    assert ".lock" in (empty_closet / ".gitignore").read_text()
    with pytest.raises(closet.ClosetError, match="already has a closet"):
        edit.create(empty_closet)


def test_create_demo_closet(tmp_path):
    edit.create(tmp_path / "demo", demo="drawn")
    assert len(closet.garments()) > 30
    assert closet.problems() == []


def test_add_generates_an_id(empty_closet):
    assert edit.add(TEE) == ["demo-tee-navy"]
    assert closet.garments()["demo-tee-navy"]["category"] == "tshirts"
    assert closet.problems() == []


def test_add_rejects_duplicate_and_empty_input(pieces):
    with pytest.raises(closet.ClosetError, match="already exists"):
        edit.add(TEE)
    with pytest.raises(closet.ClosetError, match="Add at least one piece"):
        edit.add([])


def test_add_list_is_all_or_nothing(empty_closet):
    with pytest.raises(closet.ClosetError):
        edit.add([TEE, {"category": "tshirts"}])
    assert closet.garments() == {}


@pytest.mark.parametrize(
    "fields",
    [
        {"item": ""},
        {"category": "socks"},
        {"id": "Bad Id"},
        {"id": "../up"},
        {"warmth": 9},
        {"formality": "high"},
        {"draw": {"k": "shirt", "col": "#223355"}},
        {"draw": {"k": "tee", "col": "navy"}},
        {"draw": {"k": "tee", "col": "#223355", "pat": '"><script>'}},
        {"look": "slim"},
    ],
)
def test_add_rejects_invalid_fields(empty_closet, fields):
    with pytest.raises(closet.ClosetError):
        edit.add({**TEE, **fields})


def test_add_rejects_a_non_object(empty_closet):
    with pytest.raises(closet.ClosetError, match="Add `item`"):
        edit.add(["a tee"])


def test_change_sets_nested_fields(pieces):
    edit.change(pieces[0], {"look.cut": "boxy", "color": None, "warmth": 2})
    g = closet.garments()[pieces[0]]
    assert g["look"] == {"cut": "boxy"}
    assert "color" not in g
    assert g["warmth"] == 2


def test_change_category_moves_the_garment(pieces):
    edit.change(pieces[0], {"category": "underlayers", "draw": {"k": "tank", "col": "#ffffff"}})
    assert closet.garments()[pieces[0]]["category"] == "underlayers"
    assert closet.read("wardrobe")["tshirts"] == []


def test_change_category_of_a_wishlist_item(empty_closet):
    (gid,) = edit.add(TEE, wishlist=True)
    edit.change(gid, {"category": "polos", "draw.k": "polo"})
    assert closet.garments()[gid]["category"] == "polos"
    assert len(closet.read("wishlist")["items"]) == 1


@pytest.mark.parametrize("changes", [{"id": "x"}, {"photos": []}, {"warmth": 12}, {"color.deep": "x"}])
def test_change_rejects_invalid_values(pieces, changes):
    before = closet.path("wardrobe").read_bytes()
    with pytest.raises(closet.ClosetError):
        edit.change(pieces[0], changes)
    assert closet.path("wardrobe").read_bytes() == before


def test_retire_and_restore(pieces):
    tee = pieces[0]
    edit.save_outfit("Plain", pieces, {tee: "full"})
    edit.retire(tee, "worn out")
    g = closet.garments()[tee]
    assert (g["retired"], g["owned"], g["why"]) == (True, False, "worn out")
    assert closet.problems() == [], "saved outfits can contain a retired garment"
    assert tee not in closet.garments(retired=False)
    edit.restore(tee)
    assert closet.garments()[tee]["owned"]
    assert closet.read("retired")["items"] == []


def test_restore_returns_a_wishlist_item(empty_closet):
    (gid,) = edit.add(TEE, wishlist=True)
    edit.retire(gid)
    assert closet.read("wishlist")["items"] == []
    edit.restore(gid)
    assert closet.read("wishlist")["items"][0]["category"] == "tshirts"


def test_got_moves_a_wishlist_item(empty_closet):
    (gid,) = edit.add(TEE, wishlist=True)
    assert not closet.garments()[gid]["owned"]
    edit.got(gid)
    assert closet.garments()[gid]["owned"]
    assert "status" not in closet.garments()[gid]


def test_remove_deletes_references(pieces):
    tee, chino = pieces
    edit.save_outfit("Plain", [tee, chino], {tee: "full"})
    edit.save_outfit("Only the tee", [tee])
    closet.write("worn", {"photos": [{"file": "wardrobe.json", "ids": [tee, chino], "tucked": [tee]}]})
    edit.remove(tee)
    (outfit,) = closet.read("outfits")["outfits"]
    assert (outfit["name"], outfit["ids"], outfit["tucked"]) == ("Plain", [chino], {})
    assert closet.read("worn")["photos"][0]["ids"] == [chino]
    assert closet.problems() == []


def test_remove_ignores_files_outside_the_closet(pieces, tmp_path):
    (tmp_path / "other.jpg").touch()
    data = closet.read("wardrobe")
    data["tshirts"][0]["photos"] = [{"file": "../other.jpg", "kind": "mine"}]
    closet.write("wardrobe", data)
    edit.remove(pieces[0])
    assert (tmp_path / "other.jpg").exists()


def test_save_outfit_rejects_invalid_input(pieces):
    for name, ids, tucked in (
        ("X", ["none"], None),
        ("", pieces, None),
        ("X", [], None),
        ("X", pieces, {pieces[0]: "sideways"}),
        ("X", pieces[:1] * 2, None),
    ):
        with pytest.raises(closet.ClosetError):
            edit.save_outfit(name, ids, tucked)
    assert closet.read("outfits")["outfits"] == []


@pytest.mark.parametrize("name", ["", "  ", ".", ".."])
def test_save_outfit_rejects_unusable_name(pieces, name):
    with pytest.raises(closet.ClosetError, match="Give the outfit a name"):
        edit.save_outfit(name, list(pieces))


def test_save_outfit_replaces_the_same_name(pieces):
    edit.save_outfit(" Plain ", pieces)
    edit.save_outfit("Plain", pieces[:1])
    assert [(o["name"], o["ids"]) for o in closet.read("outfits")["outfits"]] == [("Plain", pieces[:1])]


def test_delete_outfit(pieces):
    edit.save_outfit("Plain", pieces)
    with pytest.raises(closet.ClosetError, match="Can't find outfit"):
        edit.delete_outfit("none")
    edit.delete_outfit("Plain")
    assert closet.read("outfits")["outfits"] == []


def test_save_day_rejects_invalid_input(pieces):
    for date, outfits in (
        ("tomorrow", {"A": pieces}),
        ("2026-12-25", {"A": ["none"]}),
        ("2026-12-25", {"A": {"tucked": {}}}),
        ("2026-12-25", {"A": "tee"}),
        ("2026-12-25", {}),
    ):
        with pytest.raises(closet.ClosetError):
            edit.save_day(date, outfits)
    assert closet.days() == []


def test_save_day_accepts_both_outfit_forms(pieces):
    edit.save_day("2026-12-25", {"Casual": pieces, "Warm": {"ids": pieces[:1], "tucked": {pieces[0]: "full"}}})
    assert [f.stem for f in closet.days()] == ["2026-12-25"]
    assert edit.activity(1)[0]["text"] == "Suggested 2 outfits for 2026-12-25: Casual, Warm."


def test_activity_skips_invalid_lines(empty_closet, monkeypatch):
    monkeypatch.setenv("LOOKBOOK_ACTOR", "claw")
    (gid,) = edit.add(TEE)
    edit.retire(gid)
    with (empty_closet / "activity.jsonl").open("a") as f:
        f.write("<<<<<<< broken\n" + json.dumps(["not", "an", "entry"]) + "\n")
    entries = edit.activity()
    assert [e["did"] for e in entries[:2]] == ["retired", "added"]
    assert (entries[0]["by"], entries[0]["ids"]) == ("claw", [gid])
    assert len(edit.activity(1)) == 1


def test_concurrent_adds(empty_closet):
    threads = [threading.Thread(target=edit.add, args=({**TEE, "id": f"tee-{n}"},)) for n in range(12)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(closet.garments()) == 12
    assert len(edit.activity()) == 13


def test_settings_are_logged_in_plain_words(pieces):
    edit.settings({"body": {"height_in": 70, "hair": {"style": "bob"}}})
    edit.settings({"city": {"name": "Oslo", "lat": 59.9, "lon": 10.7}})
    newest, previous = edit.activity(2)
    assert previous["text"] == "Changed the avatar: height, hair."
    assert newest["text"] == "Changed the city to Oslo."


def test_settings_merges_and_resets(empty_closet):
    edit.settings({"body": {"waist_in": 30, "hair": {"style": "bob"}}})
    edit.settings({"body": {"waist_in": None, "hair": {"color": "#111111"}}})
    assert closet.read("lookbook")["body"] == {"hair": {"style": "bob", "color": "#111111"}}
    with pytest.raises(closet.ClosetError, match="height_in must be"):
        edit.settings({"body": {"height_in": 10}})
