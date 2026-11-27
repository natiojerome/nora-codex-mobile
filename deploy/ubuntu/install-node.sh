#!/usr/bin/env bash
# Official pinned Node binary; preserves a compatible existing installation.
set -euo pipefail
[[ $(id -u) == 0 && $(uname -m) == x86_64 ]] || exit 1
version=v24.22.3
archive="node-${version}-linux-x64.tar.xz"
expected_sha=4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb
if command -v node >/dev/null; then
  node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(!(a>=24 || (a===22&&b>=18)))process.exit(1)' || { echo 'Compatible Node22.18+ required; existing installation not overwritten.' >&2; exit 1; }
  exit 0
fi
for executable in node npm npx; do
  [[ ! -e /usr/local/bin/$executable && ! -L /usr/local/bin/$executable ]] || exit 1
done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --fail --silent --show-error --location "https://nodejs.org/dist/${version}/${archive}" -o "$tmp/$archive"
(cd "$tmp"; printf '%s  %s\n' "$expected_sha" "$archive" | sha256sum --check --status)
install -d -m 0755 /opt/nora-node
tar -xJf "$tmp/$archive" -C /opt/nora-node --no-same-owner
for executable in node npm npx; do
  ln -s "/opt/nora-node/node-${version}-linux-x64/bin/$executable" "/usr/local/bin/$executable"
done
node --version
npm --version
