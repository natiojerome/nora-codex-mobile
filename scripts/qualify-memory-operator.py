#!/usr/bin/env python3
"""Qualify the deployed Memory adapter as its service owner, without logging keys."""
import json
import os
from pathlib import Path
import pwd
import subprocess

if os.geteuid() != 0:
    raise SystemExit("Operator root execution required")
workspace = Path(__file__).resolve().parents[1]
runtime = Path("/opt/nora/web-current")
source = (workspace / "scripts/qualify-memory.mjs").read_text().replace(
    '"../dist/', '"' + str(runtime / "dist") + '/')
result = subprocess.run([
    "runuser", "-u", "nora-web", "--", "node", "--input-type=module", "-",
    "--write-synthetic"
], input=source, text=True, capture_output=True, cwd=runtime)
if result.returncode:
    raise SystemExit("Memory qualification failed; inspect synthetic qualification before retrying")
report = json.loads(result.stdout)
if report.get("passed") is not True:
    raise SystemExit("Memory qualification not confirmed")
folder = workspace / "qualification/memory"
folder.mkdir(exist_ok=True, parents=True)
owner = pwd.getpwnam("nora")
os.chown(folder, owner.pw_uid, owner.pw_gid)
file = folder / "mcp.json"
file.write_text(json.dumps(report, indent=2) + "\n")
os.chown(file, owner.pw_uid, owner.pw_gid)
print(json.dumps(report))
