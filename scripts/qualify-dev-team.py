#!/usr/bin/env python3
"""Read deployed team settings with a short-lived operator session; no model or writes."""
from pathlib import Path
import json,os,pwd,subprocess
if os.geteuid()!=0:raise SystemExit("Operator root required")
root=Path(__file__).resolve().parents[1]
source=r'''
import {LocalAccountProfiles} from "/opt/nora/web-current/dist/server/modules/accounts/profiles.js";
import {BrowserAuth} from "/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js";
const report={passed:false,modelCalls:0,preferenceWrites:0,missionWrites:0,checks:{},errors:[]};
const profiles=new LocalAccountProfiles("/var/lib/nora/web/account");await profiles.init();
const owner=profiles.state().account?.id;if(!owner)throw Error("ACCOUNT_REQUIRED");
const auth=new BrowserAuth("/var/lib/nora/web",120000);await auth.init();const session=await auth.issue(owner);
try{
 const response=await fetch("https://dev.natio.re/ui/team",{headers:{Cookie:auth.cookie(session),"X-Nora-Account":owner},signal:AbortSignal.timeout(15000)});
 const data=await response.json();
 if(!response.ok||data.agents?.length!==7||!Number.isInteger(data.version)||!data.agents.find(a=>a.id==="iris")||!data.agents.every(a=>a.personality?.length&&a.skills.length&&a.skills.every(s=>s.name&&s.instructions)&&Array.isArray(a.selectedSkills)))throw Error("LIVE_TEAM_CHECK_FAILED");
 report.checks={sevenSpecialists:true,designerIncluded:true,personalitiesAndPortableSkills:true,profileRevision:true};report.passed=true;
}catch{report.errors.push("LIVE_TEAM_CHECK_FAILED");}
finally{await auth.logout(session);report.checks.qaRevoked=true;}
console.log(JSON.stringify(report));process.exitCode=report.passed?0:1;
'''
r=subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/web-current")
try:report=json.loads(r.stdout)
except Exception:raise SystemExit("Team verifier failed without printing credentials")
folder=root/"qualification/dev-team";folder.mkdir(parents=True,exist_ok=True)
user=pwd.getpwnam("nora");os.chown(folder,user.pw_uid,user.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,user.pw_uid,user.pw_gid)
print(json.dumps(report));raise SystemExit(r.returncode)
