"""Store photos of garments and remove their backgrounds.

Everything runs locally. The first cutout downloads the background model, about 170 MB.
"""

import importlib.util
import io
from collections.abc import Iterable
from pathlib import Path
from typing import Any, cast

from PIL import Image, ImageChops, ImageFilter, ImageOps

from lookbook import closet, edit
from lookbook.types import Attached, CutOptions, Garment, Photo, WornPhoto

OPTIONS = ("ink", "model", "crop", "solid")  # stored with the photo for --recut
MISSING = "Photo cutouts need optional dependencies, so run `lookbook doctor` to find the install command"
LONG_SIDE = 900
MODEL = "isnet-general-use"
ON_MODEL = "u2net_cloth_seg"


def check_ready() -> None:
    """Raise ClosetError if the dependencies for cutouts are missing."""
    if not importlib.util.find_spec("rembg"):
        raise closet.ClosetError(MISSING)


def cut(
    image: Image.Image,
    ink: bool = False,
    model: str = MODEL,
    crop: list[float] | None = None,
    solid: bool = False,
) -> Image.Image:
    """Return the garment on a transparent background, cropped to its outline."""
    image = ImageOps.exif_transpose(image)
    if crop:
        left, top, right, bottom = crop
        w, h = image.size
        image = image.crop((round(left * w), round(top * h), round(right * w), round(bottom * h)))
    if is_clear(image):
        out = image.convert("RGBA")
    elif ink:
        out = cut_ink(image)
    else:
        out = drop_specks(cut_garment(image.convert("RGB"), model, solid))
    box = out.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    if not box:
        raise closet.ClosetError("The cutout is empty, so try --ink, --model birefnet-general-lite, or another photo")
    out = out.crop(box)
    out.thumbnail((LONG_SIDE, LONG_SIDE), Image.Resampling.LANCZOS)
    return out


def is_clear(image: Image.Image) -> bool:
    """Return whether the image has transparent pixels."""
    return image.mode in ("RGBA", "LA", "P") and any(image.convert("RGBA").getchannel("A").histogram()[:10])


def cut_ink(image: Image.Image) -> Image.Image:
    """Use darkness as opacity, for thin or transparent items on white."""
    gray = ImageOps.autocontrast(image.convert("L"), cutoff=(1, 40))
    out = image.convert("RGB").point(lambda v: int(v * 0.62)).convert("RGBA")  # darker, to stay visible when small
    out.putalpha(ImageChops.invert(gray).point(lambda a: 0 if a < 14 else min(255, int(a * 2.6))))
    return out


def cut_garment(rgb: Image.Image, model: str, solid: bool) -> Image.Image:
    """Remove the background with a rembg model."""
    try:
        from rembg import new_session, remove
    except ImportError as e:
        raise closet.ClosetError(MISSING) from e
    rgb.thumbnail((1800, 1800))
    out: Image.Image
    if model == ON_MODEL:
        out = remove(rgb, session=new_session(model), cloth_category=["upper"])
        out = out.crop((0, 0, rgb.width, rgb.height))  # drop the empty panels for lower and full clothes
        # The model's edge is jagged and includes some skin or background, so shrink and smooth it.
        soft = out.getchannel("A").filter(ImageFilter.GaussianBlur(4))
        out.putalpha(soft.point(lambda a: max(0, min(255, (a - 150) * 5))))
        return out
    # The model needs a margin, and some shop photos have none.
    corner = cast(tuple[int, int, int], rgb.getpixel((0, 0)))
    rgb = ImageOps.expand(rgb, max(rgb.size) // 6, fill=corner)
    out = remove(rgb, session=new_session(model))
    return fill(out, rgb) if solid else out


def fill(im: Image.Image, photo: Image.Image) -> Image.Image:
    """Fill see-through spots inside the outline from the photo."""
    import numpy as np
    from scipy import ndimage

    alpha = np.array(im.getchannel("A"))
    whole = ndimage.binary_fill_holes(ndimage.binary_closing(alpha > 128, iterations=3))
    inside = ndimage.binary_erosion(whole, iterations=4)
    return Image.composite(photo.convert("RGBA"), im, Image.fromarray((inside * 255).astype("uint8")))


def drop_specks(im: Image.Image) -> Image.Image:
    """Remove small separate parts, such as a shop logo in the corner."""
    import numpy as np
    from scipy import ndimage

    alpha = np.array(im.getchannel("A"))
    parts, count = ndimage.label(alpha > 20)
    if count > 1:
        sizes = np.bincount(parts.ravel())[1:]
        small = np.isin(parts, 1 + np.flatnonzero(sizes < np.max(sizes) * 0.02))
        im.putalpha(Image.fromarray(np.where(small, 0, alpha).astype("uint8")))
    return im


def load(file: str | Path) -> Image.Image:
    try:
        im = Image.open(file)
        im.load()
        return im
    except (OSError, ValueError, Image.DecompressionBombError) as e:
        raise closet.ClosetError(f"Convert {file} to a readable JPEG or PNG and try again") from e


def store(picture: Image.Image, folder: str, gid: str, clear: bool) -> str:
    """Save the photo without its EXIF data and return its path relative to the closet."""
    picture = ImageOps.exif_transpose(picture)
    picture.thumbnail((1400, 1400))
    suffix, n = ".png" if clear else ".jpg", 1
    while (target := closet.home() / folder / f"{gid}{'' if n == 1 else f'-{n}'}{suffix}").exists():
        n += 1
    target.parent.mkdir(parents=True, exist_ok=True)
    clean = Image.new("RGBA" if clear else "RGB", picture.size)
    clean.paste(picture.convert(clean.mode))
    clean.save(target, quality=86, optimize=True, progressive=True)  # PNG only uses `optimize`
    return target.relative_to(closet.home()).as_posix()


def attach(
    gid: str,
    file: str | Path | None = None,
    kind: str | None = None,
    source: str = "",
    note: str | None = None,
    recut: bool = False,
    replace: bool = False,
    cutout: bool = True,
    others: Iterable[str] = (),
    by: str | None = None,
    **options: Any,
) -> Attached:
    """Store a photo of a garment and make its cutout. `recut` remakes the cutout from the stored photo.

    The options are those of `cut`.
    """
    edit.place(gid)
    if kind == "worn":
        return worn(gid, file, list(others), by)
    used = cast(CutOptions, {k: options[k] for k in OPTIONS if options.get(k)})
    if recut:
        old = stored(gid)
        used = used or old.get("cut", {})
        name, picture = old["file"], load(closet.home() / old["file"])
    elif not file or kind not in closet.KINDS:
        raise closet.ClosetError(f"Give a photo file and set --kind to {', '.join(sorted(closet.KINDS))}, or worn")
    else:
        name, picture = None, load(file)
    # This can take many seconds, so do it before taking the lock.
    made = cut(picture, **used) if cutout else None
    with closet.lock():
        part, data, items, n = edit.place(gid)
        g = items[n]
        replaced = None
        if name:
            entry = next(p for p in g["photos"] if p["file"] == name)
        else:
            entry = {"file": store(picture, "photos", gid, is_clear(picture)), "kind": str(kind), "source": source}
            if note:
                entry["note"] = note
            replaced = add_photo(g, entry, replace)
        if made:
            save_cutout(g, entry, made, used)
        closet.write(part, data)
        if replaced:
            (closet.home() / replaced["file"]).unlink(missing_ok=True)
        edit.note("photo", f"{'New cutout' if name else 'New photo'} for {edit.label(g)}.", [gid], by)
    return {
        "photo": entry["file"],
        "cutout": f"cutouts/{gid}.webp" if made else None,
        "size": list(made.size) if made else None,
    }


def stored(gid: str) -> Photo:
    """Return the photo to recut: the current source, or the first photo."""
    _, _, items, n = edit.place(gid)
    entry = closet.flatlay_photo(items[n]) or next(iter(items[n].get("photos", [])), None)
    if not entry:
        raise closet.ClosetError(f"Add a photo for {gid} before using --recut")
    return entry


def add_photo(g: Garment, entry: Photo, replace: bool) -> Photo | None:
    """Add a photo to the garment. `replace` removes the current cutout's source and returns it."""
    photos = g.setdefault("photos", [])
    old = closet.flatlay_photo(g) if replace else None
    if old:
        photos.remove(old)
    photos.append(entry)
    return old


def save_cutout(g: Garment, entry: Photo, made: Image.Image, used: CutOptions) -> None:
    """Save the cutout and mark the photo as its source."""
    data = io.BytesIO()
    made.save(data, "WEBP", quality=88, method=6)
    closet.put(closet.cutout(g["id"]), data.getvalue())
    for p in g["photos"]:
        p.pop("flatlay", None)
    entry.pop("cut", None)
    entry["flatlay"] = True
    if used:
        entry["cut"] = used


def worn(gid: str, file: str | Path | None, others: list[str], by: str | None) -> Attached:
    """Store a photo of the owner in an outfit, with the ids of the garments in it."""
    known = closet.garments()
    if unknown := [i for i in others if i not in known]:
        raise closet.ClosetError(f"Use `lookbook list <text>` to replace unknown IDs in --with: {', '.join(unknown)}")
    if not file:
        raise closet.ClosetError("Supply the file for the worn photo")
    picture = load(file)
    with closet.lock():
        name = store(picture, "photos/worn", gid, False)
        entry: WornPhoto = {"file": name, "ids": [gid, *others], "likely": [], "tucked": [], "other": []}
        data = closet.read("worn")
        data["photos"].append(entry)
        closet.write("worn", data)
        edit.note("photo", "New photo of an outfit on you.", [gid, *others], by)
    return {"photo": name, "cutout": None, "size": None}
