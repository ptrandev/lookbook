"""The page and Python each have the tuck rules, so that the page can draw without a request. They must match.

`npm run build` in web/ builds settle.js from web/src/lib/settle.ts.
"""

import json
from itertools import permutations
from pathlib import Path

import pytest

from lookbook import figure
from lookbook.flatlay import choose
from lookbook.flatlay.rules import BUTTONING
from lookbook.server.state import build_state

BUNDLE = Path(__file__).with_name("settle.js")
TIE = "tie-wine-knit"
TOPS = [
    "tank-white-ribbed",
    "tee-white-crew",
    "polo-slate-pique",
    "dress-rust-wrap",
    "dress-oatmeal-shirt",
    "shirt-white-oxford",
    "shirt-blue-dress",
    "sweater-oatmeal-crew",
    "cardigan-camel",
    "jacket-brown-zip",
    "blazer-navy-hopsack",
]

Outfit = tuple[list[str], dict[str, str]]


@pytest.fixture(scope="module")
def settle_on_page():
    """Return a function that settles many outfits with the code of the page."""
    js = figure.engine()  # V8 can crash when a second engine starts beside this one
    with figure.LOCK:
        js.eval(BUNDLE.read_text(encoding="utf-8") + ";0")

    def settle(outfits: list[Outfit]):
        items = {item.id: item.model_dump() for item in build_state(login_needed=False).items}
        cases = [[[items[i] for i in ids], tucks] for ids, tucks in outfits]
        with figure.LOCK:
            return json.loads(
                js.eval(f"JSON.stringify({json.dumps(cases)}.map(([items, tucks]) => Settle.settle(items, tucks)))")
            )

    return settle


def styles_of(top: str) -> list[str]:
    item = next(item for item in build_state(login_needed=False).items if item.id == top)
    extras = [name for name, fits in (("collar", item.collar), ("sleeves", item.sleeves)) if fits]
    both = ["+".join(extras)] if len(extras) > 1 else []
    more = [*extras, *both, *(BUTTONING if item.buttons else ())]
    return [*item.styles, *(f"{style}+{name}" for style in item.styles for name in more)]


def assert_same(settle_on_page, outfits: list[Outfit]):
    expected = [choose(ids, tucks, as_listed=True)[2] for ids, tucks in outfits]
    actual = settle_on_page(outfits)
    differences = [case for case in zip(outfits, expected, actual, strict=True) if case[1] != case[2]]
    assert not differences


@pytest.mark.parametrize("extra", [[], [TIE]], ids=["no-tie", "tie"])
def test_default_styles_match(settle_on_page, extra):
    layers = [list(tops) for n in (1, 2, 3) for tops in permutations(TOPS, n)]
    assert_same(settle_on_page, [([*tops, *extra], {}) for tops in layers])


@pytest.mark.parametrize("extra", [[], [TIE]], ids=["no-tie", "tie"])
def test_chosen_styles_match(settle_on_page, extra):
    styles = {top: styles_of(top) for top in TOPS}
    outfits: list[Outfit] = [
        ([*pair, *extra], {top: style}) for pair in permutations(TOPS, 2) for top in pair for style in styles[top]
    ]
    assert_same(settle_on_page, outfits)


def test_inner_and_outer_styles_match(settle_on_page):
    inner, middle, outer = "tee-white-crew", "shirt-white-oxford", "cardigan-camel"
    outfits: list[Outfit] = [
        ([inner, middle, outer], {inner: a, middle: b, outer: c})
        for a in styles_of(inner)
        for b in styles_of(middle)
        for c in styles_of(outer)
    ]
    assert_same(settle_on_page, outfits)
