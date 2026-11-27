#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]] || { echo 'Run with sudo.' >&2; exit 1; }
root=$(cd "$(dirname "$0")/../.." && pwd)
bash "$root/deploy/ubuntu/install-node.sh"
bash "$root/deploy/ubuntu/prerequisites.sh"
build_user=$(stat -c %U "$root/package.json")
runuser -u "$build_user" -- env PATH="$PATH" bash -c 'cd "$1" && npm ci --include=dev --ignore-scripts && npm run check && npm run build' bash "$root"
python3 "$root/deploy/ubuntu/configure.py"
