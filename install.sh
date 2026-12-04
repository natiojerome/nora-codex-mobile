#!/usr/bin/env bash
# Canonical GitHub installer. No application server or domain is needed to fetch it.
set -euo pipefail
set +x
nora_bootstrap() {
  [[ $(id -u) == 0 ]] || { echo "Lance avec sudo." >&2; exit 1; }
  . /etc/os-release
  [[ $ID == ubuntu ]] && dpkg --compare-versions "$VERSION_ID" ge 22.04 || { echo "Ubuntu22.04+ requis." >&2; exit 1; }
  case "$(uname -m)" in x86_64|aarch64) ;; *) echo "amd64 ou arm64 requis." >&2; exit 1;; esac
  bootstrap_check=false
  if [[ $# -gt 0 ]]; then
    if [[ $1 == --check ]]; then bootstrap_check=true; fi
  fi
  if [[ $bootstrap_check == false && -f /etc/nora/installation.json && ! -f /etc/nora/bootstrap.json ]]; then
    echo "Installation Nora existante : bootstrap initial refusé pour préserver son état." >&2
    exit 1
  fi
  if [[ $bootstrap_check == false ]]; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y --no-install-recommends ca-certificates curl git python3 tar xz-utils iproute2
  fi
  command -v python3 >/dev/null || { echo "Python3 requis pour le contrôle sans installation." >&2; exit 1; }
  bootstrap_helper_url=https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/deploy/ubuntu/bootstrap.py
  if [[ -v NORA_INSTALLER_BASE_URL ]]; then
    bootstrap_base=$NORA_INSTALLER_BASE_URL
    [[ $bootstrap_base == https://* && $bootstrap_base != *[$'\n\r\t \"\'']* ]] || exit 1
    NORA_INSTALLER_BASE_URL="$bootstrap_base" python3 -c 'import os,urllib.parse;u=urllib.parse.urlsplit(os.environ["NORA_INSTALLER_BASE_URL"]);assert u.scheme=="https" and u.hostname and u.username is None and u.password is None and u.port in (None,443) and u.path in ("","/") and not u.query and not u.fragment'
    bootstrap_helper_url="$bootstrap_base/install/bootstrap.py"
  fi
  bootstrap_dir=$(mktemp -d)
  trap 'rm -rf "$bootstrap_dir"' EXIT
  curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 --connect-timeout 10 --max-time 120 "$bootstrap_helper_url" -o "$bootstrap_dir/bootstrap.py"
  printf '%s  %s\n' '8fa8916cd39df887fee2e4805de3649466b99bc701f461ffdaa5fca1a1b6dd46' "$bootstrap_dir/bootstrap.py" | sha256sum --check --status
  python3 "$bootstrap_dir/bootstrap.py" "$@"
}
nora_bootstrap "$@"
