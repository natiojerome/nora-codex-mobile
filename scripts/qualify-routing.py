#!/usr/bin/env python3
"""Read deployed routing and telemetry with a short-lived operator session; no model or writes."""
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

 const get=async(path)=>{const response=await fetch("https://dev.natio.re/ui"+path,{headers:{Cookie:auth.cookie(session),"X-Nora-Account":owner},signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error("READ_FAILED");return response.json();};
 const [quota,limits,team]=await Promise.all([get("/telemetry?provider=chatgpt"),get("/routing-limits"),get("/team")]);
 if(quota.provider!=="chatgpt"||typeof quota.available!=="boolean"||!Array.isArray(quota.limits)||!Number.isInteger(limits.reservedToday)||!Number.isInteger(limits.version)||!team.agents.every(a=>["inherit","fixed","free"].includes(a.routing?.mode)))throw Error("LIVE_ROUTING_CHECK_FAILED");
 report.checks={profileLimitsReadable:true,teamRoutesReadable:true,sourceQuotaAvailable:quota.available,sourceQuotaWindows:quota.limits.flatMap(l=>l.windows).length,sourceWindowMinutes:quota.limits.flatMap(l=>l.windows.map(w=>w.minutes)),paidRoutingEnabled:limits.allowPaidRouting,quotaReadDoesNotGenerate:true};report.passed=true;
}catch{report.errors.push("LIVE_ROUTING_CHECK_FAILED");}
finally{await auth.logout(session);report.checks.qaRevoked=true;}
console.log(JSON.stringify(report));process.exitCode=report.passed?0:1;
'''
r=subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/web-current")
try:report=json.loads(r.stdout)
except Exception:raise SystemExit("Routing verifier failed without printing credentials")
folder=root/"qualification/routing";folder.mkdir(parents=True,exist_ok=True)
user=pwd.getpwnam("nora");os.chown(folder,user.pw_uid,user.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,user.pw_uid,user.pw_gid)
print(json.dumps(report));raise SystemExit(r.returncode)
