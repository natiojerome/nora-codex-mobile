#!/usr/bin/env python3
"""Real product microphone -> Codex AVAS with existing ChatGPT auth; no mission."""
import argparse
import re
import json
import os
from pathlib import Path
import pwd
import subprocess
import tempfile
parser=argparse.ArgumentParser()
parser.add_argument("--label",default="native")
args=parser.parse_args()
if not re.fullmatch(r"[a-z0-9-]{1,40}",args.label):raise SystemExit("Invalid report label")
if os.geteuid() != 0:
    raise SystemExit("Operator execution required")
root=Path(__file__).resolve().parents[1]
runtime=Path("/opt/nora/web-current")
owner=pwd.getpwnam("nora")
issuer=(root/"scripts/issue-ui-qa-session.mjs").read_bytes()
issued=subprocess.run(["runuser","-u","nora-web","--","env","NORA_OPERATOR_QA=read-only","NORA_QA_AUTH_MODULE="+(runtime/"dist/server/interfaces/http/browser-auth.js").as_uri(),"node","--input-type=module"],input=issuer,cwd=runtime,capture_output=True,check=True)
credentials=json.loads(issued.stdout)
qualified=[]
try:
    with tempfile.TemporaryDirectory(prefix="nora-native-microphone-") as folder:
        os.chown(folder,owner.pw_uid,owner.pw_gid)
        session=json.loads((root/"qualification/ui/continuity/live.json").read_text())["sessionId"]
        for silence in [False,True]:
            audio=Path(folder)/("silence.wav" if silence else "human.wav")
            source=["-f","lavfi","-i","anullsrc=r=48000:cl=mono"] if silence else ["-i",str(root/"tests/fixtures/voice/minds14-fr-2.wav"),"-af","apad"]
            subprocess.run(["ffmpeg","-v","error",*source,"-t","30","-ar","48000","-ac","1",str(audio)],check=True)
            os.chown(audio,owner.pw_uid,owner.pw_gid)
            child=subprocess.run(["runuser","-u","nora","--","env","PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright","node","tests/e2e/microphone-live.mjs","--live-read-only"],input=json.dumps(dict(credentials,audio=str(audio),sessionId=session,silence=silence,label=args.label)),text=True,cwd=root)
            if child.returncode:raise SystemExit(child.returncode)
            qualified.append(root/"qualification/voice"/(args.label+("-silence-live.json" if silence else "-microphone-live.json")))
finally:
    revoke="""import{BrowserAuth}from'/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';let raw='';for await(const c of process.stdin)raw+=c;const{token}=JSON.parse(raw);raw='';const a=new BrowserAuth('/var/lib/nora/web');await a.init();await a.logout(token);if(await a.valid(token))throw Error('QA_SESSION_NOT_REVOKED');console.log('QA session revoked');"""
    subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module","-e",revoke],input=json.dumps(credentials),text=True,cwd=runtime,check=True)

for path in qualified:
    report=json.loads(path.read_text());report["qaSessionRevoked"]=True;path.write_text(json.dumps(report,indent=2)+"\n")
