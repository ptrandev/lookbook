"""Tests for the drawn figure: garments, layers, tuck styles, and scale."""

import json
import re
import shutil

import pytest
from test_flatlay import DEMO, add_photos

from lookbook import closet, figure, flatlay

TANK, TEE, SUN_TEE = "tank-white-ribbed", "tee-white-crew", "tee-navy-sun"
SHIRT, CAMP, POLO = "shirt-white-oxford", "shirt-sage-camp", "polo-slate-pique"
KNIT, CARDIGAN = "sweater-forest-v-neck", "cardigan-navy-ribbed"
JACKET, BLAZER = "jacket-brown-zip", "blazer-navy-hopsack"
CHINO, JEANS, FATIGUE = "chino-navy-pleated", "jeans-mid-blue-straight", "fatigue-olive"
DRESS, SKIRT = "dress-rust-wrap", "skirt-charcoal-pleated"
SCARF, TIE, WATCH = "scarf-gray-wool", "tie-wine-knit", "watch-steel-cream"
PLACEHOLDER = "#e6e6e6"  # the color of a missing top or bottom


@pytest.fixture
def garments():
    return closet.garments()


def draw_views(*ids, tucked=None, closed=False, each=False):
    """Return the views from draw.js as [{label, svg}]."""
    garments = closet.garments()
    tops = flatlay.choose(ids, tucked, True, closed)[2]
    args = ", ".join(json.dumps(v) for v in ([figure.part(garments[i]) for i in ids], tops, each))
    return figure.ask(f"looks({args})")


def draw_svg(*ids, **options):
    return draw_views(*ids, **options)[0]["svg"]


def draw_piece(g):
    return figure.ask(f"piece({json.dumps(figure.part(g))})")


def labels(*ids, **options):
    return [v["label"] for v in draw_views(*ids, **options)]


def contains(svg, gid):
    """Return whether the garment's main color is in the SVG."""
    return closet.garments()[gid]["draw"]["col"] in svg


def strip_ids(svg):
    """Remove the counters in generated element ids, to compare two drawings."""
    return re.sub(r"[wc]\d+", "", svg)


def test_each_garment_draws(garments):
    for gid, g in garments.items():
        for svg in (draw_piece(g), draw_svg(gid)):
            assert "<path" in svg, gid
            assert not re.search("NaN|undefined", svg), gid
            assert "col" not in g["draw"] or contains(svg, gid), gid


def test_saved_outfits_render():
    for o in closet.read("outfits")["outfits"]:
        assert min(figure.render(o["ids"], o["name"], o["tucked"]).size) > 600, o["name"]
        assert flatlay.choose(o["ids"], o["tucked"], as_listed=True)[2] == o["tucked"], o["name"]


def test_garment_without_draw_entry_is_gray(garments):
    g = {k: v for k, v in garments[SHIRT].items() if k != "draw"}
    assert (figure.part(g)["k"], figure.part(g)["col"]) == ("shirt", "#c4c4c4")
    assert figure.piece(g, 100).getbbox()


def test_closet_mark_is_drawn():
    color = re.search("#[0-9a-f]{6}", closet.marks()["sun"])[0]
    assert color in draw_svg(SUN_TEE)
    assert color not in draw_svg(TEE)


def test_each_layer_views():
    assert labels(TEE, SHIRT, KNIT, JACKET, each=True) == ["All layers", "Jacket off", "Sweater off", "Shirt off"]
    assert labels(TEE, each=True) == [""]
    assert labels(SHIRT, KNIT, JACKET, CHINO) == [""]


def test_scarf_is_removed_with_the_jacket():
    with_jacket, without_jacket, _ = draw_views(SHIRT, KNIT, JACKET, SCARF, CHINO, each=True)
    for gid in (JACKET, SCARF):
        assert contains(with_jacket["svg"], gid)
        assert not contains(without_jacket["svg"], gid)


def test_only_an_outer_tuck_hangs_over_the_trousers(garments):
    shirt, trousers = garments[SHIRT]["draw"]["col"], garments[CHINO]["draw"]["col"]
    covered = draw_svg(SHIRT, JACKET, CHINO, tucked={SHIRT: "full"})
    shown = [draw_svg(SHIRT, CHINO, tucked={SHIRT: style}) for style in ("full", "out")]
    assert covered.index(shirt) < covered.index(trousers)
    assert all(svg.index(shirt) > svg.index(trousers) for svg in shown)


def test_closed_jacket():
    opened, closed = (draw_svg(TEE, JACKET, closed=c) for c in (False, True))
    assert contains(opened, TEE)
    assert opened != closed


@pytest.mark.parametrize(
    ("gid", "styles"),
    [
        (JACKET, ("open", "mid", "out")),
        (BLAZER, ("open", "out")),
        (CARDIGAN, ("open", "out", "roll")),
        (POLO, ("out", "out+collar")),
        (SHIRT, ("open", "out", "out+collar")),
    ],
)
def test_front_styles_differ(gid, styles):
    drawings = {strip_ids(draw_svg(TEE, gid, CHINO, tucked={gid: s})) for s in styles}
    assert len(drawings) == len(styles)


def test_tuck_styles_differ(garments):
    styles = flatlay.styles(garments[SHIRT])
    drawings = {strip_ids(draw_svg(TEE, SHIRT, CHINO, tucked={TEE: "full", SHIRT: s})) for s in styles}
    assert len(drawings) == len(styles) == 7


def test_watch_does_not_change_the_pose():
    plain, watch = (strip_ids(draw_svg(TEE, CHINO, *more).split(">", 1)[1]) for more in ((), (WATCH,)))
    start = next(i for i, (a, b) in enumerate(zip(plain, watch, strict=False)) if a != b)
    added = len(watch) - len(plain)
    assert added > 0
    assert watch[:start] + watch[start + added :] == plain


def test_room_follows_the_fit(garments):
    tank, tee, boxy = (figure.room(garments[i]) for i in (TANK, TEE, CAMP))
    assert tank == 0
    assert tank < tee < boxy <= 20


def test_missing_top_or_bottom_is_a_placeholder():
    assert PLACEHOLDER in draw_svg(TEE)
    assert PLACEHOLDER in draw_svg(CHINO)
    assert PLACEHOLDER not in draw_svg(TEE, CHINO)


def test_skirt_is_a_bottom(garments):
    assert figure.part(garments[SKIRT])["slot"] == "bottom"
    svg = draw_svg(TEE, SKIRT)
    assert PLACEHOLDER not in svg
    assert contains(svg, SKIRT)


def test_dress_is_a_top_without_a_placeholder(garments):
    assert figure.part(garments[DRESS])["slot"] == "top"
    assert PLACEHOLDER not in draw_svg(DRESS)
    svg = draw_svg(DRESS, CARDIGAN)
    assert contains(svg, DRESS)
    assert contains(svg, CARDIGAN)


def test_tie_requires_a_collar():
    assert contains(draw_svg(SHIRT, KNIT, TIE), TIE)
    assert contains(draw_svg(TIE), TIE)
    assert not contains(draw_svg(TEE, TIE), TIE)


def test_photo_and_drawing_have_the_same_scale(tmp_path):
    folder = tmp_path / "closet"
    shutil.copytree(DEMO, folder)
    add_photos(folder)
    garments = closet.garments()
    for gid in (CHINO, JEANS, FATIGUE):
        g = garments[gid]
        box = figure.picture(draw_piece(g), 442 * 4).getbbox()
        top, hem = ((300 + v / 4 - 150) / 10 for v in (box[1], box[3]))
        assert top == pytest.approx(flatlay.waistband(g), abs=0.4), gid
        assert hem == pytest.approx(flatlay.waistband(g) + flatlay.picture(g).height / flatlay.PPI, abs=0.7), gid
