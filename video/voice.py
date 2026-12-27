# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = [
#   "kokoro-mlx==0.1.4",
#   "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl#sha256=1932429db727d4bff3deed6b34cfc05df17794f4a52eeb26cf8928f7c1a0fb85",
#   "soundfile==0.14.0",
#   "torch<2.9",
# ]
# ///
"""Speak lines of script.json again, for example `voice.py wear1 rain0` after a change to them. Writes voice/*.flac.

It uses the Kokoro voice "Heart" on Apple Silicon. The first run downloads the voice model.
"""

import json
import sys
from pathlib import Path

import numpy as np
import soundfile
from kokoro_mlx import KokoroTTS

HERE = Path(__file__).resolve().parent
RATE = 24_000
SPEED = 1.12


def main() -> None:
    script = json.loads((HERE / "script.json").read_text())
    lines = {f"{scene['id']}{i}": line for scene in script for i, line in enumerate(scene["lines"])}
    names = sys.argv[1:]
    if not names or not lines.keys() >= set(names):
        sys.exit(f"Name one or more lines: {' '.join(lines)}")
    engine = KokoroTTS.from_pretrained("mlx-community/Kokoro-82M-bf16")
    for name in names:
        text = lines[name].replace("\u2019", "'")
        sound = np.concatenate([np.ravel(part) for part in engine.generate_stream(text, voice="af_heart", speed=SPEED)])
        soundfile.write(HERE / f"voice/{name}.flac", sound, RATE)
        print(f"{name}: {len(sound) / RATE:.2f} seconds. {lines[name]}")


if __name__ == "__main__":
    main()
