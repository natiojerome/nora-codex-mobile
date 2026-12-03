#!/usr/bin/env python3
"""Operator qualification using a controlled MCP thread, never a model request."""
from pathlib import Path
import json, os, pwd, re, subprocess
if os.geteuid()!=0:raise SystemExit("Operator root required")
root=Path(__file__).resolve().parents[1]
source=r'''
import {randomUUID} from "node:crypto";
import {LocalAccountProfiles} from "/opt/nora/web-current/dist/server/modules/accounts/profiles.js";
import {McpData} from "/opt/nora/web-current/dist/server/modules/mcp-connections/data/client.js";
import {BrowserAuth} from "/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js";
const report={passed:false,modelCalls:0,controlledFixture:true,checks:{},errors:[],local:null,remote:null};
const accounts=new LocalAccountProfiles("/var/lib/nora/web/account");await accounts.init();
const owner=accounts.state().account?.id,auth=new BrowserAuth("/var/lib/nora/web",120000);await auth.init();
if(!owner||!accounts.credential("conversations"))throw Error("CONNECTION_REQUIRED");
const data=new McpData(name=>accounts.credential(name));
const session=await auth.issue(owner);
const ui=async(path,method="GET",body)=>{
 const response=await fetch("https://dev.natio.re/ui"+path,{method,headers:{Cookie:auth.cookie(session),Origin:"https://dev.natio.re","X-Nora-Account":owner,...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
 return {status:response.status,body:await response.json()};
};
const check=(condition)=>{if(!condition)throw Error("LIVE_IMPORT_CHECK_FAILED");};
try{
 const title="QA reprise Nora "+randomUUID();
 const thread=await data.call("conversations_create",{title,operationId:randomUUID()});report.remote=thread.id;
 await data.call("conversations_append",{conversationId:thread.id,operationId:randomUUID(),message:{role:"user",state:"completed",content:"Code de qualification "+randomUUID(),attachments:[]}});
 const turn=await data.call("conversations_turn_start",{conversationId:thread.id,operationId:randomUUID(),leaseSeconds:120});
 await data.call("conversations_turn_finish",{conversationId:thread.id,turnId:turn.id,operationId:randomUUID(),status:"completed",message:{role:"assistant",state:"completed",content:"Réponse synthétique, sans modèle.",attachments:[]}});
 const path="/shared-conversations/"+thread.id+"/resume";
 const preview=await ui(path);check(preview.status===200 && preview.body.messages===2);
 const input={version:preview.body.version,through:preview.body.through};
 const first=await ui(path,"POST",input);check(first.status===200&&first.body.sessionId);report.local=first.body.sessionId;
 const again=await ui(path,"POST",input);check(again.body.sessionId===report.local);
 const local=await ui("/sessions/"+report.local);check(local.body.imported.messages.length===2&&local.body.policy==="read-only");
 const original=await data.call("conversations_get",{id:thread.id});check(original.lastSequence===2);
 const good=await ui("/sessions/"+report.local+"/continuity");check(good.status===200);
 await data.call("conversations_append",{conversationId:thread.id,operationId:randomUUID(),message:{role:"user",state:"completed",content:"Modification externe synthétique",attachments:[]}});
 const changed=await ui("/sessions/"+report.local+"/continuity");check(changed.status===409&&changed.body.error.code==="IMPORT_SOURCE_CHANGED");
 check((await data.call("conversations_get",{id:thread.id})).lastSequence===3);
 report.checks={actualMcpSnapshot:true,sameThreadOnRepeatedImport:true,originalMessagesNotRepublished:true,readOnlyInitialPolicy:true,sourceConflictBeforeAnyModelRequest:true};
 report.passed=true;
}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:"LIVE_IMPORT_CHECK_FAILED");}
finally{
 try{
  if(report.local)check((await ui("/sessions/"+report.local,"DELETE")).status===200);
  if(report.remote){
   const thread=await data.call("conversations_get",{id:report.remote});
   if(thread.status!=="archived")await data.call("conversations_update",{id:report.remote,expectedVersion:thread.version,status:"archived",operationId:randomUUID()});
   check((await data.call("conversations_get",{id:report.remote})).status==="archived");
  }
  report.checks.syntheticSourceArchived=true;
 }catch{report.passed=false;report.errors.push("FIXTURE_ARCHIVE_FAILED");}
 await auth.logout(session);
}
console.log(JSON.stringify(report));
'''
result=subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/web-current")
try:report=json.loads(result.stdout)
except Exception:raise SystemExit("Import verifier failed without printing credentials")
local,remote=report.pop("local",None),report.pop("remote",None)
if local:
 if not re.fullmatch(r"[a-f0-9-]{36}",local) or not re.fullmatch(r"[a-f0-9-]{36}",remote):raise SystemExit("Invalid fixture identifiers")
 sql=f"""BEGIN;
 SELECT pg_advisory_xact_lock(67422006);
 DELETE FROM nora_runtime.sessions s
 WHERE s.id='{local}'::uuid AND s.title LIKE 'QA reprise Nora %'
 AND EXISTS(SELECT 1 FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id AND i.remote_id='{remote}'::uuid)
 AND NOT EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.session_id=s.id)
 AND NOT EXISTS(SELECT 1 FROM nora_runtime.shared_conversations b WHERE b.session_id=s.id AND b.lease_until>now());
 COMMIT;"""
 for _ in range(25):
  subprocess.run(["docker","exec","-i","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1"],input=sql,text=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
  check=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",f"SELECT count(*) FROM nora_runtime.sessions WHERE id='{local}'::uuid"],capture_output=True,text=True,check=True)
  if check.stdout.strip()=="0":break
  import time
  time.sleep(.2)
 else:report["passed"]=False;report["errors"].append("LOCAL_FIXTURE_CLEANUP_FAILED")
 report["checks"]["localFixtureRemoved"]=check.stdout.strip()=="0"
folder=root/"qualification/conversation-import";folder.mkdir(parents=True,exist_ok=True)
owner=pwd.getpwnam("nora");os.chown(folder,owner.pw_uid,owner.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,owner.pw_uid,owner.pw_gid)
print(json.dumps(report))
raise SystemExit(0 if report["passed"] else 1)
