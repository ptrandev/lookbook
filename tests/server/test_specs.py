from lookbook import closet
from lookbook.server.specs import format_measurement, garment_specs, product_url


def flat_specs(garment):
    return {(title, label): text for title, rows in garment_specs(garment) for label, text in rows}


def with_photo(kind, source):
    return {"photos": [{"kind": kind, "source": source, "flatlay": True}]}


def test_demo_specs_are_readable():
    for gid, garment in closet.garments().items():
        specs = flat_specs(garment)
        assert specs, gid
        for (_, label), text in specs.items():
            assert label, gid
            assert "_" not in label, gid
            assert text.strip(), (gid, label)
            assert text[0] not in "[{", (gid, label)
            assert text not in ("None", "True", "False"), (gid, label)


def test_format_measurement():
    assert format_measurement("shoulder", 18) == "18 in (46 cm)"
    assert format_measurement("neck", {"in": "14-14.5", "cm": "35.6-36.8"}) == "14-14.5 in (35.6-36.8 cm)"
    assert format_measurement("chest", "34-37") == "34-37 in"
    assert format_measurement("chest", "36-37 in (91.5-94 cm)") == "36-37 in (91.5-94 cm)"
    assert format_measurement("thickness_mm", 11.6) == "11.6 mm"


def test_body_chart_has_its_own_section():
    garment = {"item": "shirt", "owned": True, "measurements": {"type": "body", "chest": 36, "source": "a shop"}}
    assert ("Size chart for body measurements", "Chest") in flat_specs(garment)


def test_measurements_as_text():
    specs = flat_specs({"item": "belt", "measurements": "fits 28 to 34"})
    assert specs == {("Measurements", "Size"): "fits 28 to 34"}


def test_nested_and_list_values():
    garment = {
        "item": "x",
        "owned": True,
        "warmth": None,
        "look": {"tags": ["a", "b"], "odd": {"in_side": True}, "width_mm": 70},
        "measurements": {"chest_flat": [1, 2]},
        "research": {"notes": ["one", "two"]},
    }
    specs = flat_specs(garment)
    assert specs["Cut", "Tags"] == "a, b"
    assert specs["Cut", "Width"] == "70 mm"
    assert specs["About", "Details"] == "one, two"


def test_wishlist_price():
    specs = flat_specs({"item": "x", "target": {"price_ceiling_cad": 90}})
    assert specs["Wishlist target", "Maximum price"] == "$90 CAD"


def test_retired_reason():
    specs = flat_specs({"item": "x", "retired": True, "retired_on": "2026-12-01", "why": "worn out"})
    assert specs["Retired", "Why"] == "worn out"


def test_product_url():
    assert product_url(with_photo("retail-exact", "https://shop.example/it")) == "https://shop.example/it"
    assert product_url({"research": {"basis": "From https://shop.example/a, today"}}) == "https://shop.example/a"


def test_product_url_ignores_stand_in_photo():
    assert product_url(with_photo("stand-in", "https://shop.example/other")) is None


def test_product_url_requires_http():
    for source in ("javascript:alert(1)", "data:text/html,x", "a shop", ["x"], None):
        assert product_url(with_photo("retail-exact", source)) is None
