#!/usr/bin/env python3
"""Additive runtime migration and API release with private backup and code rollback."""
from runtime_dependencies import runtime_dependencies
from compatibility import require_team_catalog_compatibility, require_identity_compatibility, require_notification_compatibility, require_webhook_compatibility, require_events_compatibility, require_automation_clock_stopped, require_automation_compatibility, require_import_compatibility, require_delegation_compatibility, require_routing_compatibility
from private_state import private_directory,private_key
from pathlib import Path
from datetime import datetime, timezone
import fcntl,gzip,json,os,shutil,subprocess,time,urllib.request,uuid,pwd

def main():
 if os.geteuid()!=0:raise SystemExit("Root required")
 require_automation_clock_stopped()
 root=Path(__file__).resolve().parents[2]
 if not (root/"dist/server/app/api.js").is_file():raise SystemExit("Build backend first")
 dependencies=runtime_dependencies(root)
 persona=Path("/var/lib/nora/personas");api_user=pwd.getpwnam("nora-api")
 private_directory(persona,api_user.pw_uid,api_user.pw_gid)
 webhook_key=Path("/var/lib/nora/webhooks/master-key")
 private_key(webhook_key,api_user.pw_uid,api_user.pw_gid)
 api_env=Path("/etc/nora/api.env")
 content=api_env.read_text()
 if "NORA_WEBHOOK_KEY_FILE=" not in content:
  api_env.write_text(content.rstrip()+"\nNORA_WEBHOOK_KEY_FILE="+str(webhook_key)+"\n")
 with open("/run/lock/nora-runtime-deploy.lock","a") as lock:
  fcntl.flock(lock,fcntl.LOCK_EX)
  def run(*args,**kwargs):return subprocess.run(args,check=True,**kwargs)
  # Stop only the web entry point first; a second idle check closes the submission race.
  run("systemctl","stop","nora-web")
  stopped=False
  link=Path("/opt/nora/api-current");previous=str(link.resolve() if link.exists() else Path("/opt/nora/current").resolve())
  dropin=Path("/etc/systemd/system/nora-api.service.d/20-runtime-release.conf")
  before=dropin.read_bytes() if dropin.exists() else None
  def activate(target):
   tmp=link.with_name(".api-"+uuid.uuid4().hex);tmp.symlink_to(target,target_is_directory=True);os.replace(tmp,link)
  try:
   active=run("docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT count(*) FROM nora_runtime.missions WHERE status IN ('queued','running')",capture_output=True,text=True).stdout.strip()
   if active!="0":raise RuntimeError("Runtime must be idle")
   stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
   backup=Path("/var/backups/nora")/stamp;backup.mkdir(parents=True,mode=0o700)
   archive=backup/"runtime.sql.gz"
   fd=os.open(archive,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
   with os.fdopen(fd,"wb") as output:
    with gzip.GzipFile(fileobj=output,mode="wb") as zipped:
     dump=subprocess.Popen(["docker","exec","nora-native-postgres-1","pg_dump","-U","nora_owner","-d","nora"],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
     shutil.copyfileobj(dump.stdout,zipped)
     if dump.wait():raise RuntimeError("Private backup failed")
   run("systemctl","stop","nora-worker","nora-api");stopped=True
   release=Path("/opt/nora/api-releases")/stamp;(release/"dist").mkdir(parents=True,mode=0o755)
   shutil.copytree(root/"dist/server",release/"dist/server");shutil.copy2(root/"package.json",release/"package.json")
   (release/"node_modules").symlink_to(dependencies,target_is_directory=True)
   for file in [release,*release.rglob("*")]:
    if not file.is_symlink():file.chmod(0o755 if file.is_dir() else 0o644)
   config=json.loads(Path("/etc/nora/installation.json").read_text())
   env={**os.environ,"NORA_MIGRATION_DATABASE_URL":f"postgresql://nora_owner:{config['adminPassword']}@127.0.0.1:{config['dbPort']}/nora","NORA_CAPACITY":str(config["capacity"])}
   run("/usr/local/bin/node",str(release/"dist/server/app/migrate.js"),env=env,cwd=release,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
   activate(release);dropin.parent.mkdir(exist_ok=True)
   dropin.write_text("[Service]\nWorkingDirectory=/opt/nora/api-current\nExecStart=\nExecStart=/usr/local/bin/node /opt/nora/api-current/dist/server/app/api.js\nReadWritePaths=/var/lib/nora/personas\n")
   run("systemctl","daemon-reload");run("systemctl","restart","nora-api")
   healthy=False
   for _ in range(30):
    try:
     with urllib.request.urlopen("http://127.0.0.1:8787/health",timeout=2) as response:healthy=json.load(response).get("ok") is True
     if healthy:break
    except Exception:pass
    time.sleep(.2)
   if not healthy:raise RuntimeError("Runtime health failed")
   print(json.dumps({"release":str(release),"previous":previous,"backup":str(archive),"migration":"additive"}))
  except Exception:
   if stopped:
    require_team_catalog_compatibility(previous); require_identity_compatibility(previous); require_notification_compatibility(previous); require_webhook_compatibility(previous); require_events_compatibility(previous); require_automation_compatibility(previous); require_routing_compatibility(previous); require_delegation_compatibility(previous); require_import_compatibility(previous)
    profiles=Path("/var/lib/nora/web/account/profiles")
    if profiles.exists() and any(profiles.iterdir()) and not (Path(previous)/"dist/server/modules/engines/codex/profile-layout.js").is_file():
     run("systemctl","stop","nora-api")
     raise SystemExit("API rollback blocked: previous release cannot isolate Nora profiles")
    activate(previous)
    if before is None:dropin.unlink(missing_ok=True)
    else:dropin.write_bytes(before)
    run("systemctl","daemon-reload");run("systemctl","restart","nora-api")
   raise SystemExit("Runtime deployment failed; previous API restored; additive schema retained")
  finally:
   if stopped:run("systemctl","start","nora-worker")
   if os.environ.get("NORA_DEPLOY_KEEP_GATEWAY_STOPPED")!="1":run("systemctl","start","nora-web")
if __name__=="__main__":main()
