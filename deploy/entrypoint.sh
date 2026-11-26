#!/bin/sh
set -eu
case "${1:-}" in
  worker|codex)
    mkdir -p /var/lib/nora/codex /workspaces/demo
    chown 1000:1000 /var/lib/nora/codex /workspaces/demo
    setpriv --reuid=1000 --regid=1000 --clear-groups chmod 0700 /var/lib/nora/codex
    ;;
esac
case "${1:-}" in
  api|worker|migrate) exec node "/app/dist/server/app/$1.js" ;;
  codex) shift; exec setpriv --reuid=1000 --regid=1000 --clear-groups env -i PATH="$PATH" HOME=/var/lib/nora CODEX_HOME=/var/lib/nora/codex LANG=C.UTF-8 codex "$@" ;;
  *) exec "$@" ;;
esac
