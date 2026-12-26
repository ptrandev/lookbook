"""API endpoints. SecurityMiddleware checks the login before a request gets here."""

from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response

from lookbook import body, closet, edit
from lookbook.server import auth, models, state
from lookbook.server.dependencies import AuthDep, ImagesDep
from lookbook.server.versioning import closet_version
from lookbook.types import BodySettings

router = APIRouter(responses={"default": {"model": models.Error, "description": "Error"}})


# The session endpoints are async, so they still respond when the thread pool is full.
@router.get("/health")
async def health() -> models.Health:
    return models.Health(ok=True)


@router.get("/api/session")
async def get_session(request: Request, current: AuthDep) -> models.Session:
    logged_in = not current or current.is_authenticated(request.headers)
    return models.Session(login_needed=current is not None, logged_in=logged_in)


@router.post("/api/login", status_code=204)
async def login(request: Request, response: Response, credentials: models.Login, current: AuthDep) -> None:
    if not current:
        raise HTTPException(404, "This server has no password. Open the closet directly.")
    # The address of the connection, because clients can forge X-Forwarded-For.
    address = request.client.host if request.client else ""
    client = current.client_id(request.headers, address)
    ok, retry_after = await current.verify(credentials.password, client)
    if retry_after:
        message = f"Too many failed attempts. Try again in {retry_after} seconds."
        raise HTTPException(429, message, {"Retry-After": str(retry_after)})
    if not ok:
        raise HTTPException(401, "Wrong password. Check it and try again.")
    set_cookie(request, response, auth.SESSION_COOKIE, current.sessions.create(), auth.SESSION_SECONDS)
    set_cookie(request, response, auth.KNOWN_BROWSER_COOKIE, current.known_browser_token, 12 * auth.SESSION_SECONDS)


@router.post("/api/logout", status_code=204)
async def logout(request: Request, response: Response, current: AuthDep) -> None:
    if current:
        current.sessions.revoke(auth.get_cookie(request.headers, auth.SESSION_COOKIE))
        set_cookie(request, response, auth.SESSION_COOKIE, "", 0)


def set_cookie(request: Request, response: Response, name: str, value: str, max_age: int) -> None:
    secure = request.headers.get("x-forwarded-proto", "").lower() == "https"
    response.headers.append("Set-Cookie", auth.format_cookie(name, value, max_age, secure))


@router.get("/api/version")
def get_version(images: ImagesDep) -> models.Version:
    version = closet_version()
    images.prerender(version)
    return models.Version(version=version)


@router.get("/api/state", response_model_exclude_unset=True)
def get_state(current: AuthDep, images: ImagesDep) -> models.State:
    data = state.build_state(login_needed=current is not None)
    images.prerender(data.version)
    return data


@router.post("/api/outfits", response_model_exclude_unset=True)
def save_outfit(outfit: models.NewOutfit, current: AuthDep, images: ImagesDep) -> models.State:
    edit.save_outfit(outfit.name, outfit.ids, outfit.tucked, by="page")
    return get_state(current, images)


# `:path` allows slashes in the name.
@router.delete("/api/outfits/{name:path}", response_model_exclude_unset=True)
def delete_outfit(name: str, current: AuthDep, images: ImagesDep) -> models.State:
    edit.delete_outfit(name, by="page")
    return get_state(current, images)


def without_nulls(settings: models.BodySettings) -> BodySettings:
    cleaned: BodySettings = settings.model_dump(exclude_none=True)  # type: ignore[assignment]  # validated in body.py
    return cleaned


@router.post("/api/avatar/preview")
def preview_avatar(avatar: models.NewAvatar) -> models.Preview:
    return state.preview_avatar(without_nulls(avatar.settings))


@router.put("/api/avatar", response_model_exclude_unset=True)
def save_avatar(avatar: models.NewAvatar, current: AuthDep, images: ImagesDep) -> models.State:
    """Replace the saved settings. Settings that are missing or null go back to their defaults."""
    new: dict[str, Any] = {**without_nulls(avatar.settings)}
    if "hair" in new:
        # edit.settings merges `hair`, so a missing style or color would keep its old value.
        new["hair"] = {**body.DEFAULT["hair"], **new["hair"]}
    old = closet.read("lookbook").get("body", {})
    changes = {key: new.get(key) for key in {**old, **new} if new.get(key) != old.get(key)}
    if changes:
        edit.settings({"body": changes}, by="page")
    return get_state(current, images)
