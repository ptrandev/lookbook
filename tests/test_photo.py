"""Tests for photos and cutouts, with a fake background model."""

import sys
import types

import pytest
from PIL import Image, ImageDraw
from samples import CHINO, TEE

from lookbook import closet, edit, photo

BLUE = (30, 50, 90)


def draw_garment(size=(400, 500), box=(80, 40, 320, 460), background=(255, 255, 255)):
    im = Image.new("RGB" if len(background) == 3 else "RGBA", size, background)
    ImageDraw.Draw(im).rectangle(box, fill=BLUE)
    return im


def draw_transparent(**options):
    return draw_garment(background=(0, 0, 0, 0), **options)


@pytest.fixture
def tee(empty_closet):
    return edit.add(TEE)[0]


@pytest.fixture
def model_calls(monkeypatch):
    """Replace rembg with a model that removes white. Returns the list of calls."""
    calls = []

    def remove(image, session, **options):
        calls.append((session, image.size, options))
        out = image.convert("RGBA")
        out.putalpha(image.convert("L").point(lambda v: 0 if v > 200 else 255))
        if options:  # u2net_cloth_seg returns three panels
            panels = Image.new("RGBA", (out.width, out.height * 3))
            panels.paste(out)
            return panels
        return out

    rembg = types.ModuleType("rembg")
    rembg.new_session, rembg.remove = str, remove
    monkeypatch.setitem(sys.modules, "rembg", rembg)
    return calls


def test_cut_transparent_photo():
    assert photo.cut(draw_transparent()).size == (241, 421)
    assert photo.cut(draw_transparent(), crop=[0, 0, 0.5, 1]).size == (120, 421)


def test_cut_adds_a_margin_for_the_model(model_calls):
    out = photo.cut(draw_garment())
    assert out.size == (241, 421)
    assert out.getpixel((100, 100)) == (*BLUE, 255)
    assert model_calls == [(photo.MODEL, (400 + 2 * 83, 500 + 2 * 83), {})]


def test_cut_from_a_person_shrinks_the_edge(model_calls):
    out = photo.cut(draw_garment(), model=photo.ON_MODEL)
    assert model_calls[0][2] == {"cloth_category": ["upper"]}
    assert 225 < out.width < 241


def test_cut_ink():
    im = Image.new("RGB", (300, 200), "white")
    ImageDraw.Draw(im).line((50, 100, 250, 100), fill="black", width=6)
    out = photo.cut(im, ink=True)
    assert abs(out.width - 201) < 4
    assert out.height < 12


def test_cut_empty_result(model_calls):
    with pytest.raises(closet.ClosetError, match="--ink"):
        photo.cut(Image.new("RGB", (100, 100), "white"))


def test_cut_limits_the_size():
    assert max(photo.cut(draw_transparent(size=(3000, 2000), box=(0, 0, 2900, 1000))).size) == photo.LONG_SIDE


def test_cut_without_rembg(monkeypatch):
    monkeypatch.setitem(sys.modules, "rembg", None)
    with pytest.raises(closet.ClosetError, match="lookbook doctor"):
        photo.cut(draw_garment())


def test_drop_specks_and_fill():
    im = draw_transparent()
    ImageDraw.Draw(im).rectangle((5, 5, 9, 9), fill=(0, 0, 0, 255))
    assert photo.drop_specks(im).getchannel("A").getbbox() == (80, 40, 321, 461)
    ImageDraw.Draw(im).rectangle((200, 200, 220, 220), fill=(0, 0, 0, 0))
    assert photo.fill(im, draw_garment()).getpixel((210, 210)) == (*BLUE, 255)


def test_attach_stores_photo_and_cutout(tee, tmp_path):
    draw_transparent().save(tmp_path / "tee.png")
    made = photo.attach(tee, tmp_path / "tee.png", "mine", note="front")
    assert made == {"photo": f"photos/{tee}.png", "cutout": f"cutouts/{tee}.webp", "size": [241, 421]}
    assert closet.garments()[tee]["photos"][0]["note"] == "front"
    assert closet.problems() == []


def test_attach_strips_exif(tee, empty_closet, tmp_path):
    exif = Image.Exif()
    exif[0x010F] = "Camera"
    exif.get_ifd(0x8825)[1] = "N"  # GPS
    draw_garment().save(tmp_path / "place.jpg", exif=exif)
    stored = photo.attach(tee, tmp_path / "place.jpg", "mine", cutout=False)["photo"]
    assert not Image.open(empty_closet / stored).getexif()


def test_remove_deletes_photos_and_cutout(tee, empty_closet, tmp_path):
    draw_transparent().save(tmp_path / "tee.png")
    photo.attach(tee, tmp_path / "tee.png", "mine")
    edit.remove(tee)
    assert not [*(empty_closet / "photos").iterdir(), *(empty_closet / "cutouts").iterdir()]


def test_recut_reuses_the_stored_options(tee, tmp_path, model_calls):
    draw_garment().save(tmp_path / "a.png")
    photo.attach(tee, tmp_path / "a.png", "mine", crop=[0, 0, 1, 0.5], model="other")
    assert closet.garments()[tee]["photos"][0]["cut"] == {"model": "other", "crop": [0, 0, 1, 0.5]}
    assert photo.attach(tee, recut=True)["size"] == [241, 210]
    assert model_calls[-1][0] == "other"
    assert photo.attach(tee, recut=True, crop=[0, 0, 1, 1])["size"] == [241, 421]
    assert closet.garments()[tee]["photos"][0]["cut"] == {"crop": [0, 0, 1, 1]}


def test_replace_deletes_the_old_photo(tee, empty_closet, tmp_path):
    draw_transparent().save(tmp_path / "a.png")
    photo.attach(tee, tmp_path / "a.png", "mine")
    photo.attach(tee, tmp_path / "a.png", "retail-exact", replace=True)
    (only,) = closet.garments()[tee]["photos"]
    assert (only["file"], only["kind"], only["flatlay"]) == (f"photos/{tee}-2.png", "retail-exact", True)
    assert [f.name for f in (empty_closet / "photos").iterdir()] == [f"{tee}-2.png"]


def test_latest_photo_becomes_the_cutout_source(tee, tmp_path):
    draw_transparent().save(tmp_path / "a.png")
    for _ in range(2):
        photo.attach(tee, tmp_path / "a.png", "mine")
    assert ["flatlay" in p for p in closet.garments()[tee]["photos"]] == [False, True]


def test_attach_errors(tee, tmp_path):
    bad = tmp_path / "bad.jpg"
    bad.write_text("no picture")
    for options, message in (
        ({"file": bad, "kind": "mine"}, "to a readable JPEG or PNG"),
        ({"file": bad}, "--kind"),
        ({"kind": "mine"}, "--kind"),
        ({"recut": True}, "before using --recut"),
        ({"kind": "worn"}, "Supply the file for the worn photo"),
        ({"kind": "worn", "others": ["none"]}, "unknown IDs in --with: none"),
    ):
        with pytest.raises(closet.ClosetError, match=message):
            photo.attach(tee, **options)


def test_attach_worn_photo(tee, empty_closet, tmp_path):
    (chino,) = edit.add(CHINO)
    draw_garment().save(tmp_path / "me.jpg")
    made = photo.attach(tee, tmp_path / "me.jpg", "worn", others=[chino])
    (entry,) = closet.read("worn")["photos"]
    assert (made["photo"], entry["ids"]) == (entry["file"], [tee, chino])
    assert (empty_closet / made["photo"]).is_file()
    assert closet.problems() == []
