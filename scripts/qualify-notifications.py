#!/usr/bin/env python3
"""Operator script-only proof in a random isolated profile. No existing push subscription used."""
from pathlib import Path
import os,json,uuid,pwd,subprocess
if os.geteuid()!=0:raise SystemExit("Operator root required")
root=Path(__file__).resolve().parents[1]
source="\nimport {readFile} from 'node:fs/promises';import {randomUUID} from 'node:crypto';import {setTimeout as delay} from 'node:timers/promises';\nconst token=(await readFile('/etc/nora/api-token','utf8')).trim(),owner=randomUUID(),other=randomUUID(),sessionId=randomUUID(),taskId=randomUUID();\nconst report={passed:false,modelCalls:0,isolatedSyntheticProfile:true,realDevicesContacted:0,checks:{},errors:[],_fixture:{owner,sessionId,taskId}};\nconst api=async(path,method='GET',body,key,profile=owner)=>{\n const r=await fetch('http://127.0.0.1:8787/v1'+path,{method,headers:{Authorization:'Bearer '+token,'X-Nora-Profile':profile,...(body===undefined?{}:{'Content-Type':'application/json'}),...(key?{'Idempotency-Key':key}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});\n const data=await r.json();if(!r.ok)throw Error(data.error?.code??'HTTP_ERROR');return data;\n};\ntry{\n await api('/sessions/'+sessionId,'PUT',{workspace:'demo',engine:{provider:'chatgpt',model:'script-qualification',effort:null}});\n await api('/sessions/'+sessionId,'PATCH',{title:'QA notifications '+randomUUID(),policy:'read-only'});\n const definition={name:'QA notifications '+randomUUID(),prompt:'Compter les entrées sans lire les fichiers.',sessionId,schedule:null,action:{kind:'script',scriptId:'workspace-summary'},active:true,archived:false,notify:true};\n await api('/automations/'+taskId,'PUT',{expectedVersion:0,definition});\n const key=randomUUID(),first=await api('/automations/'+taskId+'/run','POST',{},key),again=await api('/automations/'+taskId+'/run','POST',{},key);\n if(first.id!==again.id)throw Error('DUPLICATE_SCRIPT');\n let result;\n for(let i=0;i<90;i++){result=await api('/automations/'+taskId);if(result.runs[0]?.status==='succeeded')break;if(result.runs.some(r=>['failed','blocked'].includes(r.status)))throw Error('SCRIPT_FAILED');await delay(1000);}\n if(result.runs.length!==1||result.runs[0].status!=='succeeded')throw Error('SCRIPT_TIMEOUT');\n const missionId=result.runs[0].missionId,events=await api('/missions/'+missionId+'/events'),mission=await api('/missions/'+missionId);\n if(mission.engine||mission.scriptId!=='workspace-summary'||events.items.some(e=>e.kind.startsWith('engine.'))||!events.items.some(e=>e.kind==='script.completed'))throw Error('SCRIPT_ONLY_REQUIRED');\n const list=await api('/notifications');\n if(list.items.length!==1||list.unread!==1||list.items[0].kind!=='completed'||list.items[0].missionId!==missionId||list.items[0].sessionId!==sessionId)throw Error('CENTER_EMISSION_FAILED');\n const id=list.items[0].id;\n try{await api('/notifications/'+id,'GET',undefined,undefined,other);throw Error('FOREIGN_PROFILE_VISIBLE');}catch(e){if(e.message!=='NOT_FOUND')throw e;}\n await api('/notifications/'+id+'/read','POST',{});if((await api('/notifications')).unread!==0)throw Error('READ_FAILED');\n const pref=await api('/notifications/preferences');if(pref.value.pushEnabled)throw Error('PUSH_NOT_OPT_IN');\n await api('/notifications/preferences','PUT',{expectedVersion:pref.version,value:{...pref.value,completed:false}});\n try{await api('/notifications/preferences','PUT',{expectedVersion:pref.version,value:pref.value});throw Error('CAS_NOT_ENFORCED');}catch(e){if(e.message!=='CONFLICT')throw e;}\n report.checks={actualClockQueueScriptAndNotification:true,singleOccurrenceAndNotification:true,correctMissionAndConversation:true,foreignProfileDenied:true,readPersisted:true,preferencesCas:true,pushDisabledByDefault:true,noLlmOrProviderFallback:true};\n report.passed=true;\n}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:'NOTIFICATION_QUALIFICATION_FAILED');}\nfinally{\n try{\n const current=await api('/automations/'+taskId).catch(()=>null);\n if(current){const {name,prompt,sessionId,schedule,action,notify}=current.task;await api('/automations/'+taskId,'PUT',{expectedVersion:current.task.version,definition:{name,prompt,sessionId,schedule,action,notify,active:false,archived:true}});}\n await api('/sessions/'+sessionId,'DELETE',{accountId:owner});\n report.checks.fixtureArchived=true;\n }catch{report.passed=false;report.errors.push('FIXTURE_CLEANUP_PENDING');}\n}\nconsole.log(JSON.stringify(report));\n"
result=subprocess.run(["runuser","-u","nora-api","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/api-current",timeout=200)
try:report=json.loads(result.stdout)
except Exception:raise SystemExit("Notification verifier failed; private diagnostics not printed")
fixture=report.pop("_fixture")
owner=str(uuid.UUID(fixture["owner"]));session=str(uuid.UUID(fixture["sessionId"]));task=str(uuid.UUID(fixture["taskId"]))
sql=f"""BEGIN;
SELECT pg_advisory_xact_lock(hashtextextended('nora-events-v1',0));
SELECT pg_advisory_xact_lock(hashtextextended('notifications:{owner}',0));
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM nora_runtime.push_subscriptions WHERE account_id='{owner}') THEN RAISE EXCEPTION 'fixture push forbidden';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.event_rules WHERE account_id='{owner}') THEN RAISE EXCEPTION 'fixture external rule';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.automations WHERE account_id='{owner}' AND (id<>'{task}' OR active OR NOT archived OR definition->>'name' NOT LIKE 'QA notifications %')) THEN RAISE EXCEPTION 'fixture task guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.sessions WHERE profile_id='{owner}' AND (id<>'{session}' OR deleted_at IS NULL OR title NOT LIKE 'QA notifications %')) THEN RAISE EXCEPTION 'fixture session guard';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id='{session}' AND (status IN('queued','running','needs_reconciliation') OR script_id IS DISTINCT FROM 'workspace-summary')) THEN RAISE EXCEPTION 'fixture active';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.routing_reservations res JOIN nora_runtime.missions m ON m.id=res.mission_id WHERE m.session_id='{session}') THEN RAISE EXCEPTION 'script reserved API';END IF;
 IF EXISTS(SELECT 1 FROM nora_runtime.event_deliveries d JOIN nora_runtime.domain_events e ON e.id=d.event_id WHERE e.session_id='{session}') THEN RAISE EXCEPTION 'external fixture consumer';END IF;
END $$;
CREATE TEMP TABLE qa_roots ON COMMIT DROP AS SELECT DISTINCT root_id FROM nora_runtime.domain_events WHERE session_id='{session}';
DELETE FROM nora_runtime.push_deliveries WHERE account_id='{owner}';
DELETE FROM nora_runtime.notifications WHERE account_id='{owner}';
DELETE FROM nora_runtime.notification_preferences WHERE account_id='{owner}';
UPDATE nora_runtime.automation_runs SET source_event_id=null,event_rule_id=null,causal_root_id=null WHERE task_id='{task}';
UPDATE nora_runtime.missions SET automation_run_id=null WHERE session_id='{session}';
DELETE FROM nora_runtime.automation_runs WHERE task_id='{task}';
DELETE FROM nora_runtime.domain_events WHERE session_id='{session}';
DELETE FROM nora_runtime.automations WHERE id='{task}';
DELETE FROM nora_runtime.event_roots WHERE id IN(SELECT root_id FROM qa_roots) AND NOT EXISTS(SELECT 1 FROM nora_runtime.domain_events e WHERE e.root_id=event_roots.id) AND NOT EXISTS(SELECT 1 FROM nora_runtime.automation_runs r WHERE r.causal_root_id=event_roots.id);
COMMIT;"""
clean=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-qAtc",sql],capture_output=True,text=True)
if clean.returncode:report["passed"]=False;report["errors"].append("SYNTHETIC_CLEANUP_PENDING")
else:report["checks"].update(syntheticNotificationsPreferencesAndTaskRemoved=True,noApiReservation=True,noRealPushSubscriptionTouched=True)
folder=root/"qualification/notifications";folder.mkdir(parents=True,exist_ok=True)
user=pwd.getpwnam("nora");os.chown(folder,user.pw_uid,user.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,user.pw_uid,user.pw_gid)
print(json.dumps(report));raise SystemExit(0 if report["passed"] else 1)
