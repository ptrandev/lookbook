import pytest
from PIL import Image

from lookbook import WEB, closet, edit
from lookbook.server import files

OUTFIT_URL = "/api/outfit.png?id=tee-navy&id=chino-sand"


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
    assert response.headers["Cache-Control"] == "private, no-cache"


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
    assert (response.status, response.headers["Content-Type"]) == (200, "image/png")
    assert response.body.startswith(b"\x89PNG")
    assert "immutable" in response.headers["Cache-Control"]


def test_outfit_image_etag(client):
    etag = client.get(OUTFIT_URL).headers["ETag"]
    assert client.get(OUTFIT_URL, If_None_Match=etag).status == 304
    assert client.get("/api/outfit.png?id=tee-navy", If_None_Match=etag).status == 200
    edit.settings({"body": {"chest_in": 46}})
    assert client.get(OUTFIT_URL, If_None_Match=etag).status == 200


@pytest.mark.parametrize("query", ["", "id=none", "id=tee-navy&tucked=tee-navy:sideways", "id=tee-navy&" * 41])
def test_rejects_invalid_outfit_image(client, query):
    response = client.get(f"/api/outfit.png?{query}")
    assert response.status == 400
    assert response.json["error"]
