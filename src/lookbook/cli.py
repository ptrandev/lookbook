"""The `lookbook` command. Errors print one line and exit with 1."""

import argparse
import sys
from importlib.metadata import PackageNotFoundError, version

from lookbook import closet
from lookbook.commands import doctor, maintenance, outfits, owner, photos, pieces
from lookbook.commands.base import Commands


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="lookbook",
        description="Your agent keeps your closet up to date, and you can try on outfits in your browser.",
        epilog="Run `lookbook doctor` to check your setup. AGENTS.md is the guide for your agent.",
    )
    p.add_argument(
        "--closet",
        metavar="FOLDER",
        help="closet folder (defaults to LOOKBOOK_CLOSET, a closet here or in a parent folder, or ~/lookbook-closet)",
    )
    p.add_argument("--version", action="version", version=get_version())
    commands = Commands(p)
    for module in (owner, pieces, photos, outfits, maintenance, doctor):
        module.register(commands)
    return p


def get_version() -> str:
    try:
        return version("lookbook-closet")
    except PackageNotFoundError:
        return "0"


def main(argv: list[str] | None = None) -> None:
    args = build_parser().parse_args(argv)
    try:
        if args.command not in ("init", "doctor", "vocabulary", "skills"):
            closet.find(args.closet)
        sys.exit(int(bool(args.run(args))))
    except (ValueError, OSError) as e:
        print(f"lookbook: {e}", file=sys.stderr)
        sys.exit(1)
    except KeyboardInterrupt:
        sys.exit(130)


if __name__ == "__main__":
    main()
