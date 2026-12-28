"""Tests for the outfit image cache and background rendering."""

import threading
import time

import pytest
from client import wait_until

from lookbook import closet, edit
from lookbook.flatlay import pieces
from lookbook.server import outfit_images
from lookbook.server.outfit_images import OutfitImage, OutfitImageCache, Rendered, load_outfit

IMAGE = Rendered(b"full", b"card")


def run_threads(target, args):
    threads = [threading.Thread(target=target, args=(arg,)) for arg in args]
    for thread in threads:
        thread.start()
    return threads


def join(threads):
    for thread in threads:
        thread.join(20)


@pytest.fixture
def rendered(monkeypatch):
    """Replace rendering with a fake that records garment ids and blocks until `release` is set."""

    class Rendered(list):
        release = threading.Event()

    calls = Rendered()
    calls.release = threading.Event()

    def render(outfit):
        calls.append([g["id"] for g in outfit.garments])
        assert calls.release.wait(10)
        return IMAGE

    monkeypatch.setattr(OutfitImage, "render", render)
    yield calls
    calls.release.set()


def test_rendering_doesnt_block_other_requests(client, rendered):
    ids = ["tee-navy", "shirt-white", "chino-sand", "skirt-gray", "dress-green"]
    urls = [f"/api/outfit/image?id={a}&id={b}" for a in ids for b in ids if a != b]
    threads = run_threads(client.get, urls)
    wait_until(lambda: len(rendered) == outfit_images.MAX_CONCURRENT)
    started = time.monotonic()
    assert client.get("/health").status == 200
    assert client.get("/api/state").status == 200
    assert client.post("/api/outfits", {"name": "x", "ids": ["tee-navy"]}).status == 200
    assert time.monotonic() - started < 2
    assert len(rendered) == outfit_images.MAX_CONCURRENT
    rendered.release.set()
    join(threads)
    assert len(rendered) == len(urls)


def test_concurrent_requests_share_a_render(small_closet, rendered):
    images, results = OutfitImageCache(), []
    outfit = load_outfit(["tee-navy"], {})
    threads = run_threads(lambda _: results.append(images.get(outfit)), range(3))
    wait_until(lambda: rendered)
    rendered.release.set()
    join(threads)
    assert results == [IMAGE] * 3
    assert images.get(outfit) == IMAGE
    assert len(rendered) == 1


def test_garment_change_renders_again(small_closet, rendered):
    rendered.release.set()
    images = OutfitImageCache()
    images.get(load_outfit(["tee-navy"], {}))
    edit.change("tee-navy", {"color": "blue"})
    images.get(load_outfit(["tee-navy"], {}))
    assert len(rendered) == 2


def test_cache_evicts_least_recently_used(small_closet, rendered, monkeypatch):
    monkeypatch.setattr(outfit_images, "MAX_CACHED", 2)
    rendered.release.set()
    images = OutfitImageCache()
    for gid in ("tee-navy", "chino-sand", "tee-navy", "skirt-gray", "tee-navy", "chino-sand"):
        images.get(load_outfit([gid], {}))
    assert rendered == [["tee-navy"], ["chino-sand"], ["skirt-gray"], ["chino-sand"]]


def test_failed_render_is_retried(small_closet, monkeypatch):
    images, outfit = OutfitImageCache(), load_outfit(["tee-navy"], {})
    monkeypatch.setattr(OutfitImage, "render", lambda _: 1 / 0)
    with pytest.raises(ZeroDivisionError):
        images.get(outfit)
    monkeypatch.setattr(OutfitImage, "render", lambda _: IMAGE)
    assert images.get(outfit) == IMAGE


def test_prerender(small_closet, rendered):
    edit.save_outfit("Saved", ["tee-navy", "skirt-gray"])
    edit.save_day("2026-12-25", {"Casual": ["tee-navy", "chino-sand"]})
    broken = {"name": "Broken", "ids": ["none"]}
    closet.write("outfits", {"outfits": [broken, *closet.read("outfits")["outfits"]]})
    rendered.release.set()
    images = OutfitImageCache(prerender=True)
    images.prerender("1")
    wait_until(lambda: images._worker is None)
    assert rendered == [["tee-navy", "chino-sand"], ["tee-navy", "skirt-gray"]]


def test_prerender_runs_once_per_version(small_closet, rendered):
    edit.save_outfit("One", ["tee-navy"])
    edit.save_outfit("Two", ["skirt-gray"])
    rendered.release.set()
    images = OutfitImageCache(prerender=True)
    images.prerender("1")
    wait_until(lambda: images._worker is None)
    images.prerender("1")
    assert images._worker is None
    edit.change("skirt-gray", {"color": "black"})
    images.prerender("2")
    wait_until(lambda: images._worker is None)
    assert rendered == [["tee-navy"], ["skirt-gray"], ["skirt-gray"]]


def test_prerender_waits_for_requests(small_closet, rendered):
    edit.save_outfit("Saved", ["tee-navy"])
    rendered.release.set()
    images = OutfitImageCache(prerender=True)
    images._no_requests.clear()
    images.prerender("1")
    time.sleep(0.05)
    assert rendered == []
    images._no_requests.set()
    wait_until(lambda: rendered == [["tee-navy"]])


def test_prerender_restarts_after_change(small_closet, rendered):
    edit.save_outfit("One", ["tee-navy"])
    edit.save_outfit("Two", ["chino-sand"])
    images = OutfitImageCache(prerender=True)
    images.prerender("1")
    wait_until(lambda: rendered)
    edit.delete_outfit("Two")
    edit.save_outfit("Three", ["skirt-gray"])
    images.prerender("2")
    rendered.release.set()
    wait_until(lambda: images._worker is None)
    assert rendered == [["tee-navy"], ["skirt-gray"]]


def test_prerender_with_broken_closet(small_closet):
    (small_closet / "outfits.json").write_text("{", encoding="utf-8")
    images = OutfitImageCache(prerender=True)
    images.prerender("1")
    wait_until(lambda: images._worker is None)


def test_concurrent_images_match_single_renders(client):
    pairs = [[a, b] for a in ("tee-navy", "shirt-white") for b in ("chino-sand", "skirt-gray")]
    images = {}

    def fetch(pair):
        images[tuple(pair)] = client.get(f"/api/outfit/image?id={pair[0]}&id={pair[1]}").body

    join(run_threads(fetch, pairs))
    pieces.load_cutout.cache_clear()
    pieces.render_drawing.cache_clear()
    for pair in pairs:
        assert images[tuple(pair)] == load_outfit(pair, {}, "WEBP").render().full, pair
