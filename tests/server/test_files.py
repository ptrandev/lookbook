import gzip
import io

import brotli
import pytest
from PIL import Image, features

from lookbook import WEB, closet, edit
from lookbook.server import files

OUTFIT_URL = "/api/outfit/image?id=tee-navy&id=chino-sand"
AVIF = "image/avif,image/webp,*/*;q=0.8"


@pytest.fixture
def web(tmp_path, monkeypatch):
    """A fake build of the page. Each file contains its own name."""
    folder = tmp_path / "web"
    (folder / "assets").mkdir(parents=True)
    for name in ("index.html", "icon.svg", "assets/page.js", "assets/page.css", "notes.txt"):
        (folder / name).write_text(name, encoding="utf-8")
    monkeypatch.setattr(files, "WEB", folder)
    return folder


@pytest.mark.parametrize(
    ("name", "media_type"),
    [
        ("index.html", "text/html"),
        ("icon.svg", "image/svg+xml"),
        ("assets/page.js", "text/javascript"),
        ("assets/page.css", "text/css"),
    ],
)
def test_page_files_are_public(locked, web, name, media_type):
    response = locked.get(f"/{name}")
    assert (response.status, response.body.decode()) == (200, name)
    assert response.headers.get_content_type() == media_type
    policy = "private, max-age=31536000, immutable" if name.startswith("assets/") else "private, no-cache"
    assert (response.headers["Cache-Control"], response.headers["Vary"]) == (policy, "Accept-Encoding")


@pytest.mark.parametrize(
    ("accepted", "encoding", "decode"),
    [
        ("gzip, deflate, br, zstd", "br", brotli.decompress),
        ("gzip, deflate", "gzip", gzip.decompress),
        ("GZIP;q=0.5, br;q=0", "gzip", gzip.decompress),
        ("identity, *", None, bytes),
        ("", None, bytes),
    ],
)
def test_text_compression(locked, web, accepted, encoding, decode):
    text = b"const a = 1;\n" * 500
    (web / "assets" / "page.js").write_bytes(text)
    response = locked.get("/assets/page.js", Accept_Encoding=accepted)
    assert response.headers["Content-Encoding"] == encoding
    assert response.headers["Content-Length"] == str(len(response.body))
    assert decode(response.body) == text
    etag = response.headers["ETag"]
    assert etag.startswith("W/") == bool(encoding)
    assert locked.get("/assets/page.js", If_None_Match=etag, Accept_Encoding=accepted).status == 304


def test_compresses_state_but_not_small_or_image_responses(client):
    state = client.get("/api/state", Accept_Encoding="gzip")
    assert gzip.decompress(state.body) == client.get("/api/state").body
    for path in ("/health", "/cutouts/tee-navy.webp", OUTFIT_URL, "/api/nothing"):
        assert client.get(path, Accept_Encoding="gzip, br").headers["Content-Encoding"] is None, path


def test_page_file_etag(locked, web):
    etag = locked.get("/assets/page.js").headers["ETag"]
    for value in (etag, f"W/{etag}", f'"other", {etag}'):
        response = locked.get("/assets/page.js", If_None_Match=value)
        assert (response.status, response.body, response.headers["ETag"]) == (304, b"", etag)
    (web / "assets" / "page.js").write_text("changed", encoding="utf-8")
    assert locked.get("/assets/page.js", If_None_Match=etag).body == b"changed"


@pytest.mark.parametrize(
    "path",
    ["/", "/closet", "/wishlist", "/looks", "/activity", "/avatar", "/login", "/a/b/", "/closet?q=a.b"],
)
def test_views_return_index(locked, web, path):
    response = locked.get(path)
    assert (response.status, response.body) == (200, b"index.html")


@pytest.mark.parametrize(
    "path",
    [
        "/notes.txt",
        "/assets/none.js",
        "/../web/index.html",
        "/%2e%2e/serve.py",
        "/assets/..%2findex.html",
        "/__init__.py",
    ],
)
def test_unknown_page_file(locked, web, path):
    response = locked.get(path)
    assert (response.status, response.json) == (404, {"error": "Page or file not found. Check the address."})


def test_built_page_uses_external_scripts_and_styles():
    html = (WEB / "index.html").read_text(encoding="utf-8")
    for blocked in (" style=", "<style", "<script>", " onclick=", "http://", "https://"):
        assert blocked not in html, blocked


def test_closet_image_cache_headers(client):
    url = next(item["cutout"] for item in client.get("/api/state").json["items"] if item["cutout"])
    response = client.get(url)
    assert (response.status, response.headers["Content-Type"]) == (200, "image/webp")
    assert response.headers["Cache-Control"] == "private, max-age=31536000, immutable"
    assert client.get("/cutouts/tee-navy.webp").headers["Cache-Control"] == "private, no-cache"


def test_closet_image_etag(client):
    etag = client.get("/cutouts/tee-navy.webp").headers["ETag"]
    assert client.get("/cutouts/tee-navy.webp", If_None_Match=etag).status == 304
    Image.new("RGBA", (10, 10)).save(closet.cutout("tee-navy"))
    assert client.get("/cutouts/tee-navy.webp", If_None_Match=etag).status == 200


@pytest.fixture
def secret(small_closet, tmp_path):
    """An image outside the closet, with symlinks to it from inside."""
    path = tmp_path / "secret.png"
    Image.new("RGB", (4, 4)).save(path)
    (small_closet / "photos").mkdir(exist_ok=True)
    (small_closet / "photos" / "link.png").symlink_to(path)
    (small_closet / "photos" / "folder").symlink_to(tmp_path)
    (small_closet / "photos" / "notes.txt").write_text("private")
    Image.new("RGB", (4, 4)).save(small_closet / "photos" / "ok.JPG", "JPEG")
    return path


@pytest.mark.parametrize(
    "path",
    [
        "/photos/link.png",
        "/photos/folder/secret.png",
        "/photos/../../secret.png",
        "/photos/%2e%2e/%2e%2e/secret.png",
        "/photos/..%2f..%2fsecret.png",
        "/photos/%252e%252e/secret.png",
        "/photos/..%5c..%5csecret.png",
        "/photos/{secret}",
        "/photos/notes.txt",
        "/wardrobe.json",
        "/photos/../wardrobe.json",
        "//wardrobe.json",
        "/photos/%00.png",
        "/photos/%ff.png",
        "/photos",
        "/photos/",
        "/cutouts/",
        "/photos/" + "a" * 5000 + ".png",
    ],
)
def test_closet_image_path_traversal(client, small_closet, secret, path):
    response = client.get(path.replace("{secret}", str(secret)))
    assert response.status == 404
    assert str(small_closet) not in response.json["error"]


def test_closet_image_uppercase_extension(client, secret):
    assert client.get("/photos/ok.JPG").status == 200


@pytest.mark.parametrize("path", ["/", "/cutouts/tee-navy.webp", "/api/state", "/health", OUTFIT_URL])
def test_head_request(client, path):
    full, head = client.get(path), client.request("HEAD", path)
    assert (head.status, head.body) == (200, b"")
    assert head.headers["Content-Length"] == str(len(full.body))
    assert head.headers["Content-Type"] == full.headers["Content-Type"]


def test_outfit_image(client):
    response = client.get(f"{OUTFIT_URL}&v=1")
    assert (response.status, response.headers["Content-Type"]) == (200, "image/webp")
    assert "immutable" in response.headers["Cache-Control"]
    assert response.headers["Vary"] == "Accept"
    full = Image.open(io.BytesIO(response.body))
    card = Image.open(io.BytesIO(client.get(f"{OUTFIT_URL}&w=200").body))
    assert (full.format, card.format, card.width) == ("WEBP", "WEBP", 320)
    assert card.height == round(full.height * 320 / full.width)
    assert client.get(f"{OUTFIT_URL}&w=321").body == response.body


def test_outfit_image_from_older_page(client):
    assert client.get(OUTFIT_URL.replace("/image", ".png")).body == client.get(OUTFIT_URL).body


@pytest.mark.skipif(not features.check("avif"), reason="this Pillow has no AVIF")
def test_avif_for_browsers_that_accept_it(client, large_cutout):
    for path in (OUTFIT_URL, f"{OUTFIT_URL}&w=100", f"{large_cutout}?w=100"):
        webp, avif = client.get(path), client.get(path, Accept=AVIF)
        assert (webp.headers["Content-Type"], avif.headers["Content-Type"]) == ("image/webp", "image/avif")
        assert Image.open(io.BytesIO(avif.body)).mode == "RGBA"
        assert webp.headers["ETag"] != avif.headers["ETag"]
        assert client.get(path, Accept=AVIF, If_None_Match=avif.headers["ETag"]).status == 304


@pytest.fixture
def large_cutout(small_closet):
    Image.new("RGBA", (600, 900), (200, 30, 30, 120)).save(closet.cutout("tee-navy"))
    return "/cutouts/tee-navy.webp"


@pytest.mark.parametrize(("asked", "width"), [(1, 160), (160, 160), (161, 320), (480, 480), (640, 600), (2000, 600)])
def test_cutout_sizes(client, large_cutout, asked, width):
    response = client.get(f"{large_cutout}?v=1&w={asked}")
    image = Image.open(io.BytesIO(response.body))
    assert (image.size, image.mode) == ((width, width * 3 // 2), "RGBA")
    assert "immutable" in response.headers["Cache-Control"]
    assert len(response.body) <= closet.cutout("tee-navy").stat().st_size


def test_cutout_change_makes_new_size(client, large_cutout):
    old = client.get(f"{large_cutout}?w=160")
    Image.new("RGBA", (800, 800), "blue").save(closet.cutout("tee-navy"))
    new = client.get(f"{large_cutout}?w=160", If_None_Match=old.headers["ETag"])
    assert (new.status, Image.open(io.BytesIO(new.body)).size) == (200, (160, 160))


@pytest.mark.parametrize(("size", "small"), [((900, 1200), (320, 427)), ((1200, 900), (569, 427))])
def test_worn_photo_sizes_fill_the_crop(client, small_closet, size, small):
    (small_closet / "photos" / "worn").mkdir(parents=True)
    Image.new("RGB", size).save(small_closet / "photos" / "worn" / "me.jpg")
    image = Image.open(io.BytesIO(client.get("/photos/worn/me.jpg?w=300").body))
    assert (image.size, image.mode) == (small, "RGB")


def test_sizes_of_rotated_and_broken_photos(client, small_closet):
    folder = small_closet / "photos"
    folder.mkdir(exist_ok=True)
    exif = Image.Exif()
    exif[0x0112] = 6  # turn 90 degrees to show it upright
    Image.new("RGB", (1200, 900)).save(folder / "turned.jpg", exif=exif)
    assert Image.open(io.BytesIO(client.get("/photos/turned.jpg?w=160").body)).size == (160, 213)
    (folder / "broken.jpg").write_bytes(b"not an image")
    response = client.get("/photos/broken.jpg?w=160")
    assert (response.status, response.body) == (200, b"not an image")


@pytest.mark.parametrize("width", ["0", "-5", "x"])
def test_rejects_invalid_width(client, width):
    assert client.get(f"/cutouts/tee-navy.webp?w={width}").status == 400
    assert client.get(f"{OUTFIT_URL}&w={width}").status == 400


def test_outfit_image_etag(client):
    etag = client.get(OUTFIT_URL).headers["ETag"]
    assert client.get(OUTFIT_URL, If_None_Match=etag).status == 304
    assert client.get("/api/outfit/image?id=tee-navy", If_None_Match=etag).status == 200
    edit.settings({"body": {"chest_in": 46}})
    assert client.get(OUTFIT_URL, If_None_Match=etag).status == 200


@pytest.mark.parametrize("query", ["", "id=none", "id=tee-navy&tucked=tee-navy:sideways", "id=tee-navy&" * 41])
def test_rejects_invalid_outfit_image(client, query):
    response = client.get(f"/api/outfit/image?{query}")
    assert response.status == 400
    assert response.json["error"]
