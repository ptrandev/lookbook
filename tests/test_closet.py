"""Tests for finding, reading, writing, and checking a closet."""

import os
import shutil
import time

import pytest

from lookbook import closet


def shirt(gid="a-shirt", **fields):
    return {"id": gid, "item": "shirt", "draw": {"k": "shirt", "col": "#ffffff"}, **fields}


def test_demo_closet_is_valid():
    assert closet.problems() == []
    assert {g["category"] for g in closet.garments(wishlist=False, retired=False).values()} == set(closet.DRAWN)
    assert any(not g["owned"] and not g["retired"] for g in closet.garments().values())
    assert any(g["retired"] for g in closet.garments().values())


@pytest.fixture
def find(make_closet, tmp_path, monkeypatch):
    """Return a function that finds a closet, with one in each possible location."""
    for name in ("option", "variable", "near", "home/lookbook-closet"):
        make_closet(name)
    (tmp_path / "near" / "a" / "b").mkdir(parents=True)
    monkeypatch.setenv("HOME", str(tmp_path / "home"))

    def call(cwd, option=None, variable=None):
        monkeypatch.chdir(tmp_path / cwd)
        monkeypatch.delenv("LOOKBOOK_CLOSET", raising=False)
        if variable:
            monkeypatch.setenv("LOOKBOOK_CLOSET", str(tmp_path / variable))
        return closet.find(option and tmp_path / option).relative_to(tmp_path.resolve()).as_posix()

    return call


def test_find_precedence(find):
    assert find("near/a/b", "option", "variable") == "option"
    assert find("near/a/b", variable="variable") == "variable"
    assert find("near/a/b") == "near"
    assert find(".") == "home/lookbook-closet"


def test_find_does_not_fall_back_from_a_named_folder(find):
    with pytest.raises(closet.ClosetError, match=r"has no wardrobe\.json"):
        find("near/a/b", variable="nothing")


def test_find_without_a_closet_suggests_init(find, tmp_path):
    shutil.rmtree(tmp_path / "home" / "lookbook-closet")
    with pytest.raises(closet.ClosetError, match="lookbook init"):
        find(".")


def test_read_missing_files(make_closet):
    folder = make_closet()
    closet.read("outfits")["outfits"].append({})
    assert closet.read("outfits") == {"outfits": []}, "the default must not be shared"
    (folder / "wardrobe.json").unlink()
    with pytest.raises(closet.ClosetError, match="Restore the missing closet file"):
        closet.read("wardrobe")


def test_read_invalid_json_names_the_file(make_closet):
    (make_closet() / "outfits.json").write_text("{", encoding="utf-8")
    with pytest.raises(closet.ClosetError, match=r"Fix the JSON in outfits\.json"):
        closet.read("outfits")


def test_write_keeps_unicode_and_file_mode(make_closet):
    folder = make_closet()
    closet.write("outfits", {"outfits": [{"name": "Café"}]})
    closet.path("outfits").chmod(0o600)
    closet.write("outfits", {"outfits": [{"name": "Crêpe"}]})
    assert "Crêpe" in closet.path("outfits").read_text(encoding="utf-8")
    assert closet.path("outfits").stat().st_mode & 0o777 == 0o600
    assert sorted(f.name for f in folder.iterdir()) == ["outfits.json", "wardrobe.json"]


def test_failed_write_keeps_the_old_file(make_closet, monkeypatch):
    folder = make_closet(outfits={"outfits": []})
    before = closet.path("outfits").read_bytes()

    def disk_full(*_):
        raise OSError("disk full")

    monkeypatch.setattr("pathlib.Path.replace", disk_full)
    with pytest.raises(OSError, match="disk full"):
        closet.write("outfits", {"outfits": [{"name": "new"}]})
    assert closet.path("outfits").read_bytes() == before
    assert sorted(f.name for f in folder.iterdir()) == ["outfits.json", "wardrobe.json"]


def test_lock_blocks_a_second_writer(make_closet):
    file = make_closet() / ".lock"
    with closet.lock():
        with pytest.raises(closet.ClosetError, match="other closet update"), closet.lock(wait=0.1):
            pass
        assert file.exists(), "a failed attempt must not remove the lock"
    assert not file.exists()


def test_lock_ignores_a_stale_lock(make_closet):
    file = make_closet() / ".lock"
    file.touch()
    os.utime(file, (time.time() - 1000,) * 2)
    with closet.lock(wait=0.1):
        pass
    assert not file.exists()


def test_lock_is_released_after_an_error(make_closet):
    file = make_closet() / ".lock"
    with pytest.raises(KeyError), closet.lock():
        raise KeyError
    assert not file.exists()


def test_days_are_sorted_newest_first(make_closet):
    folder = make_closet() / "days"
    folder.mkdir()
    for name in ("2026-01-02.json", "2025-12-31.json", "2026-01-10.json", "notes.json"):
        (folder / name).write_text("{}", encoding="utf-8")
    assert [f.name for f in closet.days(2)] == ["2026-01-10.json", "2026-01-02.json"]


SAFE_SVG = '<g opacity=".5"><path d="M0 0h4" stroke="#fff" stroke-width="1"/><circle cx="1" cy="2" r="3"/></g>'
UNSAFE_SVG = (
    "<script>alert(1)</script>",
    '<path d="M0 0" onload="alert(1)"/>',
    '<image href="https://example.com/x.png"/>',
    '<a href="javascript:alert(1)"><path d="M0 0"/></a>',
    '<path d="M0 0" fill="url(https://example.com/x.svg#a)"/>',
    "<path d='M0 0' onclick='x()'/>",
    '<path d="M0 0"/><foreignObject><body/></foreignObject>',
    "<style>*{x:y}</style>",
    '<use href="#a"/>',
    '<path d="M0 0"',
    "<!-- x -->",
    "<![CDATA[<script/>]]>",
    "<svg:script/>",
    '<PATH d="M0" ONLOAD="x()"/>',
)


def test_safe_mark_allows_shapes():
    assert closet.safe_mark(SAFE_SVG)
    assert closet.marks() == closet.read("marks")


@pytest.mark.parametrize("svg", UNSAFE_SVG)
def test_safe_mark_rejects(svg):
    assert not closet.safe_mark(svg)


def test_unsafe_marks_are_dropped_and_reported(make_closet):
    make_closet(marks={"bad": UNSAFE_SVG[0], "number": 3, "good": SAFE_SVG})
    assert list(closet.marks()) == ["good"]
    assert [p.partition(":")[0] for p in closet.problems()] == ["marks.json, bad", "marks.json, number"]


def test_garments_status(make_closet):
    wishlist = [
        shirt("wanted", category="shirts", target={"color": "tan"}),
        shirt("dropped", category="shirts", status="dropped"),
    ]
    retired = [shirt("gone", category="shirts"), shirt("mine", category="shirts", item="old")]
    make_closet(
        wardrobe={"_note": "text", "shirts": [shirt("mine")]}, wishlist={"items": wishlist}, retired={"items": retired}
    )
    garments = closet.garments()
    assert {gid: (g["owned"], g["retired"]) for gid, g in garments.items()} == {
        "mine": (True, False),
        "wanted": (False, False),
        "gone": (False, True),
    }
    assert garments["wanted"]["color"] == "tan"
    assert garments["mine"]["item"] == "shirt", "the owned garment wins over a retired one with the same id"
    assert list(closet.garments(wishlist=False, retired=False)) == ["mine"]


@pytest.mark.parametrize("draw", [None, {}, {"k": "tee", "col": "#ffffff"}, {"k": "shirt"}, {"k": "shirt", "col": 5}])
def test_drawable_needs_a_kind_and_a_color(draw):
    assert not closet.drawable(shirt(category="shirts", draw=draw))
    assert closet.drawable(shirt(category="shirts"))
    assert closet.drawable({"id": "x", "item": "watch", "category": "watches", "draw": {"k": "watch"}})


@pytest.fixture
def check(make_closet):
    """Return a function that writes a closet and returns its problems as one string."""

    def call(**parts):
        make_closet(**parts)
        return " | ".join(closet.problems())

    return call


def test_problems_reports_ids_and_categories(check):
    found = check(
        wardrobe={"shirts": [shirt("Bad Id"), shirt("twice"), shirt("twice")], "capes": [shirt("cape")]},
    )
    assert "Bad Id: use only lowercase letters" in found
    assert "twice: give each piece a unique ID" in found
    assert "unknown category capes" in found
    assert "cape: category must be one of" in found


def test_problems_reports_a_missing_id_or_item(check):
    found = check(wardrobe={"shirts": [{"brand": "Demo"}, {"id": "bare"}]})
    assert "Add an ID for Demo" in found
    assert "bare: `item` is missing" in found


def test_problems_reports_an_undrawable_garment(check):
    assert "plain: `draw` needs a kind `k` (shirt)" in check(wardrobe={"shirts": [shirt("plain", draw={})]})


def test_problems_reports_photos_and_cutouts(check, make_closet):
    photo = {"file": "photos/no.jpg", "kind": "guess"}
    found = check(wardrobe={"shirts": [shirt("lost", photos=[photo])]})
    assert "unknown photo kind guess" in found
    assert "restore the missing photo photos/no.jpg" in found
    assert "cutout is missing" not in found
    (closet.home() / "cutouts").mkdir()
    for name in ("nobody", "lost"):
        closet.cutout(name).touch()
    found = " | ".join(closet.problems())
    assert "cutouts/nobody.webp: no piece has this ID" in found
    assert "lost: mark the cutout's source photo" in found
    make_closet("second", wardrobe={"shirts": [shirt("lost", photos=[{**photo, "kind": "mine", "flatlay": True}])]})
    assert "lost: its cutout is missing" in " | ".join(closet.problems())


def test_problems_reports_unknown_ids(check):
    worn = {"file": "photos/worn/none.jpg", "ids": ["no-such-id"], "tucked": ["other"]}
    found = check(outfits={"outfits": [{"name": "Work", "ids": ["gone"]}]}, worn={"photos": [worn]})
    assert 'outfit "Work": unknown id gone' in found
    assert "unknown id no-such-id" in found
    assert "add tucked ID other to `ids` or `likely`" in found
    assert "restore the missing photo photos/worn/none.jpg" in found
