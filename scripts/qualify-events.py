#!/usr/bin/env python3
"""Synthetic script -> internal event -> script, with a blocked cycle. No LLM."""
from pathlib import Path
import json,os,pwd,subprocess,uuid
if os.geteuid()!=0:raise SystemExit("Operator root required")
root=Path(__file__).resolve().parents[1]
subprocess.run(["systemctl","is-active","--quiet","nora-automations"],check=True)
if "eventRules.route" not in Path("/opt/nora/worker-current/dist/server/app/automations.js").read_text():raise SystemExit("Event-aware clock required")
source=r'''
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {LocalAccountProfiles} from '/opt/nora/web-current/dist/server/modules/accounts/profiles.js';
import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';
const profiles=new LocalAccountProfiles('/var/lib/nora/web/account');await profiles.init();const owner=profiles.state().account?.id;
if(!owner)throw Error('ACCOUNT_REQUIRED');
const auth=new BrowserAuth('/var/lib/nora/web',300000);await auth.init();const cookie=await auth.issue(owner);
const taskIds=[randomUUID(),randomUUID()],sessionIds=[randomUUID(),randomUUID()],ruleIds=[randomUUID(),randomUUID()];
const report={passed:false,modelCalls:0,scriptOnly:true,checks:{},errors:[],_fixture:{taskIds,sessionIds,ruleIds,owner}};
const ui=async(path,method='GET',body,key)=>{const r=await fetch('https://dev.natio.re/ui'+path,{method,headers:{Cookie:auth.cookie(cookie),Origin:'https://dev.natio.re','X-Nora-Account':owner,...(body===undefined?{}:{'Content-Type':'application/json'}),...(key?{'Idempotency-Key':key}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});const value=await r.json();if(!r.ok)throw Error(value.error?.code??'HTTP_ERROR');return value;};
try{
 for(let i=0;i<2;i++){
  await ui('/sessions/'+sessionIds[i],'PUT',{workspace:'demo'});
  await ui('/sessions/'+sessionIds[i],'PATCH',{title:'QA événements '+randomUUID(),policy:'read-only'});
  await ui('/automations/'+taskIds[i],'PUT',{expectedVersion:0,definition:{name:'QA événements '+randomUUID(),prompt:'Compter les entrées du dossier sans lire les fichiers.',sessionId:sessionIds[i],schedule:null,action:{kind:'script',scriptId:'workspace-summary'},active:true,archived:false,notify:false}});
 }
 for(let i=0;i<2;i++)await ui('/event-rules/'+ruleIds[i],'PUT',{expectedVersion:0,definition:{name:'QA événements '+randomUUID(),source:{kind:'task',id:taskIds[i]},status:'succeeded',targetTaskId:taskIds[1-i],cooldownSeconds:60,active:true,archived:false}});
 const key=randomUUID(),first=await ui('/automations/'+taskIds[0]+'/run','POST',{},key),second=await ui('/automations/'+taskIds[0]+'/run','POST',{},key);
 if(first.id!==second.id)throw Error('DUPLICATE_SOURCE_RUN');
 let a,b,ab,ba;
 for(let i=0;i<90;i++){
  [a,b,ab,ba]=await Promise.all([ui('/automations/'+taskIds[0]),ui('/automations/'+taskIds[1]),ui('/event-rules/'+ruleIds[0]),ui('/event-rules/'+ruleIds[1])]);
  if(ba.deliveries.some(d=>d.reason==='CYCLE'))break;
  if(a.runs.some(r=>['failed','blocked'].includes(r.status))||b.runs.some(r=>['failed','blocked'].includes(r.status)))throw Error('SCRIPT_OR_ROUTER_FAILED');
  await delay(1000);
 }
 if(a.runs.length!==1||b.runs.length!==1||a.runs[0].status!=='succeeded'||b.runs[0].status!=='succeeded'||ab.deliveries.length!==1||ab.deliveries[0].status!=='enqueued'||ba.deliveries.length!==1||ba.deliveries[0].reason!=='CYCLE')throw Error('EVENT_CHAIN_FAILED');
 for(const run of [a.runs[0],b.runs[0]]){
  const [m,events]=await Promise.all([ui('/missions/'+run.missionId),ui('/missions/'+run.missionId+'/events')]);
  if(m.scriptId!=='workspace-summary'||m.engine||events.items.some(e=>e.kind.startsWith('engine.'))||!events.items.some(e=>e.kind==='script.completed'))throw Error('SCRIPT_ONLY_REQUIRED');
 }
 const event=ab.deliveries[0].event;
 if(event.specversion!=='1.0'||event.source!=='urn:nora:missions'||event.type!=='nora.mission.succeeded'||event.data.taskPath.length!==1||event.data.taskPath[0]!==taskIds[0]||JSON.stringify(event).includes('Compter les entrées'))throw Error('ENVELOPE_FAILED');
 report.checks={actualClockAndQueue:true,actualScriptToEventToScript:true,singleOccurrencePerEvent:true,sourceManualKeyIdempotent:true,cycleBlockedWithReceipt:true,cloudEventsEnvelope:true,noSourcePromptInPayload:true,noLlmOrApiFallback:true,eventOnlyTasksWithoutTimer:true};
 report.passed=true;
}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:'EVENTS_QUALIFICATION_FAILED');}
finally{
 try{
  for(const id of ruleIds){
   const current=await ui('/event-rules/'+id).catch(()=>null);if(!current)continue;
   const {name,source,status,targetTaskId,cooldownSeconds}=current.rule;
   await ui('/event-rules/'+id,'PUT',{expectedVersion:current.rule.version,definition:{name,source,status,targetTaskId,cooldownSeconds,active:false,archived:true}});
  }
  for(const id of taskIds){
   const current=await ui('/automations/'+id).catch(()=>null);if(!current)continue;
   for(const run of current.runs)if(run.missionId&&['queued','running'].includes(run.status))await ui('/missions/'+run.missionId+'/cancel','POST',{});
   const {name,prompt,sessionId,schedule,action,notify}=current.task;
   await ui('/automations/'+id,'PUT',{expectedVersion:current.task.version,definition:{name,prompt,sessionId,schedule,action,notify,active:false,archived:true}});
  }
  for(const id of sessionIds)await ui('/sessions/'+id,'DELETE').catch(()=>{});
  report.checks.testThreadsArchived=true;
 }catch{report.passed=false;report.errors.push('FIXTURE_CLEANUP_PENDING');}
 await auth.logout(cookie);report.checks.qaRevoked=true;
}
console.log(JSON.stringify(report));
'''
r=subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/web-current",timeout=240)
try:report=json.loads(r.stdout)
except Exception:raise SystemExit("Events verifier failed; credentials not printed")
fixture=report.pop("_fixture")
def ids(name):
 values=[str(uuid.UUID(v)) for v in fixture[name]]
 if len(values)!=2 or len(set(values))!=2:raise SystemExit("Invalid fixture IDs")
 return ",".join("'"+v+"'" for v in values)
tasks=ids("taskIds");sessions=ids("sessionIds");rules=ids("ruleIds");owner=str(uuid.UUID(fixture["owner"]))
sql=f"""BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM nora_runtime.automations WHERE id IN({tasks}) AND (account_id<>'{owner}' OR active OR NOT archived OR definition->>'name' NOT LIKE 'QA événements %' OR definition->>'sessionId' NOT IN({sessions}))) THEN RAISE EXCEPTION 'fixture task guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.event_rules WHERE id IN({rules}) AND (account_id<>'{owner}' OR (definition->>'active')::boolean OR NOT (definition->>'archived')::boolean OR definition->>'name' NOT LIKE 'QA événements %')) THEN RAISE EXCEPTION 'fixture rule guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id IN({sessions}) AND status IN('queued','running','needs_reconciliation')) THEN RAISE EXCEPTION 'fixture active';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.routing_reservations res JOIN nora_runtime.missions m ON m.id=res.mission_id WHERE m.session_id IN({sessions})) THEN RAISE EXCEPTION 'script reserved API';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.event_deliveries d JOIN nora_runtime.domain_events e ON e.id=d.event_id WHERE e.session_id IN({sessions}) AND d.rule_id NOT IN({rules})) THEN RAISE EXCEPTION 'external fixture consumer';END IF;
END $$;
CREATE TEMP TABLE qa_roots ON COMMIT DROP AS SELECT DISTINCT root_id FROM nora_runtime.domain_events WHERE session_id IN({sessions});
DELETE FROM nora_runtime.event_deliveries WHERE rule_id IN({rules}) OR event_id IN(SELECT id FROM nora_runtime.domain_events WHERE session_id IN({sessions}));
UPDATE nora_runtime.automation_runs SET source_event_id=null,event_rule_id=null,causal_root_id=null WHERE task_id IN({tasks});
UPDATE nora_runtime.missions SET automation_run_id=null WHERE session_id IN({sessions});
DELETE FROM nora_runtime.automation_runs WHERE task_id IN({tasks});
DELETE FROM nora_runtime.domain_events WHERE session_id IN({sessions});
DELETE FROM nora_runtime.event_rules WHERE id IN({rules});
DELETE FROM nora_runtime.automations WHERE id IN({tasks});
DELETE FROM nora_runtime.event_roots WHERE id IN(SELECT root_id FROM qa_roots) AND NOT EXISTS(SELECT 1 FROM nora_runtime.domain_events e WHERE e.root_id=event_roots.id) AND NOT EXISTS(SELECT 1 FROM nora_runtime.automation_runs r WHERE r.causal_root_id=event_roots.id);
COMMIT;"""
clean=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-qAtc",sql],capture_output=True,text=True)
if clean.returncode:report["passed"]=False;report["errors"].append("SYNTHETIC_CLEANUP_PENDING")
else:report["checks"].update(syntheticRulesRemoved=True,syntheticTasksRemoved=True,noApiReservation=True)
mcp_source=r'''
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
const client=new Client({name:'operator-events-qualification',version:'1'},{capabilities:{}});
try{
 await client.connect(new StdioClientTransport({command:'/usr/local/bin/node',args:['/opt/nora/mcps/automations/current/dist/main.js'],env:{NORA_AUTOMATIONS_PROFILE:process.env.NORA_QA_PROFILE,NORA_API_TOKEN_FILE:'/etc/nora/web-api-token',NORA_AUTOMATIONS_API:'http://127.0.0.1:8787'},stderr:'pipe'}));
 const tools=await client.listTools(),value=await client.callTool({name:'event_rule_list',arguments:{}});
 if(tools.tools.length!==10||value.isError)throw Error();console.log(JSON.stringify({passed:true}));
}finally{await client.close();}
'''
mcp=subprocess.run(["node","--input-type=module"],input=mcp_source,text=True,capture_output=True,cwd=root,env={**os.environ,"NORA_QA_PROFILE":owner},timeout=30)
try:
 if mcp.returncode or not json.loads(mcp.stdout)["passed"]:raise ValueError()
 report["checks"]["deployedMcpEventRulesReadable"]=True
except Exception:report["passed"]=False;report["errors"].append("DEPLOYED_MCP_READ_FAILED")
folder=root/"qualification/events";folder.mkdir(parents=True,exist_ok=True)
user=pwd.getpwnam("nora");os.chown(folder,user.pw_uid,user.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,user.pw_uid,user.pw_gid)
print(json.dumps(report));raise SystemExit(0 if report["passed"] else 1)
