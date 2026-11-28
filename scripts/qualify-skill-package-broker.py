#!/usr/bin/env python3
"""Qualify a disposable project skill through the deployed private broker."""
from pathlib import Path
import base64
import http.client
import json
import os
import shutil
import socket
import subprocess
import uuid

if os.geteuid() != 0:
    raise SystemExit("Root operator required")

def call(method, route, body=None):
    connection = http.client.HTTPConnection("localhost", timeout=25)
    connection.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    connection.sock.settimeout(25)
    connection.sock.connect("/run/nora-engine-setup/control.sock")
    try:
        connection.request(method, route, body=None if body is None else json.dumps(body), headers={"Content-Type": "application/json"})
        response = connection.getresponse()
        value = json.loads(response.read())
        if response.status != 200:
            raise RuntimeError("Private broker qualification failed: " + str(response.status) + " " + str(value.get("error", {}).get("code")))
        return value
    finally:
        connection.close()

identity = {"id": str(uuid.uuid4()), "accountId": str(uuid.uuid4())}
operation = str(uuid.uuid4())
root = Path("/srv/nora/projects")
folder = None
receipt = None
report = {"passed": False, "deployed": True, "modelCalls": 0, "temporaryWorkspaceRemoved": False, "checks": {}}
try:
    workspace = call("POST", "/workspaces/project", {**identity, "name": "Disposable skill qualification", "objective": "Verify native discovery only"})["workspace"]
    if not workspace.startswith("p-") or len(workspace) != 66 or any(c not in "0123456789abcdef" for c in workspace[2:]):
        raise RuntimeError("Unexpected workspace identifier")
    folder = root / workspace
    markdown = "---\nname: operator-skill-qualification\ndescription: Verify a disposable project skill.\n---\n\nInspect local evidence only.\n"
    request = {"workspace": workspace, "scope": "project", "files": [{"path": "SKILL.md", "base64": base64.b64encode(markdown.encode()).decode()}]}
    preview = call("POST", "/skills/packages/preview", request)
    install = {**request, "operationId": operation, "digest": preview["digest"]}
    first = call("POST", "/skills/packages/install", install)
    second = call("POST", "/skills/packages/install", install)
    if first != second or not first.get("installed"):
        raise RuntimeError("Installation is not idempotent")
    skill = folder / ".agents/skills/operator-skill-qualification/SKILL.md"
    if skill.read_text() != markdown:
        raise RuntimeError("Skill contents changed")
    subprocess.run(["runuser", "-u", "nora-engine", "--", "test", "-r", str(skill)], check=True)
    if subprocess.run(["runuser", "-u", "nora-engine", "--", "test", "-w", str(skill)], check=False).returncode == 0:
        raise RuntimeError("Engine unexpectedly allowed to write skill")
    catalog = call("GET", "/skills?workspace=" + workspace)
    if not any(item["name"] == preview["name"] for item in catalog["items"]):
        raise RuntimeError("Native discovery failed")
    receipt = Path("/etc/nora/engine/skill-installations") / (operation + ".json")
    report["checks"] = {"realPrivateInstall": True, "nativeDiscovery": True, "bytePreservation": True, "sameOperationReplay": True, "engineReadWithoutWrite": True}
    report["passed"] = True
finally:
    if folder and folder.parent == root and not folder.is_symlink():
        marker = json.loads((folder / ".nora-project.json").read_text())
        if all(marker[key] == identity[key] for key in identity):
            shutil.rmtree(folder)
            report["temporaryWorkspaceRemoved"] = True
    if receipt and receipt.is_file() and not receipt.is_symlink():
        saved = json.loads(receipt.read_text())
        if saved.get("workspace") == folder.name and saved.get("name") == "operator-skill-qualification":
            receipt.unlink()
    output = Path(__file__).resolve().parents[1] / "qualification/native/skill-packages-live.json"
    output.write_text(json.dumps(report, indent=2) + "\n")
    subprocess.run(["chown", "nora:nora", str(output)], check=True)
print(json.dumps(report))
