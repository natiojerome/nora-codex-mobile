#!/usr/bin/env python3
"""Real HTTPS transcription of the existing synthetic QA WAV, without any LLM."""
import base64
import hashlib
import json
import os
from pathlib import Path
import pwd
import subprocess

if os.geteuid() != 0:
    raise SystemExit("Operator root execution required")
root = Path(__file__).resolve().parents[1]
fixture = root / "tests/fixtures/voice/nora-fr.wav"
audio = fixture.read_bytes()
if (not audio.startswith(b"RIFF") or len(audio) > 500000
        or hashlib.sha256(audio).hexdigest() != "5b3551ade1d7a1f55c74c4df4a43fba8326e982e4a67156176200b9f968e858c"):
    raise SystemExit("Bounded synthetic WAV required")
source = '''
import {DeviceAccount} from '/opt/nora/web-current/dist/server/modules/accounts/device-account.js';
import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';
let raw='';for await(const part of process.stdin)raw+=part;const input=JSON.parse(raw);raw='';
const account=new DeviceAccount('/var/lib/nora/web/account');await account.init();
const auth=new BrowserAuth('/var/lib/nora/web',5*60000);await auth.init();const token=await auth.issue(account.state().account.id);
const report={at:new Date().toISOString(),passed:false,syntheticAudio:true,llmCalls:0,checks:{}};
const headers={Cookie:'__Host-nora-session='+token,Origin:'https://dev.natio.re','Content-Type':'application/json'};
try{
 const status=await fetch('https://dev.natio.re/ui/voice/status',{headers,signal:AbortSignal.timeout(15000)});if(!status.ok)throw Error('STATUS_FAILED');
 const info=await status.json();report.available=info.available;report.engine=info.engine;if(!info.available)throw Error('VOICE_UNAVAILABLE');
 report.transcripts=[];
 for(const sample of input.samples){
  const response=await fetch('https://dev.natio.re/ui/voice/transcribe',{method:'POST',headers,body:JSON.stringify(sample),signal:AbortSignal.timeout(115000)});
  if(!response.ok)throw Error('TRANSCRIBE_HTTP_'+response.status);
  const result=await response.json();report.transcripts.push({mime:sample.mime,text:result.text});
  if(typeof result.text!=='string'||! /nora/i.test(result.text)||!/mission/i.test(result.text)||!/code/i.test(result.text))throw Error('TRANSCRIPT_CHECK_FAILED');
 }
 report.checks={authenticatedHttps:true,realWhisperTranscription:true,knownSyntheticWordsPreserved:true,wavAndMobileWebmDecoded:true};report.passed=true;
}catch(e){report.failureCode=/^[A-Z0-9_]+$/.test(e.message)?e.message:'CHECK_FAILED';}
finally{await auth.logout(token);report.qaSessionRevoked=!(await auth.valid(token));console.log(JSON.stringify(report));}
'''
webm = subprocess.run([
    "ffmpeg", "-nostdin", "-v", "error", "-i", str(fixture), "-ar", "48000", "-ac", "1",
    "-c:a", "libopus", "-b:a", "24k", "-f", "webm", "pipe:1"
], capture_output=True, check=True).stdout
result = subprocess.run([
    "runuser", "-u", "nora-web", "--", "node", "--input-type=module", "-e", source
], input=json.dumps({"samples": [
    {"audio": base64.b64encode(audio).decode("ascii"), "mime": "audio/wav"},
    {"audio": base64.b64encode(webm).decode("ascii"), "mime": "audio/webm"}
]}), text=True,
    capture_output=True, cwd="/opt/nora/web-current")
if result.returncode:
    raise SystemExit("Synthetic voice qualification failed")
report = json.loads(result.stdout)
report["fixtureSha256"] = hashlib.sha256(audio).hexdigest()
folder = root / "qualification/shared-publication"
path = folder / "voice-live.json"
path.write_text(json.dumps(report, indent=2) + "\n")
owner = pwd.getpwnam("nora")
os.chown(path, owner.pw_uid, owner.pw_gid)
print(json.dumps(report))
raise SystemExit(0 if report["passed"] and report["qaSessionRevoked"] else 1)
