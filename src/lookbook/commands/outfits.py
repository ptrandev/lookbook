"""draw, outfit, and day."""

from pathlib import Path

from lookbook import closet, edit
from lookbook.commands.base import Args, Commands, load_json, parse_tucks, print_result
from lookbook.types import Tucked


def register(commands: Commands) -> None:
    c = commands.add("draw", draw, "save an outfit's flatlay and figure as a PNG")
    c.add_argument("ids", nargs="*")
    c.add_argument("-o", "--out", required=True)
    c.add_argument("--outfit", help="name of a saved outfit")
    c.add_argument("--title", default="")
    styles = (
        "full, front, half, ralph, roll, open, mid, out. Add +collar for an open collar, +sleeves for rolled sleeves, "
        "or +bottom1, +bottom2 or +middle for a partly buttoned cardigan"
    )
    c.add_argument("--tuck", nargs="*", metavar="ID:STYLE", help=styles)
    c.add_argument("--closed", action="store_true", help="close the jacket or the outer shirt")
    c.add_argument("--as-listed", action="store_true", help="layer the tops in this order, from the skin outward")
    c.add_argument("--each-layer", action="store_true", help="draw each step as the layers come off")

    c = commands.add("outfit", manage_outfits, "list, save, or delete outfits")
    c.add_argument("action", choices=("list", "save", "delete"))
    c.add_argument("name", nargs="?", default="")
    c.add_argument("ids", nargs="*")
    c.add_argument("--tuck", nargs="*", metavar="ID:STYLE")

    c = commands.add("day", save_day, "save a day's outfits under Daily picks")
    c.add_argument("date", help="2026-12-25")
    c.add_argument("outfits", help='{"Casual": {"ids": [...], "tucked": {id: style}}, ...}: JSON text, a file, or -')
    c.add_argument("--draw", metavar="FOLDER", help="also save one picture per outfit in FOLDER")


def draw(args: Args) -> None:
    from lookbook import figure

    target = Path(args.out).expanduser()
    ids, title, as_listed = args.ids, args.title, args.as_listed
    # A bare --tuck tucks all tops. Without it, each top gets its default style.
    tuck: Tucked | bool | None = True if args.tuck == [] else None if args.tuck is None else parse_tucks(args.tuck)
    if args.outfit:
        outfit = next((o for o in closet.read("outfits")["outfits"] if o["name"] == args.outfit), None)
        if not outfit:
            raise closet.ClosetError(
                f"Can't find outfit {args.outfit!r}, so check the name with `lookbook outfit list`"
            )
        ids, title, tuck, as_listed = outfit["ids"], args.title or outfit["name"], outfit.get("tucked"), True
    if not ids:
        raise closet.ClosetError("Choose pieces by ID or use --outfit <name> to draw a saved outfit")
    picture = figure.render(ids, title, tuck, closed=args.closed, as_listed=as_listed, each_layer=args.each_layer)
    picture.save(target)
    print_result(args, {"file": str(target.resolve())}, str(target.resolve()))


def manage_outfits(args: Args) -> None:
    if args.action == "list":
        outfits = closet.read("outfits")["outfits"]
        text = "\n".join(f"{o['name']}: {', '.join(o['ids'])}" for o in outfits)
        print_result(args, outfits, text or "No saved outfits yet. Use `lookbook outfit save` to add one.")
    elif args.action == "save":
        saved = edit.save_outfit(args.name, args.ids, parse_tucks(args.tuck))
        print_result(args, saved, f"Saved {saved['name']}")
    else:
        edit.delete_outfit(args.name)
        print_result(args, {"name": args.name}, f"Deleted {args.name}")


def save_day(args: Args) -> None:
    outfits, pictures = load_json(args.outfits), []
    file = edit.save_day(args.date, outfits)
    if args.draw:
        from lookbook import figure

        folder = Path(args.draw).expanduser()
        folder.mkdir(parents=True, exist_ok=True)
        for n, (title, value) in enumerate(outfits.items(), 1):
            outfit = edit.day_outfit(value)
            pictures.append(str((folder / f"{file.stem}-{n}.png").resolve()))
            figure.render(outfit["ids"], title, outfit.get("tucked")).save(pictures[-1])
    print_result(args, {"day": str(file), "pictures": pictures}, "\n".join([f"Saved {file}", *pictures]))
