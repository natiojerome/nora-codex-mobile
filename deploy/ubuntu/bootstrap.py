#!/usr/bin/env python3
"""Public GitHub bootstrap: credentials in memory, immutable source, no service logic."""
import argparse
import fcntl
import getpass
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

REPO = "natiojerome/nora-codex-mobile"
MAX_ARCHIVE = 512 * 1024 * 1024
MAX_CONTENT = 1024 * 1024 * 1024


class GithubRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urlsplit(newurl)
        if target.scheme != "https" or target.hostname not in ("api.github.com", "codeload.github.com"):
            raise ValueError("Redirection GitHub refusée.")
        result = super().redirect_request(req, fp, code, msg, headers, newurl)
        if target.hostname != urlsplit(req.full_url).hostname:
            result.remove_header("Authorization")
        return result


def read_token(path):
    p = Path(path)
    info = p.lstat()
    allowed = {os.geteuid(), int(os.environ.get("SUDO_UID", os.geteuid()))}
    if not stat.S_ISREG(info.st_mode) or info.st_uid not in allowed or stat.S_IMODE(info.st_mode) & 0o077:
        raise ValueError("Fichier GitHub privé mode0600 appartenant à l’opérateur requis.")
    value = p.read_text().strip()
    if not value or any(not 33<=ord(c)<=126 for c in value):
        raise ValueError("Credential GitHub invalide.")
    return value


def extract_source(archive, destination):
    with tarfile.open(archive, "r:gz") as source:
        members = source.getmembers()
        if not members or len(members) > 50000:
            raise ValueError("Archive vide ou trop volumineuse.")
        prefix, total, selected = None, 0, []
        for member in members:
            path = PurePosixPath(member.name)
            if path.is_absolute() or ".." in path.parts or not path.parts:
                raise ValueError("Chemin d’archive refusé.")
            prefix = prefix or path.parts[0]
            if path.parts[0] != prefix or not (member.isdir() or member.isfile()):
                raise ValueError("Racine ou lien d’archive refusé.")
            total += member.size
            if total > MAX_CONTENT:
                raise ValueError("Contenu d’archive trop volumineux.")
            relative = PurePosixPath(*path.parts[1:])
            if not relative.parts or relative.parts[0] in (".git", ".nora", "qualification", "output"):
                continue
            if relative.parts[0] == "design" and relative.parts[1:3] != ("station-claire", "renderer"):
                continue
            selected.append((member, relative))
        for member, relative in selected:
            target = destination.joinpath(*relative.parts)
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True, mode=0o755)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with source.extractfile(member) as data, open(target, "xb") as output:
                    shutil.copyfileobj(data, output)
                target.chmod(0o755 if member.mode & 0o111 else 0o644)
    if not all((destination / path).is_file() for path in ("deploy/ubuntu/install-native.sh","deploy/ubuntu/native_install.py","package-lock.json")):
        raise ValueError("Source Nora incomplète.")


def public_revision(repo, ref):
    if re.fullmatch(r"[a-f0-9]{40}", ref):
        return ref
    candidates = [ref] if ref == "HEAD" or ref.startswith("refs/") else ["refs/heads/" + ref, "refs/tags/" + ref + "^{}", "refs/tags/" + ref]
    environment = {key:value for key,value in os.environ.items() if key in ("PATH", "LANG", "LC_ALL", "HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY")}
    environment.update(GIT_TERMINAL_PROMPT="0", GIT_CONFIG_GLOBAL="/dev/null", GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_COUNT="0")
    # Do not read a calling checkout's local HTTP headers, URL rewrites or hooks.
    with tempfile.TemporaryDirectory(prefix="nora-git-ref-") as context:
        environment["GIT_CEILING_DIRECTORIES"] = context
        result = subprocess.run(["git", "-c", "credential.helper=", "-c", "core.askPass=", "ls-remote", "--exit-code", "--", "https://github.com/" + repo + ".git", *candidates], cwd=context, env=environment, capture_output=True, text=True, timeout=120)
    if result.returncode == 2:
        raise ValueError("Révision GitHub publique introuvable.")
    if result.returncode != 0:
        return None
    refs = dict((parts[1],parts[0]) for line in result.stdout.splitlines() if len(parts:=line.split()) == 2 and re.fullmatch(r"[a-f0-9]{40}",parts[0]))
    for candidate in candidates:
        if candidate in refs:
            return refs[candidate]
    raise ValueError("Révision GitHub publique invalide.")


def github_source(repo, ref, destination, token=None, prompt=True):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo) or not re.fullmatch(r"[A-Za-z0-9_./-]{1,120}", ref) or ".." in ref:
        raise ValueError("Dépôt ou révision GitHub invalide.")
    opener = build_opener(GithubRedirect())
    def request_url(url, use_token=True):
        headers = {"Accept":"application/vnd.github+json", "User-Agent":"Nora-bootstrap"}
        if token and use_token:
            headers["Authorization"] = "Bearer " + token
        return opener.open(Request(url, headers=headers), timeout=120)
    def request(path):
        return request_url("https://api.github.com/repos/" + repo + path)
    def download(sha, url, use_token=True):
        destination.parent.mkdir(parents=True, exist_ok=True)
        archive = destination.parent / (sha + ".tar.gz")
        try:
            with request_url(url, use_token) as source, open(archive, "xb") as output:
                size = 0
                while True:
                    data = source.read(1024 * 1024)
                    if not data:
                        break
                    size += len(data)
                    if size > MAX_ARCHIVE:
                        raise ValueError("Archive trop volumineuse.")
                    output.write(data)
            destination.mkdir(parents=True, exist_ok=False, mode=0o755)
            extract_source(archive, destination)
        finally:
            archive.unlink(missing_ok=True)
    try:
        # Public installs must not depend on the shared unauthenticated REST quota.
        if not token:
            sha = public_revision(repo, ref)
            if sha:
                try:
                    download(sha, "https://codeload.github.com/" + repo + "/tar.gz/" + sha, False)
                    return sha
                except HTTPError as error:
                    if error.code not in (401,403,404) or not re.fullmatch(r"[a-f0-9]{40}", ref):
                        raise
                    # A private repository addressed by SHA may still need auth.
        try:
            response = request("/commits/" + quote(ref, safe=""))
        except HTTPError as e:
            if e.code == 403 and e.headers.get("X-RateLimit-Remaining") == "0":
                raise ValueError("Limite temporaire de l’API GitHub ; réessaie après son renouvellement.") from None
            if e.code not in (401, 403, 404) or token or not prompt:
                raise
            try:
                with open("/dev/tty", "w") as terminal:
                    print("Dépôt privé : accès GitHub Contents:read requis ; clé conservée en mémoire.", file=terminal)
                    token = getpass.getpass("Clé GitHub (masquée) : ", stream=terminal)
            except (OSError, EOFError):
                raise ValueError("Dépôt privé : fournir NORA_GITHUB_TOKEN_FILE ou lancer dans un terminal.") from None
            if not token or any(not 33<=ord(c)<=126 for c in token):
                raise ValueError("Credential GitHub invalide.")
            response = request("/commits/" + quote(ref, safe=""))
        with response:
            metadata = json.loads(response.read(4 * 1024 * 1024))
        sha = metadata.get("sha", "")
        if not re.fullmatch(r"[a-f0-9]{40}", sha):
            raise ValueError("Révision GitHub invalide.")
        download(sha, "https://api.github.com/repos/" + repo + "/tarball/" + sha)
        return sha
    except (HTTPError, URLError):
        raise ValueError("Téléchargement GitHub refusé ou indisponible ; vérifie le dépôt et son accès.") from None


def trusted_source_directory(folder, base=Path("/opt")):
    # An immutable child is replaceable when an ancestor is writable by others.
    relative=folder.relative_to(base)
    current=base
    for part in (None,*relative.parts):
        if part is not None:current=current/part
        current.mkdir(exist_ok=True,mode=0o755)
        info=current.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid!=0 or info.st_mode&0o022:
            raise ValueError("Ancêtre des sources non sûr : "+str(current)+" ; droits root sans écriture groupe/autres requis.")


def main():
    parser = argparse.ArgumentParser(description="Installer Nora depuis GitHub")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if os.geteuid() != 0:
        raise ValueError("Root requis.")
    # Never inherit a group-writable operator umask for immutable source files.
    os.umask(0o022)
    if args.check:
        print(json.dumps({"readOnly":True, "repository":os.environ.get("NORA_GITHUB_REPO", REPO), "version":os.environ.get("NORA_VERSION", "main"), "origin":os.environ.get("NORA_PUBLIC_ORIGIN") or "auto-IP-publique", "installed":Path("/etc/nora/installation.json").exists()}))
        return
    fd = os.open("/run/lock/nora-bootstrap.lock", os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "w") as lock:
        if os.fstat(lock.fileno()).st_uid != 0:
            raise ValueError("Verrou étranger.")
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        existing = Path("/etc/nora/bootstrap.json")
        if Path("/etc/nora/installation.json").exists() and not existing.is_file():
            raise ValueError("Installation Nora existante : bootstrap initial refusé pour préserver son état. Utilise la procédure de mise à jour.")
        if existing.exists():
            info=existing.lstat()
            if not stat.S_ISREG(info.st_mode) or info.st_uid!=0 or info.st_mode&0o077:
                raise ValueError("État bootstrap privé root requis.")
        record = json.loads(existing.read_text()) if existing.is_file() else {}
        if record.get("completed"):
            print("Nora est déjà installée : " + record["origin"])
            print("Changement d’adresse : sudo nora-server address https://IP-ou-domaine")
            return
        repo = record.get("repository") or os.environ.get("NORA_GITHUB_REPO", REPO)
        ref = record.get("sha") or os.environ.get("NORA_VERSION", "main")
        folder = Path("/opt/nora/source-releases")
        trusted_source_directory(folder)
        if folder.is_symlink() or folder.stat().st_uid != 0 or folder.stat().st_mode & 0o022:
            raise ValueError("Répertoire de sources non sûr.")
        source = folder / ref if re.fullmatch(r"[a-f0-9]{40}", ref) else None
        if source is None or not source.is_dir():
            print("Téléchargement de Nora depuis GitHub…", flush=True)
            token_file = os.environ.get("NORA_GITHUB_TOKEN_FILE")
            token = read_token(token_file) if token_file else None
            with tempfile.TemporaryDirectory(prefix=".download-", dir=folder) as temp:
                stage = Path(temp) / "source"
                sha = github_source(repo, ref, stage, token)
                source = folder / sha
                if source.exists():
                    marker = json.loads((source / ".nora-source.json").read_text())
                    if marker != {"repository":repo, "sha":sha}:
                        raise ValueError("Source existante différente.")
                else:
                    (stage / ".nora-source.json").write_text(json.dumps({"repository":repo, "sha":sha}))
                    os.rename(stage, source)
        marker = json.loads((source / ".nora-source.json").read_text())
        if marker.get("repository") != repo or source.is_symlink() or source.stat().st_uid != 0 or source.stat().st_mode & 0o022:
            raise ValueError("Source immutable non sûre.")
        allowed={"PATH","LANG","LC_ALL","SSH_CONNECTION","SUDO_UID","SUDO_USER","NORA_PUBLIC_ORIGIN","NORA_TLS_MODE"}
        environment = {key:value for key,value in os.environ.items() if key in allowed}
        environment.update(NORA_SOURCE_SHA=marker["sha"],NORA_GITHUB_REPO=repo)
        subprocess.run(["bash", str(source / "deploy/ubuntu/install-native.sh")], env=environment, check=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        print(str(error) if isinstance(error, ValueError) else "Installation arrêtée ; état conservé. Consulter le journal privé indiqué par l’installateur.", file=sys.stderr)
        sys.exit(1)
