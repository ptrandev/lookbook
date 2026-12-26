"""Draw garments and outfits with draw.js, and render outfits as photos beside the drawing."""

import atexit
import functools
import io
import json
import threading
from collections.abc import Sequence
from typing import TYPE_CHECKING, Any, TypeAlias

from PIL import Image, ImageDraw

import lookbook
from lookbook import body, closet, flatlay
from lookbook.flatlay.rules import Tuck
from lookbook.flatlay.sizes import measured
from lookbook.types import Garment, JsonDict, Look, Tucked

if TYPE_CHECKING:
    from py_mini_racer import MiniRacer

Picture: TypeAlias = Image.Image

SLOTS = {
    "trousers": "bottom",
    "skirts": "bottom",
    "footwear": "shoes",
    "belts": "belt",
    "hats": "hat",
    "scarves": "scarf",
    "ties": "tie",
    "watches": "watch",
    "eyewear": "eyewear",
}
# Ease per side, in tenths of an inch.
FITS = {"slim": 3, "regular": 6, "relaxed": 8.5, "boxy": 11.5, "oversized": 14}
LAYER_EASE = {"outerwear": 4, "knitwear": 1, "fleece": 1}
SKIRT_SHAPES = ("pencil", "straight", "a-line", "pleated", "full")
DRESS_SHAPES = ("straight", "fitted", "a-line", "full", "wrap")

MARGIN, CELL = 34, 92  # pixels

LOCK = threading.Lock()  # MiniRacer handles one call at a time
_sent: tuple[str, str] | None = None  # the body and marks that draw.js has now


def number(value: object) -> float | None:
    return value if isinstance(value, (int, float)) else None


def room(g: Garment) -> float:
    """Return the ease of a top per side, in tenths of an inch.

    Only about half of the extra cloth shows as width, the rest falls in folds. Without a measured chest, use the fit.
    """
    m = g.get("measurements")
    sizes = m if isinstance(m, dict) and m.get("type") != "body" else {}
    around = number(sizes.get("chest_circumference")) or number(sizes.get("chest"))
    chest = number(sizes.get("chest_flat")) or (around / 2 if around else None)
    if chest:
        ease = min(20, max(0, (chest / body.scale() - body.frame()["chest"] / 2) * 2.75))
    else:
        words = [(text or "").split(" ")[0] for text in (g.get("on_me", {}).get("fit"), g.get("look", {}).get("cut"))]
        ease = next((FITS[word] for word in words if word in FITS), FITS["regular"])
    return round(ease + LAYER_EASE.get(g["category"], 0), 1)


def shape(look: Look, shapes: Sequence[str]) -> str:
    return look["shape"] if look.get("shape") in shapes else "straight"


def top_part(g: Garment, look: Look) -> JsonDict:
    sleeve = flatlay.sleeve(g)
    out = {
        "len": flatlay.inches(g)[0],
        "e": room(g),
        "cut": look.get("cut"),
        "neck": look.get("neckline_collar"),
        "hem": look.get("hem"),
        "shoulder": look.get("shoulder"),
        "layer": flatlay.LAYER[g["category"]].capitalize(),
        "long": g["category"] == "outerwear" or sleeve.startswith("long"),
    }
    if g["category"] == "dresses":
        out |= {"shape": shape(look, DRESS_SHAPES), "sleeveless": sleeve.startswith("sleeveless")}
    return out


def bottom_part(g: Garment, look: Look) -> JsonDict:
    if g["category"] == "skirts":
        return {"waist": flatlay.waistband(g), "len": flatlay.inches(g)[0], "shape": shape(look, SKIRT_SHAPES)}
    out: JsonDict = {"rise": flatlay.rise(g), "waist": flatlay.waistband(g), "inseam": frame_size(g, "inseam")}
    if "leg_opening_status" not in (g.get("measurements") or {}):  # set when the opening is only a guess
        out["opening"] = frame_size(g, "leg_opening_flat", "leg_opening")
    return out


def frame_size(g: Garment, *keys: str) -> float | None:
    size = measured(g, *keys)
    return None if size is None else round(size, 3)


def part(g: Garment) -> JsonDict:
    """Return the input of draw.js for one garment: cut, sizes, and the `draw` entry."""
    look, category = g.get("look") or Look(), g["category"]
    slot = "top" if category in flatlay.TOP_ORDER else SLOTS[category]
    out: JsonDict = {"id": g["id"], "name": closet.title(g), "slot": slot}
    if slot == "top":
        out |= top_part(g, look)
    elif slot == "bottom":
        out |= bottom_part(g, look)
    elif slot == "tie":
        width = look.get("width_mm")
        out |= {"width_mm": round(width / body.scale(), 1) if width else None, "end": look.get("end")}
    drawn = dict(g["draw"]) if closet.drawable(g) else {"k": closet.DRAWN[category][0], "col": "#c4c4c4"}
    return {k: v for k, v in out.items() if v is not None} | drawn


@functools.cache
def engine() -> "MiniRacer":
    """Return a JavaScript engine with draw.js loaded."""
    from py_mini_racer import MiniRacer

    js = MiniRacer()
    atexit.register(js.close)  # without this, Python 3.13 hangs at exit
    js.eval((lookbook.WEB / "draw.js").read_text(encoding="utf-8") + ";0")
    return js


def ask(call: str) -> Any:
    """Return the result of `Draw.<call>`, after sending the current body and marks if they changed."""
    from py_mini_racer import JSEvalException

    global _sent
    current = json.dumps(body.frame()), json.dumps(closet.marks())
    with LOCK:
        try:
            if current != _sent:
                engine().eval(f"Draw.body({current[0]}); Draw.marks({current[1]}); 0")
                _sent = current
            return json.loads(str(engine().eval(f"JSON.stringify(Draw.{call})")))
        except JSEvalException as e:
            reason = str(e).strip().splitlines()[0]
            raise closet.ClosetError(f"draw.js failed ({reason}), so check the `draw` entries") from e


def arguments(*values: object) -> str:
    return ", ".join(json.dumps(v) for v in values)


def picture(svg: str, height: int) -> Picture:
    """Render an SVG on a transparent background."""
    import resvg_py

    file = ask(f"file({arguments(svg)})")
    return Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=file, height=height)))).convert("RGBA")


def looks(
    pieces: Sequence[Garment], tuck: Tucked | None = None, each: bool = False, height: int = 1100
) -> list[tuple[Picture, str]]:
    """Return (picture, label) for the outfit. `each` adds a figure for each layer that comes off."""
    views = ask(f"looks({arguments([part(g) for g in pieces], tuck or {}, each)})")
    return [(picture(view["svg"], height), view["label"]) for view in views]


def piece(g: Garment, height: int = 400) -> Picture:
    return picture(ask(f"piece({arguments(part(g))})"), height)


def alone(
    g: Garment, ppi: int = 17, style: str = "out", waist: float | None = None, back: bool | None = True
) -> tuple[Picture, int, int]:
    """Return (image, left, top) for one drawn garment, relative to the center line and the neck point.

    `waist` is the waistband height in inches below the neck point. `back` draws the inside of the back in an opening.
    False keeps only the collar band behind the neck, None leaves that out too.
    """
    waist_y = 150 + 10 * (17.5 if waist is None else waist)
    # Draw.alone returns a box of 40 by 77 inches, with the neck point 20 from the left and 15 from the top.
    im = picture(ask(f"alone({arguments(part(g), style, waist_y, back)})"), round(77 * ppi))
    box = im.getbbox() or (0, 0, 1, 1)
    return im.crop(box), box[0] - round(20 * ppi), box[1] - round(15 * ppi)


def legend_image(g: Garment) -> Picture:
    path = closet.cutout(g["id"])
    im = Image.open(path).convert("RGBA") if path.exists() else piece(g, CELL)
    im.thumbnail((CELL, CELL), Image.Resampling.LANCZOS)
    return im


def render_legend(pieces: Sequence[Garment]) -> Picture:
    """Return the list of garments, each with its image and name."""
    f, small = flatlay.font(17), flatlay.font(14)
    names = [(g, flatlay.wrap(flatlay.describe(g), f, 330)) for g in flatlay.in_order(pieces)]
    rows = [max(CELL, len(lines) * 21 + 24) + 14 for _, lines in names]
    out = Image.new("RGBA", (CELL + 346, sum(rows)), flatlay.PAPER)
    d = ImageDraw.Draw(out)
    y = 0
    for (g, lines), row in zip(names, rows, strict=True):
        im = legend_image(g)
        out.alpha_composite(im, (round((CELL - im.width) / 2), round(y + (CELL - im.height) / 2)))
        for i, line in enumerate(lines):
            d.text((CELL + 16, y + 8 + i * 21), line, font=f, fill=flatlay.INK)
        d.text((CELL + 16, y + 10 + len(lines) * 21), flatlay.remark(g), font=small, fill=flatlay.SOFT)
        y += row
    return out


def render(
    ids: Sequence[str],
    title: str = "",
    tuck: Tuck = None,
    legend: bool = True,
    closed: bool = False,
    as_listed: bool = False,
    each_layer: bool = False,
) -> Picture:
    """Return an image of an outfit: the photos, the drawing at the same scale, and a list of the garments.

    `each_layer` adds a row for each layer that comes off.
    """
    pieces, tops, tucked = flatlay.choose(ids, tuck, as_listed, closed)
    rest = [g for g in pieces if g["category"] not in flatlay.TOP_ORDER]
    photos = [flatlay.spread(pieces, tops, tucked, n, not each_layer) for n, _ in flatlay.views(tops, each_layer)]
    drawings = looks([*tops, *rest], tucked, each_layer, photos[0].height)
    names = render_legend(pieces) if legend else None

    head = 78 if title else 24
    row = photos[0].height + (52 if each_layer else 20)
    x = MARGIN + photos[0].width + drawings[0][0].width
    width = x + MARGIN + (names.width + 20 if names else 0)
    height = head + max(row * len(photos), names.height + 20 if names else 0)
    canvas = Image.new("RGBA", (width, height), flatlay.PAPER)
    d = ImageDraw.Draw(canvas)
    if title:
        d.text((MARGIN, 24), title, font=flatlay.font(34), fill=flatlay.INK)
    for n, (photo, (im, label)) in enumerate(zip(photos, drawings, strict=True)):
        top = head + n * row
        canvas.alpha_composite(photo, (MARGIN, top))
        canvas.alpha_composite(im, (MARGIN + photo.width, top))
        center = (MARGIN + x) / 2, top + photo.height + 16
        d.text(center, label, font=flatlay.font(24), fill=flatlay.SOFT, anchor="mm")
    if names:
        canvas.alpha_composite(names, (x + 20, head + 10))
    return canvas.convert("RGB")
