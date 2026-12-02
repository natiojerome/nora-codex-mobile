#!/usr/bin/env python3
"""Add the dedicated ingress matcher, preserving all other Caddy settings."""
from pathlib import Path
from datetime import datetime,timezone
import json,os,subprocess
def main():
 if os.geteuid()!=0:raise SystemExit("Root required")
 site=Path("/etc/caddy/sites-enabled/dev.natio.re.caddy")
 if not site.is_file() or site.is_symlink() or site.stat().st_uid!=0:raise SystemExit("Expected root-owned product site")
 before=site.read_bytes();text=before.decode()
 block="  handle /hooks/* {\n    request_body {\n      max_size 32768\n    }\n    reverse_proxy 127.0.0.1:8787\n  }\n"
 if block in text:print(json.dumps({"passed":True,"changed":False,"onlyWebhookRoute":True}));return
 if "/hooks/" in text or text.count("  handle /ui/* {")!=1:raise SystemExit("Ambiguous existing ingress")
 updated=text.replace("  handle /ui/* {",block+"  handle /ui/* {")
 backup=Path("/var/backups/nora")/("caddy-webhooks-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f"))
 backup.mkdir(parents=True,mode=0o700);saved=backup/"site.caddy";saved.write_bytes(before);saved.chmod(0o600)
 try:
  site.write_text(updated)
  subprocess.run(["caddy","validate","--config","/etc/caddy/Caddyfile"],check=True,capture_output=True)
  subprocess.run(["systemctl","reload","caddy"],check=True,capture_output=True)
 except Exception:
  site.write_bytes(before);subprocess.run(["systemctl","reload","caddy"],check=False,capture_output=True)
  raise SystemExit("Ingress update failed; original site restored")
 print(json.dumps({"passed":True,"changed":True,"onlyWebhookRoute":True,"privateBackup":True}))
if __name__=="__main__":main()
