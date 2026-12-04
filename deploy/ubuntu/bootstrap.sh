#!/usr/bin/env bash
# Compatibility entry for a local checkout; install.sh is canonical.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
exec bash "$root/install.sh" "$@"
