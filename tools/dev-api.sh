#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
root="$PWD"
if [[ -x "$root/.local/go/bin/go" ]]; then export PATH="$root/.local/go/bin:$PATH"; fi
# An explicit database setting takes precedence over the project file.
database_url_is_set=${DATABASE_URL+x}
configured_database_url=${DATABASE_URL-}
if [[ -f .env ]]; then
  set -a
  source ./.env
  set +a
fi
if [[ "$database_url_is_set" == x ]]; then
  export DATABASE_URL="$configured_database_url"
fi
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required. Set it in the project .env or export it before starting Vero." >&2
  exit 1
fi
if [[ "${1:-}" == --build-web ]]; then
  if ! command -v npm >/dev/null; then
    for candidate in "$HOME"/.nvm/versions/node/*/bin; do
      if [[ -x "$candidate/npm" ]]; then export PATH="$candidate:$PATH"; fi
    done
  fi
  if [[ ! -d apps/web/node_modules ]]; then npm --prefix apps/web ci; fi
  npm --prefix apps/web run build
fi
export VERO_WEB_DIR="${VERO_WEB_DIR:-$root/apps/web/dist}"
cd apps/api
exec go run ./cmd/api
