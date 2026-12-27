"""Tests for flatlay with other body heights, skirts, dresses, and garments without photos."""

import json
import os
from unittest import mock

import pytest
from PIL import Image, ImageChops, ImageDraw

from lookbook import closet, figure, flatlay
from lookbook.flatlay.front_tuck import BACK_BAND, edge_drop
from lookbook.flatlay.full_tuck import FRONT_BAND, slack_drop

K = 12  # cutout pixels per inch
PPI, NECK = flatlay.PPI, -flatlay.TOP * flatlay.PPI
MIDDLE = flatlay.WIDE * PPI // 2


def top(length, sleeve, color, waist=9.0, hem=9.0):
    """Return a cutout of a top or dress, 34 inches wide."""
    im = Image.new("RGBA", (34 * K, round((max(length, 25 if sleeve == "long" else 0)) * K)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    points = [(3.2, 0), (8.5, 1.4), (9.6, 9), (waist, 17), (hem, length)]
    d.polygon([((17 + s * x) * K, y * K) for s, side in ((1, points), (-1, points[::-1])) for x, y in side], fill=color)
    if sleeve != "sleeveless":
        arm = (
            [(7.5, 1), (11, 2.6), (15.8, 24.6), (13, 25), (9.4, 9)]
            if sleeve == "long"
            else [(7.5, 1), (11, 2.6), (13.4, 9.4), (9.8, 10.4)]
        )
        for s in (-1, 1):
            d.polygon([((17 + s * x) * K, y * K) for x, y in arm], fill=color)
    return im


def bottom(length, waist, hem, color, legs=False):
    im = Image.new("RGBA", (round(2 * max(waist, hem) * K), round(length * K)), (0, 0, 0, 0))
    d, m = ImageDraw.Draw(im), max(waist, hem)
    d.polygon([((m + x) * K, y * K) for x, y in ((-waist, 0), (waist, 0), (hem, length), (-hem, length))], fill=color)
    if legs:
        d.polygon([(m * K, 11 * K), ((m + 1.2) * K, length * K), ((m - 1.2) * K, length * K)], fill=(0, 0, 0, 0))
    return im


def piece(gid, category, color, look=None, measurements=None, **more):
    return category, {
        "id": gid,
        "item": gid,
        "color": "test",
        "look": look or {},
        "measurements": measurements or {},
        **more,
    }


CLOTHES = [
    (
        piece(
            "tee",
            "tshirts",
            "red",
            {"sleeve": "short", "neckline_collar": "crew", "tuck": "either"},
            {"body_length": 27},
        ),
        top(27, "short", "#c03030"),
    ),
    (
        piece(
            "shirt",
            "shirts",
            "blue",
            {"sleeve": "long", "neckline_collar": "point", "tuck": "either"},
            {"body_length": 30},
            easy_off=True,
        ),
        top(30, "long", "#4060c0"),
    ),
    (
        piece(
            "cardigan",
            "knitwear",
            "gray",
            {"sleeve": "long", "neckline_collar": "v"},
            {"body_length": 25},
            easy_off=True,
        ),
        top(25, "long", "#909090"),
    ),
    (
        piece(
            "sweater",
            "knitwear",
            "green",
            {"sleeve": "long", "neckline_collar": "crew", "tuck": "either"},
            {"body_length": 25},
        ),
        top(25, "long", "#308050"),
    ),
    (
        piece(
            "vest",
            "knitwear",
            "yellow",
            {"neckline_collar": "v"},
            {"body_length": 24},
            draw={"k": "vest", "col": "#d0c040"},
        ),
        top(24, "sleeveless", "#d0c040", 8, 8),
    ),
    (
        piece("dress", "dresses", "purple", {"sleeve": "sleeveless", "length": "midi"}),
        top(46, "sleeveless", "#8040a0", 7.5, 14),
    ),
    (
        piece("long-dress", "dresses", "orange", {"sleeve": "long"}, {"body_length": 50}),
        top(50, "long", "#d08020", 7.5, 13),
    ),
    (
        piece(
            "shirt-dress",
            "dresses",
            "teal",
            {"sleeve": "short", "neckline_collar": "point"},
            {"body_length": 40},
            easy_off=True,
        ),
        top(40, "short", "#209090", 8, 11),
    ),
    (
        piece("trousers", "trousers", "black", {}, {"front_rise": 11.5, "inseam": 30}),
        bottom(40.5, 7.5, 8, "#303030", True),
    ),
    (piece("skirt", "skirts", "pink", {"length": "midi"}, {"length": 30}), bottom(30, 7, 14, "#d070a0")),
    (piece("shoes", "footwear", "brown"), bottom(5, 5.5, 5.5, "#704020")),
]


def make(folder, photos=True, body=None, clothes=CLOTHES, **parts):
    """Create a closet. `photos` is True, or the ids that get a cutout."""
    folder.mkdir(exist_ok=True)
    wardrobe = {}
    for (category, g), im in clothes:
        if photos is True or g["id"] in (photos or ()):
            (folder / "cutouts").mkdir(exist_ok=True)
            im.save(folder / "cutouts" / f"{g['id']}.webp", lossless=True)
            g = {**g, "photos": [{"file": "x.jpg", "kind": "mine", "flatlay": True}]}
        wardrobe.setdefault(category, []).append(g)
    for name, data in {"wardrobe": wardrobe, "lookbook": {"body": body or {}}, **parts}.items():
        (folder / f"{name}.json").write_text(json.dumps(data))
    closet.use(folder)
    return folder


def outfit(*ids, tuck=None, **options):
    """Return the middle of an outfit's picture at the usual width, so that positions don't depend on the sleeves."""
    im = flatlay.spread(*flatlay.choose(ids, tuck, **options))
    side = (im.width - flatlay.WIDE * PPI) // 2
    return im.crop((side, 0, im.width - side, im.height))


@pytest.mark.parametrize("style", ["out", "front", "full"])
def test_wide_sleeves_fit_in_the_picture(tmp_path, style):
    wide = Image.new("RGBA", (44 * K, 26 * K), "navy")
    make(tmp_path, clothes=[(piece("smock", "shirts", "navy", measurements={"body_length": 26}), wide), *CLOTHES])
    im = flatlay.spread(*flatlay.choose(["smock", "trousers"], {"smock": style}))
    box = im.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox()
    assert im.width > 44 * PPI
    assert box[0] > 0
    assert im.width - box[2] == pytest.approx(box[0], abs=1)


def rows(im, x=MIDDLE):
    """Return the top and bottom opaque rows of one column, in inches below the neck point."""
    box = im.getchannel("A").point(lambda a: 255 if a > 200 else 0).crop((x, 0, x + 1, im.height)).getbbox()
    return (box[1] - NECK) / PPI, (box[3] - NECK) / PPI


def color(im, x, y):
    """Return the color at (x, y) inches from the neck point."""
    return im.getpixel((round(MIDDLE + x * PPI), round(NECK + y * PPI)))


def close(pixel, name):
    want = next(im for (_, g), im in CLOTHES if g["id"] == name)
    want = want.getpixel((want.width // 2, 5 * K))
    return pixel[3] > 200 and max(abs(a - b) for a, b in zip(pixel[:3], want[:3], strict=True)) < 30


@pytest.mark.parametrize("height", [58, 68, 77])
def test_measurements_scale_with_height(tmp_path, height):
    make(tmp_path / "c", body={"height_in": height})
    im, k = outfit("tee"), height / 68
    assert im.size == (561, 1295)
    assert rows(im)[1] * k == pytest.approx(27, abs=0.1)
    g = closet.garments()["trousers"]
    assert flatlay.waistband(g) == pytest.approx(max(flatlay.NATURAL, flatlay.CROTCH - 11.5 / k))
    assert flatlay.inches(g)[0] == pytest.approx(41.5 / k - 1)


def test_default_sizes_ignore_height(tmp_path):
    clothes = [
        (piece("plain", "tshirts", "red"), top(27, "short", "#c03030")),
        (piece("slacks", "trousers", "black"), bottom(40, 7, 7, "#303030")),
    ]
    make(tmp_path / "a", clothes=clothes)
    before = outfit("plain", "slacks").tobytes()
    make(tmp_path / "b", clothes=clothes, body={"height_in": 76})
    assert outfit("plain", "slacks").tobytes() == before


def test_cache_updates_for_body_and_cutout(tmp_path):
    folder = make(tmp_path / "c")
    first = rows(outfit("tee"))[1]
    (folder / "lookbook.json").write_text(json.dumps({"body": {"height_in": 60}}))
    assert rows(outfit("tee"))[1] > first + 2
    cutout = folder / "cutouts" / "tee.webp"
    top(27, "short", "#00ff00").save(cutout, lossless=True)
    os.utime(cutout, ns=(1, 1))
    assert color(outfit("tee"), 0, 10)[:3] == (0, 255, 0)


def test_wide_garment_stays_centered(tmp_path):
    make(tmp_path / "c", body={"height_in": 58})
    im = outfit("shirt")
    row = (
        im.getchannel("A")
        .point(lambda a: 255 if a > 200 else 0)
        .crop((0, round(NECK + 12 * PPI), im.width, round(NECK + 12 * PPI) + 1))
    )
    left, _, right, _ = row.getbbox()
    assert abs(left + right - im.width) < 4


def test_default_hem_lengths(tmp_path):
    make(tmp_path / "c")
    hems = []
    for length, hem in flatlay.HEMS.items():
        skirt = {"category": "skirts", "look": {"length": length, "rise": "high"}}
        assert flatlay.waistband(skirt) + flatlay.inches(skirt)[0] == pytest.approx(hem)
        assert flatlay.inches({"category": "dresses", "look": {"length": length}}) == (hem, "length")
        hems.append(hem)
    assert hems == sorted(hems)


def test_skirt_position(tmp_path):
    make(tmp_path / "c")
    start, end = rows(outfit("skirt"))
    assert start == pytest.approx(17.5, abs=0.1)
    assert end == pytest.approx(47.5, abs=0.1)


def test_top_with_skirt(tmp_path):
    make(tmp_path / "c")
    assert close(color(outfit("tee", "skirt", tuck={"tee": "full"}), 0, 20), "skirt")
    assert close(color(outfit("tee", "skirt"), 0, 20), "tee")


def test_dress_layer_order(tmp_path):
    make(tmp_path / "c")
    _, tops, tuck = flatlay.choose(["cardigan", "dress", "tee"], {"cardigan": "open"})
    assert [g["id"] for g in tops] == ["tee", "dress", "cardigan"]
    assert tuck == {"tee": "out", "dress": "out", "cardigan": "open"}
    im = outfit("tee", "dress")
    assert close(color(im, 0, 10), "dress")
    assert close(color(im, 11.5, 6), "tee")
    assert color(im, 8.6, 17)[3] < 200  # the sides of the tee


def test_wide_dress_under_cardigan(tmp_path):
    make(tmp_path / "c")
    im = outfit("dress", "cardigan")
    assert close(color(im, 0, 20), "cardigan")
    assert close(color(im, 11.5, 42), "dress")
    im = outfit("long-dress", "cardigan")
    assert close(color(im, 11.5, 47), "long-dress")


def test_dress_sleeves_hidden_by_sweater(tmp_path):
    make(tmp_path / "c", body={"height_in": 68})
    im = outfit("long-dress", "sweater")
    for y in range(3, 25):
        for x in range(-15, 16):
            assert not close(color(im, x, y), "long-dress"), (x, y)


def test_dress_styles(tmp_path):
    make(tmp_path / "c")
    assert flatlay.styles(closet.garments()["dress"]) == ["out"]
    assert flatlay.styles(closet.garments()["shirt-dress"]) == ["out", "open"]
    assert not flatlay.has_open_collar(closet.garments()["shirt-dress"])
    with pytest.raises(closet.ClosetError, match="Replace tuck style 'full'"):
        flatlay.choose(["dress"], {"dress": "full"})
    assert flatlay.choose(["tee", "dress", "sweater", "trousers"], {"sweater": "full"})[2] == {
        "tee": "out",
        "dress": "out",
        "sweater": "out",
    }
    assert flatlay.choose(["tee", "shirt-dress"], True)[2] == {"tee": "full", "shirt-dress": "out"}


def test_layer_hidden_by_dress(tmp_path):
    make(tmp_path / "c")
    _, tops, tuck = flatlay.choose(["shirt", "sweater"])
    assert flatlay.hidden(tops, [im for im, _ in flatlay.dressed(tops, tuck)]) == []  # the collar is visible
    clothes = [(piece("tank", "underlayers", "white"), top(24, "sleeveless", "#ffffff", 7.5, 7.5)), *CLOTHES]
    make(tmp_path / "d", clothes=clothes)
    _, tops, tuck = flatlay.choose(["tank", "dress"])
    assert [g["id"] for g in flatlay.hidden(tops, [im for im, _ in flatlay.dressed(tops, tuck)])] == ["tank"]


def test_always_worn_requires_ownership(tmp_path):
    glasses = {"item": "glasses", "category": "eyewear", "always_worn": True}
    make(
        tmp_path / "c",
        wishlist={"items": [{**glasses, "id": "wanted"}]},
        retired={"items": [{**glasses, "id": "old"}]},
        clothes=[*CLOTHES, (piece("mine", "eyewear", "steel", always_worn=True), bottom(2, 3, 3, "#888888"))],
    )
    assert [g["id"] for g in flatlay.choose(["tee"])[0]] == ["tee", "mine"]
    pieces = flatlay.choose(["tee", "old", "wanted"])[0]
    assert [flatlay.remark(g) for g in pieces] == ["", "retired", "not owned yet", ""]


def test_unknown_id_message(tmp_path):
    make(tmp_path / "c")
    with pytest.raises(closet.ClosetError, match=r"no-such-piece.*lookbook list"):
        flatlay.choose(["no-such-piece"])


def test_describe_missing_fields(tmp_path):
    make(tmp_path / "c")
    g = closet.garments()["tee"]
    assert flatlay.describe({**g, "color": None}) == "tee"
    assert flatlay.describe({**g, "brand": "Plain", "color": "red"}) == "Plain tee, red"
    assert flatlay.describe({**g, "owned": False}) == "Wishlist tee, test"
    assert figure.render(["tee", "skirt", "shoes"], "Lunch").width > 561


def test_sleeves_under_vest(tmp_path):
    make(tmp_path / "c")
    assert flatlay.sleeve(closet.garments()["vest"]) == "sleeveless"
    im = outfit("shirt", "vest")
    assert all(
        close(color(im, s * x, y), "shirt") for s in (-1, 1) for x, y in ((10, 4), (12, 11), (13, 17), (14.2, 23))
    )
    im = outfit("tee", "vest")
    assert close(color(im, 11.5, 6), "tee")
    assert close(color(im, 0, 12), "vest")
    assert color(im, 8.7, 20)[3] < 200


def test_long_sleeves_under_tee(tmp_path):
    make(tmp_path / "c")
    im = flatlay.spread(*flatlay.choose(["shirt", "tee"], {"tee": "out"}, as_listed=True))
    assert close(color(im, 0, 12), "tee")
    assert close(color(im, 14, 22), "shirt")
    assert color(im, 7, 0.5)[3] < 200  # shoulder of the shirt


def test_long_sleeves_under_dress(tmp_path):
    make(tmp_path / "c")
    im = outfit("sweater", "dress", as_listed=True)
    assert close(color(im, 13, 17), "sweater")
    assert close(color(im, 0, 17), "dress")
    assert color(im, 8.6, 17)[3] < 200


def test_drawn_sleeves_under_dress(tmp_path):
    make(tmp_path / "c", photos=False)
    alone, both = outfit("dress"), outfit("tee", "dress")
    assert color(alone, 8.5, 6)[3] < 200
    assert color(both, 8.5, 6)[3] > 200
    assert shares(alone, both) > 0.99


def test_drawn_dress_under_jacket(tmp_path):
    clothes = [
        (piece("wide", "dresses", "green", {"length": "midi", "shape": "full"}), None),
        (piece("jacket", "outerwear", "gray", measurements={"body_length": 27}), None),
    ]
    make(tmp_path / "c", clothes=clothes, photos=False)
    below = (0, round(NECK + 28 * PPI), flatlay.WIDE * PPI, round(NECK + 47 * PPI))
    alone, both = outfit("wide").crop(below), outfit("wide", "jacket").crop(below)
    assert shares(alone, both) > 0.99


def test_vest_has_sweater_styles(tmp_path):
    make(tmp_path / "c")
    pieces = closet.garments()
    assert flatlay.styles(pieces["vest"]) == flatlay.styles(pieces["sweater"])
    assert "ralph" not in flatlay.styles({**pieces["vest"], "easy_off": True})


@pytest.mark.parametrize("under", ["tee", "shirt"])
def test_ralph_cardigan_shows_lower_layer(tmp_path, under):
    make(tmp_path / "c", body={"height_in": 68})
    im = outfit(under, "cardigan", "trousers", tuck={"cardigan": "ralph"})
    for x, y in ((0, 2), (2, 2), (0, 10), (0, 14)):
        assert close(color(im, x, y), under), (x, y)
    assert close(color(im, 4, 10), "cardigan")
    assert close(color(im, 0, 17), "cardigan")
    assert color(im, 0, 21)[:3] == color(outfit("trousers"), 0, 21)[:3]


@pytest.mark.parametrize("style", ["open", "ralph"])
@pytest.mark.parametrize("under", [[], ["tee"]])
def test_open_v_neck_keeps_neck_label(tmp_path, style, under):
    cardigan = top(25, "long", "#909090")
    ImageDraw.Draw(cardigan).rectangle((16 * K, 1.4 * K, 18 * K, 2 * K), fill="#ff00ff")
    images = {"cardigan": cardigan}
    make(
        tmp_path / "c",
        body={"height_in": 68},
        clothes=[(entry, images.get(entry[1]["id"], im)) for entry, im in CLOTHES],
    )
    im = outfit(*under, "cardigan", "trousers", tuck={"cardigan": style})
    label = [x / 10 for x in range(-50, 51) if color(im, x / 10, 1.7)[1] < 60 and color(im, x / 10, 1.7)[2] > 200]
    if under:
        assert label == []
    else:
        assert min(label) > -1.2
        assert max(label) < 1.2


def test_ralph_cardigan_without_lower_layer(tmp_path):
    make(tmp_path / "c", body={"height_in": 68})
    closed, ralph = (outfit("cardigan", "trousers", tuck={"cardigan": style}) for style in ("full", "ralph"))
    assert color(ralph, 0, 1) == color(closed, 0, 1)  # back of the neck
    lining = color(ralph, 0, 10)
    assert lining[3] == 255
    assert sum(lining[:3]) < sum(color(closed, 0, 10)[:3])


@pytest.mark.parametrize("style", ["front", "half"])
def test_partly_tucked_cardigan_hides_shirt(tmp_path, style):
    shirt = top(30, "sleeveless", "#4060c0", 8, 8)
    d = ImageDraw.Draw(shirt)
    for s in (-1, 1):  # sleeves close to the body
        d.polygon([((17 + s * x) * K, y * K) for x, y in ((8, 2), (10.5, 3), (10.5, 29), (8.6, 29))], fill="#4060c0")
    images = {"shirt": shirt, "cardigan": top(25, "long", "#909090", 11, 11)}
    clothes = [(entry, images.get(entry[1]["id"], im)) for entry, im in CLOTHES]
    make(tmp_path / "c", body={"height_in": 68}, clothes=clothes)
    im = outfit("shirt", "cardigan", "trousers", tuck={"cardigan": style})
    assert close(color(im, -5, 18), "cardigan")
    for y in range(14, 32):
        for x in range(-15, 16):
            assert not close(color(im, x, y), "shirt"), (x, y)


def lowest(im, x):
    """Return the bottom opaque row of a top, in inches below the neck point."""
    column = im.getchannel("A").crop((im.width // 2 + round(x * PPI), 0, im.width // 2 + round(x * PPI) + 1, im.height))
    return column.point(lambda a: 255 if a > 128 else 0).getbbox()[3] / PPI


def worn(gid, style, waist=17):
    return flatlay.dressed([closet.garments()[gid]], {gid: style}, (6 * PPI, waist))[0][0]


@pytest.mark.parametrize("gid", ["tee", "shirt", "sweater", "cardigan"])
def test_front_tuck_edge(tmp_path, gid):
    make(tmp_path / "c", body={"height_in": 68})
    im = worn(gid, "front")
    for x in (-7, -4, -2, 0, 2, 4, 7):
        assert lowest(im, x) == pytest.approx(17 + BACK_BAND + edge_drop(x), abs=0.25), x
    assert edge_drop(0) < 0.2
    assert 2 < edge_drop(7) < 4


@pytest.mark.parametrize("gid", ["tee", "shirt", "sweater", "cardigan"])
def test_full_tuck_has_slack(tmp_path, gid):
    make(tmp_path / "c", body={"height_in": 68})
    im = worn(gid, "full")
    for x in (-5, -3, 0, 3, 5):
        assert lowest(im, x) == pytest.approx(17 + FRONT_BAND + slack_drop(x), abs=0.25), x
    assert slack_drop(0) < 0.2 < 0.6 < slack_drop(5) < edge_drop(5)


def reach(im, y):
    """Return how far a top reaches from the center line on the left and right, in inches."""
    box = im.crop((0, round(y * PPI), im.width, round(y * PPI) + 1)).getchannel("A").point(lambda a: 255 * (a > 128))
    left, _, right, _ = box.getbbox()
    return (im.width / 2 - left) / PPI, (right - im.width / 2) / PPI


@pytest.mark.parametrize("gid", ["shirt", "sweater", "cardigan"])
def test_rolled_sleeves_end_below_the_elbow(tmp_path, gid):
    make(tmp_path / "c", body={"height_in": 68})
    out, rolled = worn(gid, "out"), worn(gid, "out+sleeves")
    assert min(reach(out, 22)) > 13 > 10 > max(reach(rolled, 22))
    assert reach(rolled, 12) == pytest.approx(reach(out, 12), abs=0.1)
    assert lowest(rolled, 0) == pytest.approx(lowest(out, 0), abs=0.1)


def test_rolled_sleeve_that_was_folded_over_the_body(tmp_path):
    """The photo of the other sleeve replaces the folded one."""
    folded = top(25, "long", "#808080")
    ImageDraw.Draw(folded).rectangle((28 * K, 14 * K, 34 * K, 25 * K), fill=(0, 0, 0, 0))
    make(
        tmp_path / "c",
        body={"height_in": 68},
        clothes=[(entry, folded if entry[1]["id"] == "sweater" else im) for entry, im in CLOTHES],
    )
    left, right = reach(worn("sweater", "out+sleeves"), 15)
    assert left == pytest.approx(right, abs=0.2)


def test_rolled_sweater_hides_no_more_than_its_sleeves(tmp_path):
    make(tmp_path / "c", body={"height_in": 68})
    im = outfit("shirt", "sweater", "trousers", tuck={"shirt": "full", "sweater": "out+sleeves"})
    assert color(im, 14, 22)[3] < 128  # no shirt sleeve below the rolled one
    assert close(color(im, 0, 12), "sweater")


@pytest.mark.parametrize(
    ("buttoning", "open_at"), [("bottom1", (24.5,)), ("bottom2", (22, 24.5)), ("middle", (22, 24.5))]
)
def test_open_buttons_of_a_cardigan(tmp_path, buttoning, open_at):
    make(tmp_path / "c", body={"height_in": 68})
    im = outfit("tee", "cardigan", "trousers", tuck={"cardigan": f"out+{buttoning}"})
    assert close(color(im, 0, 15), "cardigan")
    for y in open_at:
        assert close(color(im, 0, y), "tee"), y
    assert close(color(im, 0, 11), "tee") == (buttoning == "middle")


def test_half_tuck_edge(tmp_path):
    make(tmp_path / "c", body={"height_in": 68})
    im = worn("shirt", "half")
    assert lowest(im, 5) == pytest.approx(17 + BACK_BAND + edge_drop(5), abs=0.25)
    assert lowest(im, -6) == pytest.approx(30, abs=0.25)


def test_front_tuck_keeps_sleeves(tmp_path):
    make(tmp_path / "c", body={"height_in": 68})
    out, front = worn("shirt", "out"), worn("shirt", "front")
    arm = (0, 0, round(out.width / 2 - 11 * PPI), out.height)
    assert front.crop(arm).tobytes() == out.crop(arm).tobytes()


def test_front_tuck_hides_ribbed_hem(tmp_path):
    sweater = top(21.5, "sleeveless", "#308050")
    ImageDraw.Draw(sweater).rectangle((0, 19 * K, sweater.width, sweater.height), fill="#ff00ff")
    sweater.putalpha(top(21.5, "sleeveless", "#308050").getchannel("A"))
    clothes = [(piece("short", "knitwear", "green", {"sleeve": "sleeveless"}, {"body_length": 21.5}), sweater)]
    make(tmp_path / "c", body={"height_in": 68}, clothes=clothes)
    im = worn("short", "front")
    assert lowest(im, 6) == pytest.approx(17 + BACK_BAND + edge_drop(6), abs=0.25)
    pixels = im.convert("RGBA").tobytes()
    assert not any(pixels[n + 3] > 128 and pixels[n] > pixels[n + 1] + 60 for n in range(0, len(pixels), 4))


@pytest.mark.parametrize(("outer", "style"), [("tee", "full"), ("tee", "half"), ("vest", "full"), ("vest", "front")])
def test_tucked_top_keeps_long_sleeves_below(tmp_path, outer, style):
    make(tmp_path / "c", body={"height_in": 68})
    _, tops, tuck = flatlay.choose(["shirt", outer, "trousers"], {outer: style}, as_listed=True)
    loose, tucked = (flatlay.dressed(tops, styles, (6 * PPI, 17))[0][0] for styles in ({**tuck, outer: "out"}, tuck))
    assert tucked.getchannel("A").getbbox()[3] == loose.getchannel("A").getbbox()[3]


def test_easy_off_default_for_shirts(tmp_path):
    clothes = [
        CLOTHES[0],
        (piece("unsaid", "shirts", "blue"), top(30, "long", "#4060c0")),
        (piece("popover", "shirts", "blue", easy_off=False), top(30, "long", "#4060c0")),
    ]
    make(tmp_path / "c", clothes=clothes)
    assert flatlay.choose(["tee", "unsaid"])[2]["unsaid"] == "open"
    assert flatlay.choose(["tee", "popover"])[2]["popover"] == "out"


def shares(a, b):
    """Return the share of opaque pixels in `a` that are also opaque in `b`."""
    a, b = (im.getchannel("A").point(lambda v: 255 if v > 200 else 0) for im in (a, b))
    return ImageChops.multiply(a, b).histogram()[255] / a.histogram()[255]


@pytest.mark.parametrize("height", [58, 68, 77])
def test_drawing_size(tmp_path, height):
    make(tmp_path / "c", photos=False, body={"height_in": height})
    k = height / 68
    assert rows(outfit("tee"))[1] == pytest.approx(27 / k, abs=0.7)
    start, end = rows(outfit("skirt"))
    g = closet.garments()["skirt"]
    assert start == pytest.approx(flatlay.waistband(g), abs=0.6)
    assert end == pytest.approx(flatlay.waistband(g) + 30 / k, abs=1.2)


def test_drawn_outfit_styles(tmp_path):
    draw = {"tee": ("tee", "#c03030"), "shirt": ("shirt", "#4060c0"), "trousers": ("chino", "#303030")}
    make(
        tmp_path / "c",
        photos=False,
        clothes=[
            ((c, {**g, "draw": dict(zip(("k", "col"), draw[g["id"]], strict=True))}), im)
            for (c, g), im in CLOTHES
            if g["id"] in draw
        ],
    )

    def red(im, x, y):
        r, _, b, a = color(im, x, y)
        return a > 200 and r > b + 40

    assert red(outfit("tee", "shirt", "trousers"), 0, 12)
    assert not red(outfit("tee", "shirt", "trousers", tuck={"shirt": "out"}), 0, 12)
    out, full = outfit("shirt", "trousers", tuck={"shirt": "out"}), outfit("shirt", "trousers", tuck={"shirt": "full"})
    assert color(out, 3, 24)[2] > 120 > color(full, 3, 24)[2]
    assert color(full, 9, 20)[2] > 120  # sleeve


def test_mixed_photos_and_drawings(tmp_path):
    make(tmp_path / "c", photos=["tee", "trousers", "cardigan"])
    im = outfit("tee", "shirt", "trousers")
    assert close(color(im, 0, 12), "tee")
    assert close(color(im, 3, 40), "trousers")
    im = outfit("shirt", "cardigan", "trousers", tuck={"shirt": "full", "cardigan": "out"})
    assert close(color(im, 6, 15), "cardigan")
    assert rows(im)[0] > -0.5  # no drawn collar above the photo


def test_invalid_draw_entry_uses_default(tmp_path):
    make(tmp_path / "c", photos=False)
    g = closet.garments()["tee"]
    plain = flatlay.picture({**g, "draw": None})
    with mock.patch.object(
        figure,
        "alone",
        side_effect=lambda g, *a, real=figure.alone: (
            real(g, *a) if not g.get("draw") else (_ for _ in ()).throw(ValueError("no"))
        ),
    ):
        assert flatlay.picture({**g, "draw": {"k": "tee", "col": "#123456"}}).tobytes() == plain.tobytes()


def test_cache_updates_for_marks(tmp_path):
    draw = {"k": "tee", "col": "#203040", "mark": "logo"}
    folder = make(
        tmp_path / "c",
        clothes=[(piece("tee", "tshirts", "navy", draw=draw), top(27, "short", "#203040"))],
        photos=False,
    )
    before = outfit("tee").tobytes()
    (folder / "marks.json").write_text(json.dumps({"logo": '<circle cx="180" cy="230" r="20" fill="#ffffff"/>'}))
    assert outfit("tee").tobytes() != before


def test_drawing_matches_figure_position():
    for gid, g in closet.garments().items():
        if g["category"] in ("trousers", "skirts", "dresses", "outerwear"):
            im = flatlay.spread(*flatlay.choose([gid], {gid: "out"} if g["category"] in flatlay.TOP_ORDER else None))
            alone, left, up = figure.alone(g, PPI)
            drawing = Image.new("RGBA", im.size, (0, 0, 0, 0))
            drawing.alpha_composite(alone, (MIDDLE + left, round(NECK) + up))
            assert shares(drawing, im) > 0.97, gid
