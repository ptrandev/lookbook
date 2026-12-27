"""Make the two closets that the video records, from the City Boy demo.

`before` has no cardigan yet. `story` has it, with the picks for a rainy Friday. Neither has a saved outfit with the
cardigan, because the owner just bought it.
"""

import datetime
import json
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
BUILD = HERE / "build"
DEMO = BUILD / "closets/demo"
CARDIGAN = "harley-supersoft-cardigan-whisky"


def lookbook(closet: Path, *args: str) -> None:
    subprocess.run(
        ["uv", "run", "--extra", "photos", "lookbook", "--closet", closet, *args], cwd=HERE.parent, check=True
    )


def cardigan() -> dict:
    """The demo's cardigan, as an agent adds it: without an id."""
    wardrobe = json.loads((HERE.parent / "src/lookbook/demos/city-boy/wardrobe.json").read_text())
    piece = next(piece for piece in wardrobe["knitwear"] if piece["id"] == CARDIGAN)
    return {"category": "knitwear", **{key: value for key, value in piece.items() if key != "id"}}


def next_friday() -> str:
    today = datetime.date.today()
    return str(today + datetime.timedelta(days=(4 - today.weekday()) % 7 or 7))


def copy_of_demo(name: str) -> Path:
    closet = BUILD / "closets" / name
    shutil.rmtree(closet, ignore_errors=True)
    shutil.copytree(DEMO, closet)
    file = closet / "outfits.json"
    saved = json.loads(file.read_text())
    saved["outfits"] = [outfit for outfit in saved["outfits"] if CARDIGAN not in outfit["ids"]]
    file.write_text(json.dumps(saved, indent=2))
    return closet


def main() -> None:
    if not DEMO.exists():  # downloads the shop photos and cuts them out once
        partial = DEMO.with_name("partial")
        shutil.rmtree(partial, ignore_errors=True)
        partial.parent.mkdir(parents=True, exist_ok=True)
        lookbook(partial, "init", str(partial), "--demo", "city-boy")
        partial.rename(DEMO)
    photo = next((DEMO / "photos").glob(f"{CARDIGAN}.*"))
    shutil.copy(photo, BUILD / "cardigan.jpg")
    (BUILD / "cardigan.json").write_text(json.dumps(cardigan(), indent=2))
    lookbook(copy_of_demo("before"), "remove", CARDIGAN, "--yes")
    lookbook(copy_of_demo("story"), "day", next_friday(), str(HERE / "friday.json"))


if __name__ == "__main__":
    main()
