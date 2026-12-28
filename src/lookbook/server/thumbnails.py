"""Makes small versions of the closet's images, in the best format that the browser accepts."""

import functools
import io
from pathlib import Path

from PIL import Image, ImageOps, features

from lookbook.server.compression import accepts

# Similar quality. AVIF is about 20% smaller and faster to make. Its lower speeds save little.
SAVE_OPTIONS = {"AVIF": {"quality": 75, "speed": 8}, "WEBP": {"quality": 85, "method": 4}}
BEST_FORMAT = "AVIF" if features.check("avif") else "WEBP"
WIDTHS = (160, 320, 480, 640)  # keep in sync with web/src/lib/pictures.ts


def choose_format(accept: str) -> str:
    return BEST_FORMAT if accepts(accept, f"image/{BEST_FORMAT.lower()}") else "WEBP"


def save(image: Image.Image, format: str) -> bytes:
    data = io.BytesIO()
    image.save(data, format, **SAVE_OPTIONS[format])
    return data.getvalue()


def round_up(width: int) -> int | None:
    """Return the next available width, or None if only the original is large enough."""
    return next((available for available in WIDTHS if available >= width), None)


@functools.lru_cache(maxsize=256)  # about 15 KB each
def thumbnail(path: Path, signature: str, width: int, format: str, crop: bool) -> bytes | None:
    """Return the image at this width, or at its own if that's less. None means that the original is the better choice,
    because it has fewer bytes or can't be read.

    `crop` is for images that the page crops to 3:4, so a wide image also needs enough height.
    `signature` is from `file_signature` and is part of the cache key."""
    try:
        with Image.open(path) as original:
            image = ImageOps.exif_transpose(original)
            scale = width / image.width
            if crop:
                scale = max(scale, width * 4 / 3 / image.height)
            scale = min(scale, 1)
            image = image.convert("RGBA" if image.has_transparency_data else "RGB")
            size = round(image.width * scale), max(1, round(image.height * scale))
            small = save(image.resize(size, Image.Resampling.LANCZOS), format)
            return small if len(small) < path.stat().st_size else None
    except (OSError, ValueError, Image.DecompressionBombError):
        return None
