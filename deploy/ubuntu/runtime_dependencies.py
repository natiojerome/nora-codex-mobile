"""Prepare immutable production dependencies from the lockfile before service changes."""
from pathlib import Path
import fcntl
import hashlib
import json
import os
import shutil
import subprocess
import tempfile


def runtime_dependencies(source: Path) -> Path:
    if os.geteuid() != 0:
        raise RuntimeError("Root operator required")
    lockfile = (source / "package-lock.json").read_bytes()
    manifest = (source / "package.json").read_bytes()
    fingerprint = hashlib.sha256(manifest + lockfile).hexdigest()
    cache = Path("/opt/nora/dependency-releases")
    cache.mkdir(mode=0o755, exist_ok=True)
    if cache.is_symlink() or cache.stat().st_uid != 0 or cache.stat().st_mode & 0o022:
        raise RuntimeError("Unsafe dependency cache")
    target = cache / fingerprint
    with open("/run/lock/nora-dependencies.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if target.exists():
            if target.is_symlink() or (target / "ready.json").read_text().strip() != json.dumps({"sha256": fingerprint}):
                raise RuntimeError("Unexpected dependency cache entry")
            return target / "node_modules"
        stage = Path(tempfile.mkdtemp(prefix=".prepare-", dir=cache))
        try:
            (stage / "package.json").write_bytes(manifest)
            (stage / "package-lock.json").write_bytes(lockfile)
            # npm validates linked workspace manifests even when installing only the root.
            for group in ("apps", "packages", "mcps"):
                for package in (source / group).iterdir():
                    descriptor = package / "package.json"
                    if descriptor.is_file():
                        destination = stage / group / package.name
                        destination.mkdir(parents=True)
                        shutil.copy2(descriptor, destination / "package.json")
            subprocess.run(
                ["/usr/local/bin/npm", "ci", "--omit=dev", "--ignore-scripts", "--workspaces=false", "--no-audit", "--no-fund"],
                cwd=stage, check=True, preexec_fn=lambda: os.umask(0o022), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            (stage / "ready.json").write_text(json.dumps({"sha256": fingerprint}) + "\n")
            stage.chmod(0o755)
            os.rename(stage, target)
            return target / "node_modules"
        finally:
            if stage.exists():
                shutil.rmtree(stage)
