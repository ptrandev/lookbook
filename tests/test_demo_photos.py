"""The City Boy demo: valid data, and photos from the shops."""

import io
import json
from importlib.util import find_spec

import pytest
from PIL import Image, ImageDraw

from lookbook import closet, demo_photos, edit, photo


@pytest.fixture
def city_boy(tmp_path):
    return edit.create(tmp_path / "city-boy", demo="city-boy")


def png():
    """A photo with a transparent background, which needs no model."""
    im = Image.new("RGBA", (200, 300))
    ImageDraw.Draw(im).rectangle((40, 40, 160, 260), fill="navy")
    data = io.BytesIO()
    im.save(data, "PNG")
    return data.getvalue()


def test_city_boy_closet_is_valid(city_boy):
    assert closet.problems() == []
    assert not (city_boy / "photos.json").exists()
    sources = json.loads(demo_photos.SOURCES.read_text(encoding="utf-8"))
    assert set(sources) <= set(closet.garments())
    assert all(address.startswith("https://") for source in sources.values() for address in source.values())


def test_attaches_photos_and_logs_one_entry(city_boy, monkeypatch):
    monkeypatch.setattr(demo_photos.urllib.request, "urlopen", lambda *_, **__: io.BytesIO(png()))
    assert demo_photos.attach_all() == []
    assert len(list((city_boy / "cutouts").glob("*.webp"))) == 34
    assert [entry["text"] for entry in edit.activity(10)] == ["Added 34 photos from the shops."]


def test_unavailable_photos_stay_drawings(city_boy, monkeypatch):
    def answer(request, **_):
        if "Gloverall" in request.full_url or "MC3577" in request.full_url:
            raise OSError("404")
        return io.BytesIO(b"not a picture" if "filson" in request.full_url else png())

    monkeypatch.setattr(demo_photos.urllib.request, "urlopen", answer)
    missing = demo_photos.attach_all()
    assert missing == ["gloverall-monty-duffle-coat-camel", "filson-cotton-down-jacket-light-brown"]
    assert closet.problems() == []


def test_too_large_photo_is_unavailable(tmp_path, monkeypatch):
    monkeypatch.setattr(demo_photos, "MAX_BYTES", 10)
    monkeypatch.setattr(demo_photos.urllib.request, "urlopen", lambda *_, **__: io.BytesIO(png()))
    assert demo_photos.download("https://example.com/a.png", tmp_path / "a") is None


@pytest.mark.skipif(find_spec("rembg") is not None, reason="the photo dependencies are installed")
def test_needs_the_photo_dependencies(tmp_path, run):
    code, _, err = run("init", str(tmp_path / "new"), "--demo", "city-boy")
    assert (code, photo.MISSING in err, (tmp_path / "new").exists()) == (1, True, False)
