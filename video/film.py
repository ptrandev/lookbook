# /// script
# requires-python = ">=3.12,<3.15"
# dependencies = ["numpy==2.4.1", "opencv-python-headless==4.13.0.90", "pillow==12.1.0", "soundfile==0.14.0"]
# ///
"""Draw the video from the takes. `film.py` writes build/lookbook-demo.mp4.

`film.py still wear:7.5 rain:8` draws single moments instead, each at a beat of a scene, into build/stills.
`film.py times` prints when each scene and each spoken line starts.
"""

import subprocess
import sys
from functools import lru_cache
from multiprocessing import Pool

import cv2
import numpy as np
import soundfile
from paint import blank, caption, clip, fade_to_white, paste
from scenes import DRAW
from timeline import BUILD, FPS, HEIGHT, TOTAL, WIDTH, Line, beats, scene_times, spoken_lines

RATE = 48_000
FRAMES = int(TOTAL * FPS)
CHUNK = 60  # frames that one process draws before it takes new work
BT709 = [part for name in ("colorspace", "color_primaries", "color_trc") for part in (f"-{name}", "bt709")]
LAST_SCENE = scene_times()[-1][0]


@lru_cache(1)
def lines() -> list[Line]:
    return spoken_lines()


def draw(t: float) -> np.ndarray:
    """The picture at t seconds."""
    image = blank()
    for name, start, end in scene_times():
        if start <= t < end:
            DRAW[name](image, t - start)
            if name != LAST_SCENE:
                fade_to_white(image, 1 - (end - t) / 0.2)
    for line, following in zip(lines(), [*lines()[1:], None], strict=True):
        until = line.end + 0.3
        if following:
            until = min(until, following.start - 0.02)
        if line.start - 0.04 <= t <= until:
            text = caption(line.text)
            paste(image, text, (WIDTH - text.shape[1]) / 2, 902, clip((t - line.start + 0.04) / 0.12))
    return image


def ffmpeg(*args: str, **options) -> subprocess.Popen:
    return subprocess.Popen(["ffmpeg", "-v", "error", "-y", *args], **options)


def draw_chunk(first: int) -> str:
    """Draw some frames into a lossless part."""
    cv2.setNumThreads(1)
    file = BUILD / f"parts/{first:05d}.mkv"
    raw = ["-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-"]
    encoder = ffmpeg(*raw, "-c:v", "libx264rgb", "-preset", "ultrafast", "-qp", "0", str(file), stdin=subprocess.PIPE)
    for number in range(first, min(first + CHUNK, FRAMES)):
        encoder.stdin.write(draw(number / FPS).tobytes())
    encoder.stdin.close()
    if encoder.wait():
        raise RuntimeError(f"ffmpeg could not write {file}")
    return f"file '{file}'\n"


def mix_sound() -> None:
    """The voice over the music. The music gets quieter while someone speaks."""
    voice = np.zeros(int(TOTAL * RATE) + RATE)
    speaks = np.zeros(int(TOTAL * 100) + 1)  # 100 values a second
    for line in lines():
        rate = soundfile.info(line.file).samplerate
        places = np.arange(int(len(line.sound) * RATE / rate)) * rate / RATE
        start = int(line.start * RATE)
        voice[start : start + len(places)] += np.interp(places, np.arange(len(line.sound)), line.sound)
        speaks[max(0, int((line.start - 0.12) * 100)) : int((line.end + 0.1) * 100)] = 1
    voice = voice[: int(TOTAL * RATE)]
    voice *= 0.12 / np.sqrt(np.mean(voice[np.abs(voice) > 0.01] ** 2))
    music = soundfile.read(BUILD / "music.wav")[0][: len(voice)]
    speaks = np.convolve(np.pad(speaks, 18, "edge"), np.ones(37) / 37, "valid")
    quiet = np.interp(np.arange(len(voice)) / RATE * 100, np.arange(len(speaks)), speaks)
    music *= 10 ** ((-9.5 - 8.5 * quiet[:, None]) / 20)
    soundfile.write(BUILD / "sound.wav", np.clip((voice[:, None] + music) * 0.6, -1, 1), RATE)


def make() -> None:
    parts = BUILD / "parts"
    parts.mkdir(exist_ok=True)
    with Pool() as pool:
        names = pool.map(draw_chunk, range(0, FRAMES, CHUNK), chunksize=1)
    (parts / "list.txt").write_text("".join(names))
    mix_sound()
    output = BUILD / "lookbook-demo.mp4"
    colors = "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int"
    encoder = ffmpeg(
        *("-f", "concat", "-safe", "0", "-i", str(parts / "list.txt"), "-i", str(BUILD / "sound.wav")),
        *("-map", "0:v:0", "-map", "1:a:0", "-af", f"loudnorm=I=-15:TP=-1.5:LRA=9,aresample={RATE}"),
        *("-c:v", "libx264", "-preset", "veryslow", "-crf", "21", "-g", "300", "-pix_fmt", "yuv420p", "-vf", colors),
        *(*BT709, "-c:a", "aac", "-b:a", "160k", "-t", str(FRAMES / FPS), "-map_metadata", "-1"),
        *("-movflags", "+faststart", str(output)),
    )
    if encoder.wait():
        raise RuntimeError(f"ffmpeg could not write {output}")
    print(output)


def main() -> None:
    command, *moments = sys.argv[1:] or ["make"]
    if command == "times":
        for name, start, end in scene_times():
            print(f"{start:5.1f} to {end:5.1f}  {name}")
        for line in lines():
            print(f"{line.start:5.2f} to {line.end:5.2f}  {line.text}")
    elif command == "still":
        folder = BUILD / "stills"
        folder.mkdir(exist_ok=True)
        starts = {name: start for name, start, _ in scene_times()}
        for name, beat in (moment.split(":") for moment in moments):
            cv2.imwrite(str(folder / f"{name}-{float(beat):05.2f}.png"), draw(starts[name] + beats(float(beat))))
    else:
        make()


if __name__ == "__main__":
    main()
