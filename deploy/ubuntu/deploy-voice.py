#!/usr/bin/env python3
"""Enable isolated local dictation using already installed, reviewed Whisper assets."""
from pathlib import Path
import os,pwd,subprocess,json,hashlib

def main():
 if os.geteuid()!=0:raise SystemExit("Root required")
 assets=Path("/opt/nora/voice")
 files=[assets/"bin/whisper-cli",assets/"models/ggml-small-q5_1.bin",Path("/usr/bin/ffmpeg"),Path("/opt/nora/web-current/dist/server/app/voice.js")]
 if not all(f.is_file() for f in files):raise SystemExit("Install voice assets and deploy the gateway first")
 for file in files[:2]:
  info=file.stat()
  if info.st_uid!=0 or info.st_mode&0o022:raise SystemExit("Root-owned non-writable voice assets required")
 try:pwd.getpwnam("nora-voice")
 except KeyError:subprocess.run(["useradd","--system","--no-create-home","--shell","/usr/sbin/nologin","nora-voice"],check=True)
 Path("/etc/systemd/system/nora-voice.service").write_text("""[Unit]
Description=Nora local voice transcription
After=network.target
[Service]
Type=simple
User=nora-voice
Group=nora-web
WorkingDirectory=/opt/nora/web-current
ExecStart=/usr/local/bin/node /opt/nora/web-current/dist/server/app/voice.js
RuntimeDirectory=nora-voice
RuntimeDirectoryMode=0750
UMask=0077
Restart=on-failure
RestartSec=3
TimeoutStopSec=15
KillMode=control-group
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateNetwork=true
ProtectProc=invisible
InaccessiblePaths=-/etc/nora -/var/lib/nora -/srv/nora/projects
RestrictAddressFamilies=AF_UNIX
CapabilityBoundingSet=
MemoryMax=640M
MemorySwapMax=512M
CPUQuota=80%
TasksMax=32
[Install]
WantedBy=multi-user.target
""")
 for args in [["systemctl","daemon-reload"],["systemctl","enable","--now","nora-voice"],["systemctl","restart","nora-voice"]]:subprocess.run(args,check=True,stdout=subprocess.DEVNULL)
 print(json.dumps({"service":"nora-voice","modelSha256":hashlib.sha256(files[1].read_bytes()).hexdigest(),"maxSeconds":30,"concurrency":1}))
if __name__=="__main__":main()
