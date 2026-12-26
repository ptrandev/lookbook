"""Check text rules that ruff and ESLint don't cover: banner comments, em dashes, and long test names."""

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ("*.py", "*.ts", "*.tsx", "*.css", "*.sh", "*.yml", "*.md")
GENERATED = ("src/lookbook/web/", "tests/settle.js", "web/src/lib/api-types.ts")
MAX_TEST_NAME = 60
RULES = {
    "banner comment. Split the file or delete the line": re.compile(r"^\s*(?:#|//|/\*)\s*[-=*#]{4,}"),
    "em dash": re.compile("\u2014"),
    f"test name over {MAX_TEST_NAME} characters": re.compile(
        rf"^\s*(?:def test_\w{{{MAX_TEST_NAME + 1},}}|(?:it|test)\((['\"`]).{{{MAX_TEST_NAME + 1},}}?\1)"
    ),
}


def check_text(text: str) -> list[tuple[int, str]]:
    """Return the line number and problem for each match."""
    lines = enumerate(text.splitlines(), 1)
    return [(number, problem) for number, line in lines for problem, rule in RULES.items() if rule.search(line)]


def main() -> int:
    command = ["git", "ls-files", "--cached", "--others", "--exclude-standard", "--", *SOURCES]
    names = subprocess.run(command, cwd=ROOT, check=True, capture_output=True, text=True).stdout.splitlines()  # noqa: S603
    found = [
        f"{name}:{number}: {problem}"
        for name in names
        if not name.startswith(GENERATED) and (ROOT / name).is_file()
        for number, problem in check_text((ROOT / name).read_text(encoding="utf-8"))
    ]
    print("\n".join(found) or "No style problems.")
    return int(bool(found))


if __name__ == "__main__":
    sys.exit(main())
