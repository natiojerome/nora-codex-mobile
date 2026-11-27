#!/usr/bin/env bash
# Preview hostname on the dedicated host only. Does not expose the Nora API.
set -euo pipefail
[[ $(id -u) == 0 && $(hostname -s) == nora-dev ]] || exit 1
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
install -d -m 0755 /etc/caddy/sites-enabled
if [[ ! -e /etc/caddy/Caddyfile.before-neo-nora ]]; then
  cp -p /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-neo-nora
fi
if [[ -e /etc/caddy/sites-enabled/dev.natio.re.caddy ]] && ! grep -q '^# Managed preview: Neo Nora$' /etc/caddy/sites-enabled/dev.natio.re.caddy; then
  echo 'Existing site is not managed by this setup; left unchanged.' >&2
  exit 1
fi
cat > /etc/caddy/sites-enabled/dev.natio.re.caddy <<'CADDY'
# Managed preview: Neo Nora
dev.natio.re {
  header {
    X-Robots-Tag "noindex, nofollow"
    X-Content-Type-Options "nosniff"
    Cache-Control "no-store"
  }
  respond "Neo Nora — environnement de validation prêt. L’interface sera publiée ici." 200
}
CADDY
chmod 0644 /etc/caddy/sites-enabled/dev.natio.re.caddy
if ! grep -qFx 'import /etc/caddy/sites-enabled/*.caddy' /etc/caddy/Caddyfile; then
  printf '\nimport /etc/caddy/sites-enabled/*.caddy\n' >> /etc/caddy/Caddyfile
fi
caddy validate --config /etc/caddy/Caddyfile
systemctl enable --now caddy
systemctl reload caddy
caddy version
