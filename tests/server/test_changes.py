import json

import pytest

from lookbook import body, closet, edit, figure
from lookbook.server.app import create_api

OUTFIT = {"name": "Walk", "ids": ["tee-navy", "chino-sand"], "tucked": {"tee-navy": "full"}}
INVALID_OUTFITS = [
    {**OUTFIT, "name": ""},
    {**OUTFIT, "name": ["x"]},
    {**OUTFIT, "ids": []},
    {**OUTFIT, "ids": ["none"]},
    {**OUTFIT, "ids": "tee-navy"},
    {**OUTFIT, "ids": [f"id-{n}" for n in range(41)]},
    {**OUTFIT, "tucked": {"tee-navy": "sideways"}},
    {"ids": ["tee-navy"]},
    [1],
    "not json",
    "",
]
INVALID_SETTINGS = [
    {"height_in": 20},
    {"height_in": "70"},
    {"height_in": True},
    {"build": "huge"},
    {"skin": '#fff"><script>'},
    {"hair": {"style": "mohawk"}},
    {"hair": "bob"},
    {"name": "x"},
    3,
    None,
]


def saved_body():
    return closet.read("lookbook").get("body")


def put_avatar(client, settings):
    return client.request("PUT", "/api/avatar", {"settings": settings})


def test_save_and_delete_outfit(client):
    response = client.post("/api/outfits", {**OUTFIT, "name": " Walk "})
    assert (response.status, response.json["outfits"]) == (200, [OUTFIT])
    assert (edit.activity(1)[0]["by"], edit.activity(1)[0]["did"]) == ("page", "outfit saved")
    assert client.request("DELETE", "/api/outfits/Walk").json["outfits"] == []
    assert (edit.activity(1)[0]["by"], edit.activity(1)[0]["did"]) == ("page", "outfit deleted")


@pytest.mark.parametrize(
    ("name", "encoded"), [("a/b", "a%2Fb"), ("50 % off?", "50%20%25%20off%3F"), ("Café #1", "Caf%C3%A9%20%231")]
)
def test_outfit_name_with_special_characters(client, name, encoded):
    assert client.post("/api/outfits", {**OUTFIT, "name": name}).json["outfits"][0]["name"] == name
    assert client.request("DELETE", f"/api/outfits/{encoded}").json["outfits"] == []


@pytest.mark.parametrize("outfit", INVALID_OUTFITS)
def test_rejects_invalid_outfit(client, outfit):
    response = client.post("/api/outfits", outfit)
    assert response.status == 400
    assert response.json["error"]
    assert closet.read("outfits")["outfits"] == []


def test_delete_unknown_outfit(client):
    response = client.request("DELETE", "/api/outfits/none")
    assert response.status == 400
    assert "none" in response.json["error"]


@pytest.mark.parametrize("content_type", ["text/plain", "application/x-www-form-urlencoded"])
def test_requires_json_content_type(client, content_type):
    assert client.post("/api/outfits", json.dumps(OUTFIT), Content_Type=content_type).status == 400
    assert closet.read("outfits")["outfits"] == []


@pytest.mark.parametrize("method", ["POST", "PUT", "DELETE", "PATCH"])
def test_other_paths_are_read_only(client, small_closet, method):
    before = {f.name: f.read_bytes() for f in small_closet.iterdir() if f.is_file()}
    for path in ("/api/state", "/api/version", "/wardrobe.json", "/cutouts/tee-navy.webp", "/api/add", "/closet"):
        response = client.request(method, path, {"id": "tee-navy", "name": "x"})
        assert response.status == 405, path
        assert response.json["error"], path
    assert {f.name: f.read_bytes() for f in small_closet.iterdir() if f.is_file()} == before


def test_state_includes_avatar(client):
    edit.settings({"body": {"height_in": 75, "build": "broad"}})
    avatar = client.get("/api/state").json["avatar"]
    choices = avatar["choices"]
    assert avatar["settings"] == {"height_in": 75, "build": "broad"}
    assert avatar["profile"] == body.profile()
    assert (choices["hair"], choices["skin"]) == (list(body.HAIR), body.SKIN)
    assert choices["ranges"]["height_in"] == [54, 84]
    default_chest = choices["around"]["broad"]["straight"]["chest_in"] * 75 / choices["frame_height_in"]
    assert round(default_chest, 1) == avatar["profile"]["chest_in"]


def test_save_avatar(client):
    settings = {"height_in": 70, "build": "slim", "chest_in": 35.5, "hair": {"style": "bob", "color": "#5d3f2b"}}
    data = put_avatar(client, settings).json
    assert saved_body() == data["avatar"]["settings"] == settings
    assert isinstance(saved_body()["height_in"], int)
    assert data["body"]["hair"] == "bob"
    assert (data["activity"][0]["by"], data["activity"][0]["did"]) == ("page", "body")


def test_save_avatar_replaces_old_settings(client):
    hair = {"style": "bob", "color": "#5d3f2b"}
    edit.settings({"body": {"height_in": 70, "chest_in": 35, "waist_in": 30, "hair": hair}})
    put_avatar(client, {"height_in": 70, "chest_in": None, "hair": {"style": "bun"}})
    assert saved_body() == {"height_in": 70, "hair": {"style": "bun", "color": body.DEFAULT["hair"]["color"]}}
    text = edit.activity(1)[0]["text"]
    assert text == "Changed the avatar: chest, waist, hair."


def test_save_unchanged_avatar_writes_nothing(client, small_closet):
    edit.settings({"body": {"height_in": 70}})
    before = {f.name: f.stat().st_mtime_ns for f in small_closet.iterdir()}
    assert put_avatar(client, {"height_in": 70}).status == 200
    assert {f.name: f.stat().st_mtime_ns for f in small_closet.iterdir()} == before


@pytest.mark.parametrize("settings", INVALID_SETTINGS)
def test_rejects_invalid_avatar(client, settings):
    for response in (put_avatar(client, settings), client.post("/api/avatar/preview", {"settings": settings})):
        assert response.status == 400
        assert "<script>" not in response.json["error"]
        assert "lookbook.json" not in response.json["error"]
    assert saved_body() is None


def test_preview_matches_saved_avatar(client):
    settings = {"height_in": 80, "build": "broad", "hair": {"style": "long"}}
    preview = client.post("/api/avatar/preview", {"settings": settings}).json
    assert saved_body() is None
    data = put_avatar(client, settings).json
    assert preview == {"frame": data["body"], "parts": {item["id"]: item["part"] for item in data["items"]}}


def test_preview_leaves_closet_scale_unchanged(client):
    before = figure.part(closet.garments()["chino-sand"])
    preview = client.post("/api/avatar/preview", {"settings": {"height_in": 80}}).json
    assert preview["parts"]["chino-sand"]["inseam"] == pytest.approx(before["inseam"] * 68 / 80, abs=0.001)
    assert figure.part(closet.garments()["chino-sand"]) == before


def test_preview_skips_invalid_garments(client):
    wardrobe = closet.read("wardrobe")
    wardrobe["capes"] = [{"id": "cape", "item": "cape"}]
    wardrobe["tshirts"][0]["name"] = "<b>"
    closet.write("wardrobe", wardrobe)
    parts = client.post("/api/avatar/preview", {"settings": {}}).json["parts"]
    assert "cape" not in parts
    assert parts["tee-navy"]["name"] == "b"


def test_openapi_describes_api():
    paths = create_api().openapi()["paths"]
    assert {(method, path) for path, methods in paths.items() for method in methods} == {
        ("get", "/health"),
        ("get", "/api/session"),
        ("post", "/api/login"),
        ("post", "/api/logout"),
        ("get", "/api/version"),
        ("get", "/api/state"),
        ("post", "/api/outfits"),
        ("delete", "/api/outfits/{name}"),
        ("post", "/api/avatar/preview"),
        ("put", "/api/avatar"),
    }
    for path, methods in paths.items():
        for operation in methods.values():
            error = operation["responses"]["default"]["content"]["application/json"]["schema"]["$ref"]
            assert error.endswith("/Error"), path
            assert "204" in operation["responses"] or operation["responses"]["200"]["content"], path
