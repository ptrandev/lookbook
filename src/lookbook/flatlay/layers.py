"""Stack tops on the body, from the skin outward. All layers share one size, with the neck point at the top center."""

import functools
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field

from PIL import Image, ImageChops, ImageDraw, ImageFilter

from lookbook.flatlay.masks import (
    Mask,
    Size,
    body_mask,
    fill_neckline,
    half_width,
    hem_row,
    mask_below_shoulders,
    mask_under_sleeveless,
    masks_under_sleeves,
    opaque_mask,
)
from lookbook.flatlay.photo_edits import (
    OPENINGS,
    USUAL_WAIST,
    add_shadow,
    apply_tuck,
    back_lining,
    button_heights,
    closed_buttons,
    open_front,
    open_gap,
    parted_gap,
    ralph_v,
    v_gap,
    v_neck_gap,
)
from lookbook.flatlay.pieces import Picture, Waist, draw_style, has_cutout, short_sleeved, split_at_neck
from lookbook.flatlay.rolled_sleeves import roll_sleeves
from lookbook.flatlay.rules import (
    BUTTONING,
    TUCKS,
    Tuck,
    draw_kind,
    has_collar,
    has_long_sleeves,
    neckline,
    opens,
    settle,
    sleeve,
)
from lookbook.flatlay.sizes import PPI
from lookbook.types import Garment, Tucked

MIN_VISIBLE = 4  # square inches; a visible collar is about 5
MIN_HOOD = 3  # inches above the neck point; collars are shorter


@dataclass
class Layer:
    """One top in the stack."""

    g: Garment
    tuck: str  # a style from `settle`, such as "full+collar"
    closed: Picture  # below the neck point, closed and untucked
    worn: Picture  # drawings already have their style applied, photos don't
    half_width: float  # of the body, in pixels
    body_mask: Mask | None  # used below the hem of the next layer
    has_photo: bool
    image: Picture = field(init=False)

    @property
    def style(self) -> str:
        return self.tuck.partition("+")[0]

    @property
    def opening(self) -> str | None:
        """The key in OPENINGS for a partly open front."""
        opening = "collar" if "collar" in self.extras else self.style
        return opening if opening in OPENINGS else None

    @property
    def extras(self) -> list[str]:
        return self.tuck.split("+")[1:]

    @property
    def rolled(self) -> bool:
        return "sleeves" in self.extras

    @property
    def buttoning(self) -> str | None:
        """The way a cardigan is partly buttoned."""
        return next((name for name in self.extras if name in BUTTONING), None)

    @property
    def is_open(self) -> bool:
        return self.style == "open"

    @property
    def tucked(self) -> bool:
        """Whether the whole hem goes under the trousers."""
        return self.style in ("full", "ralph")

    def apply_mask(self, mask: Mask) -> None:
        self.image.putalpha(ImageChops.multiply(self.image.getchannel("A"), mask))


def dressed(tops: Sequence[Garment], tuck: Tuck, waist: Waist | None = None) -> list[tuple[Picture, bool]]:
    """Return (image, tucked) for each top, masked to its visible parts.

    `tucked` tops go under the trousers. The outermost of them doesn't, because its slack hangs over the waistband.
    """
    layers = build_layers(tops, settle(tops, tuck), waist)
    pictures = [im for layer in layers for im in (layer.closed, layer.worn)]
    size = max(im.width for im in pictures) + 2, max(im.height for im in pictures)
    under: Mask | None = None  # combined alpha of the layers below
    outermost = max((n for n, layer in enumerate(layers) if layer.style in TUCKS), default=-1)
    for n, layer in enumerate(layers):
        below = layers[:n]
        draw_front(layer, below, under, size, waist, last=n == len(layers) - 1)
        if under:
            under = mask_layers_below(layer, below, under, size)
            cut_neckline(layer, below[-1], under, size)
        tuck_layer(layer, below, size, waist)
        if layer.rolled and layer.has_photo:
            roll_sleeves(layer.image, layer.closed)
        if (layer.opening or layer.buttoning) and below:
            edge = layer.image.getchannel("A").filter(ImageFilter.GaussianBlur(0.3 * PPI))
            add_shadow(below[-1].image, edge.point(lambda a: a * 80 // 255))
        alpha = layer.image.getchannel("A")
        under = ImageChops.lighter(under, alpha) if under else alpha
    return [(layer.image, layer.tucked and n < outermost) for n, layer in enumerate(layers)]


def build_layers(tops: Sequence[Garment], styles: Tucked, waist: Waist | None) -> list[Layer]:
    out = []
    for n, g in enumerate(tops):
        photo, last, back = has_cutout(g), n == len(tops) - 1, n == 0
        closed = split_at_neck(g, draw_style("out", waist, back))[1]
        worn = closed if photo else split_at_neck(g, draw_style(styles[g["id"]], waist, back))[1]
        if photo:
            half = half_width(closed)
        elif last:  # measure just above the hem, where the sleeves have ended
            half = half_width(closed, 1 - 0.5 * PPI / closed.height)
        else:
            half = half_width(short_sleeved(g))
        out.append(Layer(g, styles[g["id"]], closed, worn, half, None if last else body_mask(g, closed), photo))
    return out


def draw_front(
    layer: Layer, below: Sequence[Layer], under: Mask | None, size: Size, waist: Waist | None, last: bool
) -> None:
    """Draw the layer with its front open or closed."""
    full, middle, im = Image.new("RGBA", size, (0, 0, 0, 0)), size[0] / 2, layer.worn
    parted = layer.is_open or layer.opening or layer.buttoning
    v: Mask | None = None
    if layer.has_photo and parted:
        end = {"ralph": (waist or USUAL_WAIST)[1] - 1.6, "collar": 7.6, "mid": 12.5}.get(layer.opening or "", 0)
        # a narrower gap keeps both edges visible under a jacket
        gap = v_gap(layer.opening, end) if layer.opening else open_gap(1 if last else 0.5)
        neck = v_neck(layer.g)
        if neck:
            v = v_mask(im.size, neck)
            im = masked(im, ImageChops.invert(v))
            gap = v_neck_gap(neck, ralph_v(neck[0], end) if layer.opening else gap)
        if layer.buttoning:
            gap = partly_buttoned(layer, layer.buttoning, neck)
        im = open_front(im, gap)
    if parted and layer.has_photo and not under:
        full.alpha_composite(back_lining(layer.closed, waist), (round(middle - im.width / 2), 0))
        if v:  # the photo shows the back of the neck inside the V
            full.alpha_composite(masked(layer.closed, fade_out(v, 1.8, 3.6)), (round(middle - im.width / 2), 0))
    if parted and under and (layer.has_photo or below[-1].has_photo):
        # Fill the gap behind the collar where the layer below doesn't reach.
        back = layer.closed if layer.has_photo else split_at_neck(layer.g, draw_style(layer.tuck, waist))[1]
        band = back.crop((0, 0, back.width, int(3 * PPI)))
        full.alpha_composite(band, (max(0, round(middle - back.width / 2)), 0))
        full.putalpha(ImageChops.multiply(full.getchannel("A"), ImageChops.invert(under)))
    full.alpha_composite(im, (round(middle - im.width / 2), 0))
    layer.image = full


def partly_buttoned(layer: Layer, buttoning: str, neck: tuple[float, float] | None) -> Callable[[float], float]:
    """Return a function for half the gap of a cardigan with some open buttons, in inches, at a given height."""
    hem = hem_row(layer.closed) / PPI
    count = (layer.g.get("draw") or {}).get("nb")
    heights = button_heights(neck[1] if neck else 1.5, hem, count if isinstance(count, int) and count > 1 else 5)
    first, last = closed_buttons(buttoning, len(heights))
    below = parted_gap(heights[last], hem)
    if not neck or not first:
        return below
    above = v_neck_gap(neck, ralph_v(neck[0], heights[first] - 0.5))
    return lambda t: above(t) + below(t)


def masked(im: Picture, mask: Mask) -> Picture:
    out = im.copy()
    out.putalpha(ImageChops.multiply(im.getchannel("A"), mask))
    return out


def v_mask(size: Size, neck: tuple[float, float]) -> Mask:
    """Return a mask of a V-neck with this width and depth in inches."""
    middle, w, h = size[0] / 2, neck[0] * PPI / 2, neck[1] * PPI
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon([(middle - w, 0), (middle + w, 0), (middle, h)], fill=255)
    return mask.filter(ImageFilter.GaussianBlur(1))


def fade_out(mask: Mask, start: float, end: float) -> Mask:
    """Return the mask with a fade to 0 between two heights in inches."""
    fade = Image.new("L", (1, mask.height))
    fade.putdata([round(255 * min(1, max(0, (end - y / PPI) / (end - start)))) for y in range(mask.height)])
    return ImageChops.multiply(mask, fade.resize(mask.size))


def mask_layers_below(layer: Layer, below: Sequence[Layer], under: Mask, size: Size) -> Mask:
    """Mask the layers under this one and return their updated combined mask."""
    arms, inner = sleeve(layer.g).split()[0], [sleeve(b.g) for b in below]
    long, bare = any(s.startswith("long") for s in inner), all(s.startswith("sleeveless") for s in inner)
    if arms == "sleeveless" and long and layer.g["category"] != "dresses":
        return under
    if arms == "sleeveless" and not bare:
        masks = [mask_under_sleeveless(layer.closed, size, b.half_width, b.g, b.closed) for b in below]
    elif arms in ("short", "elbow") and long:
        masks = [mask_below_shoulders(layer.closed, size)] * len(below)
    else:
        loose = [b.g["category"] == "dresses" and not layer.has_photo and not b.has_photo for b in below]
        outer = covering(layer)
        masks = masks_under_sleeves(
            outer, size, [b.half_width for b in [*below, layer]], [b.body_mask for b in below], loose
        )
    for b, mask in zip(below, masks, strict=True):
        b.apply_mask(mask)
    return ImageChops.multiply(under, functools.reduce(ImageChops.lighter, masks))


def covering(layer: Layer) -> Picture:
    """Return the closed garment as it covers the layers below. Rolled sleeves cover less."""
    if not layer.rolled:
        return layer.closed if layer.has_photo else fill_neckline(layer.closed)
    if not layer.has_photo:
        return fill_neckline(split_at_neck(layer.g, draw_style("out+sleeves", None))[1])
    out = layer.closed.copy()
    roll_sleeves(out, layer.closed)
    return out


def neckline_size(outer: Garment, inner: Garment) -> tuple[float, float] | None:
    """Return the width and depth of the neckline opening in inches, or None."""
    if outer["category"] == "outerwear":
        return 4.6, 13.0 if draw_kind(outer) == "blazer" else 3.4
    if neckline(outer) == "v":
        return 5.6, 9.5 if opens(outer) else 5.2
    if collar_over_crew(outer, inner):
        return 6.0, 2.5
    return (3.4, 3.0) if has_collar(outer) else None


def v_neck(g: Garment) -> tuple[float, float] | None:
    """Return the width and depth of the V in a knit, or None."""
    return neckline_size(g, g) if g["category"] == "knitwear" and neckline(g) == "v" else None


def collar_over_crew(outer: Garment, inner: Garment) -> bool:
    return neckline(outer) == "crew" and has_collar(inner)


def cut_neckline(layer: Layer, inner: Layer, under: Mask, size: Size) -> None:
    """Cut the neckline out of a photo. Drawings already have one, and `draw_front` cuts the V of an open knit."""
    crew = neckline(layer.g) == "crew"
    hole = neckline_size(layer.g, inner.g) if layer.has_photo or crew else None
    open_crew = layer.is_open and layer.g["category"] == "knitwear" and crew
    parted = layer.is_open or layer.opening or (layer.buttoning and not crew)
    if not hole or (not open_crew and parted):
        return
    if crew:
        middle, w, h = size[0] / 2, hole[0] * PPI / 2, hole[1] * PPI
        mask = Image.new("L", size, 0)
        ImageDraw.Draw(mask).ellipse((middle - w, -h, middle + w, h), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(1))
    else:
        mask = v_mask(size, hole)
    layer.apply_mask(ImageChops.invert(ImageChops.multiply(mask, under)))


def tuck_layer(layer: Layer, below: Sequence[Layer], size: Size, waist: Waist | None) -> None:
    """Apply the tuck style and hide lower layers that stick out below the waistband."""
    if layer.style in ("out", "open") or not (waist or layer.style == "roll"):
        return
    if layer.has_photo:
        apply_tuck(layer.image, layer.g, layer.style, waist)
    # long sleeves under a shorter sleeve hang below the waistband
    arms_show = not has_long_sleeves(layer.g) and any(has_long_sleeves(b.g) for b in below)
    if waist and below and layer.style in TUCKS and not arms_show:
        middle, height = size[0] / 2, waist[1]
        mask = opaque_mask(layer.image)
        mask.paste(255, (0, 0, size[0], int((height - 4) * PPI)))
        if layer.opening:
            mask.paste(255, (int(middle - 3 * PPI), 0, int(middle + 3 * PPI), int(height * PPI)))
        for b in below:
            b.apply_mask(mask)


def neck_parts(tops: Sequence[Garment], styles: Tucked, waist: Waist | None) -> list[Picture]:
    """Return the part of each top above the neck point, such as a hood or a drawn collar."""
    return [neck_part(n, tops, styles, waist) for n in range(len(tops))]


def neck_part(n: int, tops: Sequence[Garment], styles: Tucked, waist: Waist | None) -> Picture:
    g, under, over = tops[n], tops[n - 1] if n else None, tops[n + 1 :]
    # Cutouts end at the neck point, so a drawing over one needs its own back lining.
    im = split_at_neck(g, draw_style(styles[g["id"]], waist, not under or has_cutout(under)))[0]
    if has_cutout(g) or im.height >= MIN_HOOD * PPI:
        return im
    # Hide a drawn collar that would stick out above a cutout. Shirt collars go over crew necks.
    # Under other layers, crop the collar to the band behind the neck.
    covered = under and not has_cutout(under) and collar_over_crew(g, under)
    if covered or any(has_cutout(t) for t in over):
        return im.crop((0, 0, im.width, 0))
    if not over:
        return im
    half = (2.95 if collar_over_crew(over[0], g) else 2.05) * PPI
    return im.crop((round(im.width / 2 - half), 0, round(im.width / 2 + half), im.height))


def hidden(tops: Sequence[Garment], worn: Sequence[Picture]) -> list[Garment]:
    """Return the tops with less than MIN_VISIBLE square inches showing, outermost first."""
    out = []
    over: Mask | None = None
    for g, im in reversed(list(zip(tops, worn, strict=True))):
        mask = opaque_mask(im)
        shows = ImageChops.subtract(mask, over) if over else mask
        if shows.histogram()[255] < MIN_VISIBLE * PPI**2:
            out.append(g)
        over = ImageChops.lighter(over, mask) if over else mask
    return out
