"""Layer order and tuck styles. The web page has its own copy of `settle`, and a test compares the two."""

from collections.abc import Collection, Iterable, Mapping, Sequence
from typing import TypeAlias

from lookbook import closet
from lookbook.types import Garment, Look, Tucked

# None for the defaults, True to tuck in all tops that allow it, a list of ids to tuck in, or {id: style}
Tuck: TypeAlias = Mapping[str, str] | Collection[str] | bool | None

TOP_ORDER = {
    "underlayers": 0,
    "tshirts": 1,
    "polos": 1,
    "dresses": 1,
    "shirts": 2,
    "fleece": 3,
    "knitwear": 3,
    "outerwear": 4,
}
LAYER = {
    "outerwear": "jacket",
    "knitwear": "sweater",
    "fleece": "fleece",
    "shirts": "shirt",
    "polos": "polo",
    "tshirts": "T-shirt",
    "underlayers": "base layer",
    "dresses": "dress",
}
STYLES = {
    "out": "Untucked",
    "open": "Unbuttoned",
    "mid": "Half closed",
    "full": "Full tuck",
    "front": "Front tuck",
    "half": "Half tuck",
    "ralph": "Ralph tuck",
    "roll": "Rolled hem",
}
# Ways to button a cardigan part of the way: the last button open, the last two, or only the middle ones closed
BUTTONING = ("bottom1", "bottom2", "middle")
TUCKS = ("full", "front", "half", "ralph")  # styles that need a waistband
# Defaults for garments without `look.sleeve`
SLEEVES = {"tshirts": "short", "polos": "short", "underlayers": "sleeveless", "dresses": "sleeveless"}


def get_look(g: Garment) -> Look:
    return g.get("look") or {}


def draw_kind(g: Garment) -> str:
    """Return the `draw.k` value, or an empty string."""
    return (g.get("draw") or {}).get("k", "")


def neckline(g: Garment) -> str:
    return get_look(g).get("neckline_collar") or ""


def sleeve(g: Garment) -> str:
    usual = "sleeveless" if draw_kind(g) == "vest" else SLEEVES.get(g["category"], "long")
    return get_look(g).get("sleeve") or usual


def opens(g: Garment) -> bool:
    """Return whether the front opens. Shirts and cardigans default to true if `easy_off` is missing."""
    if g["category"] == "outerwear":
        return True
    if g["category"] not in ("shirts", "knitwear", "dresses"):
        return False
    easy_off = g.get("easy_off")
    return bool(easy_off) if easy_off is not None else g["category"] == "shirts" or draw_kind(g) == "cardigan"


def has_collar(g: Garment) -> bool:
    return neckline(g) in ("point", "spread", "button-down", "camp", "polo", "mock")


def has_open_collar(g: Garment) -> bool:
    """Return whether the collar can be unbuttoned. Camp collars are excluded because they're always open."""
    return g["category"] not in ("outerwear", "dresses") and neckline(g) in ("point", "spread", "button-down", "polo")


def has_long_sleeves(g: Garment) -> bool:
    """Return whether the garment has sleeves that can be rolled."""
    return sleeve(g).startswith("long")


def has_open_buttons(g: Garment) -> bool:
    """Return whether some of the buttons can stay open. That applies to cardigans without a zip."""
    closure = get_look(g).get("closure") or "button"
    return g["category"] == "knitwear" and opens(g) and draw_kind(g) != "vest" and "zip" not in closure


def extras(g: Garment) -> list[str]:
    """Return what can follow a tuck style after a `+`, in the order that `settle` writes them."""
    buttoning = BUTTONING if has_open_buttons(g) else ()
    allowed = (("collar", has_open_collar(g)), ("sleeves", has_long_sleeves(g)))
    return [*(name for name, fits in allowed if fits), *buttoning]


def rank(g: Garment) -> float:
    """Return the sort key for layering, from the skin outward."""
    over = g["category"] == "dresses" or (g["category"] == "knitwear" and opens(g))
    return TOP_ORDER[g["category"]] + (0.5 if over else 0)


def styles(g: Garment) -> list[str]:
    """Return the tuck styles this top supports."""
    if g["category"] == "outerwear":
        return ["open", "out"] if draw_kind(g) == "blazer" else ["open", "mid", "out"]
    if g["category"] == "underlayers":
        return ["out", "full"]
    loose = ["out", "open"] if opens(g) else ["out"]
    if g["category"] == "dresses":
        return loose
    ralph = ["ralph"] if g["category"] == "shirts" or (opens(g) and draw_kind(g) != "vest") else []
    return [*loose, "full", "front", "half", *ralph, "roll"]


def tuck_style(top: Garment, tuck: Tuck) -> str | None:
    """Return the style for one top, or None if it depends on the other layers."""
    if isinstance(tuck, Mapping) and tuck.get(top["id"]):
        return tuck[top["id"]]
    if top["category"] in ("outerwear", "dresses"):
        return None
    rule = get_look(top).get("tuck", "never")
    named = isinstance(tuck, Collection) and not isinstance(tuck, Mapping) and top["id"] in tuck
    usual = top["category"] == "underlayers" or rule == "tuck-only"
    return "full" if usual or named or (rule == "either" and tuck is True) else None


def parse_style(g: Garment, value: str) -> tuple[str, list[str]]:
    """Split a style such as `full+collar+sleeves` into the tuck style and its extras, and validate it."""
    style, *more = value.split("+")
    if style in styles(g) and all(name in extras(g) for name in more) and sum(name in BUTTONING for name in more) < 2:
        return style, more
    hint = f". You can add {', '.join(f'+{name}' for name in extras(g))}" if extras(g) else ""
    raise closet.ClosetError(f"Replace tuck style {value!r} for {g['id']} with one of {', '.join(styles(g))}{hint}")


def settle(tops: Sequence[Garment], tuck: Tuck, closed: bool = False, tie: bool = False) -> Tucked:
    """Return the final style of each top, given from the skin outward.

    - Jackets, and a shirt worn as the outer layer, hang open over other layers unless `closed` is set.
    - Tucking a layer also tucks the layers under it.
    - A top over a dress can't be tucked.
    - `+collar` is dropped for open fronts, ralph tucks, and shirts worn with a tie.
    - Rolling the sleeves of a layer also rolls the long sleeves under it.
    - Open buttons, such as `+bottom1`, only apply to a closed cardigan that hangs out.
    """
    out: Tucked = {}
    over = rolled = False  # whether a layer above is tucked in, or has its sleeves rolled
    for n, g in reversed(list(enumerate(tops))):
        shirt, jacket = g["category"] == "shirts", g["category"] == "outerwear"
        hangs = jacket or (shirt and n == len(tops) - 1 and not tie)
        usual = "open" if hangs and n and not closed and "open" in styles(g) else "out"
        style, more = parse_style(g, tuck_style(g, tuck) or usual)
        if style in TUCKS and any(t["category"] == "dresses" for t in tops[:n]):
            style = "out"
        if over and not jacket:
            style = "full"
        over = over or style in TUCKS
        rolled = rolled or "sleeves" in more
        keeps = {
            "collar": "collar" in more and style not in ("open", "ralph") and not (tie and shirt),
            "sleeves": rolled,
            **{name: name in more and style == "out" for name in BUTTONING},
        }
        out[g["id"]] = "+".join([style, *(name for name in extras(g) if keeps[name])])
    return dict(reversed(out.items()))


def choose(
    ids: Sequence[str], tuck: Tuck = None, as_listed: bool = False, closed: bool = False
) -> tuple[list[Garment], list[Garment], Tucked]:
    """Return the outfit's garments, its tops from the skin outward, and the style of each top.

    Owned pieces with `always_worn` are added. `as_listed` keeps the tops in the order of `ids`.
    """
    known: dict[str, Garment] = closet.garments()
    if unknown := [i for i in ids if i not in known]:
        raise closet.ClosetError(f"unknown id: {', '.join(unknown)}. Find ids with `lookbook list <text>`")
    always = [i for i, g in known.items() if g.get("always_worn") and g["owned"] and i not in ids]
    pieces = [known[i] for i in [*ids, *always]]
    tops = [g for g in pieces if g["category"] in TOP_ORDER]
    if not as_listed:
        tops.sort(key=rank)
    return pieces, tops, settle(tops, tuck, closed, any(g["category"] == "ties" for g in pieces))


def read_tuck(words: Iterable[str]) -> Tucked:
    """Parse `id` and `id:style` arguments. The style defaults to `full`."""
    return {i: style or "full" for i, _, style in (w.partition(":") for w in words)}
