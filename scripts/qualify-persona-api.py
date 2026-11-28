#!/usr/bin/env python3
"""Operator-only persona write/read in a disposable local conversation, without LLM."""
from pathlib import Path
import http.client
import json
import os
import subprocess
import uuid

if os.geteuid() != 0:
    raise SystemExit("Root operator required")
identity = str(uuid.uuid4())
title = "Qualification temporaire personnalité " + identity
# This credential never leaves the operator process or appears in a report.
token = Path("/etc/nora/web-api-token").read_text().strip()

def call(method, route, body=None):
    connection = http.client.HTTPConnection("127.0.0.1", 8787, timeout=15)
    try:
        connection.request(method, route, body=None if body is None else json.dumps(body), headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
        response = connection.getresponse()
        value = json.loads(response.read())
        if response.status != 200:
            raise RuntimeError("Private API qualification failed: " + str(response.status))
        return value
    finally:
        connection.close()

report = {"passed": False, "deployed": True, "modelCalls": 0, "temporaryConversationRemoved": False, "checks": {}}
created = False
try:
    call("PUT", "/v1/sessions/" + identity, {"workspace": "demo"})
    created = True
    call("PATCH", "/v1/sessions/" + identity, {"title": title})
    before = call("GET", "/v1/personas?sessionId=" + identity)
    layer = next(value for value in before["layers"] if value["scope"] == "conversation")
    document = {"mode": "custom", "name": title, "instructions": "Vérifier les résultats observés.", "preferences": {"tone": "direct"}}
    call("POST", "/v1/personas", {"sessionId": identity, "scope": "conversation", "expectedRevision": layer["revision"], "document": document})
    after = call("GET", "/v1/personas?sessionId=" + identity)
    if after["effective"]["name"] != title:
        raise RuntimeError("Effective personality mismatch")
    profile = Path("/var/lib/nora/personas/conversations") / (identity + ".md")
    if not profile.is_file() or profile.is_symlink() or profile.stat().st_mode & 0o077:
        raise RuntimeError("Unsafe persona file")
    if subprocess.run(["runuser", "-u", "nora-engine", "--", "test", "-r", str(profile)], check=False).returncode == 0:
        raise RuntimeError("Engine must not read private persona files directly")
    report["checks"] = {"apiCanWritePrivateMarkdown": True, "effectiveReadAfterWrite": True, "conversationScopeOnly": True, "engineCannotReadSourceFiles": True, "noGeneration": True}
    report["passed"] = True
finally:
    profile = Path("/var/lib/nora/personas/conversations") / (identity + ".md")
    if profile.is_file() and not profile.is_symlink() and identity in profile.read_text():
        profile.unlink()
    if created:
        sql = "DELETE FROM nora_runtime.sessions s WHERE id='" + identity + "'::uuid AND workspace='demo' AND title IN ('Nouvelle conversation','" + title + "') AND NOT EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.session_id=s.id) RETURNING id"
        deleted = subprocess.run(["docker", "exec", "nora-native-postgres-1", "psql", "-U", "nora_owner", "-d", "nora", "-Atc", sql], check=True, capture_output=True, text=True)
        report["temporaryConversationRemoved"] = identity in deleted.stdout
    output = Path(__file__).resolve().parents[1] / "qualification/native/personas-live.json"
    output.write_text(json.dumps(report, indent=2) + "\n")
    subprocess.run(["chown", "nora:nora", str(output)], check=True)
print(json.dumps(report))
