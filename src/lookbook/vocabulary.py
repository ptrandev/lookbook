"""The fields and values of a garment, as `lookbook vocabulary` prints them."""

LOOK = {
    "every piece": {
        "weight": "very light | light | mid | heavy | very heavy",
        "cut": "slim | regular | relaxed | boxy | oversized",
        "drape": "crisp | structured | soft | fluid | stiff",
        "texture": "smooth | matte | slubby | textured | ribbed | cabled | waffle | brushed | piqué | herringbone",
    },
    "underlayers, tshirts, polos, shirts, knitwear, fleece": {
        "body_length": "cropped | waist | hip | below hip | long",
        "shoulder": "set-in | dropped | raglan",
        "sleeve": "sleeveless | short | elbow | long",
        "neckline_collar": "crew | v | mock | button-down | point | spread | camp | polo | scoop | other",
        "hem": "straight | curved | ribbed | split",
        "gauge": "fine | mid | chunky",
        "tuck": "tuck-only | either | untucked-only",
    },
    "dresses": {
        "shape": "straight | fitted | a-line | full | wrap",
        "length": "mini | knee | midi | maxi",
        "sleeve": "sleeveless | short | elbow | long",
        "neckline_collar": "crew | v | scoop | point | camp | polo | mock | other",
    },
    "trousers": {
        "rise": "low | mid | high",
        "seat_thigh": "slim | regular | roomy",
        "leg_shape": "skinny | slim | straight | tapered | wide | wide-tapered | flared",
        "leg_opening": "narrow | medium | wide",
        "length_break": "cropped/ankle | no break | slight break | full break",
        "waistband": "belt loops | side adjusters | elastic | drawstring",
        "pleats": "none | single | double",
    },
    "skirts": {
        "rise": "low | mid | high",
        "shape": "pencil | straight | a-line | pleated | full",
        "length": "mini | knee | midi | maxi",
        "waistband": "belt loops | elastic | plain",
    },
    "outerwear": {
        "length": "cropped | waist | hip | mid-thigh | knee | below knee",
        "bulk": "thin | mid | puffy | very puffy",
        "closure": "zip | snap | button | toggle | mixed",
        "collar_hood": "none | stand | fold-down | hood | fixed hood | removable hood",
        "shoulder": "set-in | dropped | raglan",
        "layering_room": "tight | fits a sweater | fits a chunky knit",
    },
    "footwear": {
        "profile": "sleek | medium | chunky",
        "toe": "pointed | almond | round | wide-round",
        "sole": "thin | medium | thick/lug",
        "shaft": "low | mid | high/ankle",
        "pairs_with_leg": "slim | straight | wide | any",
    },
    "hats": {
        "crown": "low | mid | high",
        "brim": "curved | flat",
        "structure": "structured | unstructured",
        "beanie_style": "cuffed | fisherman | slouchy | skull",
    },
    "ties": {"width_mm": "a number", "end": "pointed | square"},
    "belts": {
        "width_mm": "a number",
        "leather_finish": "smooth | pebbled | suede",
    },
}
DRAW = {
    "k": "the kind, required. See `categories and kinds`",
    "col": "the main color, lowercase #rrggbb, required. Read it from the photo",
    "pat": "the cloth: oxford, linen, crepe, denim, knit, rib, waffle, mesh, heather, herringbone, pique, seersucker, "
    "cable, stripe, hoops, tartan, argyle, ...",
    "c": "a list with the colors of the pattern",
    "sw, sg": "width of a stripe (or hoop, a horizontal stripe), and distance between stripes",
    "mark": "a print or logo: `small`, `argyle`, or a name from marks.json",
    "pocket, btn, nb": "tops: chest pocket (1), button color, number of buttons",
    "trim, stripes, zip, lining, quilt, hood": "jackets: rib color, stripe color on the rib, zip color, "
    "lining color, height of a quilt row, hood (1)",
    "crease, pleat, adjust, elastic, nohem": "trousers: 1 when present",
    "sil": "trousers: half widths of the leg in tenths of an inch: hip, th, kn, ki, ho, hi. "
    "Only if `look` gives the wrong shape",
    "sole, thick, lace, toe": "shoes: sole color, sole height, lace color, toe color",
    "strap, dial, hands, metal": "watches: strap, dial, and hand colors. Belts: buckle color",
}
FIELDS = {
    "id": "permanent, and not reused: lowercase letters, digits, hyphens. For example demo-tee-navy. "
    "Made from brand, item, and color when it is missing",
    "item": "the type of garment in plain words, required",
    "name": "the name that the shop uses",
    "brand": "the brand",
    "color": "the color in words",
    "fabric": "the material",
    "size": "the size that the owner has",
    "warmth": "1 for hot days to 5 for the coldest days, 0 for accessories without warmth",
    "waterproof, windproof, breathable, easy_off": "true or false. "
    "easy_off: the front opens, or it comes off without undressing",
    "formality": "1 casual, 2 smart-casual, 3 dressy",
    "always_worn": "true for glasses that are part of every outfit",
    "look": "how it is cut. See `look`",
    "on_me": {
        "fit": "how it fits the owner: slim, regular, relaxed, boxy, oversized",
        "length": "where it ends",
    },
    "measurements": "inches, of the garment laid flat: chest_flat, body_length, sleeve, waist, front_rise, inseam, "
    "leg_opening, length. Set type to body for a body chart",
    "draw": "how the drawing shows it. See `draw`",
    "flatlay": {"pair": "shoes: true if the photo shows both shoes"},
    "notes": "anything that helps to choose it",
}

EXAMPLE = {
    "category": "shirts",
    "item": "oxford shirt",
    "brand": "Demo",
    "color": "light blue",
    "fabric": "cotton",
    "size": "M",
    "warmth": 2,
    "formality": 2,
    "easy_off": True,
    "look": {
        "cut": "regular",
        "body_length": "hip",
        "sleeve": "long",
        "neckline_collar": "button-down",
        "hem": "curved",
        "tuck": "either",
    },
    "on_me": {"fit": "regular"},
    "draw": {"k": "shirt", "col": "#b9cfe6", "pat": "oxford", "pocket": 1},
}
