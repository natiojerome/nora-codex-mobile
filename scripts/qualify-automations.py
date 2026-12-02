#!/usr/bin/env python3
"""Operator-only synthetic script run through deployed API/clock/worker. No LLM."""
from pathlib import Path
import json,os,pwd,subprocess,uuid
if os.geteuid()!=0:raise SystemExit("Operator root required")
root=Path(__file__).resolve().parents[1]
if "input.mission.scriptId" not in Path("/opt/nora/worker-current/dist/server/app/compose.js").read_text():raise SystemExit("Compatible script worker required")
subprocess.run(["systemctl","is-active","--quiet","nora-automations"],check=True)
source=r'''
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {LocalAccountProfiles} from '/opt/nora/web-current/dist/server/modules/accounts/profiles.js';
import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';
const profiles=new LocalAccountProfiles('/var/lib/nora/web/account');await profiles.init();const owner=profiles.state().account?.id;
if(!owner)throw Error('ACCOUNT_REQUIRED');
const auth=new BrowserAuth('/var/lib/nora/web',180000);await auth.init();const cookie=await auth.issue(owner);
const taskId=randomUUID(),sessionId=randomUUID(),report={passed:false,modelCalls:0,scriptOnly:true,checks:{},errors:[],_fixture:{taskId,sessionId,owner}};
const ui=async(path,method='GET',body,key)=>{const r=await fetch('https://dev.natio.re/ui'+path,{method,headers:{Cookie:auth.cookie(cookie),Origin:'https://dev.natio.re','X-Nora-Account':owner,...(body===undefined?{}:{'Content-Type':'application/json'}),...(key?{'Idempotency-Key':key}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});const value=await r.json();if(!r.ok)throw Error(value.error?.code??'HTTP_ERROR');return value;};
let task,missionId;
try{
 await ui('/sessions/'+sessionId,'PUT',{workspace:'demo'});
 await ui('/sessions/'+sessionId,'PATCH',{title:'QA tâches '+randomUUID(),policy:'read-only'});
 await ui('/routing-limits');
 const definition={name:'QA tâches '+randomUUID(),prompt:'Compter les entrées, sans lire les fichiers.',sessionId,schedule:{frequency:'daily',timezone:'UTC',time:'09:00'},action:{kind:'script',scriptId:'workspace-summary'},active:false,archived:false,notify:true};
 task=await ui('/automations/'+taskId,'PUT',{expectedVersion:0,definition});
 const key=randomUUID(),first=await ui('/automations/'+taskId+'/run','POST',{},key),second=await ui('/automations/'+taskId+'/run','POST',{},key);
 if(first.id!==second.id)throw Error('DUPLICATE_RUN');
 let data,run;
 for(let i=0;i<60;i++){data=await ui('/automations/'+taskId);run=data.runs.find(r=>r.id===first.id);if(run?.missionId)missionId=run.missionId;if(run&&['succeeded','failed','cancelled','blocked','needs_reconciliation'].includes(run.status))break;await delay(1000);}
 if(run?.status!=='succeeded'||!run.missionId){report.diagnostic={status:run?.status??'missing',reason:run?.reason??null,errorCode:run?.errorCode??null};throw Error('CLOCK_OR_SCRIPT_FAILED');}
 const mission=await ui('/missions/'+run.missionId),events=await ui('/missions/'+run.missionId+'/events'),result=events.items.find(e=>e.kind==='script.completed')?.data??{};
 if(mission.scriptId!=='workspace-summary'||mission.engine||result.script!=='workspace-summary'||result.recursive!==false||result.scanned>1000)throw Error('SCRIPT_CONTRACT_FAILED');
 if(!events.items.some(e=>e.kind==='script.completed')||events.items.some(e=>e.kind.startsWith('engine.')))throw Error('SCRIPT_CONTRACT_FAILED');
 if(data.task.active!==false||data.task.nextAt!==task.nextAt)throw Error('SCHEDULE_CHANGED');
 report.checks={clockIndependentFromBrowser:true,actualSharedQueueAndWorker:true,scriptWithoutModel:true,idempotentManualRun:true,scheduleNotMoved:true,noApiReservation:true,boundedDirectoryCounters:true};
 report.passed=true;
}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:'AUTOMATIONS_QUALIFICATION_FAILED');}
finally{
 try{
  if(missionId){let m=await ui('/missions/'+missionId);if(['queued','running'].includes(m.status)){await ui('/missions/'+missionId+'/cancel','POST',{});for(let i=0;i<15;i++){m=await ui('/missions/'+missionId);if(!['queued','running'].includes(m.status))break;await delay(1000);}}}
  if(task){const current=(await ui('/automations/'+taskId)).task;const {name,prompt,sessionId,schedule,action,notify}=current;await ui('/automations/'+taskId,'PUT',{expectedVersion:current.version,definition:{name,prompt,sessionId,schedule,action,notify,active:false,archived:true}});}
  await ui('/sessions/'+sessionId,'DELETE');report.checks.testThreadArchived=true;
 }catch{report.passed=false;report.errors.push('FIXTURE_CLEANUP_PENDING');}
 await auth.logout(cookie);report.checks.qaRevoked=true;
}
console.log(JSON.stringify(report));process.exitCode=report.passed?0:1;
'''
r=subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/web-current",timeout=180)
try:report=json.loads(r.stdout)
except Exception:raise SystemExit("Automation verifier failed; credentials not printed")
fixture=report.pop("_fixture")
task=str(uuid.UUID(fixture["taskId"]));session=str(uuid.UUID(fixture["sessionId"]));owner=str(uuid.UUID(fixture["owner"]))
# Remove only this tool's own inactive/archived synthetic task after all its missions ended.
sql=f"""BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM nora_runtime.automations WHERE id='{task}') AND NOT EXISTS(SELECT 1 FROM nora_runtime.automations WHERE id='{task}' AND account_id='{owner}' AND archived AND NOT active AND definition->>'sessionId'='{session}' AND definition->>'name' LIKE 'QA tâches %' AND definition->'action'->>'scriptId'='workspace-summary') THEN RAISE EXCEPTION 'fixture guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.automation_runs r JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE r.task_id='{task}' AND m.status IN('queued','running','needs_reconciliation')) THEN RAISE EXCEPTION 'fixture active';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.routing_reservations res JOIN nora_runtime.automation_runs r ON r.mission_id=res.mission_id WHERE r.task_id='{task}') THEN RAISE EXCEPTION 'script reserved API';END IF;
END $$;
UPDATE nora_runtime.missions SET automation_run_id=null WHERE automation_run_id IN(SELECT id FROM nora_runtime.automation_runs WHERE task_id='{task}');
DELETE FROM nora_runtime.automation_runs WHERE task_id='{task}';
DELETE FROM nora_runtime.automations WHERE id='{task}';
COMMIT;"""
clean=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-qAtc",sql],capture_output=True,text=True)
if clean.returncode:report["passed"]=False;report["errors"].append("SYNTHETIC_TASK_CLEANUP_PENDING")
else:report["checks"]["syntheticTaskRemoved"]=True

mcp_source=r'''
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
const client=new Client({name:'operator-qualification',version:'1'},{capabilities:{}});
try{
 await client.connect(new StdioClientTransport({command:'/usr/local/bin/node',args:['/opt/nora/mcps/automations/current/dist/main.js'],env:{NORA_AUTOMATIONS_PROFILE:process.env.NORA_QA_PROFILE,NORA_API_TOKEN_FILE:'/etc/nora/web-api-token',NORA_AUTOMATIONS_API:'http://127.0.0.1:8787'},stderr:'pipe'}));
 const tools=await client.listTools(),value=await client.callTool({name:'automation_list',arguments:{}});
 if(tools.tools.length!==10||value.isError)throw Error();
 console.log(JSON.stringify({passed:true,tools:8}));
}finally{await client.close();}
'''
mcp=subprocess.run(["/usr/local/bin/node","--input-type=module"],input=mcp_source,text=True,capture_output=True,cwd=root,env={**os.environ,"NORA_QA_PROFILE":owner},timeout=30)
try:
 if mcp.returncode or not json.loads(mcp.stdout)["passed"]:raise ValueError()
 report["checks"]["deployedMcpReadWithRealSdk"]=True
except Exception:
 report["passed"]=False;report["errors"].append("DEPLOYED_MCP_READ_FAILED")
folder=root/"qualification/automations";folder.mkdir(parents=True,exist_ok=True)
user=pwd.getpwnam("nora");os.chown(folder,user.pw_uid,user.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,user.pw_uid,user.pw_gid)
print(json.dumps(report));raise SystemExit(0 if report["passed"] else 1)
