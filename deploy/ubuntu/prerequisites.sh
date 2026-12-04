#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]] || exit 1
root=$(cd "$(dirname "$0")/../.." && pwd)
python3 -c 'import sys;sys.path.insert(0,sys.argv[1]);from platform_check import host;host()' "$root/deploy/ubuntu"
. /etc/os-release
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends ca-certificates curl git bubblewrap apparmor-utils ufw iproute2 xz-utils
if ! command -v docker >/dev/null; then
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL --proto '=https' https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod 0644 /etc/apt/keyrings/docker.asc
  architecture=$(dpkg --print-architecture)
  printf '%s\n' 'Types: deb' 'URIs: https://download.docker.com/linux/ubuntu' "Suites: $VERSION_CODENAME" 'Components: stable' "Architectures: $architecture" 'Signed-By: /etc/apt/keyrings/docker.asc' > /etc/apt/sources.list.d/docker.sources
  apt-get update -qq
  apt-get install -y --no-install-recommends docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
docker compose version >/dev/null || { echo "Plugin Docker Compose requis ; Docker existant conservé." >&2; exit 1; }
# Nora owns its pinned CLI, independently from another globally installed harness.
if [[ ! -x /opt/nora/codex-cli/bin/codex ]]; then
  npm install --global --prefix /opt/nora/codex-cli @openai/codex@0.167.0 --ignore-scripts --no-audit --no-fund
  # The upstream npm payload may retain group-write bits on native executables.
  chown -R root:root /opt/nora/codex-cli
  chmod -R go-w /opt/nora/codex-cli
fi
[[ $(/opt/nora/codex-cli/bin/codex --version) == 'codex-cli 0.167.0' ]] || { echo 'Le Codex privé de Nora diffère ; il est conservé.' >&2; exit 1; }
if ! command -v codex >/dev/null; then
  [[ ! -e /usr/local/bin/codex && ! -L /usr/local/bin/codex ]] || exit 1
  ln -s /opt/nora/codex-cli/bin/codex /usr/local/bin/codex
fi
systemctl enable --now docker
bash "$root/deploy/ubuntu/install-caddy.sh"
python3 -c 'import sys;sys.path.insert(0,sys.argv[1]);from public_origin import caddy_version;caddy_version(sys.argv[2])' "$root/deploy/ubuntu" "$(caddy version)"
