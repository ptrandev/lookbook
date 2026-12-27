# /// script
# requires-python = ">=3.12,<3.15"
# dependencies = ["numpy==2.4.1", "soundfile==0.14.0"]
# ///
"""Make the music from scratch: electric piano, round bass, soft drums, and a small bell. Writes build/music.wav."""

import numpy as np
import soundfile
from timeline import BEAT, BUILD, SCENES

RATE = 48_000
RANDOM = np.random.default_rng(7)
# F, Am7, Dm9, Bbmaj7, F/A, Gm9, C7sus, C: four notes and the bass note of each bar, as MIDI numbers.
CHORDS = [
    ((65, 69, 72, 76), 41),
    ((64, 67, 69, 72), 45),
    ((65, 69, 72, 76), 38),
    ((65, 69, 70, 74), 46),
    ((65, 69, 72, 76), 45),
    ((65, 69, 70, 74), 43),
    ((65, 67, 70, 74), 48),
    ((64, 67, 70, 72), 48),
]
# The beat and note of the bell in a scene.
MELODY = [
    *((0, 81), (1.5, 84), (2.5, 81), (4, 79), (5.5, 76), (8, 77)),
    *((9.5, 81), (10.5, 84), (12, 82), (13.5, 81), (14.5, 77)),
]
MELODY_SCENES = {"build", "you", "surprise", "rain", "end"}
DRUM_LEVELS = {"open": 0.75, "private": 0, "end": 0.7}  # 1 elsewhere


def seconds(length: float) -> np.ndarray:
    return np.arange(int(length * RATE)) / RATE


def turn(note: int) -> float:
    """The angular speed of a MIDI note."""
    return 2 * np.pi * 440 * 2 ** ((note - 69) / 12)


def piano(note: int, length: float = 1.6, force: float = 1.0) -> np.ndarray:
    t, w = seconds(length), turn(note)
    bite = np.exp(-t * 5) * 1.3 * force + 0.12
    shape = np.minimum(t / 0.004, 1) * np.exp(-t * 2.1) * np.minimum((length - t) / 0.08, 1)
    return shape * (np.sin(w * t + bite * np.sin(w * t)) + 0.22 * np.sin(2 * w * t) * np.exp(-t * 7))


def bell(note: int) -> np.ndarray:
    t, w = seconds(1.1), turn(note)
    tone = np.sin(w * t) + 0.28 * np.sin(3.98 * w * t) * np.exp(-t * 18)
    return np.minimum(t / 0.002, 1) * np.exp(-t * 5.5) * tone


def bass(note: int, length: float) -> np.ndarray:
    t, w = seconds(length), turn(note)
    shape = np.minimum(t / 0.008, 1) * np.minimum((length - t) / 0.05, 1) * np.exp(-t * 1.1)
    return shape * (np.sin(w * t) + 0.3 * np.sin(2 * w * t) + 0.08 * np.sin(3 * w * t))


def kick() -> np.ndarray:
    t = seconds(0.26)
    return np.sin(2 * np.pi * (46 * t + 49 * (1 - np.exp(-t * 34)) / 34)) * np.exp(-t * 15)


def noise(length: float, decay: float, lowest: float) -> np.ndarray:
    t = seconds(length)
    spectrum = np.fft.rfft(RANDOM.standard_normal(len(t)))
    pitch = np.fft.rfftfreq(len(t), 1 / RATE)
    spectrum *= 1 / (1 + (lowest / np.maximum(pitch, 1)) ** 4) / (1 + (pitch / 11_000) ** 4)
    return np.fft.irfft(spectrum, len(t)) * np.exp(-t * decay)


def snap() -> np.ndarray:
    return noise(0.16, 34, 1300) * 0.9


def shaker() -> np.ndarray:
    return noise(0.07, 60, 5200) * 0.5


class Track:
    """Two channels. `pan` goes from -1 on the left to 1 on the right."""

    def __init__(self, beats: int) -> None:
        self.length = int((beats * BEAT + 0.2) * RATE)
        self.sound = np.zeros((self.length + 4 * RATE, 2))

    def add(self, sound: np.ndarray, at: float, level: float, pan: float = 0.0) -> None:
        start = int(at * RATE)
        angle = (pan + 1) * np.pi / 4
        self.sound[start : start + len(sound)] += (
            sound[:, None] * level * 1.41 * np.array([np.cos(angle), np.sin(angle)])
        )

    def finished(self) -> np.ndarray:
        """The track in a small room, with an even level and a short fade at the end."""
        dry = self.sound[: self.length]
        t = seconds(0.9)
        room = np.stack([RANDOM.standard_normal(len(t)) * np.exp(-t * 7) for _ in range(2)], 1)
        size = 1 << int(np.ceil(np.log2(self.length + len(t))))
        wet = np.fft.irfft(np.fft.rfft(dry, size, axis=0) * np.fft.rfft(room, size, axis=0), size, axis=0)
        mixed = dry + 0.16 * wet[: self.length] * np.abs(dry).max() / np.abs(wet[: self.length]).max()
        mixed = np.tanh(mixed / np.abs(mixed).max() * 1.15) * 0.8
        fade = int(0.35 * RATE)
        mixed[-fade:] *= np.linspace(1, 0, fade)[:, None]
        return mixed


def play_chord(track: Track, beat: int, t: float) -> None:
    """A chord on the first beat, a push before the third, and a light answer on the fourth."""
    bar, place = beat // 4, beat % 4
    notes, root = CHORDS[bar % len(CHORDS)]
    if place == 0:
        for i, note in enumerate(notes):
            track.add(piano(note, 1.9), t + i * 0.006, 0.105, (i - 1.5) * 0.25)
        track.add(bass(root, BEAT * 1.4), t, 0.34)
    elif place == 1:
        for i, note in enumerate(notes):
            track.add(piano(note, 0.7, 0.7), t + BEAT / 2, 0.062, (i - 1.5) * 0.25)
        track.add(bass(root + (12 if bar % 2 else 7), BEAT * 0.45), t + BEAT / 2, 0.22)
    elif place == 2:
        track.add(bass(root, BEAT * 0.9), t + BEAT / 2, 0.27)
    else:
        for i, note in enumerate(notes[1:]):
            track.add(piano(note + 12, 0.6, 0.6), t, 0.035, (i - 1) * 0.4)


def play_drums(track: Track, scene: str, beat: int, t: float) -> None:
    level, place = DRUM_LEVELS.get(scene, 1), beat % 4
    if not level:
        if place % 2:
            track.add(snap(), t, 0.07)
        return
    if place % 2:
        track.add(snap(), t, 0.17 * level, 0.12)
    else:
        track.add(kick(), t, 0.55 * level)
    if place == 2 and scene != "open":
        track.add(kick(), t + BEAT * 0.75, 0.22 * level)
    track.add(shaker(), t, 0.06 * level, -0.35)
    track.add(shaker(), t + BEAT / 2 + 0.012, 0.10 * level, -0.35)


def play_last_chord(track: Track, t: float) -> None:
    for i, note in enumerate((53, 65, 69, 72, 76, 81)):
        track.add(piano(note, 3.6), t + i * 0.028, 0.13, (i - 2.5) * 0.15)
    track.add(bass(41, 2.6), t, 0.36)
    track.add(kick(), t, 0.5)


def main() -> None:
    track = Track(sum(beats for _, beats in SCENES))
    start = 0
    for scene, length in SCENES:
        played = length - 4 if scene == "end" else length
        for beat in range(played):
            play_chord(track, beat, (start + beat) * BEAT)
            play_drums(track, scene, beat, (start + beat) * BEAT)
        if start:  # a small lift into every scene but the first
            track.add(bell(89), start * BEAT, 0.075, 0.3)
            track.add(bell(84), start * BEAT + 0.07, 0.05, -0.3)
        if scene in MELODY_SCENES:
            for beat, note in MELODY:
                if beat < min(played, length - 1):
                    track.add(bell(note), (start + beat) * BEAT, 0.05, 0.35)
        start += length
    play_last_chord(track, (start - 4) * BEAT)
    BUILD.mkdir(exist_ok=True)
    soundfile.write(BUILD / "music.wav", track.finished(), RATE)


if __name__ == "__main__":
    main()
