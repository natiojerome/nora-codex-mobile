#!/usr/bin/env python3
"""Deploy the independent clock, never create or enable a task."""
from pathlib import Path
import os,json,subprocess,shutil,uuid
from runtime_dependencies import runtime_dependencies
def main():
 if os.geteuid()!=0:raise SystemExit("Root required")
 root=Path(__file__).resolve().parents[2]
 entry=Path("/opt/nora/worker-current/dist/server/app/automations.js")
 if not entry.is_file():raise SystemExit("Deploy compatible worker first")
 def run(*args,**kw):return subprocess.run(args,check=True,**kw)
 dependencies=runtime_dependencies(root)
 release=Path("/opt/nora/mcps/automations")/str(uuid.uuid4())
 release.mkdir(parents=True,mode=0o755)
 shutil.copytree(root/"mcps/automations/dist",release/"dist")
 shutil.copy2(root/"mcps/automations/package.json",release/"package.json")
 (release/"node_modules").symlink_to(dependencies,target_is_directory=True)
 for p in [release,*release.rglob("*")]:
  if not p.is_symlink():p.chmod(0o755 if p.is_dir() else 0o644)
 current=release.parent/"current";staged=release.parent/(".current-"+uuid.uuid4().hex)
 staged.symlink_to(release,target_is_directory=True);os.replace(staged,current)
 unit=Path("/etc/systemd/system/nora-automations.service")
 before=unit.read_bytes() if unit.exists() else None
 try:
  subprocess.run(["systemctl","stop","nora-automations.service"],check=False,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  unit.write_bytes((root/"deploy/ubuntu/nora-automations.service").read_bytes());unit.chmod(0o644)
  run("systemctl","daemon-reload");run("systemctl","enable","nora-automations");run("systemctl","start","nora-automations")
  run("systemctl","is-active","--quiet","nora-automations")
  print(json.dumps({"passed":True,"clockActive":True,"taskDefinitionsCreated":0,"modelCalls":0}))
 except Exception:
  subprocess.run(["systemctl","stop","nora-automations"],check=False)
  if before is None:unit.unlink(missing_ok=True)
  else:unit.write_bytes(before)
  run("systemctl","daemon-reload")
  if before is not None:run("systemctl","start","nora-automations")
  raise SystemExit("Clock deployment failed; unit restored")
if __name__=="__main__":main()
