#!/usr/bin/env bash
# The control source stays immutable. Build work happens under a separate UID.
set -euo pipefail
set +x
[[ $(id -u) == 0 ]] || { echo 'Lance avec sudo.' >&2; exit 1; }
root=$(cd "$(dirname "$0")/../.." && pwd)
python3 "$root/deploy/ubuntu/native_install.py"
