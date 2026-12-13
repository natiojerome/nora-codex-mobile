"""Fresh installations only. Provision local admin and the guarded Codex timer."""
import json
from pathlib import Path
import re
import subprocess

SYSTEM = Path("/etc/systemd/system")
ETC = Path("/etc/nora")
OPT = Path("/opt/nora")
MANAGED = OPT / "codex-managed"


def prepare_engine(release, atomic, symlink, binary):
    MANAGED.mkdir(mode=0o755, exist_ok=True)
    (MANAGED / "versions").mkdir(mode=0o755, exist_ok=True)
    symlink(MANAGED / "codex", binary)
    config = dict(format=1, kind="mobile", node="/usr/local/bin/node",
                  npm="/usr/local/bin/npm", modulesDirectory=str(OPT / "engine-current"),
                  environmentFile=str(ETC / "worker.env"), qualificationDirectory=str(release),
                  sandboxProbe=str(release / "scripts/qualify-engine-sandbox.mjs"))
    atomic(ETC / "codex-updates.json", json.dumps(config))
    units = release / "deploy/systemd"
    for name in ("nora-codex-update.timer", "nora-codex-update.service"):
        src = units / (name + ".in" if name.endswith(".service") else name)
        unit = src.read_text().replace("@NODE@", config["node"])
        # The CLI checks argv[1] against its canonical ES module path.
        atomic(SYSTEM / name, unit.replace("/opt/nora/codex-maintenance/", str(release / "scripts") + "/"), 0o644)
    return str(MANAGED / "codex")


def setup_caddy(atomic):
    sites = Path("/etc/caddy/nora-managed")
    sites.mkdir(mode=0o755, exist_ok=True)
    if sites.is_symlink() or sites.stat().st_uid or sites.stat().st_mode & 0o022:
        raise ValueError("Répertoire de sites gérés non sûr.")
    overrides = SYSTEM / "caddy.service.d"
    overrides.mkdir(exist_ok=True)
    atomic(overrides / "nora.conf", "[Service]\nRuntimeDirectory=caddy-admin\nRuntimeDirectoryMode=0700\n", 0o644)


def secure_main(text):
    if not text.startswith("# Nora address defaults\n"):
        text = "# Nora address defaults\n{\n}\n# End Nora address defaults\n" + text
    text = text.replace("# Nora address defaults\n{\n",
                        "# Nora address defaults\n{\n  admin unix//run/caddy-admin/admin.sock\n", 1)
    managed = "import /etc/caddy/nora-managed/*.caddy"
    return text if managed in text else text.rstrip() + "\n" + managed + "\n"


def install_admin(release, atomic, symlink, run, ports):
    symlink(OPT / "admin-current", release)
    state = Path("/var/lib/nora/local-admin")
    state.mkdir(mode=0o700, exist_ok=True)
    locks = Path("/etc/tmpfiles.d/nora-admin.conf")
    atomic(locks, "f /run/ufw.lock 0644 root root - -\nf /run/xtables.lock 0600 root root - -\n", 0o644)
    run(["systemd-tmpfiles", "--create", str(locks)])
    adapted = json.loads(subprocess.check_output(
        ["caddy", "adapt", "--config", "/etc/caddy/Caddyfile"], stderr=subprocess.DEVNULL))
    servers = adapted["apps"]["http"]["servers"]
    https = [key for key, value in servers.items() if ":443" in value.get("listen", [])]
    if len(https) != 1 or adapted["admin"]["listen"] != "unix//run/caddy-admin/admin.sock":
        raise ValueError("Serveur HTTPS ou administration Caddy ambiguë.")
    config = {
        "format": 1, "clientFile": str(ETC / "local-admin-client.json"),
        "stateDirectory": str(state), "apiOrigin": "http://127.0.0.1:8787",
        "apiTokenFile": str(ETC / "api-token"),
        "caddy": {"socket": "/run/caddy-admin/admin.sock", "serverId": https[0],
                  "directory": "/etc/caddy/nora-managed",
                  "allowedUpstreamPorts": [3000, 3001, 4000, 4173, 5000, 5173, 8000, 8080, 8081]},
        "ufw": {"protectedPorts": sorted(ports | {22, 80, 443, 2019, 5432, 6379, 8787, 8788, 54329}),
                "ipv6": bool(re.search(r"^IPV6=yes$", Path("/etc/default/ufw").read_text(), re.M))}
    }
    atomic(ETC / "local-admin.json", json.dumps(config))
    for name in ("nora-bind-admin.path", "nora-bind-admin.service", "nora-local-admin.service"):
        text = (release / "deploy/systemd" / name).read_text()
        if name == "nora-local-admin.service":
            text = text.replace("[Unit]", "[Unit]\nConditionPathExists=" + config["clientFile"], 1)
        atomic(SYSTEM / name, text, 0o644)
    run(["systemctl", "daemon-reload"])
    run(["systemctl", "enable", "nora-local-admin.service", "nora-bind-admin.service"])
    run(["systemctl", "enable", "--now", "nora-bind-admin.path"])
    run(["systemctl", "start", "nora-bind-admin.service"])


def publish_version(release, symlink):
    version = json.loads((release / "public/build.json").read_text())["version"]
    if not re.fullmatch("[a-f0-9]{20}", version):
        raise ValueError("Version web invalide.")
    versions = Path("/var/www/nora-ui-versions")
    versions.mkdir(mode=0o755, exist_ok=True)
    symlink(versions / version, release / "public")
