#!/usr/bin/env bash
set -euo pipefail
[[ $(id -u) == 0 ]] || exit 1
version=v24.22.3
case "$(uname -m)" in
  x86_64) architecture=x64; expected_sha=4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb ;;
  aarch64) architecture=arm64; expected_sha=6e51a2ada00f0011cc266f65d98922b403d7ad88f809ca2aa615a5fe1ce6e86c ;;
  *) exit 1 ;;
esac
if command -v node >/dev/null; then
  node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(!(a>=24 || (a===22&&b>=18)))process.exit(1)' || { echo "Node existant incompatible ; il est conservé. Node22.18+ requis." >&2; exit 1; }
  for executable in node npm npx; do
    source_path=$(command -v "$executable")
    if [[ ! -e /usr/local/bin/$executable && ! -L /usr/local/bin/$executable ]]; then ln -s "$source_path" "/usr/local/bin/$executable"; fi
  done
  /usr/local/bin/node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(!(a>=24 || (a===22&&b>=18)))process.exit(1)'
  exit 0
fi
for executable in node npm npx; do
  [[ ! -e /usr/local/bin/$executable && ! -L /usr/local/bin/$executable ]] || exit 1
done
archive="node-$version-linux-$architecture.tar.xz"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --fail --silent --show-error --location --proto '=https' --tlsv1.2 "https://nodejs.org/dist/$version/$archive" -o "$tmp/$archive"
(cd "$tmp"; printf '%s  %s\n' "$expected_sha" "$archive" | sha256sum --check --status)
install -d -m 0755 /opt/nora-node
tar -xJf "$tmp/$archive" -C /opt/nora-node --no-same-owner
for executable in node npm npx; do
  ln -s "/opt/nora-node/node-$version-linux-$architecture/bin/$executable" "/usr/local/bin/$executable"
done
node --version
npm --version
