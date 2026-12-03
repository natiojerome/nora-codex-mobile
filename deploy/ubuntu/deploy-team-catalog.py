#!/usr/bin/env python3
"""Publish humanoid avatars and the managed agent catalog while preserving private state."""
from pathlib import Path
from datetime import datetime, timezone
import fcntl, json, os, subprocess
from compatibility import require_mcp_compatibility,require_identity_compatibility,require_team_catalog_compatibility

def main():
    if os.geteuid()!=0:raise SystemExit("Root required")
    root=Path(__file__).resolve().parents[2]
    site=Path("/etc/caddy/sites-enabled/dev.natio.re.caddy")
    if site.is_symlink() or site.stat().st_uid!=0:raise SystemExit("Root-owned site required")
    with open("/run/lock/nora-team-catalog-deploy.lock","a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
        backup=Path("/var/backups/nora")/("team-catalog-"+stamp)
        backup.mkdir(mode=0o700,parents=True)
        log=open(backup/"deployment.log","xb");os.chmod(log.name,0o600)
        def run(*args,**kwargs):return subprocess.run(args,cwd=root,check=True,stdout=log,stderr=log,**kwargs)
        def active(name):return subprocess.run(["systemctl","is-active","--quiet",name],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0
        def caddy():
            run("caddy","validate","--config","/etc/caddy/Caddyfile")
            run("systemctl","reload","caddy")
        clock=active("nora-automations");worker=active("nora-worker");web=active("nora-web")
        before=site.read_text();(backup/"site.caddy").write_text(before);(backup/"site.caddy").chmod(0o600)
        barrier='    @teamCatalogWrite method POST PUT PATCH DELETE\n    respond @teamCatalogWrite "Mise à jour Nora en cours" 503\n'
        marker="  handle /ui/* {\n"
        deployed=False;removed=False;archive_verified=False;credentials_unchanged=False;profile_updated=False
        env_before={p:p.read_bytes() for p in [Path("/etc/nora/api.env"),Path("/etc/nora/worker.env")]}
        try:
            if before.count(marker)!=1:raise RuntimeError("Ambiguous UI handler")
            run("systemctl","stop","nora-automations","nora-web")
            idle=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT count(*) FROM nora_runtime.missions WHERE status IN ('queued','running')"],check=True,capture_output=True,text=True).stdout.strip()
            if idle!="0":raise RuntimeError("Execution services must be idle")
            run("systemctl","stop","nora-worker")
            archive=backup/"web-state.tar.gz"
            run("tar","-C","/var/lib/nora","-czf",str(archive),"web");archive.chmod(0o600)
            run("tar","-tzf",str(archive));archive_verified=True
            # Explicit native worker configuration; never reuse an unrelated API default path.
            worker_env=Path("/etc/nora/worker.env")
            contents=worker_env.read_text()
            saved_env=backup/"worker.env";saved_env.write_text(contents);saved_env.chmod(0o600)
            if "NORA_WEB_TOKEN_FILE=" not in contents:
                import shlex
                values=dict(line.split("=",1) for line in Path("/etc/nora/web.env").read_text().splitlines() if "=" in line and not line.startswith("#"))
                token_file=shlex.split(values.get("NORA_WEB_TOKEN_FILE","/etc/nora/web-api-token"))[0]
                worker_env.write_text(contents.rstrip()+"\nNORA_WEB_TOKEN_FILE="+shlex.quote(token_file)+"\n")

            # Update only a known unmodified default. Custom instruction files stay intact.
            import shlex
            for env_file,original in env_before.items():
                saved=backup/env_file.name;saved.write_bytes(original);saved.chmod(0o600)
            baseline=subprocess.run(["runuser","-u","nora","--","git","show","HEAD:profile/instructions.md"],cwd=root,check=True,capture_output=True).stdout
            profile_release=Path("/opt/nora/profile-releases")/stamp
            for env_file,original in env_before.items():
                values=dict(line.split("=",1) for line in original.decode().splitlines() if "=" in line and not line.startswith("#"))
                current_path=shlex.split(values.get("NORA_INSTRUCTIONS_FILE",""))[0] if values.get("NORA_INSTRUCTIONS_FILE") else ""
                if current_path and Path(current_path).read_bytes()==baseline:
                    profile_release.mkdir(mode=0o755,parents=True,exist_ok=True)
                    target=profile_release/"instructions.md";target.write_bytes((root/"profile/instructions.md").read_bytes());target.chmod(0o644)
                    lines=env_file.read_text().splitlines()
                    env_file.write_text("\n".join("NORA_INSTRUCTIONS_FILE="+str(target) if line.startswith("NORA_INSTRUCTIONS_FILE=") else line for line in lines)+"\n")
                    profile_updated=True
            site.write_text(before.replace(marker,marker+barrier,1));caddy()
            # Old worker stays stopped until the gateway knows every common broker route.
            run("python3","deploy/ubuntu/deploy-runtime.py")
            run("python3","deploy/ubuntu/deploy-gateway.py")
            run("python3","deploy/ubuntu/deploy-worker.py")
            run("python3","deploy/ubuntu/deploy-web.py")
            if not all(active(name) for name in ["nora-web","nora-worker","nora-api"]):raise RuntimeError("Runtime service unavailable")
            import tarfile
            with tarfile.open(archive,"r:gz") as saved:
                installs=[member for member in saved.getmembers() if member.isfile() and member.name.startswith("web/account/") and member.name.endswith("/installation.json")]
                credentials_unchanged=bool(installs) and all(saved.extractfile(member).read()==(Path("/var/lib/nora")/member.name).read_bytes() for member in installs)
            if not credentials_unchanged:raise RuntimeError("Account state changed during publication")
            deployed=True
        finally:
            if not deployed:
                for env_file,original in env_before.items():env_file.write_bytes(original)
            current=site.read_text()
            if barrier in current:site.write_text(current.replace(barrier,"",1));caddy()
            removed=barrier not in site.read_text()
            if web and not active("nora-web"):run("systemctl","start","nora-web")
            if worker and not active("nora-worker"):
                require_mcp_compatibility(str(Path("/opt/nora/worker-current").resolve()))
                require_identity_compatibility(str(Path("/opt/nora/worker-current").resolve()))
                require_team_catalog_compatibility(str(Path("/opt/nora/worker-current").resolve()))
                run("systemctl","start","nora-worker")
            if clock:run("systemctl","start","nora-automations")
            log.close()
            report={"passed":deployed and removed,"at":stamp,"privateBackup":True,"coordinatorDefaultUpdated":profile_updated,"accountCredentialsUnchanged":credentials_unchanged,"archiveVerified":archive_verified,"temporaryWriteBarrierRemoved":removed,"clockRestored":not clock or active("nora-automations")}
            output=root/"output/playwright/team-catalog"
            output.mkdir(exist_ok=True,parents=True)
            file=output/"deployment.json";file.write_text(json.dumps(report,indent=2)+"\n")
            import pwd
            owner=pwd.getpwnam("nora");os.chown(file,owner.pw_uid,owner.pw_gid)
            print(json.dumps(report))
if __name__=="__main__":main()
