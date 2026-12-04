#!/usr/bin/env python3
"""Issue/verify a temporary IP certificate without moving the running Nora origin."""
from datetime import datetime, timezone
import fcntl
import ipaddress
import json
import os
from pathlib import Path
import secrets
import socket
import ssl
import subprocess
import sys
import time
from urllib.parse import urlsplit
from urllib.request import urlopen

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"deploy/ubuntu"))
from public_origin import detect_origin, render_site, configure_main
from native_install import atomic


def main():
    if os.geteuid()!=0 or "--temporary-site" not in sys.argv:
        raise ValueError("Root and --temporary-site required.")
    fd=os.open("/run/lock/nora-address.lock",os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
    with os.fdopen(fd,"w") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        value=detect_origin()
        configured=json.loads(Path("/etc/nora/installation.json").read_text())["origin"]
        if configured==value:
            raise ValueError("Refuse to replace an already active IP origin.")
        host=urlsplit(value).hostname
        nonce=secrets.token_hex(16)
        mainfile=Path("/etc/caddy/Caddyfile")
        site=Path("/etc/caddy/sites-enabled/nora-ip-qualification.caddy")
        if site.exists() or site.is_symlink() or mainfile.is_symlink() or mainfile.stat().st_uid!=0:
            raise ValueError("Foreign Caddy configuration.")
        before=mainfile.read_text()
        backup=Path("/var/backups/nora")/("bootstrap-ip-tls-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f"))
        backup.mkdir(parents=True,mode=0o700)
        atomic(backup/"Caddyfile",before)
        report={"passed":False,"publicIp":host,"trustedTls":False,"temporarySiteRemoved":False,"existingOriginPreserved":False,"modelCalls":0}
        def run(*args):subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        def app_health():
            with urlopen(configured+"/ui/session",timeout=10) as response:
                return json.load(response).get("accountRequired") is True
        assert app_health()
        # Reuse the production issuer policy, but expose a nonce endpoint only.
        template="dev.natio.re {\n  header Content-Type application/json\n  respond /__nora_tls_qa "+json.dumps(json.dumps({"nonce":nonce}))+" 200\n  respond 404\n}\n"
        text=render_site(template,value)
        try:
            atomic(site,text,0o644)
            atomic(mainfile,configure_main(before,value),0o644)
            run("caddy","validate","--config",str(mainfile));run("systemctl","reload","caddy")
            for _ in range(120):
                try:
                    with urlopen(value+"/__nora_tls_qa",timeout=3) as response:
                        if json.load(response).get("nonce")==nonce:break
                except (OSError,ValueError):pass
                time.sleep(1)
            else:raise ValueError("Public IP certificate not confirmed.")
            context=ssl.create_default_context()
            with socket.create_connection((host,443),timeout=10) as raw:
                with context.wrap_socket(raw,server_hostname=host) as connection:
                    cert=connection.getpeercert()
            addresses=[ipaddress.ip_address(address) for kind,address in cert["subjectAltName"] if kind=="IP Address"]
            assert ipaddress.ip_address(host) in addresses
            hours=(ssl.cert_time_to_seconds(cert["notAfter"])-ssl.cert_time_to_seconds(cert["notBefore"]))/3600
            assert 0<hours<=170
            report.update(passed=True,trustedTls=True,certificateLifetimeHours=hours,ipSubjectVerified=True)
        finally:
            site.unlink(missing_ok=True)
            atomic(mainfile,before,0o644)
            run("caddy","validate","--config",str(mainfile));run("systemctl","reload","caddy")
            report["temporarySiteRemoved"]=not site.exists()
            report["existingOriginPreserved"]=mainfile.read_text()==before and app_health()
            report["passed"]=report["passed"] and report["temporarySiteRemoved"] and report["existingOriginPreserved"]
            output=ROOT/"output/qualification/bootstrap";output.mkdir(parents=True,exist_ok=True)
            file=output/"public-ip-tls.json";file.write_text(json.dumps(report,indent=2)+"\n")
            import pwd
            owner=pwd.getpwnam("nora");os.chown(file,owner.pw_uid,owner.pw_gid)
            print(json.dumps(report))
        if not report["passed"]:raise ValueError("IP qualification failed.")


if __name__=="__main__":
    try:main()
    except Exception as error:
        print(type(error).__name__+": public IP qualification stopped; configuration recovery attempted.",file=sys.stderr)
        sys.exit(1)
