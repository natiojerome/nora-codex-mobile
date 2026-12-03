#!/usr/bin/env python3
"""Operator-only, short-lived UI read-only verification without exposing the QA token."""
import os
import sys
from pathlib import Path
import subprocess

if os.geteuid() != 0:
    raise SystemExit("Operator root execution required")
workspace = Path(__file__).resolve().parents[1]
runtime = Path("/opt/nora/web-current")
source = (workspace / "scripts/issue-ui-qa-session.mjs").read_bytes()
issuer = subprocess.Popen([
    "runuser", "-u", "nora-web", "--", "env", "NORA_OPERATOR_QA=read-only",
    "NORA_QA_AUTH_MODULE=" + (runtime / "dist/server/interfaces/http/browser-auth.js").as_uri(),
    "/usr/local/bin/node", "--input-type=module"
], stdin=subprocess.PIPE, stdout=subprocess.PIPE, cwd=runtime)
try:
    issuer.stdin.write(source)
    issuer.stdin.close()
    verifier = subprocess.Popen([
        "runuser", "-u", "nora", "--", "env",
        "PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright",
        "node", ("tests/e2e/team-catalog.mjs" if "--team-catalog" in sys.argv else "tests/e2e/onboarding-identity.mjs" if "--onboarding-identity" in sys.argv else "tests/e2e/capabilities-live.mjs" if "--capabilities" in sys.argv else "tests/e2e/conversation-recovery-live.mjs" if "--conversation-recovery" in sys.argv else "tests/e2e/controls-live.mjs" if "--controls" in sys.argv or "--select-scroll" in sys.argv else "tests/e2e/onde-live.mjs"), "--read-only",
        *(["--https"] if "--onboarding-identity" in sys.argv or "--team-catalog" in sys.argv else []),
        *(["--audit-all"] if "--audit-all" in sys.argv else []),
        *(["--select-scroll"] if "--select-scroll" in sys.argv else [])
    ], stdin=issuer.stdout, cwd=workspace)
    issuer.stdout.close()
    result = verifier.wait()
    issued = issuer.wait()
    raise SystemExit(result or issued)
finally:
    if issuer.poll() is None:
        issuer.terminate()
        issuer.wait()
