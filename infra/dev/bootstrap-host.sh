#!/usr/bin/env bash
# Minimal bootstrap for the dedicated nora-dev host, not the general Nora installer.
set -euo pipefail
[[ $(id -u) == 0 ]] || { echo 'Root required.' >&2; exit 1; }
[[ $(hostname -s) == nora-dev ]] || { echo 'Refusing another host.' >&2; exit 1; }
. /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 && $(uname -m) == x86_64 ]] || exit 1
if command -v cloud-init >/dev/null; then cloud-init status --wait; fi
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y --no-install-recommends git ca-certificates curl ufw
if ! id nora >/dev/null 2>&1; then useradd --create-home --shell /bin/bash nora; fi
install -d -m 0700 -o nora -g nora /home/nora/.ssh
if [[ ! -e /home/nora/.ssh/authorized_keys ]]; then
  install -m 0600 -o nora -g nora /root/.ssh/authorized_keys /home/nora/.ssh/authorized_keys
fi
install -d -m 0750 -o nora -g nora /projects /projects/nora-codex-mobile
# Dedicated 1-GiB test host: swap handles peaks, not extra concurrent agents.
if [[ ! -e /swapfile ]]; then
  umask 077
  dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 0600 /swapfile
  mkswap /swapfile >/dev/null
fi
if ! swapon --show=NAME --noheadings | grep -qx '/swapfile'; then swapon /swapfile; fi
if ! grep -qE '^/swapfile[[:space:]]' /etc/fstab; then
  printf '/swapfile none swap sw 0 0\n' >> /etc/fstab
fi
# Preserve all SSH listen ports before enabling UFW. No reset of existing rules.
mapfile -t ssh_ports < <(/usr/sbin/sshd -T | awk '$1=="port" {print $2}')
[[ ${#ssh_ports[@]} -gt 0 ]] || { echo 'SSH port could not be determined.' >&2; exit 1; }
for port in "${ssh_ports[@]}"; do ufw allow "$port/tcp"; done
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
printf 'Dedicated host bootstrap complete. Application dependencies are a separate step.\n'
