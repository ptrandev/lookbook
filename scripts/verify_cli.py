"""Run the commands that the guides and skills describe, with disposable closets.

    uv run python scripts/verify_cli.py [folder]

With a folder, the closets and outfit pictures stay there, so you can look at them.
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOOKBOOK = ROOT / ".venv/bin/lookbook"
SHIRT, JEANS, SHOES, CARDIGAN = "shirt-white-oxford", "jeans-mid-blue-straight", "sneakers-cream", "cardigan-camel"

env = {k: v for k, v in os.environ.items() if not k.startswith("LOOKBOOK_")}


def run(*args: str | Path, data: str | None = None) -> str:
    result = subprocess.run([LOOKBOOK, *args], input=data, text=True, capture_output=True, env=env)
    assert result.returncode == 0, (args, result.stderr)
    return result.stdout


def refuse(message: str, *args: str | Path, **settings: str) -> None:
    result = subprocess.run([LOOKBOOK, *args], text=True, capture_output=True, env=env | settings)
    assert result.returncode == 1, (args, result.stdout)
    assert message in result.stderr, (args, result.stderr)


def find(pattern: str, guide: str) -> str:
    match = re.search(pattern, (ROOT / "docs" / guide).read_text(encoding="utf-8"), re.DOTALL)
    assert match, f"{guide} has no example for {pattern}"
    return match[1]


def check_setup(folder: Path) -> None:
    run("--version")
    run("init", folder / "empty")
    run("init", folder / "demo", "--demo")
    refuse("already has a closet", "init", folder / "demo")
    refuse("has no wardrobe.json", "--closet", folder / "missing", "check")
    env["LOOKBOOK_CLOSET"] = str(folder / "demo")
    doctor = run("doctor")
    for part in ("Python", "closet write access", "drawing"):
        assert re.search(rf"^ok\s+{part}", doctor, re.MULTILINE), doctor
    assert "cardigan" in run("vocabulary")
    size = ("--height", "173cm", "--chest", "97cm", "--waist", "32", "--hips", "98cm")
    look = ("--build", "regular", "--shape", "straight", "--skin", "medium", "--hair", "short")
    run("body", *size, *look, "--hair-color", "dark brown")
    assert json.loads(run("body", "--json"))["waist_in"] == 32
    run("skills", folder / "skills")
    assert (folder / "skills/lookbook-outfit/SKILL.md").is_file()


def check_pieces() -> None:
    example = find(r"lookbook add - <<'JSON'\n(.*?)\nJSON", "setup.md")
    run("add", "-", data=example)
    run("set", "everyday-glasses", "always_worn=true")
    assert json.loads(run("show", "everyday-glasses"))["always_worn"]
    run("list")
    assert json.loads(run("list", "--json"))
    run("set", SHIRT, "color=light blue", "draw.col=#b9cfe6")
    run("set", SHOES, "flatlay.pair=true")
    assert json.loads(run("show", SHOES))["flatlay"]["pair"] is True
    run("retire", SHIRT)
    assert SHIRT in run("list", "--retired")
    run("restore", SHIRT)
    run("add", "--wishlist", "-", data=example.replace("everyday-glasses", "other-glasses"))
    run("got", "other-glasses")
    run("remove", "other-glasses", "--yes")
    run("check")


def check_pictures(folder: Path) -> None:
    run("draw", "--help")
    run("photo", "--help")
    picture = folder / "first-outfit.png"
    run("draw", SHIRT, JEANS, "-o", picture)
    assert picture.stat().st_size > 0
    day = {"Casual": {"ids": [SHIRT, JEANS, SHOES], "tucked": {SHIRT: "front"}}}
    run("day", "2026-12-26", "-", "--draw", folder / "looks", data=json.dumps(day))
    assert list((folder / "looks").glob("*.png"))
    for style in ("out", "open", "full", "front", "half", "ralph", "roll"):
        run("draw", CARDIGAN, JEANS, "--tuck", f"{CARDIGAN}:{style}", "-o", folder / f"cardigan-{style}.png")


def check_startup() -> None:
    public = ("serve", "--host", "0.0.0.0", "--no-open")
    refuse("makes the closet available to other devices", *public)
    refuse("To resolve the login conflict", *public, "--no-login", LOOKBOOK_PASSWORD="doc-test-demo")
    refuse(
        "Replace the invalid LOOKBOOK_HOSTS entry",
        "serve",
        "--no-open",
        "--no-login",
        LOOKBOOK_HOSTS="https://example.com",
    )


def check_service(folder: Path) -> None:
    if sys.platform != "darwin":
        return
    plist = folder / "service.plist"
    plist.write_text(find(r"```xml\n(.*?)```", "service.md"), encoding="utf-8")
    subprocess.run(["plutil", "-lint", plist], check=True)


def main(folder: Path) -> None:
    check_setup(folder)
    check_pieces()
    check_pictures(folder)
    check_startup()
    check_service(folder)
    print("The commands in the guides work.")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        main(Path(sys.argv[1]))
    else:
        with tempfile.TemporaryDirectory() as temporary:
            main(Path(temporary))
