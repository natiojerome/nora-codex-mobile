#!/usr/bin/env python3
"""Read-only deployed preflight: no credentials or conversation contents in reports."""
import json
import os
from pathlib import Path
import pwd
import subprocess

if os.geteuid() != 0:
    raise SystemExit("Operator root execution required")
workspace = Path(__file__).resolve().parents[1]
source = '''
import { DeviceAccount } from "/opt/nora/web-current/dist/server/modules/accounts/device-account.js";
import { McpData } from "/opt/nora/web-current/dist/server/modules/mcp-connections/data/client.js";
const account=new DeviceAccount("/var/lib/nora/web/account");await account.init();
const credential=account.credential("conversations");
const report={at:new Date().toISOString(),authorizationConfigured:!!credential,authenticatedReadQualified:false,writeTestPerformed:false,modelCalls:0,existingDataModified:false,status:credential?"checking":"authorization_required"};
if(credential){
 try{const data=new McpData(name=>name==="conversations"?credential:null);const page=await data.call("conversations_list",{limit:1});if(!Array.isArray(page.items))throw Error();report.authenticatedReadQualified=true;report.status="read_only_qualified";}
 catch{report.status="access_to_restore";}
}
console.log(JSON.stringify(report));
'''
result = subprocess.run([
    "runuser", "-u", "nora-web", "--", "node", "--input-type=module"
], input=source, text=True, capture_output=True, cwd="/opt/nora/web-current")
if result.returncode:
    raise SystemExit("Read-only Conversations preflight failed")
report = json.loads(result.stdout)
counts = subprocess.run([
    "docker", "exec", "nora-native-postgres-1", "psql", "-U", "nora_owner",
    "-d", "nora", "-Atc",
    "SELECT json_build_object('enabledPublications',(SELECT count(*) FROM nora_runtime.shared_conversations WHERE enabled),'outboxJobs',(SELECT count(*) FROM nora_runtime.shared_outbox))"
], check=True, capture_output=True, text=True)
report.update(json.loads(counts.stdout))
folder = workspace / "qualification/shared-publication"
folder.mkdir(parents=True, exist_ok=True)
owner = pwd.getpwnam("nora")
os.chown(folder, owner.pw_uid, owner.pw_gid)
file = folder / "connection.json"
file.write_text(json.dumps(report, indent=2) + "\n")
os.chown(file, owner.pw_uid, owner.pw_gid)
print(json.dumps(report))
