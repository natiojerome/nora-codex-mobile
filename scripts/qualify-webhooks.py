#!/usr/bin/env python3
"""Synthetic script -> internal event -> script, with a blocked cycle. No LLM."""
from pathlib import Path
import json,os,pwd,subprocess,uuid
if os.geteuid()!=0:raise SystemExit("Operator root required")
root=Path(__file__).resolve().parents[1]
subprocess.run(["systemctl","is-active","--quiet","nora-automations"],check=True)
if "eventRules.route" not in Path("/opt/nora/worker-current/dist/server/app/automations.js").read_text():raise SystemExit("Event-aware clock required")
source=r'''

import {randomUUID,createHmac} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {LocalAccountProfiles} from '/opt/nora/web-current/dist/server/modules/accounts/profiles.js';
import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';
const profiles=new LocalAccountProfiles('/var/lib/nora/web/account');await profiles.init();const owner=profiles.state().account?.id;
if(!owner)throw Error('ACCOUNT_REQUIRED');
const auth=new BrowserAuth('/var/lib/nora/web',300000);await auth.init();const cookie=await auth.issue(owner);
const taskIds=[randomUUID()],sessionIds=[randomUUID()],ruleIds=[randomUUID()],sourceIds=[randomUUID()];
const report={passed:false,modelCalls:0,scriptOnly:true,checks:{},errors:[],_fixture:{taskIds,sessionIds,ruleIds,sourceIds,owner}};
const ui=async(path,method='GET',body)=>{const r=await fetch('https://dev.natio.re/ui'+path,{method,headers:{Cookie:auth.cookie(cookie),Origin:'https://dev.natio.re','X-Nora-Account':owner,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});const value=await r.json();if(!r.ok)throw Error(value.error?.code??'HTTP_ERROR');return value;};
try{
 await ui('/sessions/'+sessionIds[0],'PUT',{workspace:'demo'});
 await ui('/sessions/'+sessionIds[0],'PATCH',{title:'QA webhooks '+randomUUID(),policy:'read-only'});
 await ui('/automations/'+taskIds[0],'PUT',{expectedVersion:0,definition:{name:'QA webhooks '+randomUUID(),prompt:'Compter les entrées sans lire les fichiers.',sessionId:sessionIds[0],schedule:null,action:{kind:'script',scriptId:'workspace-summary'},active:true,archived:false,notify:false}});
 const definition={name:'QA webhooks '+randomUUID(),protocol:'standard',eventType:'qualification.triggered',active:false,archived:false};
 const source=await ui('/webhooks/'+sourceIds[0],'PUT',{expectedVersion:0,definition});
 const op=randomUUID(),key=await ui('/webhooks/'+sourceIds[0]+'/key','POST',{expectedVersion:source.version,operationId:op}),again=await ui('/webhooks/'+sourceIds[0]+'/key','POST',{expectedVersion:source.version,operationId:op});
 if(key.secret!==again.secret||key.source.version!==again.source.version)throw Error('KEY_OPERATION_REPLAYED');
 const active=await ui('/webhooks/'+sourceIds[0],'PUT',{expectedVersion:key.source.version,definition:{...definition,active:true}});
 await ui('/event-rules/'+ruleIds[0],'PUT',{expectedVersion:0,definition:{name:'QA webhooks '+randomUUID(),source:{kind:'webhook',id:sourceIds[0]},status:'succeeded',targetTaskId:taskIds[0],cooldownSeconds:60,active:true,archived:false}});
 const raw=' { "type":"qualification.triggered", "resourceId":"qa_resource" } ',external=randomUUID(),timestamp=String(Math.floor(Date.now()/1000)),headers={'Content-Type':'application/json','webhook-id':external,'webhook-timestamp':timestamp,'webhook-signature':'v1,'+createHmac('sha256',Buffer.from(key.secret.slice(6),'base64')).update(external+'.'+timestamp+'.'+raw).digest('base64')};
 const send=async h=>fetch('https://dev.natio.re/hooks/'+sourceIds[0],{method:'POST',headers:h,body:raw,signal:AbortSignal.timeout(15000)});
 if((await send({...headers,'webhook-signature':'v1,invalid'})).status!==401)throw Error('INVALID_SIGNATURE_ACCEPTED');
 const [first,second]=await Promise.all([send(headers),send(headers)]);
 if([first.status,second.status].sort().join(',')!=='200,202')throw Error('HTTPS_INGRESS_FAILED');
 const [a,b]=await Promise.all([first.json(),second.json()]);if(a.eventId!==b.eventId)throw Error('DUPLICATE_EVENT');
 let task,rule;
 for(let i=0;i<90;i++){
 [task,rule]=await Promise.all([ui('/automations/'+taskIds[0]),ui('/event-rules/'+ruleIds[0])]);
 if(task.runs[0]?.status==='succeeded')break;
 if(task.runs.some(r=>['failed','blocked'].includes(r.status)))throw Error('SCRIPT_OR_ROUTER_FAILED');
 await delay(1000);
 }
 if(task.runs.length!==1||task.runs[0].status!=='succeeded'||rule.deliveries.length!==1||rule.deliveries[0].status!=='enqueued')throw Error('WEBHOOK_CHAIN_FAILED');
 const run=task.runs[0],[mission,events]=await Promise.all([ui('/missions/'+run.missionId),ui('/missions/'+run.missionId+'/events')]);
 if(mission.scriptId!=='workspace-summary'||mission.engine||events.items.some(e=>e.kind.startsWith('engine.'))||!events.items.some(e=>e.kind==='script.completed'))throw Error('SCRIPT_ONLY_REQUIRED');
 const history=await ui('/webhooks/'+sourceIds[0]);
 if(history.receipts.length!==1||JSON.stringify(history).includes('whsec_')||JSON.stringify(history).includes(raw))throw Error('RECEIPT_OR_REDACTION_FAILED');
 const rotated=await ui('/webhooks/'+sourceIds[0]+'/key','POST',{expectedVersion:active.version,operationId:randomUUID()});
 if(rotated.source.active||(await send(headers)).status!==401)throw Error('ROTATION_FAILED');
 const privateProbe=await fetch('https://dev.natio.re/v1/webhooks',{signal:AbortSignal.timeout(15000)});
 if(privateProbe.status!==404)throw Error('PRIVATE_API_EXPOSED');
 report.checks={actualHttpsSignedRawIngress:true,invalidSignatureRejected:true,concurrentDuplicateOneEvent:true,actualClockQueueAndScript:true,keyOperationIdempotent:true,rotationRevokesOldKeyAndPauses:true,noPayloadOrSigningKeyInHistory:true,privateApiNotExposed:true,noLlmOrApiFallback:true};
 report.passed=true;
}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:'WEBHOOK_QUALIFICATION_FAILED');}
finally{
 try{
 for(const id of ruleIds){const current=await ui('/event-rules/'+id).catch(()=>null);if(!current)continue;const {name,source,status,targetTaskId,cooldownSeconds}=current.rule;await ui('/event-rules/'+id,'PUT',{expectedVersion:current.rule.version,definition:{name,source,status,targetTaskId,cooldownSeconds,active:false,archived:true}});}
 for(const id of sourceIds){const current=await ui('/webhooks/'+id).catch(()=>null);if(!current)continue;const {name,protocol,eventType}=current.source;await ui('/webhooks/'+id,'PUT',{expectedVersion:current.source.version,definition:{name,protocol,eventType,active:false,archived:true}});}
 for(const id of taskIds){const current=await ui('/automations/'+id).catch(()=>null);if(!current)continue;for(const run of current.runs)if(run.missionId&&['queued','running'].includes(run.status))await ui('/missions/'+run.missionId+'/cancel','POST',{});const {name,prompt,sessionId,schedule,action,notify}=current.task;await ui('/automations/'+id,'PUT',{expectedVersion:current.task.version,definition:{name,prompt,sessionId,schedule,action,notify,active:false,archived:true}});}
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
 if len(values)!=1 or len(set(values))!=1:raise SystemExit("Invalid fixture IDs")
 return ",".join("'"+v+"'" for v in values)
tasks=ids("taskIds");sessions=ids("sessionIds");rules=ids("ruleIds");sources=ids("sourceIds");owner=str(uuid.UUID(fixture["owner"]))
sql=f"""BEGIN;
SELECT pg_advisory_xact_lock(hashtextextended('nora-events-v1',0));
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM nora_runtime.event_rules WHERE id NOT IN({rules}) AND (definition->>'targetTaskId' IN({tasks}) OR (definition->'source'->>'kind'='task' AND definition->'source'->>'id' IN({tasks})) OR (definition->'source'->>'kind'='webhook' AND definition->'source'->>'id' IN({sources})))) THEN RAISE EXCEPTION 'external fixture rule';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.webhook_sources WHERE id IN({sources}) AND (account_id<>'{owner}' OR (definition->>'active')::boolean OR NOT (definition->>'archived')::boolean OR definition->>'name' NOT LIKE 'QA webhooks %')) THEN RAISE EXCEPTION 'fixture source guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.automations WHERE id IN({tasks}) AND (account_id<>'{owner}' OR active OR NOT archived OR definition->>'name' NOT LIKE 'QA webhooks %' OR definition->>'sessionId' NOT IN({sessions}))) THEN RAISE EXCEPTION 'fixture task guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.event_rules WHERE id IN({rules}) AND (account_id<>'{owner}' OR (definition->>'active')::boolean OR NOT (definition->>'archived')::boolean OR definition->>'name' NOT LIKE 'QA webhooks %')) THEN RAISE EXCEPTION 'fixture rule guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id IN({sessions}) AND status IN('queued','running','needs_reconciliation')) THEN RAISE EXCEPTION 'fixture active';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.routing_reservations res JOIN nora_runtime.missions m ON m.id=res.mission_id WHERE m.session_id IN({sessions})) THEN RAISE EXCEPTION 'script reserved API';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.event_deliveries d JOIN nora_runtime.domain_events e ON e.id=d.event_id WHERE (e.session_id IN({sessions}) OR e.webhook_source_id IN({sources})) AND d.rule_id NOT IN({rules})) THEN RAISE EXCEPTION 'external fixture consumer';END IF;
END $$;
CREATE TEMP TABLE qa_roots ON COMMIT DROP AS SELECT DISTINCT root_id FROM nora_runtime.domain_events WHERE session_id IN({sessions}) OR webhook_source_id IN({sources});
UPDATE nora_runtime.webhook_daily SET count=GREATEST(0,count-(SELECT count(*)::int FROM nora_runtime.webhook_receipts WHERE source_id IN({sources}) AND (created_at AT TIME ZONE 'UTC')::date=day)) WHERE account_id='{owner}';
DELETE FROM nora_runtime.webhook_receipts WHERE source_id IN({sources});
DELETE FROM nora_runtime.event_deliveries WHERE rule_id IN({rules}) OR event_id IN(SELECT id FROM nora_runtime.domain_events WHERE session_id IN({sessions}) OR webhook_source_id IN({sources}));
UPDATE nora_runtime.automation_runs SET source_event_id=null,event_rule_id=null,causal_root_id=null WHERE task_id IN({tasks});
UPDATE nora_runtime.missions SET automation_run_id=null WHERE session_id IN({sessions});
DELETE FROM nora_runtime.automation_runs WHERE task_id IN({tasks});
DELETE FROM nora_runtime.domain_events WHERE session_id IN({sessions}) OR webhook_source_id IN({sources});
DELETE FROM nora_runtime.webhook_sources WHERE id IN({sources});
DELETE FROM nora_runtime.event_rules WHERE id IN({rules});
DELETE FROM nora_runtime.automations WHERE id IN({tasks});
DELETE FROM nora_runtime.event_roots WHERE id IN(SELECT root_id FROM qa_roots) AND NOT EXISTS(SELECT 1 FROM nora_runtime.domain_events e WHERE e.root_id=event_roots.id) AND NOT EXISTS(SELECT 1 FROM nora_runtime.automation_runs r WHERE r.causal_root_id=event_roots.id);
COMMIT;"""
clean=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-qAtc",sql],capture_output=True,text=True)
if clean.returncode:report["passed"]=False;report["errors"].append("SYNTHETIC_CLEANUP_PENDING")
else:report["checks"].update(syntheticRulesRemoved=True,syntheticTasksRemoved=True,syntheticSourcesRemoved=True,noApiReservation=True)
mcp_source=r'''
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
const client=new Client({name:'operator-events-qualification',version:'1'},{capabilities:{}});
try{
 await client.connect(new StdioClientTransport({command:'/usr/local/bin/node',args:['/opt/nora/mcps/automations/current/dist/main.js'],env:{NORA_AUTOMATIONS_PROFILE:process.env.NORA_QA_PROFILE,NORA_API_TOKEN_FILE:'/etc/nora/web-api-token',NORA_AUTOMATIONS_API:'http://127.0.0.1:8787'},stderr:'pipe'}));
 const tools=await client.listTools(),value=await client.callTool({name:'webhook_list',arguments:{}});
 if(tools.tools.length!==10||value.isError)throw Error();console.log(JSON.stringify({passed:true}));
}finally{await client.close();}
'''
mcp=subprocess.run(["node","--input-type=module"],input=mcp_source,text=True,capture_output=True,cwd=root,env={**os.environ,"NORA_QA_PROFILE":owner},timeout=30)
try:
 if mcp.returncode or not json.loads(mcp.stdout)["passed"]:raise ValueError()
 report["checks"]["deployedMcpWebhooksReadable"]=True
except Exception:report["passed"]=False;report["errors"].append("DEPLOYED_MCP_READ_FAILED")
folder=root/"qualification/webhooks";folder.mkdir(parents=True,exist_ok=True)
user=pwd.getpwnam("nora");os.chown(folder,user.pw_uid,user.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,user.pw_uid,user.pw_gid)
print(json.dumps(report));raise SystemExit(0 if report["passed"] else 1)
