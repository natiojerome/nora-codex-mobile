#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]] || exit 1
. /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 && $(uname -m) == x86_64 ]] || { echo "Qualified target: Ubuntu24.04 x86_64" >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends ca-certificates curl git bubblewrap apparmor-utils ufw
if ! command -v docker >/dev/null; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod 0644 /etc/apt/keyrings/docker.asc
  printf '%s\n' 'Types: deb' 'URIs: https://download.docker.com/linux/ubuntu' "Suites: $VERSION_CODENAME" 'Components: stable' 'Architectures: amd64' 'Signed-By: /etc/apt/keyrings/docker.asc' > /etc/apt/sources.list.d/docker.sources
  apt-get update -qq
  apt-get install -y --no-install-recommends docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
if command -v codex >/dev/null; then
  [[ $(codex --version) == 'codex-cli 0.167.0' ]] || { echo 'Codex version differs; not overwritten.' >&2; exit 1; }
else
  prefix=$(npm prefix -g)
  if [[ ! -x "$prefix/bin/codex" ]]; then npm install --global @openai/codex@0.167.0 --ignore-scripts; fi
  if ! command -v codex >/dev/null; then ln -s "$prefix/bin/codex" /usr/local/bin/codex; fi
  [[ $(codex --version) == 'codex-cli 0.167.0' ]] || exit 1
fi
systemctl enable --now docker
# Caddy and Node are installed separately; preserve existing versions/configuration.
bash "$(dirname "$0")/install-caddy.sh"
node --version
codex --version
docker compose version
