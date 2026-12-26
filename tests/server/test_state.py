import json

import pytest
from client import SHIRT, TEE
from PIL import Image

from lookbook import closet, edit, figure
from lookbook.server.state import build_state
from lookbook.server.versioning import closet_version


def load_items():
    return {item.id: item for item in build_state(login_needed=False).items}


def load_stamps():
    return {gid: item.stamp for gid, item in load_items().items()}


def test_state_items(client):
    edit.add({**TEE, "id": "tee-wanted"}, wishlist=True)
    edit.retire("shirt-white", "worn out")
    response = client.get("/api/state")
    data = response.json
    items = {item["id"]: item for item in data["items"]}
    assert response.headers["Cache-Control"] == "no-store"
    assert set(items) == {"tee-navy", "shirt-white", "chino-sand", "skirt-gray", "dress-green", "tee-wanted"}
    assert data["wrong"] == []
    assert all(item["part"]["k"] for item in items.values())
    assert (items["shirt-white"]["retired"], items["shirt-white"]["owned"]) == (True, False)
    assert (items["tee-wanted"]["retired"], items["tee-wanted"]["owned"]) == (False, False)
    assert items["tee-navy"]["cutout"].startswith("/cutouts/tee-navy.webp?v=")
    assert items["chino-sand"]["cutout"] is None
    assert items["dress-green"]["rank"] == 1.5
    assert items["skirt-gray"]["rank"] is None


def test_state_days_and_activity(client):
    dressy = {"ids": ["shirt-white", "skirt-gray"], "tucked": {"shirt-white": "full"}}
    edit.save_day("2026-12-25", {"Casual": ["tee-navy", "chino-sand"], "Dressy": dressy})
    edit.retire("shirt-white", "worn out")
    data = client.get("/api/state").json
    days = [(day["date"], day["name"], day["tucked"]) for day in data["days"]]
    assert days == [("2026-12-25", "Casual", {}), ("2026-12-25", "Dressy", {"shirt-white": "full"})]
    assert data["activity"][0]["ids"] == ["shirt-white"]
    assert data["activity"][0]["text"].startswith("Retired")


def test_demo_closet_is_valid():
    data = build_state(login_needed=False)
    assert data.wrong == []
    assert len(data.items) == len(closet.garments())
    assert data.outfits
    assert data.days


def test_empty_closet(tmp_path):
    edit.create(tmp_path / "new")
    data = build_state(login_needed=True)
    assert (data.items, data.outfits, data.days, data.worn, data.login) == ([], [], [], [], True)


def test_version_changes_with_closet(small_closet):
    versions = [closet_version()]
    assert closet_version() == versions[0]
    for change in (
        lambda: edit.add({**TEE, "id": "tee-two"}),
        lambda: edit.save_outfit("One", ["tee-navy"], {}),
        lambda: edit.save_day("2026-12-25", {"Casual": ["tee-navy"]}),
        lambda: closet.put(small_closet / "cutouts" / "chino-sand.webp", b"x"),
        lambda: closet.write("marks", {"dot": '<circle r="2"/>'}),
        lambda: edit.settings({"body": {"build": "broad"}}),
    ):
        change()
        versions.append(closet_version())
    assert len(set(versions)) == len(versions)


def test_version_endpoint(client):
    assert client.get("/api/version").json == {"version": closet_version()}


def test_stamp_unchanged_by_outfit_or_skin(small_closet):
    before = load_stamps()
    edit.save_outfit("One", ["tee-navy"], {})
    edit.settings({"body": {"skin": "#5b3a29"}})
    assert load_stamps() == before


def test_stamp_changes_with_garment(small_closet):
    before = load_stamps()
    edit.change("tee-navy", {"color": "blue"})
    after = load_stamps()
    assert [gid for gid in after if before[gid] != after[gid]] == ["tee-navy"]


def test_stamp_changes_with_body_size(small_closet):
    before = load_stamps()
    edit.settings({"body": {"chest_in": 44}})
    after = load_stamps()
    assert all(before[gid] != after[gid] for gid in after)


def test_skips_invalid_entries(small_closet, capsys):
    wardrobe = closet.read("wardrobe")
    wardrobe["capes"] = [{"id": "cape", "item": "cape"}]
    closet.write("wardrobe", wardrobe)
    closet.put(small_closet / "days" / "2026-12-24.json", b"{not json")
    closet.put(small_closet / "days" / "2026-12-23.json", b'{"Casual": 3}')
    closet.put(small_closet / "days" / "2026-12-22.json", b"[1]")
    closet.write("outfits", {"outfits": [{"ids": ["tee-navy"]}, {"name": "Good", "ids": ["tee-navy"]}, 3]})
    closet.write("worn", {"photos": [{"ids": []}]})
    data = build_state(login_needed=False)
    assert (data.wrong, len(data.items), data.days, data.worn) == (["cape"], 5, [], [])
    assert [outfit.name for outfit in data.outfits] == ["Good"]
    assert "Skipped cape" in capsys.readouterr().err


@pytest.mark.parametrize("formality", ["warm", None, True])
def test_ignores_invalid_formality(small_closet, formality):
    wardrobe = closet.read("wardrobe")
    wardrobe["tshirts"][0]["formality"] = formality
    closet.write("wardrobe", wardrobe)
    assert load_items()["tee-navy"].formality is None


def test_broken_json_returns_error(client, small_closet):
    (small_closet / "outfits.json").write_text("{", encoding="utf-8")
    response = client.get("/api/state")
    assert response.status == 500
    assert "Fix the JSON in outfits.json" in response.json["error"]


def test_unexpected_error_is_generic(client, monkeypatch):
    monkeypatch.setattr(edit, "activity", None)
    response = client.get("/api/state")
    assert (response.status, response.headers["X-Content-Type-Options"]) == (500, "nosniff")
    assert "lookbook check" in response.json["error"]
    assert client.get("/health").status == 200


def test_strips_markup_from_parts(small_closet):
    bad = '#fff" onload="alert(1)"><script>alert(1)</script>'
    # edit.py rejects these values, so write them to the file directly.
    wardrobe = closet.read("wardrobe")
    draw = {**SHIRT["draw"], "btn": bad, "pat": "stripe", "c": [bad], "sw": bad}
    wardrobe["shirts"][0] |= {"name": bad, "brand": bad, "color": bad, "draw": draw}
    closet.write("wardrobe", wardrobe)
    part = load_items()["shirt-white"].part
    assert not set('<>"&') & set("".join(map(str, [part["name"], part["btn"], part["sw"], *part["c"]])))
    svg = figure.ask(f"piece({json.dumps(part)})")
    assert "<script" not in svg
    assert ' onload="' not in svg


def test_worn_photos_outside_closet_are_skipped(small_closet, tmp_path):
    (small_closet / "photos").mkdir(exist_ok=True)
    for path in (tmp_path / "me.jpg", small_closet / "photos" / "me.jpg"):
        Image.new("RGB", (4, 4)).save(path)
    photos = {"../me.jpg": [], "photos/me.jpg": ["tee-navy"], "photos/none.jpg": []}
    closet.write("worn", {"photos": [{"file": file, "ids": ids} for file, ids in photos.items()]})
    worn = [(photo.file.split("?")[0], photo.ids, photo.likely) for photo in build_state(login_needed=False).worn]
    assert worn == [("/photos/me.jpg", ["tee-navy"], [])]
