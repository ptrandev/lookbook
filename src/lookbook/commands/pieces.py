"""list, show, vocabulary, add, set, retire, restore, got, and remove."""

import json
from collections.abc import Callable

from lookbook import body, closet, edit, vocabulary
from lookbook.commands.base import Args, Commands, Run, load_json, print_result


def register(commands: Commands) -> None:
    c = commands.add("list", list_pieces, "list pieces and their IDs")
    c.add_argument("words", nargs="*", help="show pieces that match all these words")
    c.add_argument("--category", choices=closet.DRAWN)
    c.add_argument("--retired", action="store_true", help="show only retired pieces")

    c = commands.add("show", show, "show a piece's full record as JSON", has_json=False)
    c.add_argument("id")

    commands.add("vocabulary", show_vocabulary, "show the fields and values for pieces as JSON", has_json=False)

    c = commands.add("add", add, "add one or more pieces")
    c.add_argument("piece", help="JSON text, a file, or - for standard input")
    c.add_argument("--wishlist", action="store_true", help="add to your wishlist")

    c = commands.add("set", change, "edit a piece's fields")
    c.add_argument("id")
    c.add_argument(
        "pairs", nargs="+", metavar="key=value", help="use look.cut=boxy or warmth=3 (empty values remove fields)"
    )

    c = commands.add(
        "retire",
        _single(lambda a: edit.retire(a.id, a.why), "Retired"),
        "retire a piece and keep its data and photos",
    )
    c.add_argument("id")
    c.add_argument("--why", default="")

    c = commands.add("restore", _single(lambda a: edit.restore(a.id), "Put back"), "restore a retired piece")
    c.add_argument("id")

    move = _single(lambda a: edit.got(a.id), "Moved to the closet:")
    c = commands.add("got", move, "move a purchased piece from the wishlist to the closet")
    c.add_argument("id")

    c = commands.add("remove", remove, "delete a piece and its photos for good")
    c.add_argument("id")
    c.add_argument("--yes", action="store_true", help="confirm the owner agreed to delete the piece")


def _single(action: Callable[[Args], None], text: str) -> Run:
    """Build a command that acts on args.id and prints the text."""

    def run(args: Args) -> None:
        action(args)
        print_result(args, {"id": args.id}, f"{text} {args.id}")

    return run


def list_pieces(args: Args) -> None:
    words = " ".join(args.words).lower().split()
    rows = []
    for gid, g in closet.garments(retired=args.retired).items():
        if (args.category and g.get("category") != args.category) or (args.retired and not g["retired"]):
            continue
        status = "  (retired)" if g["retired"] else "" if g["owned"] else "  (wishlist)"
        text = f"{gid}  [{g.get('category', '?')}] {edit.label(g)}{status}"
        if all(w in f"{text} {g['item']}".lower() for w in words):
            rows.append((g, text))
    print_result(args, [g for g, _ in rows], "\n".join(t for _, t in rows) or "No pieces match. Try a broader search.")


def show(args: Args) -> None:
    garments = closet.garments()
    if args.id not in garments:
        edit.place(args.id)
    print(json.dumps(garments[args.id], ensure_ascii=False, indent=2))


def show_vocabulary(args: Args) -> None:
    data = {
        "fields": vocabulary.FIELDS,
        "categories and kinds": closet.DRAWN,
        "look": vocabulary.LOOK,
        "draw": vocabulary.DRAW,
        "photo kinds": sorted(closet.KINDS | {"worn"}),
        "body": {
            "build": body.BUILDS,
            "shape": body.SHAPES,
            "hair": body.HAIR,
            "hair colors": body.HAIR_COLORS,
            "skin": body.SKIN,
        },
        "example": vocabulary.EXAMPLE,
    }
    print(json.dumps(data, ensure_ascii=False, indent=2))


def add(args: Args) -> None:
    ids = edit.add(load_json(args.piece), args.wishlist)
    print_result(args, {"ids": ids}, "Added: " + ", ".join(ids))


def change(args: Args) -> None:
    changes = {}
    for pair in args.pairs:
        key, separator, text = pair.partition("=")
        if not separator:
            raise closet.ClosetError(f"Rewrite {pair!r} as key=value")
        changes[key] = _parse_value(text)
    print_result(args, edit.change(args.id, changes), f"Changed {args.id}: {', '.join(changes)}")


def _parse_value(text: str) -> object:
    if not text:
        return None
    try:
        value: object = json.loads(text)
    except ValueError:
        return text
    return value


def remove(args: Args) -> None:
    if not args.yes:
        _, _, items, n = edit.place(args.id)
        raise closet.ClosetError(
            f"Deleting {edit.label(items[n])} and its photos is permanent. "
            f"Ask the owner before adding --yes, or use `lookbook retire {args.id}` to keep the data"
        )
    edit.remove(args.id)
    print_result(args, {"id": args.id}, f"Deleted {args.id}")
