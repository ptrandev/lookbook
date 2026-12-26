"""Tests for draw.js: body shapes, hair, skirts, dresses, marks, and invalid input."""

import hashlib
import itertools
import json
import re

import pytest

from lookbook import body, closet, figure, flatlay

# The body that the shapes in draw.js are written for.
REFERENCE = {
    "height_in": 68,
    "build": "slim",
    "chest_in": 34,
    "waist_in": 26,
    "hips_in": 34.5,
    "skin": "#f4d3b5",
    "hair": {"style": "tousled", "color": "#1c191b"},
}
TEE = {"id": "tee", "slot": "top", "k": "tee", "col": "#f3f1ec", "len": 27, "e": 6, "neck": "crew", "layer": "T-shirt"}
SHIRT = {
    **{"id": "shirt", "slot": "top", "k": "shirt", "col": "#bcd0e8", "pat": "oxford", "len": 29, "e": 6},
    **{"neck": "button-down", "hem": "curved", "long": True, "layer": "Shirt"},
}
SWEATER = {**TEE, "id": "sweater", "k": "sweater", "col": "#8a3b3b", "e": 8, "long": True, "layer": "Sweater"}
JACKET = {**TEE, "id": "jacket", "k": "jacket", "col": "#4a5a72", "e": 12, "long": True, "layer": "Jacket"}
CHINO = {"id": "chino", "slot": "bottom", "k": "chino", "col": "#b7a37e", "waist": 17.5, "rise": 11.5, "inseam": 29.5}
SKIRT = {"id": "skirt", "slot": "bottom", "k": "skirt", "col": "#59664f", "waist": 17.5, "len": 29.5}
DRESS = {"id": "dress", "slot": "top", "k": "dress", "col": "#7d3b45", "len": 47, "e": 6, "layer": "Dress"}
BELT = {"id": "belt", "slot": "belt", "k": "belt", "col": "#4a2f1e"}
CAP = {"id": "cap", "slot": "hat", "k": "cap", "col": "#2f4a6b"}
BEANIE = {**CAP, "id": "beanie", "k": "beanie", "col": "#a5453a"}
GLASSES = {"id": "glasses", "slot": "eyewear", "k": "glasses"}
# Fingerprints of the first version of draw.js, which knew only the reference body.
# `half` is newer: it no longer shows skin beside the waistband.
STORED = {
    "tee": ([TEE, CHINO], {}, "0cf0763dea16cbfd"),
    "full": ([SHIRT, CHINO, BELT], {"shirt": "full"}, "953511f320cd9936"),
    "ralph": ([SHIRT, CHINO], {"shirt": "ralph"}, "a061905925f270b8"),
    "half": ([SWEATER, CHINO], {"sweater": "half"}, "805c422a60f7c89a"),
    "layers": ([SHIRT, SWEATER, JACKET, CHINO, CAP], {"jacket": "open"}, "718b7e77bc2c7a9c"),
    "beanie": ([SWEATER, CHINO, BEANIE], {"sweater": "roll"}, "7390c9baaf56a119"),
}


@pytest.fixture
def person(tmp_path):
    """Return a function that sets the owner's body in an empty closet."""
    closet.use(tmp_path)
    closet.write("wardrobe", {})

    def dress(**settings):
        closet.write("lookbook", {"body": settings})

    dress()
    return dress


def draw(items, tucks=None):
    return figure.ask(f"looks({json.dumps(items)}, {json.dumps(tucks or {})}, false)")[0]["svg"]


def fingerprint(svg):
    """Hash the shapes and colors of an SVG, without generated ids."""
    svg = re.sub(r"<(linearGradient|pattern).*?</\1>", "", svg)
    found = re.findall(r' (?:d|cx|cy|r|fill|stroke|opacity)="(?!url)[^"]*"', svg)
    return hashlib.sha256("".join(found).encode()).hexdigest()[:16]


def width(items, height, tucks=None):
    """Return the painted width in inches, `height` inches below the neck point."""
    im = figure.picture(draw(items, tucks), 762)
    y = round(142 + 10 * height)
    box = im.crop((0, y, im.width, y + 1)).getchannel("A").point(lambda a: 255 * (a > 128)).getbbox()
    return (box[2] - box[0]) / 10


@pytest.mark.parametrize("name", STORED)
def test_reference_body_matches_stored_drawing(person, name):
    person(**REFERENCE)
    items, tucks, stored = STORED[name]
    assert fingerprint(draw([*items, GLASSES], tucks)) == stored


def test_engine_defaults_match_body_defaults(person):
    before = figure.engine().eval(f"Draw.body(); JSON.stringify(Draw.looks({json.dumps([TEE])}))")
    figure._sent = None
    assert fingerprint(json.loads(before)[0]["svg"]) == fingerprint(draw([TEE]))


def test_clothes_widen_with_build(person):
    widths = []
    for build in body.BUILDS:
        person(build=build)
        widths.append(width([TEE, CHINO], 30))
    assert widths == sorted(widths)
    assert widths[-1] > widths[0] + 1.5


def test_picture_scale_is_constant(person):
    heights = set()
    for build, tall in itertools.product(body.BUILDS, (60, 68, 76)):
        person(build=build, height_in=tall)
        im = figure.picture(draw([TEE, CHINO]), 762)
        box = im.getbbox()
        assert abs(box[0] + box[2] - im.width) <= 12  # one hand is in a pocket
        heights.add(box[3] - box[1])
    assert len(heights) == 1


def test_face_is_not_warped(person):
    def face():
        return re.search(r"M151 74\.?0?C.*?Z", draw([TEE]))[0]

    person(build="slim")
    slim = face()
    person(build="full")
    assert face() == slim


def test_measurements_scale_with_height(person):
    g = {
        "id": "t",
        "item": "tee",
        "category": "tshirts",
        "draw": {"k": "tee", "col": "#ffffff"},
        "measurements": {"body_length": 28, "chest_flat": 21},
    }
    person(height_in=68)
    usual = figure.part(g)
    person(height_in=76)
    tall = figure.part(g)
    assert tall["len"] < usual["len"]
    assert tall["e"] < usual["e"]


def test_room_uses_chest_measurement(person):
    g = {"id": "t", "item": "tee", "category": "tshirts", "measurements": {"chest_flat": 21}}
    person(chest_in=34)
    assert figure.room(g) == 11
    person(chest_in=42)
    assert figure.room(g) == 0


def test_running_engine_gets_new_body_and_marks(person):
    piece = {**TEE, "mark": "sun"}
    person(skin="#5b3a29")
    assert "#5b3a29" in draw([piece])
    person(skin="#c08a5e")
    closet.write("marks", {"sun": '<circle cx="220" cy="220" r="5" fill="#fedcba"/>'})
    svg = draw([piece])
    assert "#c08a5e" in svg
    assert "#5b3a29" not in svg
    assert "#fedcba" in svg


def test_closet_marks_on_front_sleeve_and_print(person):
    closet.write(
        "marks", {k: f'<circle cx="8" cy="8" r="3" fill="{c}"/>' for k, c in (("a", "#abcdef"), ("b", "#fedcba"))}
    )
    svg = draw([{**SWEATER, "mark": ["a", "small", "gone"], "arm": "b", "pat": "a", "tile": [16, 16]}])
    assert svg.count("#abcdef") > 1
    assert "#fedcba" in svg
    assert 'width="16" height="16"' in svg


def test_hair_styles_differ_with_and_without_hat(person):
    for hats, distinct in (([], 8), ([CAP], 6), ([BEANIE], 6)):
        drawn = set()
        for style in body.HAIR:
            person(hair={"style": style, "color": "#5d3f2b"})
            drawn.add(fingerprint(draw([TEE, CHINO, *hats])))
        assert len(drawn) >= distinct


def test_face_colors_follow_skin(person):
    person(skin="#5b3a29")
    svg = draw([TEE])
    assert "#d9a985" not in svg
    assert "#b5614f" not in svg


@pytest.mark.parametrize("shape", figure.SKIRT_SHAPES)
def test_skirt_shapes_and_lengths(person, shape):
    for length in (17, 23, 29.5, 38):
        svg = draw([TEE, {**SKIRT, "shape": shape, "len": length}], {"tee": "full"})
        assert not re.search("NaN|undefined|e6e6e6", svg)
    assert width([TEE, {**SKIRT, "shape": "full"}], 44) > width([TEE, {**SKIRT, "shape": "pencil"}], 44) + 5


@pytest.mark.parametrize("shape", figure.DRESS_SHAPES)
@pytest.mark.parametrize("neck", ["crew", "v", "mock", "scoop", "point", "camp"])
def test_dress_necklines_and_layers(person, shape, neck):
    for sleeve in ({"sleeveless": True}, {"long": True}, {}):
        dress = {**DRESS, "shape": shape, "neck": neck, **sleeve}
        for items in ([dress], [TEE, dress, BELT], [dress, JACKET]):
            assert not re.search("NaN|undefined|e6e6e6", draw(items))


def test_jacket_narrows_skirt(person):
    skirt = {**SKIRT, "shape": "full"}
    alone, under = (width([{**TEE, "len": 20}, skirt, *more], 24) for more in ([], [{**JACKET, "len": 30}]))
    assert under <= alone + 4
    svg = draw([DRESS, JACKET])
    assert svg.index(DRESS["col"]) < svg.index(JACKET["col"])


def test_belt_is_drawn_over_dress(person):
    svg = draw([DRESS, BELT])
    assert svg.index(DRESS["col"]) < svg.index(BELT["col"])


def test_tuck_styles_over_skirt(person):
    drawn = {fingerprint(draw([SHIRT, SKIRT], {"shirt": s})) for s in flatlay.STYLES if s != "mid"}
    assert len(drawn) == 7


def test_curved_body_gets_tank_under_open_shirt(person):
    person(shape="curved")
    assert "#e6e6e6" in draw([SHIRT, CHINO], {"shirt": "open"})
    assert "#e6e6e6" not in draw([SHIRT, CHINO], {"shirt": "full"})


def test_glasses_need_an_eyewear_item(person):
    assert "#7d868f" in draw([TEE, GLASSES])
    assert "#7d868f" not in draw([TEE])


MARKUP = '"><script>'
TEXT_KEYS = (
    "collar lining sleeveCol zip stripes trim btn rib ribBand bq placket stitch lace sole tab toe brim metal dial "
    "hands second strap sock width_mm arm name id sleevePat pocket hood H foot fringe"
)
BAD = {
    **dict.fromkeys(TEXT_KEYS.split(), MARKUP),
    **dict.fromkeys(("k", "shape", "neck", "cut", "pat", "mark"), "constructor"),
    **dict.fromkeys(("thick", "ribW", "ribH", "v", "n", "e", "c", "tile"), "x"),
    **{"col": 'red"/><script>', "sw": "1/><b", "sg": {}, "quilt": 0.0001, "nb": 1e9, "len": "long", "inseam": []},
    **{"rise": None, "waist": "17", "opening": "wide", "welt": 3, "sil": {"hip": "x"}},
}
KINDS = [
    (slot, k)
    for category, kinds in closet.DRAWN.items()
    for k in kinds
    for slot in ["top" if category in flatlay.TOP_ORDER else figure.SLOTS[category]]
]


@pytest.mark.parametrize(("slot", "kind"), sorted(set(KINDS)))
def test_invalid_values_are_dropped(person, slot, kind):
    good = {"id": "x", "name": "x", "slot": slot, "k": kind, "col": "#336699"}
    for wrong in (*({**good, k: v} for k, v in BAD.items()), {**good, **BAD}, {**BAD, "slot": slot, "k": kind}):
        given = json.dumps([wrong, *([] if slot == "top" else [TEE])])
        svg = "".join(v["svg"] for v in figure.ask(f"looks({given})")) + figure.ask(f"piece({json.dumps(wrong)})")
        assert not re.search("<script|<b|NaN|undefined", svg)


def test_invalid_body_uses_defaults(person):
    call = json.dumps({"chest": "wide", "waist": None, "skin": '"><script>', "hairColor": "red", "hair": "constructor"})
    views = figure.engine().eval(f"Draw.body({call}); JSON.stringify(Draw.looks({json.dumps([TEE])}))")
    svg = json.loads(views)[0]["svg"]
    figure._sent = None
    assert "script" not in svg
    assert fingerprint(svg) == fingerprint(draw([TEE]))


@pytest.mark.parametrize("pattern", ["stripe", "tartan", "argyle", "fairisle", "blockprint", "hibiscus", "camo"])
def test_pattern_colors_have_defaults(person, pattern):
    for wrong in ({}, {"c": []}, {"c": ["#ffffff"]}, {"c": "blue"}):
        assert "<pattern" in draw([{**TEE, "pat": pattern, **wrong}])


def test_default_sleeve_length_by_category(person):
    for category, long in (("tshirts", False), ("polos", False), ("shirts", True), ("knitwear", True)):
        g = {"id": "t", "item": "top", "category": category}
        assert figure.part(g)["long"] is long


def test_alone_returns_position(person):
    chino = {"id": "c", "item": "chino", "category": "trousers", "draw": {"k": "chino", "col": "#b7a37e"}}
    im, left, top = figure.alone(chino)
    assert abs(top - flatlay.waistband(chino) * 17) < 5
    assert abs(left + im.width / 2) < 3
    assert im.getbbox() == (0, 0, *im.size)


def test_alone_without_back_is_transparent(person):
    shirt = {"id": "s", "item": "shirt", "category": "shirts", "draw": {"k": "shirt", "col": "#bcd0e8"}}

    def middle(back):
        im, left, top = figure.alone(shirt, style="open", back=back)
        return im.getpixel((-left, 10 * 17 - top))[3]

    assert middle(True) == 255
    assert middle(False) == 0


def test_closed_blazer_alone_shows_lining(person):
    blazer = {"id": "b", "item": "blazer", "category": "outerwear", "draw": {"k": "blazer", "col": "#28304a"}}
    im, left, top = figure.alone(blazer)
    r, _g, _b, a = im.getpixel((-left, 6 * 17 - top))
    assert a == 255
    assert r < 60
