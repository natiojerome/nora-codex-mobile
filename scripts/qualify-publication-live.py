#!/usr/bin/env python3
"""Operator QA: one empty live fil + real MCP with a disposable local database."""
import json
import os
from pathlib import Path
import pwd
import re
import secrets
import subprocess
import time
import uuid

if os.geteuid() != 0:
    raise SystemExit("Operator root execution required")
root = Path(__file__).resolve().parents[1]
folder = root / "qualification/shared-publication"
folder.mkdir(parents=True, exist_ok=True)
owner = pwd.getpwnam("nora")
fixture = {"id": str(uuid.uuid4())}
fixture["title"] = "QA publication Nora " + fixture["id"]
identity = fixture["id"]
title_sql = fixture["title"].replace("'", "''")
container = "nora-publication-live-test-" + uuid.uuid4().hex[:12]
started = False
tokens = []
report = {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "passed": False,
          "modelCalls": 0, "existingUserDataModified": False, "fixture": fixture, "phase": "prepare"}
node_source = (root / "scripts/qualify-publication-live.mjs").read_text().replace(
    '"../dist/', '"/opt/nora/engine-current/dist/')

def node(code, payload=None):
    result = subprocess.run([
        "runuser", "-u", "nora-web", "--", "node", "--input-type=module", "-e", code
    ], input=json.dumps(payload or {}), text=True, capture_output=True, cwd="/opt/nora/web-current")
    value = json.loads(result.stdout) if result.stdout.strip() else {}
    return result.returncode, value

def save(name, value):
    path = folder / name
    path.write_text(json.dumps(value, indent=2) + "\n")
    os.chown(path, owner.pw_uid, owner.pw_gid)

def sql(query):
    return subprocess.run([
        "docker", "exec", "nora-native-postgres-1", "psql", "-U", "nora_owner", "-d", "nora",
        "-v", "ON_ERROR_STOP=1", "-Atc", query
    ], check=True, capture_output=True, text=True).stdout.strip()

def snapshot():
    raw = sql("SELECT json_build_object('title',s.title,'workspace',s.workspace,'missions',(SELECT count(*) FROM nora_runtime.missions WHERE session_id=s.id),'enabled',b.enabled,'remoteId',b.remote_id,'leaseLive',coalesce(b.lease_until>now(),false),'createArgs',(SELECT args FROM nora_runtime.shared_outbox WHERE session_id=s.id AND method='conversations_create' LIMIT 1)) FROM nora_runtime.sessions s LEFT JOIN nora_runtime.shared_conversations b ON b.session_id=s.id WHERE s.id='" + identity + "'::uuid")
    return json.loads(raw) if raw else None

def browser(phase, expected=0):
    issuer = '''import {DeviceAccount} from '/opt/nora/web-current/dist/server/modules/accounts/device-account.js';import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';const a=new DeviceAccount('/var/lib/nora/web/account');await a.init();if(!a.credential('conversations'))throw Error('Conversations grant required');const auth=new BrowserAuth('/var/lib/nora/web',15*60000);await auth.init();console.log(JSON.stringify({token:await auth.issue(a.state().account.id)}));'''
    code, issued = node(issuer)
    if code or not re.fullmatch(r"[a-f0-9]{64}", issued.get("token", "")):
        raise RuntimeError("QA issuer failed")
    tokens.append(issued["token"])
    child = subprocess.run([
        "runuser", "-u", "nora", "--", "env", "PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright",
        "node", "tests/e2e/shared-publication-live.mjs"
    ], input=json.dumps({**issued, "fixture": fixture, "phase": phase, "expectedMessages": expected}),
        text=True, capture_output=True, cwd=root)
    path = root / ("qualification/ui/shared-publication/live-" + phase + ".json")
    value = json.loads(path.read_text()) if path.exists() else {}
    report["browser" + phase.title()] = value
    if child.returncode or not value.get("passed"):
        match = re.search(r"shared-publication-live\.mjs:(\d+)", child.stderr)
        report["failureLine"] = int(match.group(1)) if match else 0
        raise RuntimeError("Synthetic browser phase failed")
    return value

try:
    prepared = browser("prepare")
    current = snapshot()
    assert current and current["title"] == fixture["title"] and current["workspace"] == "demo" and current["missions"] == 0
    assert current["enabled"] is False and not current["leaseLive"] and current["createArgs"]["title"] == fixture["title"]
    fixture["remoteId"] = current["remoteId"]
    assert fixture["remoteId"] == prepared["fixture"]["remoteId"]
    report["phase"] = "isolated-database"
    image = "postgres:18.4-bookworm"
    subprocess.run(["docker", "image", "inspect", image], check=True, capture_output=True)
    password = secrets.token_hex(24)
    subprocess.run([
        "docker", "run", "-d", "--name", container, "--cpus", "1", "--memory", "384m", "--memory-swap", "384m",
        "--tmpfs", "/var/lib/postgresql:rw,nosuid,nodev,size=256m", "-e", "POSTGRES_PASSWORD", "-e", "POSTGRES_DB=nora_test",
        "-p", "127.0.0.1::5432", image, "-c", "shared_buffers=32MB", "-c", "max_connections=20"
    ], env={**os.environ, "POSTGRES_PASSWORD": password}, check=True, capture_output=True)
    started = True
    for _ in range(80):
        ready = subprocess.run(["docker", "exec", container, "pg_isready", "-U", "postgres", "-d", "nora_test"], capture_output=True)
        if ready.returncode == 0:
            break
        time.sleep(.25)
    else:
        raise RuntimeError("Temporary database not ready")
    ports = json.loads(subprocess.run(["docker", "inspect", "--format", "{{json .NetworkSettings.Ports}}", container], check=True, capture_output=True, text=True).stdout)
    port = int(ports["5432/tcp"][0]["HostPort"])
    report["phase"] = "real-protocol"
    code, protocol = node(node_source, {"fixture": fixture, "createArgs": current["createArgs"], "databaseUrl": f"postgresql://postgres:{password}@127.0.0.1:{port}/nora_test"})
    password = ""
    report["protocol"] = protocol
    save("protocol-live.json", protocol)
    if code or not protocol.get("passed") or not protocol.get("remoteFixtureArchived"):
        raise RuntimeError("Live protocol checks failed")
    subprocess.run(["docker", "rm", "-f", container], check=True, capture_output=True)
    started = False
    report["temporaryDatabaseRemoved"] = True
    report["phase"] = "verify-shared-ui"
    browser("verify", protocol["expectedMessages"])
    report["passed"] = True
    report["phase"] = "complete"
except Exception:
    report["failurePhase"] = report["phase"]
finally:
    if started:
        removed = subprocess.run(["docker", "rm", "-f", container], capture_output=True)
        report["temporaryDatabaseRemoved"] = removed.returncode == 0
    try:
        current = snapshot()
        if current:
            assert current["title"] == fixture["title"] and current["workspace"] == "demo" and current["missions"] == 0
            sql("UPDATE nora_runtime.shared_conversations SET enabled=false WHERE session_id='" + identity + "'::uuid")
            for _ in range(46):
                current = snapshot()
                if not current["leaseLive"]:
                    break
                time.sleep(2)
            assert not current["leaseLive"]
            if current["createArgs"]:
                fixture["remoteId"] = current["remoteId"]
                code, cleanup = node(node_source, {"fixture": fixture, "createArgs": current["createArgs"], "cleanupOnly": True})
                report["remoteFixtureArchived"] = code == 0 and cleanup.get("remoteFixtureArchived") is True
                assert report["remoteFixtureArchived"]
            sql("BEGIN; DO $$ BEGIN PERFORM id FROM nora_runtime.sessions WHERE id='" + identity + "'::uuid AND workspace='demo' AND title='" + title_sql + "' AND NOT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id='" + identity + "'::uuid) FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'QA fixture changed'; END IF; PERFORM session_id FROM nora_runtime.shared_conversations WHERE session_id='" + identity + "'::uuid FOR UPDATE; IF EXISTS(SELECT 1 FROM nora_runtime.shared_conversations WHERE session_id='" + identity + "'::uuid AND (enabled OR lease_until>now())) THEN RAISE EXCEPTION 'QA publication still active'; END IF; DELETE FROM nora_runtime.shared_outbox WHERE session_id='" + identity + "'::uuid; DELETE FROM nora_runtime.shared_conversations WHERE session_id='" + identity + "'::uuid; DELETE FROM nora_runtime.sessions WHERE id='" + identity + "'::uuid; END $$; COMMIT;")
        report["localFixtureRemoved"] = snapshot() is None
    except Exception:
        report["localFixtureRemoved"] = False
        report["passed"] = False
    revoke = '''import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';let raw='';for await(const c of process.stdin)raw+=c;const {token}=JSON.parse(raw);const auth=new BrowserAuth('/var/lib/nora/web');await auth.init();await auth.logout(token);console.log(JSON.stringify({revoked:!(await auth.valid(token))}));'''
    revoked = True
    for token in tokens:
        code, value = node(revoke, {"token": token})
        revoked = revoked and code == 0 and value.get("revoked") is True
    report["qaSessionsRevoked"] = revoked
    if not revoked:
        report["passed"] = False
    save("live.json", report)
    print(json.dumps(report))
raise SystemExit(0 if report["passed"] else 1)
