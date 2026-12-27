"""Pictures of the page from the recorded takes. A region is (x, y, width) in page pixels."""

import bisect
import json
from functools import lru_cache

import cv2
import numpy as np
from paint import arrow, click_ring, paste
from timeline import BUILD, WIDTH

TAKES = BUILD / "takes"
STAGE = (745, 122, 423, 531)  # the outfit picture on the page
STAGE_SHADE = 246


class Take:
    """One recording. All times count from its first frame."""

    def __init__(self, name: str) -> None:
        self.name = name
        data = json.loads((TAKES / name / "index.json").read_text())
        zero = data["frames"][0]["t"]
        self.width = data["width"]
        self.files = [frame["file"] for frame in data["frames"]]
        self.times = [frame["t"] - zero for frame in data["frames"]]
        self.events = [{**event, "t": event["t"] - zero} for event in data["events"]]
        self.marks = {event["name"]: event["t"] for event in self.events if event["type"] == "mark"}
        self.clicks = [event for event in self.events if event["type"] == "click"]

    @property
    def end(self) -> float:
        return self.times[-1]

    def number(self, t: float) -> int:
        """The frame that shows at t."""
        return max(0, bisect.bisect_right(self.times, t + 1e-6) - 1)

    def pointer(self, t: float) -> tuple[float, float] | None:
        place = None
        for event in self.events:
            if event["t"] > t:
                break
            if event["type"] == "move":
                place = event["x"], event["y"]
            if event["type"] == "glide":
                k = min(1, (t - event["t"]) * 1000 / event["ms"])
                eased = 4 * k**3 if k < 0.5 else 1 - (-2 * k + 2) ** 3 / 2
                x0, y0 = event["x0"], event["y0"]
                place = x0 + (event["x"] - x0) * eased, y0 + (event["y"] - y0) * eased
        return place


@lru_cache(None)
def take(name: str) -> Take:
    return Take(name)


@lru_cache(4)
def frame(name: str, number: int) -> tuple[np.ndarray, np.ndarray]:
    """A frame at full and at half size."""
    image = cv2.imread(str(TAKES / name / take(name).files[number]))
    return image, cv2.resize(image, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)


def page(name: str, t: float, region, size: tuple[int, int], pointer: bool = True) -> np.ndarray:
    """The region of the page at t, scaled to `size`."""
    recording = take(name)
    image, half = frame(name, recording.number(t))
    x, y, width = region
    scale = size[0] / width
    pixels = image.shape[1] / recording.width
    if pixels / scale > 1.5:  # the half size gives a smoother picture
        image, pixels = half, pixels / 2
    matrix = np.array([[scale / pixels, 0, -x * scale], [0, scale / pixels, -y * scale]])
    matrix[:, 2] += (scale / pixels - 1) / 2
    white = (255, 255, 255)
    picture = cv2.warpAffine(
        image, matrix, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=white
    )
    if pointer:
        for click in recording.clicks:
            click_ring(picture, (click["x"] - x) * scale, (click["y"] - y) * scale, t - click["t"])
        if place := recording.pointer(t):
            paste(picture, arrow(), (place[0] - x) * scale - 3, (place[1] - y) * scale - 1)
    return picture


@lru_cache(256)
def stage_end(name: str, number: int) -> float:
    """The lower edge of the outfit picture on the page. Its height depends on the outfit."""
    image = frame(name, number)[0]
    pixels = image.shape[1] / take(name).width
    column = image[:, int(750 * pixels)].astype(int)
    y = int(130 * pixels)
    while y < len(column) and column[y].min() > 240 and column[y].max() < 252:
        y += 1
    return y / pixels


def stage(name: str, t: float, height: int, zoom: float = 0.0, part=STAGE) -> np.ndarray:
    """The outfit picture. The space under a short one gets the same gray."""
    x, y, full_width, full_height = part
    width, tall = full_width * (1 - zoom), full_height * (1 - zoom)
    top = y + (full_height - tall) * 0.35
    region = (x + (full_width - width) / 2, top, width)
    picture = page(name, t, region, (int(height * full_width / full_height), height), pointer=False)
    end = stage_end(name, take(name).number(t))
    if 300 < end < y + full_height - 1:
        picture[max(0, int((end - top - 1) * height / tall)) :] = STAGE_SHADE
    return picture


def veil(image: np.ndarray, region, clear, k: float) -> None:
    """Fades everything outside the `clear` boxes of the page, so that the eye goes to one place."""
    if k <= 0:
        return
    x, y, width = region
    scale = WIDTH / width
    mask = np.zeros(image.shape[:2], np.float32)
    for left, top, wide, tall in clear:
        start = int((left - x) * scale), int((top - y) * scale)
        cv2.rectangle(mask, start, (int((left + wide - x) * scale), int((top + tall - y) * scale)), 1.0, -1)
    mask = cv2.GaussianBlur(mask, (0, 0), 5)[..., None]
    keep = 1 - (1 - mask) * k * 0.8
    image[:] = (image * keep + 255 * (1 - keep)).astype(np.uint8)
