"""Publish only the standalone prototype, retaining every production byte and rollback path."""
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
        raise SystemExit('Root required for atomic static publication')
    workspace = Path(__file__).resolve().parents[3]
    source = Path(__file__).resolve().parent / 'site'
    proof = workspace / 'qualification/ui/impulsion/browser.json'
    if not json.loads(proof.read_text()).get('passed'):
        raise SystemExit('Qualify prototype before publication')
    for path in source.rglob('*'):
        if path.is_symlink():
            raise SystemExit('Unexpected source symlink')
    link = Path('/var/www/neo-nora')
    if not link.is_symlink():
        raise SystemExit('Existing Nora static root required')
    previous = link.resolve()
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%f')
    release = previous.parent / (stamp + '-impulsion-lab')
    shutil.copytree(previous, release)
    target = release / 'lab/impulsion'
    if target.exists():
        shutil.rmtree(target)  # Only this prototype's own previously published directory.
    target.mkdir(parents=True)
    for path in source.rglob('*'):
        if path.name in ('board.html', 'board-commandes.html'):
            continue  # Local screenshot boards use iframes; the public site forbids framing.
        rel = path.relative_to(source)
        destination = target / rel
        if path.is_dir():
            destination.mkdir(exist_ok=True)
        else:
            shutil.copyfile(path, destination)
    for name in ['board', 'board-commandes']:
        shutil.copyfile(workspace / ('qualification/ui/impulsion/' + name + '.png'), target / (name + '.png'))
    # Preserve the actual product, including release metadata, without rebuilding it.
    count = 0
    for path in previous.rglob('*'):
        if not path.is_file() or path.relative_to(previous).as_posix().startswith('lab/impulsion/'):
            continue
        assert digest(path) == digest(release / path.relative_to(previous))
        count += 1
    metadata = {'prototype': True, 'at': stamp, 'url': 'https://dev.natio.re/lab/impulsion/',
                'release': str(release), 'previous': str(previous), 'productFilesUnchanged': count,
                'assets': {str(p.relative_to(target)): digest(p) for p in target.rglob('*') if p.is_file()}}
    (target / 'release.json').write_text(json.dumps(metadata) + '\n')
    for path in [release, *release.rglob('*')]:
        path.chmod(0o755 if path.is_dir() else 0o644)
    staged = link.with_name('.nora-lab-' + uuid.uuid4().hex)
    staged.symlink_to(release, target_is_directory=True)
    os.replace(staged, link)
    print(json.dumps(metadata))


if __name__ == '__main__':
    main()
