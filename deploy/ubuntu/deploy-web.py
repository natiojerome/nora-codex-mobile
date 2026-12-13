#!/usr/bin/env python3
"""Atomically deploy built static assets, preserving services, sessions and previous releases."""
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import os
import shutil
import uuid



def validate_product_build(source):
    """Reject stale mockup bundles and mismatched product manifests."""
    catalogue = json.loads((source / "assets/catalog.json").read_text())
    coverage = json.loads((source / "assets/coverage.json").read_text())
    if not isinstance(catalogue, list) or not catalogue:
        raise ValueError("Empty product manifest")
    identifiers = [entry.get("id") for entry in catalogue]
    if (any(not isinstance(value, str) for value in identifiers)
            or len(set(identifiers)) != len(identifiers)
            or any(set(entry) != {"id", "title", "domain", "format"}
                   for entry in catalogue)):
        raise ValueError("Invalid product routes")
    views = coverage.get("views", [])
    if (coverage.get("screens") != len(catalogue)
            or [view.get("id") for view in views] != identifiers
            or any(view.get("mode") != "product" for view in views)
            or (source / "assets/preview.js").exists()):
        raise ValueError("Stale or inconsistent product build")
    return catalogue


def main():
    if os.geteuid() != 0:
        raise SystemExit("Run as root after building as the source owner")
    workspace = Path(__file__).resolve().parents[2]
    source = workspace / "apps/web/dist"
    for name in ["index.html", "styles.css", "layout.css", "aurore.css", "onde.css", "desktop.css", "controls.css", "assets/remote-mcp.js", "assets/attachments.js", "assets/chat-content.js", "assets/chat-clipboard.js", "assets/chat-media.js", "assets/workspace-file-controls.js", "assets/file-explorer-view.js", "assets/pdf-reader.js", "assets/pdf-compat.js", "assets/vendor/pdfjs/pdf.mjs", "assets/vendor/pdfjs/pdf.worker.mjs", "assets/vendor/pdfjs/LICENSE", "assets/chat-forms.js", "assets/chat-form-schema.js", "assets/vendor/marked.js", "assets/vendor/purify.js","assets/assistant.js","assets/assistant-settings.js","assets/setup-flow.js","assets/team-profile.js","assets/navigation-groups.js","assets/team-editor.js","assets/primary-agent.js","assets/agent-profile-view.js","assets/portraits/nora-prisme-f.webp","assets/portraits/nora-prisme-m.webp","assets/portraits/nora-sillage-f.webp","assets/portraits/nora-sillage-m.webp","assets/portraits/atlas.webp","assets/portraits/alma.webp","assets/portraits/zoe.webp","assets/portraits/adam.webp","assets/portraits/equipe-source.webp","assets/portraits/equipe-validee.webp","assets/portraits/nora-six.webp", "assets/mcp-oauth-callback.js", "assets/tools.js", "assets/capability-navigation.js", "assets/select-sheet.js", "assets/conversation-recovery.js", "assets/avatars.png", "assets/main.js", "assets/catalog.json", "assets/design.css", "assets/design-kit.js", "assets/drone.png", "assets/logo.png", "assets/icons.js", "assets/identity.js", "assets/coverage.json"]:
        if not (source / name).is_file():
            raise SystemExit("Build the web workspace first")
    if source.is_symlink() or any(p.is_symlink() for p in source.rglob("*")):
        raise SystemExit("Static build must not contain symlinks")
    try:
        catalogue = validate_product_build(source)
    except (ValueError, KeyError, TypeError) as error:
        raise SystemExit(str(error))
    link = Path("/var/www/neo-nora")  # Preserve the existing Caddy root.
    if not link.is_symlink():
        raise SystemExit("Existing static root is required; run the native installer first")
    previous = str(link.resolve())
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f")
    release = Path("/var/www/nora-ui-releases") / stamp
    release.parent.mkdir(exist_ok=True, mode=0o755)
    shutil.copytree(source, release, ignore=shutil.ignore_patterns("*.map", "*.d.ts"))
    metadata = {"at": stamp, "screens": len(catalogue), "styleSha256": hashlib.sha256((release / "styles.css").read_bytes()).hexdigest(), "catalogSha256": hashlib.sha256((release / "assets/catalog.json").read_bytes()).hexdigest(), "mainSha256": hashlib.sha256((release / "assets/main.js").read_bytes()).hexdigest()}
    metadata["assetsSha256"] = {str(p.relative_to(release)): hashlib.sha256(p.read_bytes()).hexdigest() for p in release.rglob("*") if p.is_file() and p != release / "release.json"}
    (release / "release.json").write_text(json.dumps(metadata) + "\n")
    # Preserve isolated design labs outside the product bundle and product hashes.
    previous_labs = Path(previous) / "lab"
    if previous_labs.is_dir():
        shutil.copytree(previous_labs, release / "lab")
    for p in [release, *release.rglob("*")]:
        p.chmod(0o755 if p.is_dir() else 0o644)
    versions = link.parent / "nora-ui-versions"
    versions.mkdir(mode=0o755, exist_ok=True)
    for static_root in (Path(previous), release):
        manifest = static_root / "build.json"
        if not manifest.is_file():
            continue
        version = json.loads(manifest.read_text())["version"]
        if len(version)!=20 or any(c not in "0123456789abcdef" for c in version):
            raise ValueError("Invalid UI version")
        target = versions / version
        if not target.exists():
            target.symlink_to(static_root, target_is_directory=True)
    staged = link.with_name(".nora-ui-" + uuid.uuid4().hex)
    staged.symlink_to(release, target_is_directory=True)
    os.replace(staged, link)
    log = release.parent / "deployments.jsonl"
    fd = os.open(log, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
    with os.fdopen(fd, "a") as stream:
        stream.write(json.dumps({**metadata, "release": str(release), "previous": previous}) + "\n")
    print(json.dumps({"deployed": str(release), "previous": previous, **metadata}))


if __name__ == "__main__":
    main()
