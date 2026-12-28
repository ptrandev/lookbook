"""Creates the web app."""

from collections.abc import Collection

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from lookbook import closet
from lookbook.server import files, routes
from lookbook.server.auth import Auth
from lookbook.server.compression import CompressionMiddleware
from lookbook.server.hosts import HostCheck, check_local_host, private_host_check
from lookbook.server.middleware import SecurityMiddleware, error_response
from lookbook.server.outfit_images import OutfitImageCache
from lookbook.server.versioning import closet_version


def create_app(
    password: str | None = None,
    *,
    open_access: bool = False,
    extra_hosts: Collection[str] = (),
    prerender: bool = False,
) -> SecurityMiddleware:
    """Return the app for the current closet.

    Without a password, it accepts requests from this computer. `open_access` accepts them from other devices too,
    under a private host name or one of `extra_hosts`. `prerender` renders saved outfits in the background."""
    auth = Auth(password) if password else None
    images = OutfitImageCache(prerender)
    if prerender:
        images.prerender(closet_version())
    return SecurityMiddleware(create_api(auth, images), auth, host_check(password, open_access, extra_hosts))


def host_check(password: str | None, open_access: bool, extra_hosts: Collection[str]) -> HostCheck | None:
    if password:
        return None
    return private_host_check(extra_hosts) if open_access else check_local_host


def create_api(auth: Auth | None = None, images: OutfitImageCache | None = None) -> FastAPI:
    """Return the FastAPI app without the security middleware."""
    app = FastAPI(title="Lookbook", openapi_url=None, docs_url=None, redoc_url=None, redirect_slashes=False)
    app.add_middleware(CompressionMiddleware)
    app.state.auth = auth
    app.state.images = images or OutfitImageCache()
    app.include_router(routes.router)
    app.include_router(files.router)  # last, because it has a catch-all route
    app.exception_handler(HTTPException)(handle_http_error)
    app.exception_handler(RequestValidationError)(handle_validation_error)
    app.exception_handler(closet.ClosetError)(handle_closet_error)
    app.exception_handler(Exception)(handle_unexpected_error)
    return app


async def handle_http_error(_: Request, e: HTTPException) -> Response:
    message = "This URL doesn't support that method. Check your request." if e.status_code == 405 else e.detail
    return error_response(e.status_code, message, e.headers)


async def handle_validation_error(_: Request, e: RequestValidationError) -> Response:
    """Report the first invalid field. The value is left out because it can be a password."""
    error = e.errors()[0]
    if error["type"] == "json_invalid":
        return error_response(400, "Fix the request body so it's valid JSON and try again.")
    field = ".".join(str(part) for part in error["loc"][1:])
    return error_response(400, f"Invalid {field or 'request'}: {error['msg']}.")


async def handle_closet_error(request: Request, e: closet.ClosetError) -> Response:
    # When reading, the closet files are broken. When writing, the request is usually invalid.
    return error_response(500 if request.method == "GET" else 400, str(e))


async def handle_unexpected_error(_: Request, _e: Exception) -> Response:
    # uvicorn logs the traceback.
    return error_response(500, "Lookbook couldn't read or update the closet. Ask your agent to run `lookbook check`.")
