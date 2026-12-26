"""FastAPI dependencies shared by the route modules."""

from typing import Annotated

from fastapi import Depends, Request

from lookbook.server.auth import Auth
from lookbook.server.outfit_images import OutfitImageCache


# Async, because FastAPI runs sync dependencies in the thread pool.
async def get_auth(request: Request) -> Auth | None:
    auth: Auth | None = request.app.state.auth
    return auth


async def get_images(request: Request) -> OutfitImageCache:
    images: OutfitImageCache = request.app.state.images
    return images


AuthDep = Annotated[Auth | None, Depends(get_auth)]
ImagesDep = Annotated[OutfitImageCache, Depends(get_images)]
