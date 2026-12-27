"""When everything happens. Scenes last a number of beats, so that cuts and clicks land on the music."""

import json
from dataclasses import dataclass
from functools import cached_property
from pathlib import Path

import numpy as np
import soundfile

HERE = Path(__file__).resolve().parent
BUILD = HERE / "build"
WIDTH, HEIGHT, FPS = 1600, 1000, 30
BPM = 108
BEAT = 60 / BPM
# Name and length in beats.
SCENES = [
    ("open", 16),
    ("add", 16),
    ("build", 16),
    ("you", 12),
    ("wear", 12),
    ("surprise", 16),
    ("rain", 16),
    ("private", 12),
    ("end", 12),
]
# The beat of the scene at which each spoken line starts.
LINE_BEATS = {
    "open": (3.3, 8.8),
    "add": (0.5, 4.3, 10.2),
    "build": (0.5, 4.9, 10.9),
    "you": (0.5, 7.3),
    "wear": (1.4, 7.7),
    "surprise": (1.2, 8.9),
    "rain": (0.5, 6.6, 11.1),
    "private": (0.4, 8.7),
    "end": (0.6, 4.9),
}
SCRIPT = {scene["id"]: scene for scene in json.loads((HERE / "script.json").read_text())}
TOTAL = sum(beats for _, beats in SCENES) * BEAT


def beats(count: float) -> float:
    """Beats in seconds."""
    return count * BEAT


def scene_times() -> list[tuple[str, float, float]]:
    """The name, start, and end of each scene in seconds."""
    times, start = [], 0
    for name, length in SCENES:
        times.append((name, beats(start), beats(start + length)))
        start += length
    return times


@dataclass
class Line:
    """A spoken line and its caption."""

    text: str
    file: Path
    start: float

    @cached_property
    def sound(self) -> np.ndarray:
        """The voice without the silence around it."""
        sound, rate = soundfile.read(self.file, dtype="float32")
        loud = np.flatnonzero(np.abs(sound) > 0.012)
        return sound[max(0, loud[0] - int(0.03 * rate)) : loud[-1] + int(0.12 * rate)]

    @cached_property
    def end(self) -> float:
        return self.start + len(self.sound) / soundfile.info(self.file).samplerate


def spoken_lines() -> list[Line]:
    lines: list[Line] = []
    for name, start, _ in scene_times():
        for number, text in enumerate(SCRIPT[name]["lines"]):
            at = start + beats(LINE_BEATS[name][number])
            if lines:
                at = max(at, lines[-1].end + 0.16)
            lines.append(Line(text, HERE / f"voice/{name}{number}.flac", at))
    return lines
