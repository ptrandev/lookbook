"""Tests for flatlay layering, tuck styles, and sizes, using generated cutouts."""

import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import pytest
from PIL import Image, ImageChops, ImageDraw

import lookbook
from lookbook import closet, flatlay
from lookbook.flatlay import layout
from lookbook.flatlay.full_tuck import FRONT_BAND, slack_drop
from lookbook.flatlay.rules import BUTTONING

DEMO = Path(lookbook.__file__).resolve().parent / "demo"
TANK, TEE, NAVY_TEE, LONG_TEE = "tank-white-ribbed", "tee-white-crew", "tee-navy-sun", "tee-charcoal-long-sleeve"
SHIRT, DRESS_SHIRT, CAMP, POLO = "shirt-white-oxford", "shirt-blue-dress", "shirt-sage-camp", "polo-slate-pique"
SWEATER, CARDIGAN, NAVY_CARDIGAN = "sweater-forest-v-neck", "cardigan-camel", "cardigan-navy-ribbed"
JACKET, BLAZER, PARKA = "jacket-brown-zip", "blazer-navy-hopsack", "parka-charcoal-hood"
CHINO, JEANS, FATIGUE, TIE = "chino-navy-pleated", "jeans-mid-blue-straight", "fatigue-olive", "tie-wine-knit"
HOOD = 8  # inches of hood in the generated parka cutout


def garment_shape(g, k=20):
    """Return a plain cutout at `k` pixels per inch, and the part of its height above the neck point."""
    category, look, m = g["category"], g.get("look", {}), g.get("measurements") or {}
    color = (g.get("draw") or {}).get("col", "#888888")

    def canvas(w, h):
        im = Image.new("RGBA", (round(w * k), round(h * k)), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        return im, lambda points: d.polygon([((w / 2 + x) * k, y * k) for x, y in points], fill=color)

    if category in flatlay.TOP_ORDER:
        up = HOOD if look.get("collar_hood") == "hood" else 0
        length, b = m.get("body_length", 27), min(10.5, m.get("chest_flat", 20) / 2)
        im, poly = canvas(32, length + up)
        half = [(3.5, 0), (8.8, 1.5), (b, 7), (b - 0.5, length)]
        poly([(x, y + up) for x, y in half] + [(-x, y + up) for x, y in reversed(half)])
        sleeve = look.get("sleeve", "long")
        for s in (-1, 1):
            if sleeve.startswith("long"):
                poly(
                    [
                        (s * x, y + up)
                        for x, y in ((8, 1.2), (12, 3), (15.5, length - 1), (12.8, length - 0.5), (11.5, 14), (9.5, 7))
                    ]
                )
            elif not sleeve.startswith("sleeveless"):
                poly([(s * x, y + up) for x, y in ((8, 1.2), (12, 3), (13.5, 10), (10, 10.5), (9.5, 7))])
        if up:
            poly([(-4.5, up + 0.5), (-4, 1), (0, 0), (4, 1), (4.5, up + 0.5)])
        return im, up / (length + up)
    if category == "trousers":
        length = flatlay.rise(g) - 1 + m.get("inseam", 29.5)
        im, poly = canvas(16, length)
        poly([(-7, 0), (7, 0), (7.5, length), (1, length), (0, 12), (-1, length), (-7.5, length)])
        return im, 0
    w, h = {
        "footwear": (11, 5),
        "hats": (8, 6),
        "eyewear": (6, 2),
        "belts": (11, 2),
        "scarves": (6, 20),
        "ties": (3, 20),
        "watches": (3, 5),
    }.get(category, (14, 24))
    im, poly = canvas(w, h)
    poly([(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)])
    return im, 0


def add_photos(folder):
    """Add a photo and a cutout for each garment."""
    closet.use(folder)
    (folder / "photos").mkdir(exist_ok=True)
    (folder / "cutouts").mkdir(exist_ok=True)
    for part in ("wardrobe", "wishlist", "retired"):
        data = closet.read(part)
        for category, items in data.items():
            for g in items if isinstance(items, list) else []:
                im, neck = garment_shape({"category": category, **g})
                im.save(folder / "cutouts" / f"{g['id']}.webp", lossless=True)
                im.save(folder / "photos" / f"{g['id']}.png")
                g["photos"] = [
                    {"file": f"photos/{g['id']}.png", "kind": "mine", "flatlay": True}
                    | ({"neck": neck} if neck else {})
                ]
        closet.write(part, data)


class Photos(unittest.TestCase):
    """Uses a copy of the demo closet with generated photos."""

    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.folder = Path(folder.name).resolve() / "closet"
        shutil.copytree(DEMO, cls.folder)
        before = closet.home()
        add_photos(cls.folder)
        closet.use(before)

    def setUp(self):
        before = closet.home()
        self.addCleanup(closet.use, before)
        closet.use(self.folder)
        self.G = closet.garments()


def solid(im, x, y):
    """Return whether the pixel at (x, y) inches from the neck point is opaque."""
    return im.getpixel((round(im.width / 2 + x * flatlay.PPI), round(y * flatlay.PPI)))[3] > 128


WAIST = (6 * flatlay.PPI, 17)


class Flatlay(Photos):
    def test_generated_closet_is_valid(self):
        assert closet.problems() == []

    def test_renders_each_garment(self):
        for gid in self.G:
            with self.subTest(gid):
                assert flatlay.spread(*flatlay.choose([gid])).getbbox()

    def test_hidden_layers(self):
        def beside(*ids):
            _, tops, tuck = flatlay.choose(ids)
            return [g["id"] for g in flatlay.hidden(tops, [im for im, _ in flatlay.dressed(tops, tuck, WAIST)])]

        assert beside(TANK, TEE, SHIRT, NAVY_CARDIGAN, JACKET) == [TEE, TANK]
        assert beside(SHIRT, NAVY_CARDIGAN) == []

    def test_tuck_style_defaults(self):
        for gid, tuck, style in (
            (JACKET, True, None),
            (TANK, None, "full"),
            (SHIRT, True, "full"),
            (SHIRT, None, None),
            (DRESS_SHIRT, None, "full"),
            (CAMP, True, None),
        ):
            assert flatlay.tuck_style(self.G[gid], tuck) == style, gid

    def test_tuck_style_with_ids(self):
        assert flatlay.tuck_style(self.G[TEE], {TEE, JACKET}) == "full"
        assert flatlay.tuck_style(self.G[TEE], set()) is None
        assert flatlay.tuck_style(self.G[JACKET], {TEE, JACKET}) is None

    def test_styles_by_garment(self):
        assert flatlay.styles(self.G[JACKET]) == ["open", "mid", "out"]
        assert flatlay.styles(self.G[BLAZER]) == ["open", "out"]
        assert flatlay.styles(self.G[SWEATER]) == ["out", "full", "front", "half", "roll"]
        assert "ralph" in flatlay.styles(self.G[SHIRT])
        assert "ralph" not in flatlay.styles(self.G[TEE])
        with pytest.raises(ValueError, match="Replace tuck style 'ralph'"):
            flatlay.choose([TEE], {TEE: "ralph"})

    def test_cardigan_has_shirt_styles(self):
        cardigan = self.G[CARDIGAN]
        assert flatlay.styles(cardigan) == flatlay.styles(self.G[SHIRT])
        assert flatlay.styles({**cardigan, "easy_off": False}) == flatlay.styles(self.G[SWEATER])
        assert flatlay.choose([TEE, CARDIGAN])[2][CARDIGAN] == "out"

    def test_read_tuck(self):
        assert flatlay.read_tuck(["a", "b:ralph"]) == {"a": "full", "b": "ralph"}

    def test_tuck_style_shapes(self):
        def cloth(style, x, y):
            ((im, _),) = flatlay.dressed([self.G[SHIRT]], {SHIRT: style}, WAIST)
            return solid(im, x, y)

        left, middle, right, chest = (-6, 25), (0, 25), (5, 25), (0, 9)
        for style, shows in {
            "out": (1, 1, 1, 1),
            "full": (0, 0, 0, 1),
            "front": (0, 0, 0, 1),
            "half": (1, 0, 0, 1),
            "ralph": (0, 0, 0, 1),
            "roll": (0, 0, 0, 1),
        }.items():
            assert [cloth(style, *p) for p in (left, middle, right, chest)] == [bool(v) for v in shows], style

    def test_ralph_tuck(self):
        def shirt_at(style, x, y):
            im, tucked = flatlay.dressed([self.G[TEE], self.G[SHIRT]], {TEE: "full", SHIRT: style}, WAIST)[1]
            assert not tucked  # the slack hangs over the trousers
            return solid(im, x, y)

        assert [shirt_at("ralph", x, y) for x, y in ((0, 5), (0, 11), (0, 16.2), (-4, 5), (4, 5))] == [
            False,
            False,
            True,
            True,
            True,
        ]
        assert shirt_at("full", 0, 11)
        assert not any(shirt_at("ralph", x, y) for x in (-5, 0, 5) for y in (19, 22, 25))

    def layered(self, *ids, **options):
        """Return (ids from the skin outward, styles)."""
        _, tops, tuck = flatlay.choose(ids, **options)
        return [g["id"] for g in tops], tuck

    def test_layer_order(self):
        skin_out = [TANK, TEE, SHIRT, CARDIGAN, JACKET]
        assert self.layered(*skin_out[::-1])[0] == skin_out
        assert self.layered(*skin_out[::-1], as_listed=True)[0] == skin_out[::-1]

    def test_views_remove_one_layer_each(self):
        tops = flatlay.choose([SHIRT, CHINO, JACKET])[1]
        assert flatlay.views(tops) == [(2, "")]
        assert flatlay.views(tops, each_layer=True) == [(2, "All layers"), (1, "Jacket off")]

    def test_tuck_applies_to_lower_layers(self):
        ids = TANK, TEE, SHIRT, JACKET
        assert self.layered(*ids, tuck=[SHIRT])[1] == {TANK: "full", TEE: "full", SHIRT: "full", JACKET: "open"}
        assert self.layered(*ids, tuck=[TEE])[1] == {TANK: "full", TEE: "full", SHIRT: "out", JACKET: "open"}
        assert self.layered(*ids, tuck={SHIRT: "ralph"})[1] == {
            TANK: "full",
            TEE: "full",
            SHIRT: "ralph",
            JACKET: "open",
        }
        assert self.layered(TEE, SHIRT, tuck={SHIRT: "roll"})[1] == {TEE: "out", SHIRT: "roll"}

    def test_open_front_defaults(self):
        def style(gid, *ids, **options):
            return flatlay.choose(ids, **options)[2][gid]

        assert style(SHIRT, TEE, SHIRT) == "open"
        assert style(SHIRT, SHIRT) == "out"
        assert style(SHIRT, TEE, SHIRT, JACKET) == "out"
        assert style(SHIRT, TEE, SHIRT, TIE) == "out"
        assert style(JACKET, TEE, JACKET) == "open"
        assert style(JACKET, TEE, JACKET, closed=True) == "out"
        assert style(JACKET, TEE, JACKET, tuck={JACKET: "out"}) == "out"
        assert style(SHIRT, SHIRT, JACKET, tuck={SHIRT: "open"}) == "open"
        assert style(DRESS_SHIRT, DRESS_SHIRT, tuck={JACKET: "out"}) == "full"

    def test_open_collar_styles(self):
        def style(gid, value, *more):
            return flatlay.choose([gid, *more], {gid: value})[2][gid]

        assert style(SHIRT, "full+collar") == "full+collar"
        assert style(POLO, "out+collar") == "out+collar"
        assert style(SHIRT, "open+collar") == "open"
        assert style(SHIRT, "full+collar", TIE) == "full"
        assert style(SHIRT, "out+collar", SWEATER) == "out+collar"
        for gid, value in ((TEE, "out+collar"), (CAMP, "out+collar"), (SHIRT, "out+cuffs")):
            with pytest.raises(ValueError, match="Replace tuck style"):
                style(gid, value)

    def test_rolled_sleeves(self):
        def styles(*ids, tuck):
            return flatlay.choose(ids, tuck)[2]

        assert styles(SHIRT, tuck={SHIRT: "full+collar+sleeves"}) == {SHIRT: "full+collar+sleeves"}
        assert styles(SHIRT, tuck={SHIRT: "full+sleeves+collar"}) == {SHIRT: "full+collar+sleeves"}
        assert styles(TEE, SHIRT, SWEATER, tuck={SWEATER: "out+sleeves"}) == {
            TEE: "out",
            SHIRT: "out+sleeves",
            SWEATER: "out+sleeves",
        }
        assert styles(SHIRT, JACKET, tuck={SHIRT: "out+sleeves"}) == {SHIRT: "out+sleeves", JACKET: "open"}
        with pytest.raises(ValueError, match="Replace tuck style 'out\\+sleeves'"):
            styles(TEE, tuck={TEE: "out+sleeves"})

    def test_partly_buttoned_cardigan(self):
        def style(value, gid=CARDIGAN):
            return flatlay.choose([TEE, gid], {gid: value})[2][gid]

        for name in BUTTONING:
            assert style(f"out+{name}") == f"out+{name}"
            assert style(f"out+sleeves+{name}") == f"out+sleeves+{name}"
            assert style(f"full+{name}") == "full"
            with pytest.raises(ValueError, match="Replace tuck style"):
                style(f"out+{name}", SHIRT)
        with pytest.raises(ValueError, match="You can add \\+sleeves, \\+bottom1"):
            style("out+bottom1+middle")
        cardigan = self.G[CARDIGAN]
        assert not flatlay.has_open_buttons({**cardigan, "look": {**cardigan["look"], "closure": "zip"}})

    def test_partial_openings(self):
        for gid, style, opens, closed in (
            (JACKET, "mid", 8, 16),
            (SHIRT, "out+collar", 5, 10),
            (NAVY_CARDIGAN, "open", 20, None),
            (PARKA, "mid", 8, 16),
        ):
            im = flatlay.dressed([self.G[TEE], self.G[gid]], {gid: style}, WAIST)[1][0]
            assert not solid(im, 0, opens), gid
            if closed:
                assert solid(im, 0, closed), gid

    def test_hood_is_excluded_from_length(self):
        parka = self.G[PARKA]
        im = flatlay.picture(parka)
        up = flatlay.above_neck(parka, im)
        assert up > 5 * flatlay.PPI
        assert (im.height - up) / flatlay.PPI == pytest.approx(flatlay.inches(parka)[0], abs=0.5)

    def test_open_front_is_transparent(self):
        def at(ids, tuck, n, y):
            return solid(flatlay.dressed([self.G[i] for i in ids], tuck, WAIST)[n][0], 0, y)

        for style, shows in (("open", False), ("out", True)):
            assert at((TEE, SHIRT), {SHIRT: style}, 1, 12) == shows
            assert at((TEE, SHIRT, JACKET), {SHIRT: style}, 1, 12) == shows
            assert at((TEE, JACKET), {JACKET: style}, 1, 12) == shows
        assert at((SHIRT,), {SHIRT: "open"}, 0, 12)  # back lining
        assert not at((SHIRT,), {SHIRT: "open"}, 0, 20)

    def test_full_tuck_keeps_sleeves(self):
        px = flatlay.PPI
        belt = 17 * px
        long_sleeved = [
            g
            for g in self.G.values()
            if g["category"] in ("shirts", "tshirts", "polos") and g["look"]["sleeve"].startswith("long")
        ]
        assert long_sleeved
        for g in long_sleeved:
            with self.subTest(g["id"]):
                ((im, tucked),) = flatlay.dressed([g], {g["id"]}, WAIST)
                alpha, middle = im.getchannel("A"), im.width // 2
                assert not tucked
                low = belt + round(1.4 * px)
                assert (
                    alpha.crop((middle - 4 * px, low, middle + 4 * px, im.height))
                    .point(lambda a: a > 40 and 255)
                    .getbbox()
                    is None
                )
                ((loose, _),) = flatlay.dressed([g], set(), WAIST)
                edge = im.width // 10
                for side in (
                    (0, 0, edge, im.height),
                    (im.width - edge, 0, im.width, im.height),
                ):  # sleeves only
                    ends = [i.getchannel("A").crop(side).point(lambda a: a > 90 and 255).getbbox() for i in (im, loose)]
                    assert abs(ends[0][3] - ends[1][3]) <= 3, "the arm is cut off"

    def test_tucked_sweater_covers_shirt_hem(self):
        (under, _), (over, _) = flatlay.dressed(
            [self.G[SHIRT], self.G[SWEATER]], {SHIRT, SWEATER}, (6 * flatlay.PPI, 16)
        )
        low = (0, 17 * flatlay.PPI, under.width, under.height)
        shirt, sweater = (i.getchannel("A").crop(low).point(lambda a: a > 90 and 255) for i in (under, over))
        assert ImageChops.subtract(shirt, sweater).getbbox() is None

    def test_outer_shirt_front(self):
        for tuck, is_open in ((None, True), ({TEE, SHIRT}, False)):
            outer = flatlay.dressed([self.G[TEE], self.G[SHIRT]], tuck, WAIST)[-1][0]
            assert (not solid(outer, 0, 12)) == is_open

    def test_rise_sets_waistband_height(self):
        def top(gid):
            with mock.patch.object(layout, "paste_centered") as place:
                layout.draw_figure(None, 0, 0, [], {"trousers": [self.G[gid]]}, None)
            return place.call_args.args[3] / flatlay.PPI

        jeans, fatigue, chino = (top(i) for i in (JEANS, FATIGUE, CHINO))
        assert jeans == pytest.approx(18, abs=0.005)  # 11" rise
        assert jeans - fatigue == pytest.approx(1, abs=0.005)
        assert chino == pytest.approx(16.6, abs=0.005)  # 12.5" rise, capped at the natural waist

    def test_tucked_hem_ends_at_waistband(self):
        for height in (15, 18):
            ((im, _),) = flatlay.dressed([self.G[TEE]], {TEE}, (6 * flatlay.PPI, height))
            middle = (
                im.getchannel("A")
                .crop((im.width // 2 - 5, 0, im.width // 2 + 5, im.height))
                .point(lambda a: a > 90 and 255)
            )
            assert middle.getbbox()[3] / flatlay.PPI == pytest.approx(height + FRONT_BAND + slack_drop(0), abs=0.2)

    def test_inches_uses_body_length(self):
        assert flatlay.inches(self.G[TEE]) == (27, "length")

    def test_adds_always_worn_pieces(self):
        data = closet.read("wardrobe")
        before = closet.path("wardrobe").read_bytes()
        self.addCleanup(closet.path("wardrobe").write_bytes, before)
        data["eyewear"][0]["always_worn"] = True
        closet.write("wardrobe", data)
        glasses = data["eyewear"][0]["id"]
        assert glasses in [g["id"] for g in flatlay.choose([TEE])[0]]
        assert [g["id"] for g in flatlay.choose([TEE, glasses])[0]] == [TEE, glasses]


class NoPhotos(unittest.TestCase):
    """Uses the demo closet, which has no photos."""

    def test_renders_each_garment(self):
        for gid in closet.garments():
            with self.subTest(gid):
                assert flatlay.spread(*flatlay.choose([gid])).getbbox()

    def test_drawing_uses_garment_color(self):
        im = flatlay.picture(closet.garments()[TEE]).convert("RGB")
        r, g, b = im.getpixel((im.width // 2, im.height // 2))
        assert min(r, g, b) > 190
        assert (r, g, b) != (222, 222, 222)  # the old placeholder color


if __name__ == "__main__":
    unittest.main()
