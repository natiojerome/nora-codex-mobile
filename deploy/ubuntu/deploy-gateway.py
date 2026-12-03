#!/usr/bin/env python3
from push_state import push_keys
import pwd
"""Deploy only the browser gateway; preserve API, worker, sessions and account state."""
from runtime_dependencies import runtime_dependencies
from compatibility import require_team_catalog_compatibility, require_identity_compatibility, require_mcp_compatibility, require_notification_compatibility, require_webhook_compatibility, require_events_compatibility, require_automation_clock_stopped, require_automation_compatibility, require_import_compatibility, require_delegation_compatibility, require_routing_compatibility
import fcntl, hashlib, json, os, pathlib, shutil, subprocess, time, urllib.request, uuid
from datetime import datetime, timezone

def main():
    if os.geteuid() != 0: raise SystemExit("Root required")
    require_automation_clock_stopped()
    root = pathlib.Path(__file__).resolve().parents[2]
    dependencies=runtime_dependencies(root)
    web_user=pwd.getpwnam("nora-web")
    key_path=pathlib.Path("/var/lib/nora/web/push-vapid.json")
    push_keys(key_path,web_user.pw_uid,web_user.pw_gid,root)
    env_path=pathlib.Path("/etc/nora/web.env")
    content=env_path.read_text()
    if "NORA_PUSH_KEY_FILE=" not in content:env_path.write_text(content.rstrip()+"\nNORA_PUSH_KEY_FILE="+str(key_path)+"\n")

    with open("/run/lock/nora-web-deploy.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        source = root / "dist/server"
        if not (source / "app/web.js").is_file(): raise SystemExit("Build backend first")
        if any(p.is_symlink() for p in source.rglob("*")): raise SystemExit("Unexpected build symlink")
        current = pathlib.Path("/opt/nora/current")
        link = pathlib.Path("/opt/nora/web-current")
        previous = str(link.resolve() if link.exists() else current.resolve())
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
        release = pathlib.Path("/opt/nora/web-releases") / stamp
        (release / "dist").mkdir(parents=True, mode=0o755)
        shutil.copytree(source, release / "dist/server")
        shutil.copy2(root / "package.json", release / "package.json")
        (release / "node_modules").symlink_to(dependencies, target_is_directory=True)
        for p in [release, *release.rglob("*")]:
            if not p.is_symlink(): p.chmod(0o755 if p.is_dir() else 0o644)
        def activate(target):
            staged = link.with_name(".web-" + uuid.uuid4().hex)
            staged.symlink_to(target, target_is_directory=True)
            os.replace(staged, link)
        folder = pathlib.Path("/etc/systemd/system/nora-web.service.d")
        folder.mkdir(exist_ok=True)
        dropin = folder / "20-release.conf"
        before = dropin.read_bytes() if dropin.exists() else None
        dropin.write_text("[Service]\nWorkingDirectory=/opt/nora/web-current\nExecStart=\nExecStart=/usr/local/bin/node /opt/nora/web-current/dist/server/app/web.js\n")
        activate(release)
        subprocess.run(["systemctl","daemon-reload"],check=True)
        subprocess.run(["systemctl","restart","nora-web"],check=True)
        healthy = False
        for _ in range(30):
            try:
                with urllib.request.urlopen("http://127.0.0.1:8788/ui/session",timeout=2) as response:
                    status = json.load(response)
                    healthy = status.get("accountRequired") is True and status.get("authenticated") is False
                if healthy: break
            except Exception: pass
            time.sleep(.3)
        if not healthy:
            require_mcp_compatibility(previous); require_team_catalog_compatibility(previous); require_identity_compatibility(previous); require_notification_compatibility(previous); require_webhook_compatibility(previous); require_events_compatibility(previous); require_automation_compatibility(previous); require_routing_compatibility(previous); require_delegation_compatibility(previous); require_import_compatibility(previous)
            profiles=pathlib.Path("/var/lib/nora/web/account/profiles")
            if profiles.exists() and any(profiles.iterdir()) and not (pathlib.Path(previous)/"dist/server/modules/engines/codex/profile-layout.js").is_file():
                subprocess.run(["systemctl","stop","nora-web"],check=True)
                raise SystemExit("Gateway rollback blocked: previous release cannot isolate Nora profiles")
            activate(previous)
            if before is None: dropin.unlink()
            else: dropin.write_bytes(before)
            subprocess.run(["systemctl","daemon-reload"],check=True)
            subprocess.run(["systemctl","restart","nora-web"],check=True)
            raise SystemExit("Gateway health failed; previous release restored")
        metadata = {"at":stamp,"release":str(release),"previous":previous,"accountRequired":True,
            "webSha256":hashlib.sha256((source/"app/web.js").read_bytes()).hexdigest()}
        with open(release.parent/"deployments.jsonl","a",opener=lambda p,f:os.open(p,f,0o600)) as stream:
            stream.write(json.dumps(metadata)+"\n")
        print(json.dumps(metadata))
if __name__ == "__main__": main()
