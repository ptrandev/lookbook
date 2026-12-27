"""Find private data before it's committed to this public repository.

    uv run python scripts/check_public.py            all files that Git tracks or would add
    uv run python scripts/check_public.py --staged   the staged changes

Reports images outside docs/images, home folders, email addresses, keys, and the ids, brands, and names in your own
closet (LOOKBOOK_CLOSET or ~/lookbook-closet). To allow a false positive, add `check-public: allow` to the line.
"""

import json
import os
import re
import subprocess
import sys
from collections.abc import Iterable, Iterator
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "src" / "lookbook" / "demo"
ALLOW = "check-public: allow"

IMAGE_FOLDER = "docs/images/"
VOICE_CLIP = re.compile(r"video/voice/\w+\.flac")  # the synthetic voice of the demo video
MEDIA_SUFFIXES = {
    *(".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif", ".tif", ".tiff", ".bmp"),
    *(".mov", ".mp4", ".webm", ".pdf", ".psd"),
}
PLACEHOLDER_USERS = "you|me|user|username|name|owner|runner|app|shared"
PATTERNS = {
    "home folder": re.compile(rf"(?:/Users/|/home/|[A-Z]:\\+Users\\+)(?!(?:{PLACEHOLDER_USERS})\b)[A-Za-z0-9][\w.-]*"),
    "embedded image": re.compile(r"data:image/(?!svg)[\w.+-]+;base64,"),
    "private key": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "key or token": re.compile(
        r"\b(?:AKIA[0-9A-Z]{16}"  # AWS
        r"|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}"  # GitHub, GitLab
        r"|sk-[A-Za-z0-9_-]{20,}|AIza[\w-]{35}|hf_[A-Za-z0-9]{30,}"  # Anthropic and OpenAI, Google, Hugging Face
        r"|xox[abprs]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{36}|pypi-[\w-]{50,}"  # Slack, npm, PyPI
        r"|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,})"  # JWT
    ),
}
EMAIL = re.compile(r"[\w.+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}\b")
ALLOWED_EMAIL = re.compile(r"[@.](?:example\.(?:com|org|net)|example|test|invalid)$|noreply|^git@github\.com$")
GENERIC_BRANDS = {"unknown", "Unknown", "none", "None", "generic", "unbranded", "vintage"}

Finding = tuple[str, int, str]  # file, line (0 for the whole file), reason


def load_garments(closet: Path) -> Iterator[dict[str, Any]]:
    for name in ("wardrobe", "wishlist", "retired"):
        file = closet / f"{name}.json"
        for items in json.loads(file.read_text(encoding="utf-8")).values() if file.exists() else ():
            if isinstance(items, list):
                yield from (g for g in items if isinstance(g, dict))


def closet_terms(closet: Path) -> dict[str, str]:
    """Return the ids, names, and brands in a closet, with the reason to report for each."""
    reasons = {"id": "id from your closet", "name": "garment name from your closet", "brand": "brand from your closet"}
    return {
        str(g[key]): reason
        for g in load_garments(closet)
        for key, reason in reasons.items()
        if len(str(g.get(key) or "")) > 2 and g[key] not in GENERIC_BRANDS
    }


def private_terms() -> dict[str, str]:
    """Return the terms from the committer's closet that aren't in the demo closet."""
    configured = os.environ.get("LOOKBOOK_CLOSET")
    closet = Path(configured).expanduser() if configured else Path.home() / "lookbook-closet"
    if not (closet / "wardrobe.json").is_file():
        return {}
    demo = closet_terms(DEMO)
    return {term: reason for term, reason in closet_terms(closet).items() if term not in demo}


def compile_terms(terms: Iterable[str]) -> re.Pattern[str] | None:
    """Match any term as a whole word. Case-sensitive, because some brands are also common words."""
    alternatives = "|".join(re.escape(t) for t in sorted(terms, key=len, reverse=True))
    return re.compile(rf"(?<![\w-])(?:{alternatives})(?![\w-])") if alternatives else None


def check_text(name: str, text: str, terms: dict[str, str]) -> Iterator[Finding]:
    term_pattern = compile_terms(terms)
    for number, line in enumerate(text.splitlines(), 1):
        if ALLOW in line:
            continue
        for reason, pattern in PATTERNS.items():
            if pattern.search(line):
                yield name, number, reason
        if any(not ALLOWED_EMAIL.search(m[0]) for m in EMAIL.finditer(line)):
            yield name, number, "email address"
        if term_pattern and (m := term_pattern.search(line)):
            yield name, number, terms[m[0]]


def check_files(files: Iterable[tuple[str, bytes]], terms: dict[str, str]) -> list[Finding]:
    found: list[Finding] = []
    for name, data in files:
        found += [(name, 0, reason) for _, _, reason in check_text(name, name, terms)]
        is_media = Path(name).suffix.lower() in MEDIA_SUFFIXES
        if (is_media and name.startswith(IMAGE_FOLDER)) or VOICE_CLIP.fullmatch(name):
            continue
        if is_media or b"\0" in data:
            found.append((name, 0, f"binary file. Screenshots of the demo closet go in {IMAGE_FOLDER}"))
        else:
            found += check_text(name, data.decode("utf-8", "replace"), terms)
    return found


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], cwd=ROOT, check=True, capture_output=True).stdout  # noqa: S603, S607


def list_paths(*args: str) -> list[str]:
    return [p for p in git(*args, "-z").decode().split("\0") if p]


def staged_files() -> Iterator[tuple[str, bytes]]:
    for name in list_paths("diff", "--cached", "--name-only", "--diff-filter=d"):
        yield name, git("show", f":{name}")  # the index, which can differ from the working tree


def all_files() -> Iterator[tuple[str, bytes]]:
    for name in list_paths("ls-files", "--cached", "--others", "--exclude-standard"):
        file = ROOT / name
        if file.is_file() and not file.is_symlink():
            yield name, file.read_bytes()


def main(argv: list[str]) -> int:
    if argv not in ([], ["--staged"]):
        print(__doc__)
        return 2
    terms = private_terms()
    found = check_files(staged_files() if argv else all_files(), terms)
    for name, line, reason in found:
        print(f"{name}{f':{line}' if line else ''}: {reason}")
    if found:
        print("\nThis repository is public. Remove these before you commit.")
    else:
        print("No private data found." + ("" if terms else " There's no closet of your own to compare with."))
    return int(bool(found))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
