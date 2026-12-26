"""Endpoints for images from the closet, rendered outfits, and the built page."""

from pathlib import Path, PurePosixPath
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from lookbook import WEB, flatlay
from lookbook.server import models, state
from lookbook.server.auth import is_private
from lookbook.server.dependencies import ImagesDep
from lookbook.server.outfit_images import load_outfit
from lookbook.server.versioning import checksum, file_signature

PAGE_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
}

router = APIRouter(include_in_schema=False)


def cache_headers(etag: str, versioned: bool) -> dict[str, str]:
    """Return caching headers. `versioned` is for URLs that change with the content."""
    policy = "private, max-age=31536000, immutable" if versioned else "private, no-cache"
    return {"ETag": f'"{etag}"', "Cache-Control": policy}


def is_cached(request: Request, etag: str) -> bool:
    # A substring check, because proxies can turn the ETag into a weak one (W/"...").
    return f'"{etag}"' in request.headers.get("if-none-match", "")


def file_response(request: Request, path: Path, media_type: str, versioned: bool = False) -> Response:
    etag = checksum(file_signature(path))
    headers = cache_headers(etag, versioned)
    if is_cached(request, etag):
        return Response(status_code=304, headers=headers)
    return FileResponse(path, media_type=media_type, headers=headers)


@router.get("/api/outfit.png")
async def outfit_image(
    request: Request,
    images: ImagesDep,
    ids: Annotated[list[str], Query(alias="id", min_length=1, max_length=models.MAX_GARMENTS)],
    tucked: Annotated[list[str] | None, Query(max_length=models.MAX_GARMENTS)] = None,
    v: str | None = None,
) -> Response:
    try:
        outfit = await run_in_threadpool(load_outfit, ids, flatlay.read_tuck(tucked or []))
    except ValueError as e:
        raise HTTPException(400, str(e)) from None
    headers = cache_headers(outfit.etag, versioned=bool(v))
    if is_cached(request, outfit.etag):
        return Response(status_code=304, headers=headers)
    return Response(await images.get_async(outfit), media_type="image/png", headers=headers)


@router.get("/photos/{name:path}")
@router.get("/cutouts/{name:path}")
def closet_image(request: Request, v: str | None = None) -> Response:
    path = state.find_image(request.scope["path"])
    if not path:
        raise HTTPException(404, "Image not found. Refresh the page and try again.")
    return file_response(request, path, state.IMAGE_TYPES[path.suffix.lower()], versioned=bool(v))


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
    return file_response(request, files[name], PAGE_TYPES[files[name].suffix])
