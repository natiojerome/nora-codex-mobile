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
    proof = workspace / 'qualification/ui/traverse/browser.json'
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
    release = previous.parent / (stamp + '-traverse-lab')
    shutil.copytree(previous, release)
    target = release / 'lab/traverse'
    if target.exists():
        shutil.rmtree(target)  # Only this prototype's own previously published directory.
    target.mkdir(parents=True)
    for name in ['index.html', 'styles.css', 'traverse.css', 'app.js', 'studio.js', 'glyphs.js', 'access.js', 'journal.js', 'chassis.css']:
        shutil.copyfile(source / name, target / name)
    shutil.copytree(source / 'assets', target / 'assets')
    for name in ['ensemble', 'pilotage', 'details', 'connexions', 'acces', 'erreurs']:
        shutil.copyfile(workspace / ('qualification/ui/traverse/' + name + '.png'), target / (name + '.png'))
    # Preserve the actual product, including release metadata, without rebuilding it.
    count = 0
    for path in previous.rglob('*'):
        if not path.is_file() or path.relative_to(previous).as_posix().startswith('lab/traverse/'):
            continue
        assert digest(path) == digest(release / path.relative_to(previous))
        count += 1
    metadata = {'prototype': True, 'at': stamp, 'url': 'https://dev.natio.re/lab/traverse/',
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
