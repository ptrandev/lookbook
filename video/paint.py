"""Shapes, text, and motion. Pictures are BGR arrays, and overlays are RGBA."""

from functools import lru_cache

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from timeline import HEIGHT, WIDTH

FONT = "/System/Library/Fonts/HelveticaNeue.ttc"
BOLD, MEDIUM = 1, 10  # faces in the font file
INK, GRAY = (17, 17, 17), (110, 110, 110)


def clip(k: float) -> float:
    return max(0.0, min(1.0, k))


def ease_out(k: float) -> float:
    return 1 - (1 - clip(k)) ** 4


def ease(k: float) -> float:
    k = clip(k)
    return k * k * k * (k * (6 * k - 15) + 10)


def rise(k: float, distance: float = 70) -> float:
    """How far below its place something still is while it comes up."""
    return (1 - ease_out(k)) * distance


def mix(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    return cv2.addWeighted(b, k, a, 1 - k, 0)


def fade_to_white(image: np.ndarray, k: float) -> None:
    image[:] = mix(image, np.full_like(image, 255), clip(k))


def paste(image: np.ndarray, overlay: np.ndarray, x: float, y: float, alpha: float = 1.0) -> None:
    x, y = round(x), round(y)
    height, width = overlay.shape[:2]
    left, top = max(x, 0), max(y, 0)
    right, bottom = min(x + width, image.shape[1]), min(y + height, image.shape[0])
    if right <= left or bottom <= top or alpha <= 0:
        return
    part = overlay[top - y : bottom - y, left - x : right - x]
    a = part[..., 3:] * (alpha / 255)
    image[top:bottom, left:right] = (image[top:bottom, left:right] * (1 - a) + part[..., 2::-1] * a + 0.5).astype(
        np.uint8
    )


def drawn_twice(width: int, height: int, radius: int, fill: tuple[int, ...], mode: str = "RGBA") -> Image.Image:
    """A rounded box, drawn at twice the size and scaled down for smooth corners."""
    box = Image.new(mode, (2 * width, 2 * height))
    ImageDraw.Draw(box).rounded_rectangle((0, 0, 2 * width - 1, 2 * height - 1), 2 * radius, fill=fill)
    return box.resize((width, height), Image.Resampling.LANCZOS)


@lru_cache(64)
def rounded_mask(width: int, height: int, radius: int) -> np.ndarray:
    return np.asarray(drawn_twice(width, height, radius, (255,), "L")).astype(np.float32)


def box(image, x, y, width, height, radius, shade, alpha=1.0) -> None:
    """A plain rounded box. `shade` is a gray value."""
    overlay = np.full((height, width, 4), shade, np.float32)
    overlay[..., 3] = rounded_mask(width, height, radius)
    paste(image, overlay, x, y, alpha)


def card(image: np.ndarray, picture: np.ndarray, x: float, y: float, radius: int = 26, alpha: float = 1.0) -> None:
    height, width = picture.shape[:2]
    overlay = np.dstack([picture[..., ::-1].astype(np.float32), rounded_mask(width, height, radius)])
    paste(image, overlay, x, y, alpha)


@lru_cache(None)
def font(size: int, face: int = BOLD) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size, index=face)


@lru_cache(None)
def text_picture(text: str, size: int, color=INK, face: int = BOLD) -> np.ndarray:
    picture = Image.new("RGBA", (int(np.ceil(font(size, face).getlength(text))) + 14, int(size * 1.4)), (*color, 0))
    ImageDraw.Draw(picture).text((4, size * 0.12), text, font=font(size, face), fill=(*color, 255))
    return np.asarray(picture).astype(np.float32)


def write(image, text, x, y, size, color=INK, alpha=1.0, face=BOLD, right=False) -> None:
    """One line of text. `right` makes x its right edge."""
    left = x - font(size, face).getlength(text) if right else x
    paste(image, text_picture(text, size, color, face), left - 4, y, alpha)


def wrap(text: str, size: int, width: float, face: int = BOLD) -> list[str]:
    if "\n" in text:
        return text.split("\n")
    lines = [""]
    for word in text.split(" "):
        longer = f"{lines[-1]} {word}".strip()
        if font(size, face).getlength(longer) > width and lines[-1]:
            lines.append(word)
        else:
            lines[-1] = longer
    return lines


def balanced(text: str, size: int, width: float) -> list[str]:
    """Lines of about the same length, in as few lines as `width` allows."""
    count = len(wrap(text, size, width))
    while width > 200 and len(wrap(text, size, width - 20)) == count:
        width -= 20
    return wrap(text, size, width)


def write_words(image, line: str, x: float, y: float, size: int, place) -> None:
    """A line whose words move one by one. `place` returns the offset and alpha for the next word."""
    for word in line.split(" "):
        down, alpha = place()
        paste(image, text_picture(word, size), x, y + down, alpha)
        x += font(size).getlength(f"{word} ")


def title(image, text, t, *, x=None, y, size, width=760, start=0.0, end=None) -> None:
    """A heading whose words come up one after the other. Without x, it is centered. It leaves before `end`."""
    leave = clip((t - (end - 0.28)) / 0.28) if end else 0
    lines = balanced(text, size, width)
    count = 0

    def place():
        nonlocal count
        k = ease_out((t - start - count * 0.055) / 0.42)
        count += 1
        return (1 - k) * 46 - leave**2 * 60, k * (1 - leave)

    for number, line in enumerate(lines):
        left = WIDTH / 2 - font(size).getlength(line) / 2 if x is None else x
        write_words(image, line, left, y + size * 1.12 * (number - len(lines) / 2), size, place)


@lru_cache(None)
def bubble(text: str, mine: bool, size: int, width: int, photo: str | None = None) -> np.ndarray:
    """A chat message, with a photo above the text if there is one."""
    lines = wrap(text, size, width, MEDIUM)
    line_height, pad = int(size * 1.32), int(size * 0.75)
    inner = int(max(font(size, MEDIUM).getlength(line) for line in lines))
    photo_height = int(inner * 0.88)
    above = photo_height + pad // 2 if photo else 0
    height = line_height * len(lines) + 2 * pad - int(size * 0.3) + above
    picture = drawn_twice(inner + 2 * pad, height, 34, (*(INK if mine else (240, 240, 240)), 255))
    y = pad - int(size * 0.18)
    if photo:
        source = Image.open(photo).convert("RGB")
        half, middle = 0.46 * min(source.size), source.height / 2
        area = (source.width / 2 - half, middle - half * 0.96, source.width / 2 + half, middle + half * 0.96)
        source = source.crop(tuple(map(int, area))).resize((inner, photo_height), Image.Resampling.LANCZOS)
        picture.paste(source, (pad, pad), Image.fromarray(rounded_mask(inner, photo_height, 18).astype(np.uint8)))
        y += above
    draw = ImageDraw.Draw(picture)
    for line in lines:
        draw.text((pad, y), line, font=font(size, MEDIUM), fill=(255, 255, 255) if mine else INK)
        y += line_height
    return np.asarray(picture).astype(np.float32)


def pop(image: np.ndarray, message: np.ndarray, x: float, y: float, t: float, right: bool = False) -> None:
    """A message grows into its place from t = 0."""
    if t <= 0:
        return
    k = ease_out(t / 0.4)
    height, width = message.shape[:2]
    if k < 0.99:
        scale = 0.9 + 0.1 * k
        message = cv2.resize(message, (int(width * scale), int(height * scale)), interpolation=cv2.INTER_AREA)
    left = x - message.shape[1] if right else x
    paste(image, message, left, y + (1 - k) * 26 + height - message.shape[0], k)


def typing(image: np.ndarray, x: float, y: float, t: float) -> None:
    """Three dots that say that the agent is writing."""
    picture = Image.new("RGBA", (130, 70))
    draw = ImageDraw.Draw(picture)
    draw.rounded_rectangle((0, 0, 129, 69), 34, fill=(240, 240, 240, 255))
    for i in range(3):
        shade = int(120 + 70 * np.sin(t * 9 - i * 1.1))
        draw.ellipse((30 + i * 26, 27, 46 + i * 26, 43), fill=(shade, shade, shade, 255))
    paste(image, np.asarray(picture).astype(np.float32), x, y, ease_out(t / 0.2))


@lru_cache(None)
def caption(text: str) -> np.ndarray:
    width, height = int(font(42, MEDIUM).getlength(text)) + 72, 72
    picture = drawn_twice(width, height, 20, (*INK, 255))
    middle = (width / 2, height / 2)
    ImageDraw.Draw(picture).text(middle, text, font=font(42, MEDIUM), fill=(255, 255, 255), anchor="mm")
    return np.asarray(picture).astype(np.float32)


@lru_cache(1)
def arrow() -> np.ndarray:
    """The pointer."""
    scale = 1.7 * 4
    corners = [(2, 1), (2, 27.5), (8.3, 21.6), (12.6, 31.4), (17, 29.5), (12.8, 19.9), (21.3, 19.4)]
    points = [(x * scale, y * scale) for x, y in corners]
    picture = Image.new("RGBA", (int(26 * scale), int(36 * scale)))
    draw = ImageDraw.Draw(picture)
    draw.line([*points, *points[:2]], fill=(255, 255, 255, 255), width=int(4.4 * scale), joint="curve")
    draw.polygon(points, fill=(*INK, 255))
    small = picture.resize((picture.width // 4, picture.height // 4), Image.Resampling.LANCZOS)
    return np.asarray(small).astype(np.float32)


def click_ring(image: np.ndarray, x: float, y: float, t: float) -> None:
    """A ring that grows and fades for 0.45 seconds after a click."""
    if not 0 <= t <= 0.45:
        return
    k = t / 0.45
    ringed = image.copy()
    cv2.circle(ringed, (int(x * 8), int(y * 8)), int((16 + 34 * k) * 8), (36, 72, 190), 7, cv2.LINE_AA, 3)
    image[:] = mix(image, ringed, (1 - k) ** 1.2)


def blank() -> np.ndarray:
    return np.full((HEIGHT, WIDTH, 3), 255, np.uint8)
