#!/usr/bin/env python3
"""Update only the product route matcher; preserve the site's proxy/TLS/headers."""
from pathlib import Path
from datetime import datetime,timezone
import json,os,re,subprocess
def main():
 if os.geteuid()!=0:raise SystemExit("Root required")
 root=Path(__file__).resolve().parents[2]
 site=Path("/etc/caddy/sites-enabled/dev.natio.re.caddy")
 if not site.is_file() or site.is_symlink() or site.stat().st_uid!=0:raise SystemExit("Expected root-owned product site")
 source=(root/"deploy/caddy/preview.caddy").read_text()
 matcher=re.search(r"^\s*(@product path .+)$",source,re.M)
 if not matcher:raise SystemExit("Source product matcher missing")
 before=site.read_bytes();text=before.decode()
 if len(re.findall(r"^\s*@product path .+$",text,re.M))!=1:raise SystemExit("Ambiguous site matcher")
 updated=re.sub(r"^(\s*)@product path .+$",lambda m:m.group(1)+matcher.group(1),text,flags=re.M)
 if updated.encode()==before:print(json.dumps({"passed":True,"changed":False,"onlyProductRoutes":True}));return
 backup=Path("/var/backups/nora")/("caddy-routes-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f"))
 backup.mkdir(parents=True,mode=0o700)
 saved=backup/"site.caddy";saved.write_bytes(before);saved.chmod(0o600)
 try:
  site.write_text(updated)
  subprocess.run(["caddy","validate","--config","/etc/caddy/Caddyfile"],check=True,capture_output=True)
  subprocess.run(["systemctl","reload","caddy"],check=True,capture_output=True)
 except Exception:
  site.write_bytes(before)
  subprocess.run(["systemctl","reload","caddy"],check=False,capture_output=True)
  raise SystemExit("Route update failed; original site restored")
 print(json.dumps({"passed":True,"changed":True,"onlyProductRoutes":True,"privateBackup":True}))
if __name__=="__main__":main()
