"""Write the files of the drawn demo closet in src/lookbook/demo.

uv run python scripts/demos/drawn.py [folder]
"""

import json
import sys
from collections.abc import Iterable
from pathlib import Path
from typing import Any

DEMO = Path(__file__).resolve().parents[2] / "src" / "lookbook" / "demo"
FOLDER = Path(sys.argv[1]) if len(sys.argv) > 1 else DEMO

Json = dict[str, Any]


def write(name: str, data: Json) -> None:
    file = FOLDER / name
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


# (warmth, waterproof, windproof, breathable, formality)
def garment(
    gid: str,
    item: str,
    color: str,
    fabric: str,
    weather: tuple[int, bool, bool, bool, int],
    look: Json,
    draw: Json,
    measurements: Json | None = None,
    fit: str | None = "regular",
    size: str | None = "M",
    easy: bool = True,
    **more: Any,
) -> Json:
    warmth, wet, wind, air, formal = weather
    out = {
        "id": gid,
        "brand": "Demo",
        "item": item,
        "color": color,
        "fabric": fabric,
        "warmth": warmth,
        "waterproof": wet,
        "windproof": wind,
        "breathable": air,
        "formality": formal,
        "easy_off": easy,
    }
    if size:
        out |= {"size": size, "size_confidence": "high"}
    out["look"] = look
    if fit:
        out["on_me"] = {"fit": fit}
    if measurements:
        out["measurements"] = {**measurements, "type": "garment", "source": "tape measure, laid flat"}
    return out | more | {"draw": draw}


def top(
    weight: str,
    cut: str,
    drape: str,
    texture: str,
    length: str,
    sleeve: str,
    neck: str,
    hem: str,
    shoulder: str = "set-in",
    **more: Any,
) -> Json:
    return {
        "weight": weight,
        "cut": cut,
        "drape": drape,
        "texture": texture,
        "body_length": length,
        "shoulder": shoulder,
        "sleeve": sleeve,
        "neckline_collar": neck,
        "hem": hem,
        **more,
    }


def pants(
    weight: str,
    cut: str,
    drape: str,
    texture: str,
    rise: str,
    shape: str,
    opening: str,
    brk: str,
    band: str,
    pleats: str,
) -> Json:
    return {
        "weight": weight,
        "cut": cut,
        "drape": drape,
        "texture": texture,
        "rise": rise,
        "seat_thigh": cut,
        "leg_shape": shape,
        "leg_opening": opening,
        "length_break": brk,
        "waistband": band,
        "pleats": pleats,
    }


def skirt(weight: str, drape: str, texture: str, rise: str, shape: str, length: str) -> Json:
    return {
        "weight": weight,
        "cut": "regular",
        "drape": drape,
        "texture": texture,
        "rise": rise,
        "shape": shape,
        "length": length,
    }


def dress(weight: str, cut: str, drape: str, texture: str, shape: str, length: str, sleeve: str, neck: str) -> Json:
    return {
        "weight": weight,
        "cut": cut,
        "drape": drape,
        "texture": texture,
        "shape": shape,
        "length": length,
        "sleeve": sleeve,
        "neckline_collar": neck,
    }


def coat(
    weight: str,
    cut: str,
    drape: str,
    texture: str,
    length: str,
    bulk: str,
    closure: str,
    collar: str,
    room: str = "fits a sweater",
) -> Json:
    return {
        "weight": weight,
        "cut": cut,
        "drape": drape,
        "texture": texture,
        "length": length,
        "bulk": bulk,
        "closure": closure,
        "collar_hood": collar,
        "shoulder": "set-in",
        "layering_room": room,
    }


def shoe(weight: str, texture: str, profile: str, toe: str, sole: str, shaft: str) -> Json:
    return {
        "weight": weight,
        "cut": "regular",
        "drape": "structured",
        "texture": texture,
        "profile": profile,
        "toe": toe,
        "sole": sole,
        "shaft": shaft,
        "pairs_with_leg": "any",
    }


def small(weight: str, drape: str, texture: str, **more: Any) -> Json:
    return {"weight": weight, "drape": drape, "texture": texture, **more}


WARDROBE: Json = {
    "trousers": [
        garment(
            "chino-navy-pleated",
            "pleated chinos",
            "navy",
            "cotton twill",
            (3, False, False, True, 2),
            pants(
                "mid", "relaxed", "structured", "matte", "high", "wide", "wide", "slight break", "belt loops", "single"
            ),
            {"k": "chino", "col": "#2b3547", "crease": 1, "pleat": 1},
            {"front_rise": 12.5, "inseam": 29.5, "leg_opening_flat": 9},
            fit="relaxed",
            size="32",
        ),
        garment(
            "jeans-mid-blue-straight",
            "straight jeans",
            "mid blue",
            "cotton denim",
            (3, False, False, True, 1),
            pants(
                "mid",
                "regular",
                "structured",
                "textured",
                "mid",
                "straight",
                "medium",
                "no break",
                "belt loops",
                "none",
            ),
            {"k": "jeans", "col": "#4a6785", "pat": "denim"},
            {"front_rise": 11, "inseam": 30, "leg_opening_flat": 7.75},
            size="32",
        ),
        garment(
            "fatigue-olive",
            "fatigue trousers",
            "olive",
            "cotton sateen",
            (3, False, False, True, 1),
            pants("mid", "relaxed", "crisp", "matte", "high", "straight", "medium", "no break", "belt loops", "none"),
            {"k": "fatigue", "col": "#5c5e43"},
            {"front_rise": 12, "inseam": 29, "leg_opening_flat": 8.5},
            fit="relaxed",
            size="32",
        ),
        garment(
            "trousers-charcoal-wool",
            "tailored wool trousers",
            "charcoal",
            "wool flannel",
            (4, False, False, True, 3),
            pants(
                "mid",
                "regular",
                "structured",
                "brushed",
                "high",
                "tapered",
                "medium",
                "slight break",
                "side adjusters",
                "single",
            ),
            {"k": "chino", "col": "#3a3b40", "pat": "heather", "crease": 1, "adjust": 1},
            {"front_rise": 12, "inseam": 30, "leg_opening_flat": 7.5},
            size="32",
        ),
    ],
    "skirts": [
        garment(
            "skirt-charcoal-pleated",
            "pleated midi skirt",
            "charcoal",
            "wool blend",
            (3, False, False, True, 2),
            skirt("mid", "fluid", "matte", "high", "pleated", "midi"),
            {"k": "skirt", "col": "#404147"},
            {"length": 29},
        ),
        garment(
            "skirt-camel-a-line",
            "a-line mini skirt",
            "camel",
            "cotton corduroy",
            (2, False, False, True, 1),
            skirt("mid", "structured", "ribbed", "high", "a-line", "mini"),
            {"k": "skirt", "col": "#b08a5e", "pat": "rib"},
            {"length": 17},
        ),
        garment(
            "skirt-navy-pencil",
            "pencil skirt",
            "navy",
            "wool crepe",
            (2, False, False, True, 3),
            skirt("mid", "structured", "smooth", "high", "pencil", "knee"),
            {"k": "skirt", "col": "#253149", "pat": "crepe"},
            {"length": 23},
        ),
    ],
    "dresses": [
        garment(
            "dress-rust-wrap",
            "wrap midi dress",
            "rust",
            "viscose crepe",
            (2, False, False, True, 2),
            dress("light", "regular", "fluid", "matte", "wrap", "midi", "long fitted", "v"),
            {"k": "dress", "col": "#9a5138", "pat": "crepe"},
            {"body_length": 45},
            easy=False,
        ),
        garment(
            "dress-navy-fitted",
            "short-sleeve fitted dress",
            "navy",
            "cotton jersey",
            (2, False, False, True, 2),
            dress("mid", "slim", "soft", "smooth", "fitted", "knee", "short", "crew"),
            {"k": "dress", "col": "#2c3852"},
            {"body_length": 38},
            fit="slim",
            easy=False,
        ),
        garment(
            "dress-oatmeal-shirt",
            "shirt dress",
            "oatmeal",
            "linen",
            (2, False, False, True, 2),
            dress("light", "relaxed", "soft", "slubby", "a-line", "midi", "long roomy", "point"),
            {"k": "dress", "col": "#cbbda3", "pat": "linen", "btn": "#6b5138"},
            {"body_length": 44},
            fit="relaxed",
        ),
    ],
    "shirts": [
        garment(
            "shirt-white-oxford",
            "oxford button-down shirt",
            "white",
            "cotton oxford",
            (2, False, False, True, 2),
            top("mid", "regular", "crisp", "textured", "hip", "long fitted", "button-down", "curved", tuck="either"),
            {"k": "shirt", "col": "#f4f2ec", "pat": "oxford", "pocket": 1},
            {"body_length": 29, "chest_flat": 21},
        ),
        garment(
            "shirt-blue-dress",
            "dress shirt",
            "pale blue",
            "cotton poplin",
            (2, False, False, True, 3),
            top("light", "slim", "crisp", "smooth", "long", "long fitted", "point", "curved", tuck="tuck-only"),
            {"k": "shirt", "col": "#c3d3e4"},
            {"body_length": 30.5, "chest_flat": 20},
            fit="slim",
        ),
        garment(
            "shirt-sage-camp",
            "camp-collar shirt",
            "sage",
            "linen and cotton",
            (1, False, False, True, 1),
            top(
                "very light",
                "boxy",
                "fluid",
                "slubby",
                "waist",
                "short",
                "camp",
                "straight",
                shoulder="dropped",
                tuck="untucked-only",
            ),
            {"k": "shirt", "col": "#8e9a83", "pat": "linen"},
            {"body_length": 27, "chest_flat": 23},
            fit="boxy",
        ),
    ],
    "tshirts": [
        garment(
            "tee-white-crew",
            "crew-neck T-shirt",
            "white",
            "cotton jersey",
            (1, False, False, True, 1),
            top("light", "regular", "soft", "smooth", "hip", "short", "crew", "straight", tuck="either"),
            {"k": "tee", "col": "#f7f5f0"},
            {"body_length": 27, "chest_flat": 20},
            easy=False,
        ),
        garment(
            "tee-navy-sun",
            "T-shirt with a small sun",
            "navy",
            "cotton jersey",
            (1, False, False, True, 1),
            top("mid", "regular", "soft", "matte", "hip", "short", "crew", "straight", tuck="either"),
            {"k": "tee", "col": "#2d3a55", "mark": "sun"},
            {"body_length": 27, "chest_flat": 20.5},
            easy=False,
        ),
        garment(
            "tee-charcoal-long-sleeve",
            "long-sleeve pocket T-shirt",
            "charcoal",
            "cotton slub jersey",
            (2, False, False, True, 1),
            top(
                "mid",
                "relaxed",
                "soft",
                "slubby",
                "hip",
                "long roomy",
                "crew",
                "straight",
                shoulder="dropped",
                tuck="either",
            ),
            {"k": "tee", "col": "#46474c", "pat": "heather", "pocket": 1},
            {"body_length": 27.5, "chest_flat": 22},
            fit="relaxed",
            easy=False,
        ),
    ],
    "polos": [
        garment(
            "polo-slate-pique",
            "piqué polo shirt",
            "slate blue",
            "cotton piqué",
            (1, False, False, True, 2),
            top("light", "regular", "soft", "piqué", "hip", "short", "polo", "split", tuck="either"),
            {"k": "polo", "col": "#566a80", "pat": "pique"},
            {"body_length": 27, "chest_flat": 20},
            easy=False,
        ),
    ],
    "underlayers": [
        garment(
            "tank-white-ribbed",
            "ribbed tank top",
            "white",
            "cotton rib",
            (1, False, False, True, 1),
            top("very light", "slim", "soft", "ribbed", "hip", "sleeveless", "scoop", "straight"),
            {"k": "tank", "col": "#efece5", "pat": "rib"},
            {"body_length": 26, "chest_flat": 15},
            fit="slim",
            easy=False,
        ),
    ],
    "knitwear": [
        garment(
            "sweater-oatmeal-crew",
            "crew-neck lambswool sweater",
            "oatmeal",
            "lambswool",
            (4, False, False, True, 2),
            top("mid", "regular", "soft", "matte", "hip", "long fitted", "crew", "ribbed", gauge="mid", tuck="either"),
            {"k": "sweater", "col": "#c6b69a", "pat": "knit"},
            {"body_length": 26, "chest_flat": 21},
            easy=False,
        ),
        garment(
            "sweater-forest-v-neck",
            "v-neck merino sweater",
            "forest green",
            "merino wool",
            (3, False, False, True, 2),
            top("light", "slim", "soft", "smooth", "hip", "long fitted", "v", "ribbed", gauge="fine", tuck="either"),
            {"k": "sweater", "col": "#3c4f41"},
            {"body_length": 26, "chest_flat": 20},
            fit="slim",
            easy=False,
        ),
        garment(
            "cardigan-camel",
            "lambswool cardigan",
            "camel",
            "lambswool",
            (3, False, False, True, 2),
            top("mid", "relaxed", "soft", "brushed", "hip", "long roomy", "v", "ribbed", gauge="mid", tuck="either"),
            {"k": "cardigan", "col": "#b39166", "btn": "#4a3524", "pocket": 1},
            {"body_length": 27, "chest_flat": 22},
            fit="relaxed",
        ),
        garment(
            "cardigan-navy-ribbed",
            "ribbed cardigan",
            "navy",
            "cotton",
            (2, False, False, True, 2),
            top("mid", "regular", "soft", "ribbed", "hip", "long fitted", "v", "ribbed", gauge="mid", tuck="either"),
            {"k": "cardigan", "col": "#29334a", "pat": "rib", "btn": "#c9b48f"},
            {"body_length": 26, "chest_flat": 21},
        ),
    ],
    "fleece": [
        garment(
            "fleece-stone-crew",
            "fleece sweatshirt",
            "stone",
            "recycled polyester fleece",
            (3, False, False, False, 1),
            top("mid", "boxy", "soft", "brushed", "waist", "long roomy", "crew", "ribbed", shoulder="raglan"),
            {"k": "sweater", "col": "#a79f91", "pat": "heather"},
            {"body_length": 26, "chest_flat": 23},
            fit="boxy",
            easy=False,
        ),
    ],
    "outerwear": [
        garment(
            "jacket-brown-zip",
            "zip jacket",
            "dark brown",
            "waxed cotton",
            (3, False, True, False, 2),
            coat("mid", "regular", "structured", "matte", "hip", "thin", "zip", "fold-down"),
            {"k": "jacket", "col": "#584536", "zip": "#b9a27a"},
            {"body_length": 27, "chest_flat": 23},
        ),
        garment(
            "bomber-olive",
            "bomber jacket",
            "olive",
            "nylon",
            (3, False, True, False, 1),
            coat("light", "relaxed", "crisp", "smooth", "waist", "mid", "zip", "stand"),
            {"k": "bomber", "col": "#565a41", "trim": "#46492f"},
            {"body_length": 25.5, "chest_flat": 24},
            fit="relaxed",
        ),
        garment(
            "parka-charcoal-hood",
            "hooded parka",
            "charcoal",
            "cotton and nylon",
            (5, True, True, False, 1),
            coat(
                "heavy", "relaxed", "structured", "matte", "mid-thigh", "puffy", "mixed", "hood", "fits a chunky knit"
            ),
            {"k": "parka", "col": "#3b3e44", "hood": 1},
            {"body_length": 33, "chest_flat": 25},
            fit="relaxed",
        ),
        garment(
            "blazer-navy-hopsack",
            "unstructured blazer",
            "navy",
            "wool hopsack",
            (3, False, False, True, 3),
            coat("mid", "regular", "structured", "textured", "hip", "thin", "button", "fold-down"),
            {"k": "blazer", "col": "#2a3650", "pat": "heather"},
            {"body_length": 29, "chest_flat": 21},
        ),
    ],
    "footwear": [
        garment(
            "sneakers-cream",
            "low sneakers",
            "cream",
            "leather and suede",
            (2, False, False, True, 1),
            shoe("light", "smooth", "medium", "round", "medium", "low"),
            {"k": "runner", "col": "#e4ded1", "sole": "#eee9df", "thick": 11, "lace": "#cfc6b5"},
            fit=None,
            size="9",
        ),
        garment(
            "derbies-brown",
            "derby shoes",
            "brown",
            "leather",
            (3, False, False, False, 3),
            shoe("mid", "smooth", "sleek", "almond", "thin", "low"),
            {"k": "derby", "col": "#6a472f", "sole": "#3b2a1e"},
            fit=None,
            size="9",
        ),
        garment(
            "chelsea-boots-black",
            "Chelsea boots",
            "black",
            "leather",
            (4, True, False, False, 2),
            shoe("mid", "smooth", "sleek", "round", "medium", "Chelsea"),
            {"k": "chelsea", "col": "#27262a", "sole": "#1b1a1d"},
            fit=None,
            size="9",
        ),
    ],
    "hats": [
        garment(
            "cap-navy",
            "cotton cap",
            "navy",
            "cotton twill",
            (1, False, False, True, 1),
            {
                "weight": "light",
                "cut": "regular",
                "drape": "soft",
                "texture": "matte",
                "crown": "mid",
                "brim": "curved",
                "structure": "unstructured",
            },
            {"k": "cap", "col": "#2b3650"},
            fit=None,
            size=None,
        ),
        garment(
            "beanie-rust",
            "ribbed beanie",
            "rust",
            "merino wool",
            (4, False, False, True, 1),
            {
                "weight": "mid",
                "cut": "regular",
                "drape": "soft",
                "texture": "ribbed",
                "beanie_style": "cuffed",
                "gauge": "mid",
            },
            {"k": "beanie", "col": "#94503a"},
            fit=None,
            size=None,
        ),
    ],
    "scarves": [
        garment(
            "scarf-gray-wool",
            "brushed wool scarf",
            "light gray",
            "wool",
            (4, False, True, True, 2),
            small("mid", "soft", "brushed", knit_or_weave="woven", size="medium"),
            {"k": "scarf", "col": "#b4b1aa", "pat": "heather", "fringe": True},
            fit=None,
            size=None,
        ),
    ],
    "ties": [
        garment(
            "tie-wine-knit",
            "knit tie",
            "wine",
            "silk",
            (0, False, False, True, 3),
            small("mid", "structured", "textured", knit_or_weave="knit", width_mm=65, end="square"),
            {"k": "tie", "col": "#6b2f37", "pat": "knit"},
            fit=None,
            size=None,
        ),
    ],
    "belts": [
        garment(
            "belt-brown-leather",
            "leather belt",
            "dark brown",
            "leather",
            (0, False, False, False, 2),
            small("mid", "structured", "smooth", width_mm=32, buckle_finish="brushed brass", leather_finish="smooth"),
            {"k": "belt", "col": "#4a3323", "metal": "#b39355"},
            fit=None,
            size="32",
        ),
    ],
    "watches": [
        garment(
            "watch-steel-cream",
            "steel watch with a leather strap",
            "cream dial",
            "steel and leather",
            (0, True, False, True, 2),
            {"weight": "light", "profile": "sleek"},
            {"k": "watch", "dial": "#efeade", "strap": "#5a3f2c", "hands": "#2a2a2e"},
            {"case_width_mm": 36, "band_width_mm": 18},
            fit=None,
            size=None,
        ),
    ],
    "eyewear": [
        garment(
            "glasses-thin-steel",
            "thin metal glasses",
            "steel",
            "stainless steel",
            (0, False, False, True, 2),
            {"weight": "very light", "profile": "thin wire", "shape": "soft rectangle", "rim": "full"},
            {"k": "glasses"},
            fit=None,
            size=None,
        ),
        garment(
            "glasses-tortoise",
            "round acetate glasses",
            "tortoiseshell",
            "acetate",
            (0, False, False, True, 1),
            {"weight": "light", "profile": "medium", "shape": "round", "rim": "full"},
            {"k": "glasses", "col": "#6e4527"},
            fit=None,
            size=None,
        ),
    ],
}
write("wardrobe.json", WARDROBE)


def wish(
    gid: str,
    category: str,
    item: str,
    color: str,
    target: Json,
    why: str,
    draw: Json,
    look: Json,
    priority: int = 2,
) -> Json:
    return {
        "id": gid,
        "category": category,
        "item": item,
        "status": "hunting",
        "priority": priority,
        "target": {"color": color, **target},
        "style_rationale": why,
        "added": "2026-12-01",
        "look": look,
        "draw": draw,
    }


write(
    "wishlist.json",
    {
        "items": [
            wish(
                "wish-overshirt-tan",
                "shirts",
                "wool overshirt",
                "tan",
                {"size": "M", "material": "wool blend", "price_ceiling_cad": 140},
                "Fills the gap between a shirt and a jacket, and goes with both pairs of blue trousers.",
                {"k": "shirt", "col": "#a9875f", "pat": "heather", "pocket": 1},
                top(
                    "mid",
                    "relaxed",
                    "structured",
                    "brushed",
                    "hip",
                    "long roomy",
                    "point",
                    "straight",
                    tuck="untucked-only",
                ),
                1,
            ),
            wish(
                "wish-boots-tan-suede",
                "footwear",
                "suede Chelsea boots",
                "tan",
                {"size": "9", "material": "suede", "price_ceiling_cad": 220},
                "A warmer brown shoe for jeans and olive trousers.",
                {"k": "chelsea", "col": "#a37a52", "sole": "#4a3524"},
                shoe("mid", "brushed", "sleek", "almond", "medium", "Chelsea"),
            ),
            wish(
                "wish-scarf-green",
                "scarves",
                "lambswool scarf",
                "moss green",
                {"material": "lambswool", "price_ceiling_cad": 60},
                "A second color for winter coats.",
                {"k": "scarf", "col": "#6d7254", "pat": "heather", "fringe": True},
                small("mid", "soft", "brushed", knit_or_weave="woven", size="medium"),
                3,
            ),
        ]
    },
)
write(
    "retired.json",
    {
        "items": [
            garment(
                "tee-gray-heather-old",
                "crew-neck T-shirt",
                "gray",
                "cotton and polyester",
                (1, False, False, True, 1),
                top("light", "slim", "soft", "matte", "hip", "short", "crew", "straight", tuck="either"),
                {"k": "tee", "col": "#a9a9a7", "pat": "heather"},
                {"body_length": 27},
                easy=False,
                category="tshirts",
                retired="2026-11-08",
            ),
        ]
    },
)
write(
    "lookbook.json",
    {
        "body": {
            "height_in": 68,
            "build": "regular",
            "shape": "straight",
            "skin": "#dba982",
            "hair": {"style": "short", "color": "#3a271d"},
        },
        "city": {"name": "Copenhagen", "latitude": 55.68, "longitude": 12.57},
    },
)
write(
    "marks.json",
    {
        "sun": '<circle cx="180" cy="230" r="8" fill="#e3b45c"/><path d="M180 215v4M180 241v4M165 230h4M191 230h4'
        'M169.4 219.4l2.8 2.8M187.8 237.8l2.8 2.8M190.6 219.4l-2.8 2.8M172.2 237.8l-2.8 2.8" fill="none" '
        'stroke="#e3b45c" stroke-width="2.6" stroke-linecap="round"/>'
    },
)

GLASSES = "glasses-thin-steel"


def outfit(name: str, ids: list[str], tucked: dict[str, str], added: str) -> Json:
    return {"name": name, "ids": ids, "tucked": tucked, "added": added}


OUTFITS = [
    outfit(
        "Office",
        [
            "shirt-blue-dress",
            "tie-wine-knit",
            "blazer-navy-hopsack",
            "trousers-charcoal-wool",
            "belt-brown-leather",
            "derbies-brown",
            "watch-steel-cream",
            GLASSES,
        ],
        {"shirt-blue-dress": "full", "blazer-navy-hopsack": "open"},
        "2026-11-14",
    ),
    outfit(
        "Weekend",
        ["tee-white-crew", "cardigan-camel", "jeans-mid-blue-straight", "sneakers-cream", GLASSES],
        {"tee-white-crew": "front", "cardigan-camel": "open"},
        "2026-11-20",
    ),
    outfit(
        "Dinner",
        ["dress-rust-wrap", "chelsea-boots-black", "watch-steel-cream", GLASSES],
        {"dress-rust-wrap": "out"},
        "2026-11-28",
    ),
    outfit(
        "Gallery",
        ["sweater-oatmeal-crew", "skirt-charcoal-pleated", "chelsea-boots-black", GLASSES],
        {"sweater-oatmeal-crew": "full"},
        "2026-12-02",
    ),
    outfit(
        "Cold walk",
        [
            "shirt-white-oxford",
            "sweater-forest-v-neck",
            "parka-charcoal-hood",
            "scarf-gray-wool",
            "beanie-rust",
            "fatigue-olive",
            "chelsea-boots-black",
            GLASSES,
        ],
        {"shirt-white-oxford": "full", "sweater-forest-v-neck": "out", "parka-charcoal-hood": "open"},
        "2026-12-09",
    ),
    outfit(
        "Smart casual",
        [
            "shirt-white-oxford",
            "chino-navy-pleated",
            "belt-brown-leather",
            "derbies-brown",
            "watch-steel-cream",
            GLASSES,
        ],
        {"shirt-white-oxford": "full"},
        "2026-12-12",
    ),
    outfit(
        "Errands",
        ["tee-navy-sun", "bomber-olive", "jeans-mid-blue-straight", "cap-navy", "sneakers-cream", GLASSES],
        {"tee-navy-sun": "roll", "bomber-olive": "open"},
        "2026-12-16",
    ),
    outfit(
        "Warm day",
        ["tee-white-crew", "shirt-sage-camp", "chino-navy-pleated", "sneakers-cream", GLASSES],
        {"tee-white-crew": "full", "shirt-sage-camp": "open"},
        "2026-12-20",
    ),
]
write("outfits.json", {"outfits": OUTFITS})
write(
    "days/2026-12-25.json",
    {
        "Casual": {
            "ids": [
                "fleece-stone-crew",
                "jeans-mid-blue-straight",
                "sneakers-cream",
                "parka-charcoal-hood",
                "beanie-rust",
            ]
        },
        "Smart": {
            "ids": [
                "shirt-white-oxford",
                "cardigan-navy-ribbed",
                "trousers-charcoal-wool",
                "derbies-brown",
                "jacket-brown-zip",
                "scarf-gray-wool",
            ],
            "tucked": {"shirt-white-oxford": "full"},
        },
        "Dinner": {"ids": ["dress-navy-fitted", "cardigan-camel", "chelsea-boots-black", "watch-steel-cream"]},
    },
)


def entry(at: str, did: str, text: str, ids: Iterable[str] = (), by: str = "agent") -> Json:
    return {"at": at + "-05:00", "by": by, "did": did, "ids": list(ids), "text": text}


LOG = [
    entry(
        "2026-11-08T10:12:00",
        "retired",
        "Retired the old gray T-shirt, because its collar lost its shape.",
        ["tee-gray-heather-old"],
    ),
    entry("2026-11-14T18:40:00", "outfit saved", "Saved the outfit Office.", OUTFITS[0]["ids"]),
    entry("2026-11-20T09:05:00", "added", "Added a camel cardigan from the receipt.", ["cardigan-camel"]),
    entry("2026-11-20T09:07:00", "outfit saved", "Saved the outfit Weekend.", OUTFITS[1]["ids"], by="page"),
    entry("2026-11-28T17:22:00", "outfit saved", "Saved the outfit Dinner.", OUTFITS[2]["ids"], by="page"),
    entry(
        "2026-12-01T08:30:00",
        "added",
        "Added a tan overshirt, tan boots, and a green scarf to the wishlist.",
        ["wish-overshirt-tan", "wish-boots-tan-suede", "wish-scarf-green"],
    ),
    entry(
        "2026-12-02T12:10:00",
        "changed",
        "Changed the length of the pleated skirt to 29 inches.",
        ["skirt-charcoal-pleated"],
    ),
    entry("2026-12-09T07:45:00", "outfit saved", "Saved the outfit Cold walk.", OUTFITS[4]["ids"]),
    entry("2026-12-12T19:03:00", "outfit saved", "Saved the outfit Smart casual.", OUTFITS[5]["ids"], by="page"),
    entry("2026-12-16T11:30:00", "added", "Added a T-shirt with a small sun, and drew its mark.", ["tee-navy-sun"]),
    entry("2026-12-20T15:16:00", "outfit saved", "Saved the outfit Warm day.", OUTFITS[7]["ids"]),
    entry("2026-12-25T07:00:00", "day", "Suggested three outfits for a cold, dry day.", []),
]
(FOLDER / "activity.jsonl").write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in LOG))
print(sum(len(v) for v in WARDROBE.values()))
