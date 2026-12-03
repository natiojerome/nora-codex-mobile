#!/usr/bin/env python3
"""Install the private Codex setup broker and update an idle worker, preserving all state."""
from runtime_dependencies import runtime_dependencies
from compatibility import require_team_catalog_compatibility, require_identity_compatibility, require_mcp_compatibility, require_notification_compatibility, require_webhook_compatibility, require_events_compatibility, require_automation_clock_stopped, require_automation_compatibility, require_import_compatibility, require_delegation_compatibility, require_routing_compatibility
from pathlib import Path
from datetime import datetime, timezone
import os, json, shlex, subprocess, shutil, uuid, socket, http.client, time, fcntl

def main():
    if os.geteuid()!=0: raise SystemExit("Root required")
    require_automation_clock_stopped()
    root=Path(__file__).resolve().parents[2]
    if not (root/"dist/server/app/engine-setup.js").is_file(): raise SystemExit("Build backend first")
    dependencies=runtime_dependencies(root)
    with open("/run/lock/nora-engine-deploy.lock","a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        environment={}
        for line in Path("/etc/nora/worker.env").read_text().splitlines():
            if line and not line.startswith("#"):
                key,value=line.split("=",1);parts=shlex.split(value)
                if len(parts)!=1:raise SystemExit("Invalid private environment")
                environment[key]=parts[0]
        check="""import {Pool} from 'pg';let raw='';for await(const part of process.stdin)raw+=part;const c=JSON.parse(raw);const pool=new Pool({connectionString:c.database,max:1,connectionTimeoutMillis:5000});try{const db=await pool.connect();try{await db.query('BEGIN');const gate=await db.query("SELECT pg_try_advisory_xact_lock(hashtextextended('nora-runtime-queue-v1',0)) AS locked");const r=await db.query("SELECT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE status IN ('queued','running')) AS active");process.exitCode=!gate.rows[0].locked||r.rows[0].active?3:0;await db.query('ROLLBACK');}finally{db.release();}}catch{process.exitCode=4;}finally{await pool.end();}"""
        checked=subprocess.run(["/usr/local/bin/node","--input-type=module","-e",check],input=json.dumps({"database":environment["NORA_DATABASE_URL"]}),text=True,cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        if checked.returncode:raise SystemExit("Worker must be idle and its database reachable before deployment")
        Path("/var/lib/nora/engine-profiles").mkdir(mode=0o755,exist_ok=True)
        state=Path("/etc/nora/engine")
        if state.is_symlink():raise SystemExit("Unexpected engine state symlink")
        state.mkdir(mode=0o700,exist_ok=True)
        if state.stat().st_uid!=0 or state.stat().st_mode&0o077:raise SystemExit("Private root-owned engine state required")
        stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
        release=Path("/opt/nora/engine-releases")/stamp
        (release/"dist").mkdir(parents=True,mode=0o755)
        shutil.copytree(root/"dist/server",release/"dist/server")
        shutil.copy2(root/"package.json",release/"package.json")
        (release/"node_modules").symlink_to(dependencies,target_is_directory=True)
        for p in [release,*release.rglob("*")]:
            if not p.is_symlink():p.chmod(0o755 if p.is_dir() else 0o644)
        link=Path("/opt/nora/engine-current")
        previous=str(link.resolve() if link.exists() else Path("/opt/nora/current").resolve())
        def activate(target):
            tmp=link.with_name(".engine-"+uuid.uuid4().hex);tmp.symlink_to(target,target_is_directory=True);os.replace(tmp,link)
        dropin=Path("/etc/systemd/system/nora-worker.service.d/20-engine-release.conf")
        unit=Path("/etc/systemd/system/nora-engine-setup.service")
        saved={p:p.read_bytes() if p.exists() else None for p in [dropin,unit]}
        backup=Path("/etc/nora/deploy-backups")/stamp
        backup.mkdir(parents=True,mode=0o700)
        for p,value in saved.items():
            if value is not None:(backup/p.name).write_bytes(value)
        dropin.parent.mkdir(exist_ok=True)
        dropin.write_text("[Service]\nReadWritePaths=/var/lib/nora/engine-profiles\nWorkingDirectory=/opt/nora/engine-current\nExecStart=\nExecStart=/usr/local/bin/node /opt/nora/engine-current/dist/server/app/worker.js\n")
        unit.write_text("""[Unit]
Description=Nora Codex setup broker (private Unix socket)
After=network-online.target docker.service
Wants=network-online.target
[Service]
Type=simple
User=root
Group=nora-web
WorkingDirectory=/opt/nora/engine-current
EnvironmentFile=/etc/nora/worker.env
ExecStart=/usr/local/bin/node /opt/nora/engine-current/dist/server/app/engine-setup.js
RuntimeDirectory=nora-engine-setup
RuntimeDirectoryMode=0750
UMask=0077
Restart=on-failure
RestartSec=3
KillMode=control-group
TimeoutStopSec=25
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ProtectProc=invisible
ReadWritePaths=/tmp /var/lib/nora/codex /var/lib/nora/engine-profiles /etc/nora/engine /run/nora-engine-setup /srv/nora/projects
CapabilityBoundingSet=CAP_SETUID CAP_SETGID CAP_KILL CAP_DAC_READ_SEARCH CAP_DAC_OVERRIDE CAP_CHOWN
MemoryMax=256M
MemorySwapMax=512M
TasksMax=128
[Install]
WantedBy=multi-user.target
""")
        activate(release)
        def run(*args):subprocess.run(args,check=True,stdout=subprocess.DEVNULL)
        try:
            run("systemctl","daemon-reload");run("systemctl","enable","nora-engine-setup")
            run("systemctl","restart","nora-engine-setup")
            healthy=False
            for _ in range(30):
                connection=http.client.HTTPConnection("localhost",timeout=3)
                try:
                    connection.sock=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM)
                    connection.sock.settimeout(3);connection.sock.connect("/run/nora-engine-setup/control.sock")
                    connection.request("GET","/status")
                    response=connection.getresponse();value=json.loads(response.read())
                    healthy=response.status==200 and value.get("available") is True
                    if healthy:break
                except (OSError,ValueError,http.client.HTTPException):pass
                finally:connection.close()
                time.sleep(.25)
            if not healthy:raise RuntimeError("Engine setup broker unavailable")
            run("systemctl","restart","nora-worker")
            run("systemctl","is-active","--quiet","nora-worker")
        except Exception:
            require_mcp_compatibility(previous); require_team_catalog_compatibility(previous); require_identity_compatibility(previous); require_notification_compatibility(previous); require_webhook_compatibility(previous); require_events_compatibility(previous); require_automation_compatibility(previous); require_routing_compatibility(previous); require_delegation_compatibility(previous); require_import_compatibility(previous)
            identities=Path("/etc/nora/engine/identities.json")
            if identities.exists() and not (Path(previous)/"dist/server/modules/engines/codex/profile-layout.js").is_file():
                run("systemctl","stop","nora-engine-setup","nora-worker")
                raise SystemExit("Engine rollback blocked: previous release cannot isolate profile credentials")
            subprocess.run(["systemctl","stop","nora-engine-setup"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            activate(previous)
            for p,value in saved.items():
                if value is None:p.unlink(missing_ok=True)
                else:p.write_bytes(value)
            run("systemctl","daemon-reload");run("systemctl","restart","nora-worker")
            if saved[unit] is not None:run("systemctl","restart","nora-engine-setup")
            raise SystemExit("Engine deployment failed; previous worker restored")
        record={"at":stamp,"release":str(release),"previous":previous,"workerRestartedWhileIdle":True,"apiRestarted":False,"profilePreserved":True,"brokerPrivateSocket":True}
        with open(release.parent/"deployments.jsonl","a",opener=lambda p,f:os.open(p,f,0o600)) as stream:stream.write(json.dumps(record)+"\n")
        print(json.dumps(record))
if __name__=="__main__":main()
