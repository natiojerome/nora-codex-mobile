#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]] || exit 1
export DEBIAN_FRONTEND=noninteractive
if ! command -v caddy >/dev/null; then
  apt-get install -y --no-install-recommends curl gnupg ca-certificates
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  curl -1fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key -o "$tmp/caddy.key"
  gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg "$tmp/caddy.key"
  curl -1fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
  chmod 0644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq
  apt-get install -y --no-install-recommends caddy
fi
