#!/usr/bin/env python3
"""Deploy an idle worker without replacing the engine/voice brokers or private state."""
from runtime_dependencies import runtime_dependencies
from compatibility import require_team_catalog_compatibility, require_identity_compatibility, require_mcp_compatibility, require_notification_compatibility, require_webhook_compatibility, require_events_compatibility, require_automation_clock_stopped, require_automation_compatibility, require_import_compatibility, require_delegation_compatibility, require_routing_compatibility
from pathlib import Path
from datetime import datetime, timezone
import fcntl, json, os, shutil, subprocess, time, uuid

def main():
    if os.geteuid() != 0: raise SystemExit("Root required")
    require_automation_clock_stopped()
    root=Path(__file__).resolve().parents[2]
    if not (root/"dist/server/app/worker.js").is_file(): raise SystemExit("Build backend first")
    dependencies=runtime_dependencies(root)
    def run(*args, **kwargs): return subprocess.run(args,check=True,**kwargs)
    with open("/run/lock/nora-runtime-deploy.lock","a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        run("systemctl","stop","nora-web")
        link=Path("/opt/nora/worker-current")
        dropin=Path("/etc/systemd/system/nora-worker.service.d/30-worker-release.conf")
        before=dropin.read_bytes() if dropin.exists() else None
        previous=str(link.resolve()) if link.exists() else None
        stopped=False
        def activate(target):
            staged=link.with_name(".worker-"+uuid.uuid4().hex);staged.symlink_to(target,target_is_directory=True);os.replace(staged,link)
        try:
            active=run("docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT count(*) FROM nora_runtime.missions WHERE status IN ('queued','running')",capture_output=True,text=True).stdout.strip()
            if active!="0": raise RuntimeError("Worker must be idle")
            run("systemctl","stop","nora-worker");stopped=True
            stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
            release=Path("/opt/nora/worker-releases")/stamp
            (release/"dist").mkdir(parents=True,mode=0o755)
            shutil.copytree(root/"dist/server",release/"dist/server")
            shutil.copy2(root/"package.json",release/"package.json")
            (release/"node_modules").symlink_to(dependencies,target_is_directory=True)
            for p in [release,*release.rglob("*")]:
                if not p.is_symlink(): p.chmod(0o755 if p.is_dir() else 0o644)
            activate(release);dropin.parent.mkdir(exist_ok=True)
            dropin.write_text("[Service]\nReadWritePaths=/var/lib/nora/engine-profiles\nWorkingDirectory=/opt/nora/worker-current\nExecStart=\nExecStart=/usr/local/bin/node /opt/nora/worker-current/dist/server/app/worker.js\n")
            run("systemctl","daemon-reload");run("systemctl","start","nora-worker")
            time.sleep(1)
            run("systemctl","is-active","--quiet","nora-worker")
            print(json.dumps({"release":str(release),"previous":previous,"workerActive":True,"brokersChanged":False}))
        except Exception:
            if stopped:
                require_mcp_compatibility(previous); require_team_catalog_compatibility(previous); require_identity_compatibility(previous); require_notification_compatibility(previous); require_webhook_compatibility(previous); require_events_compatibility(previous); require_automation_compatibility(previous); require_routing_compatibility(previous); require_delegation_compatibility(previous); require_import_compatibility(previous)
                if previous: activate(previous)
                else: link.unlink(missing_ok=True)
                if before is None: dropin.unlink(missing_ok=True)
                else: dropin.write_bytes(before)
                run("systemctl","daemon-reload")
                profiles=Path("/var/lib/nora/web/account/profiles")
                if profiles.exists() and any(profiles.iterdir()) and not (Path(previous)/"dist/server/modules/engines/codex/profile-layout.js").is_file():
                    run("systemctl","stop","nora-worker")
                    raise SystemExit("Worker rollback blocked: previous release cannot isolate Nora profiles")
                pending=run("docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT count(*) FROM nora_runtime.shared_outbox WHERE NOT done AND (part<>'exchange' OR method IN ('conversations_get','conversations_update'))",capture_output=True,text=True).stdout.strip()
                pending_lifecycle=run("docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT count(*) FROM nora_runtime.shared_outbox WHERE NOT done AND part='lifecycle'",capture_output=True,text=True).stdout.strip()
                supports_lifecycle=previous and (Path(previous)/"dist/server/modules/storage/postgres/migrations/009_conversation_trash.sql").is_file()
                if (previous or pending=="0") and (pending_lifecycle=="0" or supports_lifecycle): run("systemctl","start","nora-worker")
                else: raise SystemExit("Worker rollback paused: new-format outbox retained; deploy a compatible worker before resuming")
            raise SystemExit("Worker deployment failed; previous entry point restored")
        finally:
            if os.environ.get("NORA_DEPLOY_KEEP_GATEWAY_STOPPED")!="1":run("systemctl","start","nora-web")
if __name__=="__main__": main()
