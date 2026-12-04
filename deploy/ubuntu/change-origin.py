#!/usr/bin/env python3
"""Local administrative address change, with private backups and recovery journal."""
from datetime import datetime, timezone
import argparse
import fcntl
import json
import os
from pathlib import Path
import ssl
import subprocess
import sys
from native_install import atomic, wait_json
from public_origin import origin, render_site, configure_main

ETC=Path("/etc/nora")
FILES=(ETC/"installation.json",ETC/"web.env",ETC/"bootstrap.json",Path("/etc/caddy/Caddyfile"),Path("/etc/caddy/sites-enabled/nora.caddy"))
JOURNAL=ETC/"address-change.json"
BACKUPS=Path("/var/backups/nora")


def trusted(path, private=False):
    st=path.lstat()
    if not path.is_file() or path.is_symlink() or st.st_uid!=0 or st.st_mode & (0o077 if private else 0o022):
        raise ValueError("État administratif étranger ou permissions non sûres.")


def run(args):
    subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)


def recover():
    if not JOURNAL.exists():
        return
    trusted(JOURNAL,True)
    journal=json.loads(JOURNAL.read_text())
    if journal.get("done"):
        return
    backup=Path(journal["backup"])
    if backup.parent!=BACKUPS or not backup.name.startswith("address-") or backup.is_symlink() or backup.stat().st_uid!=0 or backup.stat().st_mode&0o077:
        raise ValueError("Journal de reprise d’adresse non sûr.")
    copies=[]
    for i,path in enumerate(FILES):
        item=backup/str(i);trusted(item,True)
        copies.append((path,item.read_text(),0o644 if i>=3 else 0o600))
    for path,text,mode in copies:
        atomic(path,text,mode)
    run(["caddy","validate","--config","/etc/caddy/Caddyfile"])
    run(["systemctl","restart","nora-web"])
    run(["systemctl","reload","caddy"])
    wait_json("http://127.0.0.1:8788/ui/session",lambda v:v.get("accountRequired") is True)
    atomic(JOURNAL,json.dumps({**journal,"done":True,"restored":True}))


def issue_access():
    path=ETC/("access-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f"))
    run(["/usr/local/bin/node","/opt/nora/current/scripts/issue-ui-access.mjs",str(path)])
    print("Lien initial privé : sudo cat "+str(path))


def main():
    parser=argparse.ArgumentParser(description="Administration locale Nora")
    parser.add_argument("command",choices=["address","access"])
    parser.add_argument("url",nargs="?")
    parser.add_argument("--tls",choices=["public","internal"],default="public")
    args=parser.parse_args()
    if os.geteuid()!=0:
        raise ValueError("Lance avec sudo.")
    fd=os.open("/run/lock/nora-address.lock",os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
    with os.fdopen(fd,"w") as lock:
        if os.fstat(lock.fileno()).st_uid!=0 or os.fstat(lock.fileno()).st_mode&0o077:
            raise ValueError("Verrou administratif privé root requis.")
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        for i,path in enumerate(FILES):
            trusted(path,i<3)
        recover()
        if args.command=="access":
            issue_access();return
        if not args.url:
            raise ValueError("Précise https://IP-publique-ou-domaine.")
        value=origin(args.url)
        cfg=json.loads(FILES[0].read_text())
        record=json.loads(FILES[2].read_text())
        if not record.get("completed"):
            raise ValueError("Termine l’installation avant de changer d’adresse.")
        if cfg["origin"]!=record["origin"]:
            raise ValueError("Adresses administratives divergentes ; ne pas écraser.")
        if cfg["origin"]==value and record["tls"]==args.tls:
            print("Adresse déjà configurée : "+value);return
        template=(Path(__file__).resolve().parents[1]/"caddy/preview.caddy").read_text()
        site=render_site(template,value,args.tls)
        maintext=configure_main(FILES[3].read_text(),value)
        lines=FILES[1].read_text().splitlines()
        if sum(line.startswith("NORA_WEB_ORIGIN=") for line in lines)!=1:
            raise ValueError("Configuration de passerelle ambiguë.")
        web="\n".join("NORA_WEB_ORIGIN="+json.dumps(value) if line.startswith("NORA_WEB_ORIGIN=") else line for line in lines)+"\n"
        backup=BACKUPS/("address-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f"))
        backup.mkdir(parents=True,mode=0o700)
        for i,path in enumerate(FILES):
            atomic(backup/str(i),path.read_text())
        atomic(JOURNAL,json.dumps({"backup":str(backup),"from":cfg["origin"],"to":value,"done":False}))
        try:
            atomic(FILES[0],json.dumps({**cfg,"origin":value}))
            atomic(FILES[1],web)
            atomic(FILES[2],json.dumps({**record,"origin":value,"tls":args.tls}))
            atomic(FILES[3],maintext,0o644);atomic(FILES[4],site,0o644)
            run(["caddy","validate","--config","/etc/caddy/Caddyfile"])
            run(["systemctl","restart","nora-web"]);run(["systemctl","reload","caddy"])
            context=None
            if args.tls=="internal":
                context=ssl.create_default_context(cafile="/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt")
            wait_json(value+"/release.json",lambda v:v.get("installationId")==record["installationId"],context,120)
            wait_json(value+"/ui/session",lambda v:v.get("accountRequired") is True and v.get("authenticated") is False,context,30)
            atomic(JOURNAL,json.dumps({"backup":str(backup),"done":True,"restored":False}))
        except Exception:
            recover()
            raise ValueError("Changement non confirmé ; ancienne adresse restaurée.") from None
        print("Adresse active : "+value)
        print("Comptes, clés, projets et conversations conservés. Reconnecte ce navigateur et réautorise ses notifications sur la nouvelle adresse.")
        issue_access()


if __name__=="__main__":
    try:main()
    except (ValueError,OSError,subprocess.SubprocessError) as error:
        print(str(error) if isinstance(error,ValueError) else "Changement arrêté ; consulter les sauvegardes privées /var/backups/nora/address-*.",file=sys.stderr)
        sys.exit(1)
