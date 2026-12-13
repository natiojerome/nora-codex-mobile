#!/usr/bin/env python3
"""Fresh/resumable native installer. Existing installations use their update path."""
from datetime import datetime, timezone
import fcntl
import json
import os
from pathlib import Path
import pwd
import re
import secrets
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
from public_origin import origin, detect_origin, render_site, configure_main
from platform_check import host, configure_codex_apparmor
from private_state import private_directory, private_key
from push_state import push_keys
from native_services import services
from native_extras import prepare_engine, setup_caddy, install_admin, publish_version

ROOT = Path(__file__).resolve().parents[2]
ETC = Path("/etc/nora")


def atomic(path, value, mode=0o600, uid=0, gid=0):
    path = Path(path)
    if path.is_symlink():
        raise ValueError("Lien d’état refusé.")
    fd, temporary = tempfile.mkstemp(prefix=".nora-", dir=path.parent)
    try:
        os.fchmod(fd, mode)
        os.fchown(fd, uid, gid)
        with os.fdopen(fd, "w") as stream:
            stream.write(value)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def service_account(name):
    try:
        item = pwd.getpwnam(name)
    except KeyError:
        subprocess.run(["useradd","--system","--user-group","--no-create-home","--shell","/usr/sbin/nologin",name],check=True)
        item = pwd.getpwnam(name)
    if item.pw_uid == 0:
        raise ValueError("Compte de service privilégié refusé.")
    return item


def symlink(path, target):
    path = Path(path)
    if path.exists() and not path.is_symlink():
        raise ValueError("Destination de release étrangère.")
    temporary = path.with_name(".next-" + secrets.token_hex(8))
    temporary.symlink_to(target, target_is_directory=Path(target).is_dir())
    os.replace(temporary, path)


def preflight(resuming):
    host()
    if not resuming:
        if any(p.exists() or p.is_symlink() for p in (
            Path("/etc/caddy/Caddyfile"), ETC/"local-admin-client.json",
            Path("/opt/nora/codex-managed"), Path("/etc/caddy/nora-managed"),
        )):
            raise ValueError("Installation vierge requise. Configuration Caddy ou Nora préexistante conservée.")
        if Path("/etc/nora/installation.json").exists() or any(Path("/etc/systemd/system").glob("nora-*.service")) or Path("/etc/caddy/sites-enabled/nora.caddy").exists() or (Path("/var/lib/nora").is_dir() and any(Path("/var/lib/nora").iterdir())):
            raise ValueError("Installation Nora existante : utilise la mise à jour, pas le bootstrap initial.")
        for port in (8787,8788,54329):
            with socket.socket() as test:
                try:
                    test.bind(("127.0.0.1",port))
                except OSError:
                    raise ValueError("Port local nécessaire déjà occupé : " + str(port)) from None
        for port in (80,443):
            with socket.socket() as test:
                try:
                    test.bind(("0.0.0.0",port))
                except OSError:
                    # An existing Caddy is allowed; its configuration is preserved.
                    listeners = subprocess.check_output(["ss","-H","-ltnp","sport = :" + str(port)],text=True)
                    if not listeners.strip() or any('"caddy"' not in line for line in listeners.splitlines()):
                        raise ValueError("Port HTTP(S) occupé par un autre service : " + str(port)) from None
    if shutil.disk_usage("/").free < 3 * 1024**3:
        raise ValueError("Au moins3Go libres requis pour téléchargement/construction/release.")


def wait_json(url, predicate, context=None, attempts=60):
    for _ in range(attempts):
        try:
            with urlopen(url,timeout=3,context=context) as response:
                value=json.load(response)
                if isinstance(value,dict) and predicate(value):
                    return
        except (OSError,ValueError):
            pass
        time.sleep(1)
    raise ValueError("Santé non confirmée pour " + url + " ; état conservé pour reprise.")


def build_environment():
    return {"PATH":os.environ["PATH"],"LANG":"C.UTF-8"}


def build_source(run):
    user = service_account("nora-build")
    for folder in (Path("/var/lib/nora-build"), Path("/var/cache/nora-build")):
        private_directory(folder,user.pw_uid,user.pw_gid)
    directory = Path(tempfile.mkdtemp(prefix="build-",dir="/var/cache/nora-build"))
    def ignore(path, names):
        ignored = {".git",".nora","node_modules","dist","output","qualification","__pycache__"}
        if Path(path) == ROOT/"design":
            ignored |= set(names) - {"station-claire"}
        if Path(path) == ROOT/"design/station-claire":
            ignored |= set(names) - {"renderer"}
        return set(names) & ignored
    try:
        shutil.copytree(ROOT,directory,dirs_exist_ok=True,symlinks=True,ignore=ignore)
        for file in [directory,*directory.rglob("*")]:
            if file.is_symlink():
                raise ValueError("Lien inattendu dans les sources de construction.")
            os.chown(file,user.pw_uid,user.pw_gid)
        command = 'cd "$1" && npm ci --include=dev --ignore-scripts --no-audit --no-fund && npm run check && npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund'
        run(["runuser","-u","nora-build","--","env","HOME=/var/lib/nora-build","npm_config_cache=/var/cache/nora-build/npm","PATH="+os.environ["PATH"],"bash","-c",command,"bash",str(directory)],env=build_environment())
        return directory
    except Exception:
        shutil.rmtree(directory)
        raise


def release_source(build, sha):
    release = Path("/opt/nora/releases")/("bootstrap-"+sha)
    if release.exists():
        # This source is only reusable during the same incomplete installation.
        if (release/".complete").read_text().strip() != sha:
            raise ValueError("Release partielle inconnue.")
        return release
    stage = Path(tempfile.mkdtemp(prefix=".bootstrap-",dir=release.parent))
    try:
        for folder in ("dist","node_modules","profile"):
            shutil.copytree(build/folder,stage/folder,symlinks=True)
        for group in ("packages","mcps","apps"):
            for package in (build/group).iterdir():
                if not (package/"package.json").is_file():
                    continue
                target=stage/group/package.name;target.mkdir(parents=True)
                shutil.copyfile(package/"package.json",target/"package.json")
                if (package/"dist").is_dir():
                    shutil.copytree(package/"dist",target/"dist",symlinks=True)
        for name in ("package.json","package-lock.json","install.sh"):
            shutil.copyfile(ROOT/name,stage/name)
            if name=="install.sh":(stage/name).chmod(0o755)
        shutil.copytree(build/"apps/web/dist",stage/"public")
        shutil.copytree(ROOT/"deploy",stage/"deploy",ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(ROOT/"scripts",stage/"scripts",ignore=shutil.ignore_patterns("__pycache__"))
        for file in [stage,*stage.rglob("*")]:
            if file.is_symlink():
                if not file.resolve().is_relative_to(stage):
                    raise ValueError("Lien externe dans les artefacts.")
            else:
                file.chmod(0o755 if file.is_dir() or file.stat().st_mode & 0o111 else 0o644)
        (stage/".complete").write_text(sha+"\n")
        os.rename(stage,release)
        return release
    finally:
        if stage.exists():
            shutil.rmtree(stage)


def configure_firewall(run):
    ports=set()
    connection=os.environ.get("SSH_CONNECTION","").split()
    if len(connection)==4 and connection[3].isdigit():
        ports.add(int(connection[3]))
    for line in subprocess.check_output(["ss","-H","-ltnp"],text=True).splitlines():
        if '"sshd"' in line:
            port=line.split()[3].rsplit(":",1)[-1]
            if port.isdigit():ports.add(int(port))
    # Socket activation may listen on a port absent from sshd_config and the
    # sudo environment may not preserve SSH_CONNECTION. Read actual SSH units.
    for unit in ("ssh.socket","sshd.socket"):
        sockets=subprocess.run(["systemctl","show",unit,"-p","Listen","--value"],capture_output=True,text=True)
        if sockets.returncode==0:
            for address in re.findall(r"(\S+) \(Stream\)",sockets.stdout):
                port=address.rsplit(":",1)[-1]
                if port.isdigit():ports.add(int(port))
    sshd=shutil.which("sshd") or "/usr/sbin/sshd"
    if Path(sshd).exists():
        check=subprocess.run([sshd,"-T"],capture_output=True,text=True)
        if check.returncode:
            if not ports:
                raise ValueError("Impossible d’inventorier les ports SSH ; pare-feu inchangé.")
        else:
            ports|={int(line.split()[1]) for line in check.stdout.splitlines() if line.startswith("port ")}
    elif not ports:
        # Console-only machine, with no SSH daemon to lock out.
        ports.add(22)
    if any(not 1<=port<=65535 for port in ports):
        raise ValueError("Port SSH invalide.")
    for port in sorted(ports|{80,443}):
        run(["ufw","allow",str(port)+"/tcp"])
    run(["ufw","--force","enable"])
    return ports


def main():
    if os.geteuid()!=0:
        raise ValueError("Root requis.")
    fd=os.open("/run/lock/nora-native-install.lock",os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
    with os.fdopen(fd,"w") as lock:
        if os.fstat(lock.fileno()).st_uid!=0 or os.fstat(lock.fileno()).st_mode&0o077:
            raise ValueError("Verrou administratif privé root requis.")
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        marker=ETC/"bootstrap.json"
        if marker.exists():
            info=marker.lstat()
            if marker.is_symlink() or info.st_uid!=0 or info.st_mode&0o077:
                raise ValueError("État bootstrap privé root requis.")
        record=json.loads(marker.read_text()) if marker.is_file() else {}
        if record.get("completed"):
            print("Installation déjà terminée : "+record["origin"])
            return
        preflight(bool(record))
        value=origin(os.environ.get("NORA_PUBLIC_ORIGIN") or record.get("origin") or detect_origin())
        tls=os.environ.get("NORA_TLS_MODE") or record.get("tls","public")
        template=(ROOT/"deploy/caddy/preview.caddy").read_text()
        site_text=render_site(template,value,tls)
        caddy_main=Path("/etc/caddy/Caddyfile")
        if caddy_main.exists():
            configure_main(caddy_main.read_text(),value)
        sha=os.environ.get("NORA_SOURCE_SHA") or record.get("sha")
        if not sha:
            sha=subprocess.check_output(["git","-c","safe.directory="+str(ROOT),"rev-parse","HEAD"],cwd=ROOT,text=True).strip()
        if not re.fullmatch(r"[a-f0-9]{40}",sha) or record and (record["sha"]!=sha or record["origin"]!=value or record["tls"]!=tls):
            raise ValueError("La reprise exige la même source et adresse ; conserve l’état existant.")
        ETC.mkdir(mode=0o755,exist_ok=True)
        if ETC.is_symlink() or ETC.stat().st_uid!=0 or ETC.stat().st_mode&0o022:
            raise ValueError("Répertoire de configuration étranger.")
        record={"version":1,"sha":sha,"origin":value,"tls":tls,"completed":False,"installationId":record.get("installationId") or secrets.token_hex(16),"repository":os.environ.get("NORA_GITHUB_REPO","natiojerome/nora-codex-mobile")}
        atomic(marker,json.dumps(record))
        logs=Path("/var/log/nora");logs.mkdir(mode=0o700,exist_ok=True)
        if logs.is_symlink() or logs.stat().st_uid!=0 or logs.stat().st_mode&0o077:
            raise ValueError("Journal privé root requis.")
        logpath=logs/("installation-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")+".log")
        fd=os.open(logpath,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        print("Adresse Nora : "+value+"\nJournal privé : "+str(logpath),flush=True)
        with os.fdopen(fd,"w") as log:
            def run(args,**kw):
                return subprocess.run(args,check=True,stdout=log,stderr=log,**kw)
            print("Installation des dépendances…",flush=True)
            run(["bash",str(ROOT/"deploy/ubuntu/install-node.sh")])
            run(["bash",str(ROOT/"deploy/ubuntu/prerequisites.sh")])
            print("Compilation sous un compte dédié…",flush=True)
            build=build_source(run)
            try:
                Path("/opt/nora/releases").mkdir(parents=True,exist_ok=True)
                release=release_source(build,sha)
            finally:
                shutil.rmtree(build)
            print("Configuration de PostgreSQL et des services…",flush=True)
            api=service_account("nora-api");web=service_account("nora-web");engine=service_account("nora-engine")
            run(["usermod","-aG","nora-engine","nora-api"])
            for p in (Path("/var/lib/nora"),Path("/var/lib/nora/engine-profiles"),Path("/srv/nora/projects")):
                p.mkdir(parents=True,exist_ok=True,mode=0o755)
                if p.is_symlink() or p.stat().st_uid!=0 or p.stat().st_mode&0o022:
                    raise ValueError("Répertoire d’état étranger.")
            for p,account in [(Path("/var/lib/nora/codex"),engine),(Path("/var/lib/nora/web"),web),(Path("/var/lib/nora/personas"),api)]:
                private_directory(p,account.pw_uid,account.pw_gid)
            Path("/srv/nora/projects/demo").mkdir(mode=0o750,exist_ok=True)
            os.chown("/srv/nora/projects/demo",engine.pw_uid,engine.pw_gid)
            private_key(Path("/var/lib/nora/webhooks/master-key"),api.pw_uid,api.pw_gid)
            push_keys(Path("/var/lib/nora/web/push-vapid.json"),web.pw_uid,web.pw_gid,release)
            (ETC/"engine").mkdir(mode=0o700,exist_ok=True)
            config=ETC/"installation.json"
            if not config.exists() and subprocess.run(["docker","volume","inspect","nora-native_database"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:
                raise ValueError("Volume PostgreSQL préexistant sans credentials Nora connus ; état conservé.")
            if config.exists():
                cfg=json.loads(config.read_text())
                if cfg["origin"]!=value:
                    raise ValueError("Adresse privée différente.")
            else:
                cfg={"adminPassword":secrets.token_hex(32),"appPassword":secrets.token_hex(32),"token":secrets.token_hex(32),"dbPort":54329,"capacity":1,"origin":value}
                atomic(config,json.dumps(cfg))
            atomic(ETC/"api-token",cfg["token"],uid=api.pw_uid,gid=api.pw_gid)
            atomic(ETC/"web-api-token",cfg["token"],uid=web.pw_uid,gid=web.pw_gid)
            atomic(ETC/"postgres.env","NORA_DB_ADMIN_PASSWORD="+cfg["adminPassword"]+"\nNORA_DB_PORT="+str(cfg["dbPort"])+"\n")
            shutil.copyfile(ROOT/"deploy/postgres/compose.yaml",ETC/"postgres.compose.yaml")
            compose=["docker","compose","--env-file",str(ETC/"postgres.env"),"-f",str(ETC/"postgres.compose.yaml")]
            run(compose+["up","-d","--wait","--wait-timeout","120"])
            database="postgresql://{user}:{password}@127.0.0.1:"+str(cfg["dbPort"])+"/nora"
            run(["/usr/local/bin/node",str(release/"dist/server/app/migrate.js")],cwd=release,env={**os.environ,"NORA_MIGRATION_DATABASE_URL":database.format(user="nora_owner",password=cfg["adminPassword"]),"NORA_RUNTIME_DATABASE_PASSWORD":cfg["appPassword"],"NORA_CAPACITY":str(cfg["capacity"])})
            for name in ("current","api-current","worker-current","web-current","engine-current"):
                symlink(Path("/opt/nora")/name,release)
            common={"PATH":"/opt/nora/codex-cli/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin","NORA_DATABASE_URL":database.format(user="nora_app",password=cfg["appPassword"]),"NORA_WORKSPACES_ROOT":"/srv/nora/projects","NORA_CODEX_HOME":"/var/lib/nora/codex","NORA_INSTRUCTIONS_FILE":"/opt/nora/current/profile/instructions.md","NORA_CAPACITY":str(cfg["capacity"]),"NORA_DB_POOL_SIZE":"2","NORA_MAX_ATTEMPTS":"1","NORA_ALLOW_WORKSPACE_WRITE":"true"}
            private_codex="/opt/nora/codex-cli/bin/codex"
            managed=prepare_engine(release,atomic,symlink,Path(private_codex))
            worker={**common,"NORA_WEB_TOKEN_FILE":str(ETC/"web-api-token"),"NORA_CODEX_BIN":managed,"NORA_CODEX_UID":str(engine.pw_uid),"NORA_CODEX_GID":str(engine.pw_gid)}
            configs={"api.env":{**common,"NORA_WEBHOOK_KEY_FILE":"/var/lib/nora/webhooks/master-key","NORA_API_HOST":"127.0.0.1","NORA_API_TOKEN_FILE":str(ETC/"api-token")},"worker.env":worker,"web.env":{"NORA_PUSH_KEY_FILE":"/var/lib/nora/web/push-vapid.json","PATH":common["PATH"],"NORA_WEB_ORIGIN":value,"NORA_WEB_TOKEN_FILE":str(ETC/"web-api-token"),"NORA_WEB_STATE":"/var/lib/nora/web"}}
            for name,settings in configs.items():
                atomic(ETC/name,"".join(k+"="+json.dumps(v)+"\n" for k,v in settings.items()))
            package=Path(private_codex).resolve().parent.parent
            binaries=list(package.glob("node_modules/@openai/codex-linux-*/vendor/*/bin/codex"))
            if len(binaries)!=1:
                raise ValueError("Binaire natif Codex épinglé introuvable.")
            info=binaries[0].stat()
            if info.st_uid!=0 or info.st_mode&0o022:
                raise ValueError("Le binaire Codex privé doit appartenir à root et être non modifiable.")
            # Use the helper shipped with the pinned CLI. Ubuntu22's system
            # bwrap0.6 cannot execute this CLI's protected re-exec path.
            bwrap=binaries[0].parent.parent/"codex-resources/bwrap"
            info=bwrap.stat()
            if not bwrap.is_file() or bwrap.is_symlink() or info.st_uid!=0 or info.st_mode&0o022:
                raise ValueError("Helper Bubblewrap privé root non modifiable requis.")
            symlink(Path(private_codex).parent/"bwrap",bwrap)
            configure_codex_apparmor(binaries[0])
            for name,text in services().items():
                atomic(Path("/etc/systemd/system")/(name+".service"),text,0o644)
            symlink(Path("/opt/nora/installer-current"),release)
            atomic(Path("/usr/local/sbin/nora-server"),'#!/bin/sh\nexec /usr/bin/python3 /opt/nora/installer-current/deploy/ubuntu/change-origin.py "$@"\n',0o755)
            run(["systemctl","daemon-reload"])
            run(["systemctl","enable",*services()])
            run(["systemctl","start","nora-api"])
            wait_json("http://127.0.0.1:8787/health",lambda x:x.get("ok") is True)
            run(["systemctl","start","nora-engine-setup","nora-worker","nora-web","nora-automations"])
            wait_json("http://127.0.0.1:8788/ui/session",lambda x:x.get("accountRequired") is True and x.get("authenticated") is False)
            checks=Path("/var/lib/nora/installation-checks");checks.mkdir(mode=0o700,exist_ok=True)
            print("Qualification de la sandbox Codex, sans appel de modèle…",flush=True)
            run(["/usr/local/bin/node",str(release/"scripts/qualify-engine-sandbox.mjs")],cwd=checks,env={"PATH":common["PATH"],"LANG":"C.UTF-8","NORA_QUALIFY_CODEX_BIN":private_codex,"NORA_QUALIFY_EXECUTABLE_PATH":common["PATH"],"NORA_SANDBOX_REPORT_FILE":str(checks/"qualification/native/engine-setup-sandbox.json")})
            public=Path("/var/www/neo-nora");public.parent.mkdir(parents=True,exist_ok=True);symlink(public,release/"public")
            publish_version(release,symlink)
            import hashlib
            metadata={"sourceCommit":sha,"installationId":record["installationId"],"screens":len(json.loads((release/"public/assets/catalog.json").read_text())),"assetsSha256":{str(p.relative_to(release/"public")):hashlib.sha256(p.read_bytes()).hexdigest() for p in (release/"public").rglob("*") if p.is_file() and p != release/"public/release.json"}}
            atomic(release/"public/release.json",json.dumps(metadata),0o644)
            site=Path("/etc/caddy/sites-enabled/nora.caddy");site.parent.mkdir(parents=True,exist_ok=True)
            atomic(site,site_text,0o644)
            main=Path("/etc/caddy/Caddyfile")
            setup_caddy(atomic)
            atomic(main,configure_main(main.read_text(),value,private_admin=True),0o644)
            run(["caddy","validate","--config",str(main)])
            ports=configure_firewall(run)
            install_admin(release,atomic,symlink,run,ports)
            run(["systemctl","enable","caddy"])
            run(["systemctl","restart","caddy"])
            print("Vérification HTTPS et des services…",flush=True)
            context=None
            if tls=="internal":
                ca=Path("/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt")
                for _ in range(30):
                    if ca.is_file():break
                    time.sleep(1)
                context=ssl.create_default_context(cafile=str(ca))
            wait_json(value+"/release.json",lambda x:x.get("installationId")==record["installationId"],context,120)
            wait_json(value+"/ui/session",lambda x:x.get("accountRequired") is True and x.get("authenticated") is False,context,120)
            run(["systemctl","is-active","--quiet",*services(),"caddy"])
            run(["systemctl","enable","--now","nora-codex-update.timer"])
            run(["systemctl","is-active","--quiet","nora-codex-update.timer","nora-bind-admin.path"])
            link=ETC/"owner-link-prive"
            if not link.exists():
                run(["/usr/local/bin/node",str(release/"scripts/issue-ui-access.mjs"),str(link)],cwd=release)
            atomic(marker,json.dumps({**record,"completed":True}))
        print("Nora installée : "+value)
        if tls=="internal":
            print("TLS interne demandé : approuve la racine Caddy sur les clients. Aucun certificat public n’a été utilisé.")
        print("Lis ton lien initial en privé : sudo cat /etc/nora/owner-link-prive")
        print("Puis configure ton compte MCP et ton fournisseur dans Nora.")
        print("Changer d’adresse : sudo nora-server address https://IP-ou-domaine")


if __name__=="__main__":
    try:main()
    except (ValueError,OSError,subprocess.SubprocessError) as error:
        print(str(error) if isinstance(error,ValueError) else "Installation arrêtée ; détails dans /var/log/nora. État conservé pour reprise.",file=sys.stderr)
        sys.exit(1)
