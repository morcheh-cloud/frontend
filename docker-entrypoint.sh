#!/bin/sh
# Every request runs in the browser, which reads the backend's address from
# /runtime-config.js, served from API_URL on every page load (never cached).
# Nothing is written into the built files, so changing API_URL and recreating
# the container is all it takes to move the panel to another backend.
set -eu

wanted=${API_URL:-}
wanted=${wanted%/}

if [ -z "$wanted" ]; then
  if [ -n "${MORCHE_BUILT_API_URL:-}" ]; then
    exec "$@"
  fi
  echo "API_URL is not set: give the address people's browsers reach the backend at, e.g. API_URL=https://api.example.com" >&2
  exit 1
fi

case "$wanted" in
  http://* | https://*) ;;
  *)
    echo "API_URL must start with http:// or https:// (got: $wanted)" >&2
    exit 1
    ;;
esac

echo "panel talks to the backend at $wanted"
exec "$@"
