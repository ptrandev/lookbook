"""Renders outfit photos as PNG, with a cache and background rendering of the saved outfits.

A new image takes up to a second to render, and the Looks view loads all of them together."""

import contextlib
import io
import threading
from collections import OrderedDict
from concurrent.futures import Future
from dataclasses import dataclass

import anyio
import anyio.to_thread

from lookbook import flatlay
from lookbook.server import state
from lookbook.server.versioning import checksum, drawing_context, garment_version
from lookbook.types import Garment, Tucked

MAX_CONCURRENT = 4
MAX_CACHED = 64  # about 250 KB each


@dataclass(frozen=True)
class OutfitImage:
    """An outfit that's ready to render. `etag` changes when its image does."""

    garments: list[Garment]
    tops: list[Garment]
    tucked: Tucked
    etag: str

    def render(self) -> bytes:
        png = io.BytesIO()
        flatlay.spread(self.garments, self.tops, self.tucked).save(png, "PNG")
        return png.getvalue()


def load_outfit(ids: list[str], tucked: Tucked) -> OutfitImage:
    """Look up the garments and tuck styles. Raises ClosetError for an unknown id or style."""
    garments, tops, styles = flatlay.choose(ids, tucked, as_listed=True)
    context = drawing_context()
    versions = [garment_version(g, context) for g in garments]
    return OutfitImage(garments, tops, styles, checksum(f"{versions} {styles}"))


class OutfitImageCache:
    """Renders each image once and keeps the most recently used ones."""

    def __init__(self, prerender: bool = False) -> None:
        self._prerender = prerender
        self._lock = threading.Lock()
        self._images: OrderedDict[str, bytes] = OrderedDict()
        self._rendering: dict[str, Future[bytes]] = {}
        # Separate from the default thread limit, so slow renders don't block other requests.
        self._limiter = anyio.CapacityLimiter(MAX_CONCURRENT)
        self._active_requests = 0
        self._no_requests = threading.Event()
        self._no_requests.set()
        self._version = ""
        self._worker: threading.Thread | None = None

    async def get_async(self, outfit: OutfitImage) -> bytes:
        self._active_requests += 1
        self._no_requests.clear()
        try:
            return await anyio.to_thread.run_sync(self.get, outfit, limiter=self._limiter)
        finally:
            self._active_requests -= 1
            if not self._active_requests:
                self._no_requests.set()

    def get(self, outfit: OutfitImage) -> bytes:
        """Return the cached image or render it. Concurrent calls for the same image share one render."""
        with self._lock:
            if outfit.etag in self._images:
                self._images.move_to_end(outfit.etag)
                return self._images[outfit.etag]
            pending = self._rendering.get(outfit.etag)
            if pending is None:
                future = self._rendering[outfit.etag] = Future()
        if pending:
            return pending.result()
        try:
            image = outfit.render()
        except BaseException as e:
            with self._lock:
                del self._rendering[outfit.etag]
            future.set_exception(e)
            raise
        with self._lock:
            del self._rendering[outfit.etag]
            self._images[outfit.etag] = image
            if len(self._images) > MAX_CACHED:
                self._images.popitem(last=False)
        future.set_result(image)
        return image

    def prerender(self, version: str) -> None:
        """Render saved and daily outfits in the background if the closet version is new."""
        with self._lock:
            if not self._prerender or version == self._version:
                return
            self._version = version
            if not self._worker:
                self._worker = threading.Thread(target=self._work, name="prerender", daemon=True)
                self._worker.start()

    def _work(self) -> None:
        while True:
            version = self._version
            # Errors are reported when the page requests the state or the image.
            with contextlib.suppress(Exception):
                self._render_all(version)
            with self._lock:
                if self._version == version:
                    self._worker = None
                    return

    def _render_all(self, version: str) -> None:
        for outfit in [*state.daily_outfits(), *state.saved_outfits()]:
            self._no_requests.wait()
            if self._version != version:
                return
            with contextlib.suppress(Exception):
                self.get(load_outfit(outfit.ids, outfit.tucked))
