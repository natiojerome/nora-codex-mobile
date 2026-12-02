"""Publish the controls proposal atomically, retaining every product byte."""
from pathlib import Path
from datetime import datetime, timezone
import hashlib
import json
import os
import shutil
import uuid

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    if os.geteuid() != 0:
        raise SystemExit("Operator root required")
    source = Path(__file__).resolve().parent
    workspace = source.parents[2]
    proof = workspace / "output/playwright/onde-controls/geometry.json"
    if not json.loads(proof.read_text()).get("passed"):
        raise SystemExit("Qualify the proposal first")
    files = [source / name for name in ("index.html", "controls.css", "controls.js", "favicon.svg")]
    files += [p for p in (source / "assets").rglob("*") if p.is_file()]
    if any(not p.is_file() or p.is_symlink() for p in files):
        raise SystemExit("Regular static files required")
    link = Path("/var/www/neo-nora")
    if not link.is_symlink():
        raise SystemExit("Existing product root required")
    previous = link.resolve()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
    release = previous.parent / (stamp + "-controls-lab")
    shutil.copytree(previous, release)
    target = release / "lab/controles"
    if target.exists():
        shutil.rmtree(target)
    target.mkdir(parents=True)
    for path in files:
        dest = target / path.relative_to(source)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)
    count = 0
    for path in previous.rglob("*"):
        if not path.is_file() or path.relative_to(previous).as_posix().startswith("lab/controles/"):
            continue
        if digest(path) != digest(release / path.relative_to(previous)):
            raise SystemExit("Product bytes changed")
        count += 1
    metadata = {"proposal": True, "at": stamp, "url": "https://dev.natio.re/lab/controles/",
                "productFilesUnchanged": count,
                "assets": {str(p.relative_to(target)): digest(p) for p in target.rglob("*") if p.is_file()}}
    (target / "release.json").write_text(json.dumps(metadata) + "\n")
    for path in [release, *release.rglob("*")]:
        path.chmod(0o755 if path.is_dir() else 0o644)
    staged = link.with_name(".nora-controls-" + uuid.uuid4().hex)
    staged.symlink_to(release, target_is_directory=True)
    os.replace(staged, link)
    print(json.dumps(metadata))
if __name__ == "__main__":
    main()
