#!/usr/bin/env python3
"""Public French speech -> deployed browser capture -> real local ASR. No LLM."""
import json
import base64
import io
import wave
import os
from pathlib import Path
import pwd
import subprocess
import tempfile

if os.geteuid() != 0:
    raise SystemExit("Operator root execution required")
root = Path(__file__).resolve().parents[1]
runtime = Path("/opt/nora/web-current")
owner = pwd.getpwnam("nora")
issuer = (root / "scripts/issue-ui-qa-session.mjs").read_bytes()
args = ["runuser", "-u", "nora-web", "--", "env", "NORA_OPERATOR_QA=read-only",
        "NORA_QA_AUTH_MODULE=" + (runtime / "dist/server/interfaces/http/browser-auth.js").as_uri(),
        "/usr/local/bin/node", "--input-type=module"]
result = subprocess.run(args, input=issuer, cwd=runtime, capture_output=True, check=True)
credentials = json.loads(result.stdout)
try:
    with tempfile.TemporaryDirectory(prefix="nora-live-microphone-") as folder:
        os.chown(folder, owner.pw_uid, owner.pw_gid)
        audio = Path(folder) / "microphone.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(root / "tests/fixtures/voice/minds14-fr-2.wav"),
                        "-af", "apad", "-t", "30", "-ar", "48000", "-ac", "1", str(audio)], check=True)
        os.chown(audio, owner.pw_uid, owner.pw_gid)
        # Existing session only; context is new and its draft is never sent.
        proof = json.loads((root / "qualification/ui/continuity/live.json").read_text())
        payload = dict(credentials, audio=str(audio), sessionId=proof["sessionId"])
        child = subprocess.run(["runuser", "-u", "nora", "--", "env",
             "PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright", "node", "tests/e2e/microphone-live.mjs", "--live-read-only"],
             input=json.dumps(payload), text=True, cwd=root)
        code = child.returncode
        if code == 0:
            buffer = io.BytesIO()
            with wave.open(buffer, "wb") as wav:
                wav.setnchannels(1)
                wav.setsampwidth(2)
                wav.setframerate(16000)
                wav.writeframes(bytes(16000 * 2 * 3))
            check = """let raw='';for await(const c of process.stdin)raw+=c;const input=JSON.parse(raw);raw='';
const response=await fetch('https://dev.natio.re/ui/voice/transcribe',{method:'POST',headers:{Cookie:'__Host-nora-session='+input.token,Origin:'https://dev.natio.re','Content-Type':'application/json'},body:JSON.stringify({audio:input.audio,mime:'audio/wav'}),signal:AbortSignal.timeout(20000)});
const body=await response.json();if(response.ok||body.error?.code!=='VOICE_NO_SPEECH')throw Error('SILENCE_NOT_REJECTED');console.log('Silence rejected');"""
            subprocess.run(["runuser", "-u", "nora-web", "--", "node", "--input-type=module", "-e", check],
                           input=json.dumps(dict(credentials, audio=base64.b64encode(buffer.getvalue()).decode("ascii"))),
                           text=True, cwd=runtime, check=True)
            proof_path = root / "qualification/voice/microphone-live.json"
            proof = json.loads(proof_path.read_text())
            proof["checks"]["silenceRejectedWithoutHallucination"] = True
            proof_path.write_text(json.dumps(proof, indent=2) + "\n")
finally:
    revoke = """import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';
let raw='';for await(const c of process.stdin)raw+=c;const {token}=JSON.parse(raw);raw='';
const auth=new BrowserAuth('/var/lib/nora/web');await auth.init();await auth.logout(token);
if(await auth.valid(token))throw Error('QA_SESSION_NOT_REVOKED');console.log('QA session revoked');"""
    subprocess.run(["runuser", "-u", "nora-web", "--", "node", "--input-type=module", "-e", revoke],
                   input=json.dumps(credentials), text=True, cwd=runtime, check=True)
    if locals().get("code") == 0:
        path = root / "qualification/voice/microphone-live.json"
        report = json.loads(path.read_text())
        report["qaSessionRevoked"] = True
        path.write_text(json.dumps(report, indent=2) + "\n")
raise SystemExit(code)
