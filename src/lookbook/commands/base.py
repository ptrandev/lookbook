"""What the commands share: registration, JSON input, and output."""

import argparse
import json
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from lookbook import closet
from lookbook.types import Tucked

Args = argparse.Namespace
Run = Callable[[Args], bool | None]  # returning True makes the exit code 1


class Commands:
    """Adds subcommands to a parser."""

    def __init__(self, parser: argparse.ArgumentParser) -> None:
        self._subparsers = parser.add_subparsers(dest="command", required=True, metavar="command")

    def add(self, name: str, run: Run, text: str, has_json: bool = True) -> argparse.ArgumentParser:
        command = self._subparsers.add_parser(name, help=text, description=text)
        command.set_defaults(run=run)
        if has_json:
            command.add_argument("--json", action="store_true", help="print the data as JSON")
        return command


def print_result(args: Args, data: object, text: str) -> None:
    """Print the text, or the data with --json."""
    print(json.dumps(data, ensure_ascii=False, indent=2) if getattr(args, "json", False) else text)


def load_json(text: str) -> Any:
    """Parse a JSON argument: the text itself, a file, or - for standard input."""
    if text == "-":
        text = sys.stdin.read()
    elif not text.lstrip().startswith(("{", "[")):
        text = Path(text).read_text(encoding="utf-8")
    try:
        return json.loads(text)
    except ValueError as e:
        raise closet.ClosetError(f"Fix the JSON input ({e}) and try again") from e


def parse_tucks(values: list[str] | None) -> Tucked:
    """Parse ID:STYLE values. The style defaults to full."""
    return {gid: style or "full" for gid, _, style in (v.partition(":") for v in values or [])}
