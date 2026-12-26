# syntax=docker/dockerfile:1
# The lookbook page and its command line, for one closet in the volume /closet.
# Build with `--build-arg EXTRAS=photos` to also make cutouts inside the container. The image is then much larger.

FROM ghcr.io/astral-sh/uv:0.14.0 AS uv

FROM python:3.14-slim AS build
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_PROJECT_ENVIRONMENT=/app/.venv UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0 UV_NO_CACHE=1
ARG EXTRAS=""
WORKDIR /src
# The dependencies come first, so that a change of the code does not download them again. --locked gives the versions of uv.lock.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project ${EXTRAS:+--extra $EXTRAS}
COPY README.md LICENSE ./
COPY src ./src
RUN uv sync --locked --no-dev --no-editable ${EXTRAS:+--extra $EXTRAS}

FROM python:3.14-slim
LABEL org.opencontainers.image.title="Lookbook" \
      org.opencontainers.image.description="A closet that your AI agent maintains, and a page to see and try your outfits." \
      org.opencontainers.image.source="https://github.com/ptrandev/lookbook" \
      org.opencontainers.image.licenses="MIT"

# The root file system can be read-only: temporary files go to /tmp, and the models for cutouts stay with the closet.
ENV LOOKBOOK_CLOSET=/closet PUID=99 PGID=100 HOME=/tmp PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    U2NET_HOME=/closet/.cache/models NUMBA_CACHE_DIR=/tmp/numba

COPY --from=build /app/.venv /app/.venv

# `docker exec <container> lookbook ...` starts as root. This name drops to the owner of the closet first, as the server does.
COPY --chmod=755 <<'SH' /usr/local/bin/lookbook
#!/bin/sh
exec /usr/local/bin/entrypoint /app/.venv/bin/lookbook "$@"
SH

# Starts as root only to read a password file and to become PUID:PGID. With `user:` it is not root and does neither switch.
COPY --chmod=755 <<'SH' /usr/local/bin/entrypoint
#!/bin/sh
set -eu
if [ -z "${LOOKBOOK_PASSWORD:-}" ] && [ -n "${LOOKBOOK_PASSWORD_FILE:-}" ]; then
    if ! LOOKBOOK_PASSWORD=$(cat -- "$LOOKBOOK_PASSWORD_FILE"); then
        echo "lookbook: cannot read LOOKBOOK_PASSWORD_FILE ($LOOKBOOK_PASSWORD_FILE)" >&2
        exit 1
    fi
    export LOOKBOOK_PASSWORD
fi
umask 002
if [ "$(id -u)" != 0 ]; then
    exec "$@"
fi
# Docker makes a missing host folder as root. Give an empty one to the owner, and never change a folder that has files.
if [ -d /closet ] && [ -z "$(ls -A /closet)" ] && [ "$(stat -c %u /closet)" = 0 ]; then
    chown "$PUID:$PGID" /closet || echo "lookbook: cannot give /closet to $PUID:$PGID. Change its owner on the host." >&2
fi
exec setpriv --reuid="$PUID" --regid="$PGID" --clear-groups -- "$@"
SH

# The first start with an empty folder makes an empty closet, so that the page opens and the agent can fill it.
COPY --chmod=755 <<'SH' /usr/local/bin/serve
#!/bin/sh
set -eu
# Hidden files, such as .DS_Store, do not make a folder a closet or anything else.
if [ -d /closet ] && [ -z "$(ls /closet)" ]; then
    lookbook init /closet
fi
exec /app/.venv/bin/lookbook serve --host 0.0.0.0 --port 8765 --no-open
SH

VOLUME /closet
WORKDIR /closet
EXPOSE 8765
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-I", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8765/health', timeout=4)"]
ENTRYPOINT ["/usr/local/bin/entrypoint"]
CMD ["serve"]
