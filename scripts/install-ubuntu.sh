#!/usr/bin/env bash
# Run from the reviewed checkout. Existing credentials and data are preserved.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(id -u) == 0 ]] || { echo "Lance ce script avec sudo pour protéger les secrets de l’installation." >&2; exit 1; }
command -v docker >/dev/null || { echo 'Docker Engine et le plugin Compose sont nécessaires. Voir deploy/UBUNTU.md.' >&2; exit 1; }
docker compose version >/dev/null
command -v python3 >/dev/null
umask 077
python3 - <<'PY'
from pathlib import Path
import secrets,os
root=Path.cwd()
env=root/'.env'
if not env.exists():
    env.write_text('NORA_DB_ADMIN_PASSWORD='+secrets.token_hex(32)+'\nNORA_DB_APP_PASSWORD='+secrets.token_hex(32)+'\nNORA_API_PORT=8787\nNORA_CAPACITY=2\nNORA_MAX_ATTEMPTS=3\nNORA_ALLOW_WORKSPACE_WRITE=false\n')
env.chmod(0o600)
private=root/'state/secrets';private.mkdir(parents=True,exist_ok=True);private.chmod(0o700)
token=private/'api-token'
if not token.exists():token.write_text(secrets.token_hex(32)+'\n')
token.chmod(0o600)
(root/'state/codex').mkdir(parents=True,exist_ok=True)
(root/'workspaces/demo').mkdir(parents=True,exist_ok=True)
PY
command -v apparmor_parser >/dev/null || { echo "Installe apparmor-utils pour charger le profil du worker." >&2; exit 1; }
install -m 0644 deploy/security/nora-harness-worker /etc/apparmor.d/nora-harness-worker
apparmor_parser -r /etc/apparmor.d/nora-harness-worker
docker compose config --quiet
docker compose build
docker compose up -d --wait --wait-timeout 120
echo 'Nora API disponible sur http://127.0.0.1:8787 (ou le port configuré).'
echo 'Connecte maintenant Codex : sudo docker compose run --rm --no-deps worker codex login --device-auth'
echo 'Le jeton API reste dans state/secrets/api-token ; ne le publie pas et ne le commite pas.'
