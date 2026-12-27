#!/usr/bin/env bash
# Record the page and make build/lookbook-demo.mp4. `./build.sh film` uses the takes of the last recording.
set -euo pipefail
cd "$(dirname "$0")"

if [ "${1:-}" != film ]; then
    [ -d node_modules ] || npm ci
    python3 closets.py
    node record.mjs
fi
uv run -q music.py
uv run -q film.py
