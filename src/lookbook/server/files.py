"""Endpoints for images from the closet, rendered outfits, and the built page."""

from pathlib import Path, PurePosixPath
from typing import Annotated, TypeAlias

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from lookbook import WEB, closet, flatlay
from lookbook.server import models, state
from lookbook.server.auth import is_private
from lookbook.server.dependencies import ImagesDep
from lookbook.server.outfit_images import CARD_WIDTH, load_outfit
from lookbook.server.thumbnails import choose_format, round_up, thumbnail
from lookbook.server.versioning import checksum, file_signature

PAGE_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
}

router = APIRouter(include_in_schema=False)
Width: TypeAlias = Annotated[int | None, Query(gt=0)]


def cache_headers(etag: str, versioned: bool, vary: str = "") -> dict[str, str]:
    """Return caching headers. `versioned` is for URLs that change with the content, and `vary` names the request
    headers that the response depends on."""
    policy = "private, max-age=31536000, immutable" if versioned else "private, no-cache"
    return {"ETag": f'"{etag}"', "Cache-Control": policy} | ({"Vary": vary} if vary else {})


def is_cached(request: Request, etag: str) -> bool:
    # A substring check, because proxies can turn the ETag into a weak one (W/"...").
    return f'"{etag}"' in request.headers.get("if-none-match", "")


def file_response(request: Request, path: Path, media_type: str, versioned: bool, vary: str = "") -> Response:
    etag = checksum(file_signature(path))
    headers = cache_headers(etag, versioned, vary)
    if is_cached(request, etag):
        return Response(status_code=304, headers=headers)
    return FileResponse(path, media_type=media_type, headers=headers)


@router.get("/api/outfit/image")
@router.get("/api/outfit.png")  # pages that were opened before 0.3.1 and are still open
async def outfit_image(
    request: Request,
    images: ImagesDep,
    ids: Annotated[list[str], Query(alias="id", min_length=1, max_length=models.MAX_GARMENTS)],
    tucked: Annotated[list[str] | None, Query(max_length=models.MAX_GARMENTS)] = None,
    v: str | None = None,
    w: Width = None,
) -> Response:
    """Return the outfit photo. `w` is the width in pixels that the page needs, and small ones get the card size."""
    format = choose_format(request.headers.get("accept", ""))
    try:
        outfit = await run_in_threadpool(load_outfit, ids, flatlay.read_tuck(tucked or []), format)
    except ValueError as e:
        raise HTTPException(400, str(e)) from None
    is_card = w is not None and w <= CARD_WIDTH
    etag = f"{outfit.etag}-card" if is_card else outfit.etag
    headers = cache_headers(etag, versioned=bool(v), vary="Accept")
    if is_cached(request, etag):
        return Response(status_code=304, headers=headers)
    image = await images.get_async(outfit)
    return Response(image.card if is_card else image.full, media_type=f"image/{format.lower()}", headers=headers)


@router.get("/photos/{name:path}")
@router.get("/cutouts/{name:path}")
def closet_image(request: Request, v: str | None = None, w: Width = None) -> Response:
    """Return an image of the closet. `w` is the width in pixels that the page needs."""
    path = state.find_image(request.scope["path"])
    if not path:
        raise HTTPException(404, "Image not found. Refresh the page and try again.")
    width = round_up(w) if w else None
    if width:
        signature, format = file_signature(path), choose_format(request.headers.get("accept", ""))
        is_photo = not path.is_relative_to(closet.home() / "cutouts")
        small = thumbnail(path, signature, width, format, crop=is_photo)
        if small:
            etag = checksum(f"{signature} {width} {format}")
            headers = cache_headers(etag, versioned=bool(v), vary="Accept")
            if is_cached(request, etag):
                return Response(status_code=304, headers=headers)
            return Response(small, media_type=f"image/{format.lower()}", headers=headers)
    vary = "Accept" if width else ""
    return file_response(request, path, state.IMAGE_TYPES[path.suffix.lower()], versioned=bool(v), vary=vary)


@router.get("/{name:path}")
def page_file(request: Request, name: str) -> Response:
    """Serve the built page. Paths without a file extension are views, so they get index.html."""
    if is_private(request.scope["path"]):
        raise HTTPException(404, "Page or file not found. Check the address.")
    if not PurePosixPath(name).suffix:
        name = "index.html"
    # Only serve paths already listed in the closet.
    files = {f.relative_to(WEB).as_posix(): f for f in WEB.rglob("*") if f.suffix in PAGE_TYPES and f.is_file()}
    if name not in files:
        raise HTTPException(404, "Page or file not found. Check the address.")
    # The build puts a hash of the content in the names of the files in `assets`.
    versioned = name.startswith("assets/")
    return file_response(request, files[name], PAGE_TYPES[files[name].suffix], versioned, vary="Accept-Encoding")
