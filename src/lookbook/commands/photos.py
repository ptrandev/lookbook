"""photo."""

import argparse

from lookbook import closet
from lookbook.commands.base import Args, Commands, print_result


def register(commands: Commands) -> None:
    c = commands.add("photo", attach_photo, "attach a photo and remove its background")
    c.add_argument("id")
    c.add_argument("file", nargs="?")
    kinds = sorted(closet.KINDS | {"worn"})
    c.add_argument("--kind", choices=kinds, help="worn: a photo of the owner in an outfit")
    c.add_argument(
        "--with", dest="others", nargs="*", default=[], metavar="ID", help="the other pieces in a worn photo"
    )
    c.add_argument("--source", default="", help="photo source")
    c.add_argument("--note")
    c.add_argument("--recut", action="store_true", help="remake the cutout from the saved photo")
    c.add_argument("--replace", action="store_true", help="delete the photo that the old cutout came from")
    c.add_argument("--no-cutout", action="store_true", help="store the photo only")
    c.add_argument("--ink", action="store_true", help="for thin or clear things on white, such as glasses")
    c.add_argument(
        "--model", help="use birefnet-general-lite for missing details or u2net_cloth_seg for a top someone is wearing"
    )
    c.add_argument(
        "--crop", type=_parse_crop, metavar="L,T,R,B", help="crop bounds as fractions (0,0,1,.8 drops the bottom fifth)"
    )
    c.add_argument(
        "--solid", action="store_true", help="fill transparent spots inside a pattern with the original photo"
    )


def _parse_crop(text: str) -> list[float]:
    parts = [float(f) for f in text.split(",")]
    if len(parts) != 4 or not (0 <= parts[0] < parts[2] <= 1 and 0 <= parts[1] < parts[3] <= 1):
        raise argparse.ArgumentTypeError("Use four fractions in left,top,right,bottom order, for example 0,0,1,.8")
    return parts


def attach_photo(args: Args) -> None:
    from lookbook import photo

    made = photo.attach(
        args.id,
        args.file,
        kind=args.kind,
        source=args.source,
        note=args.note,
        recut=args.recut,
        replace=args.replace,
        cutout=not args.no_cutout,
        others=args.others,
        ink=args.ink,
        model=args.model,
        crop=args.crop,
        solid=args.solid,
    )
    stored = str(closet.home() / made["photo"])
    cutout = str(closet.home() / made["cutout"]) if made["cutout"] else None
    text = f"photo: {stored}"
    if cutout:
        text += f"\ncutout: {cutout} {made['size']}. Open the cutout to check it."
    print_result(args, {"photo": stored, "cutout": cutout, "size": made["size"]}, text)
