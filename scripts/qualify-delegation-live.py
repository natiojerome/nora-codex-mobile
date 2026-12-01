#!/usr/bin/env python3
"""Opt-in ChatGPT-only smoke: one specialist, readonly, no API fallback."""
from pathlib import Path
import json,os,pwd,subprocess,sys
if os.geteuid()!=0 or '--live' not in sys.argv:raise SystemExit('Operator root and --live required')
root=Path(__file__).resolve().parents[1]
fixture=None
if '--verify-existing' in sys.argv:
 sql="SELECT json_build_object('sessionId',s.id,'parentId',m.id,'childId',c.id) FROM nora_runtime.sessions s JOIN nora_runtime.missions m ON m.session_id=s.id JOIN nora_runtime.missions c ON c.delegation_parent=m.id WHERE s.title LIKE 'QA délégation réelle %' AND m.prompt LIKE 'Essai technique autorisé et borné.%' AND m.status='succeeded' AND c.status='succeeded' AND m.policy='read-only' AND c.policy='read-only' AND m.engine->>'provider'='chatgpt' AND c.engine->>'provider'='chatgpt' AND c.specialist->>'id'='iris' ORDER BY m.created_at DESC LIMIT 1"
 r=subprocess.run(['docker','exec','nora-native-postgres-1','psql','-U','nora_owner','-d','nora','-Atc',sql],check=True,capture_output=True,text=True)
 fixture=json.loads(r.stdout)
source=r'''
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {LocalAccountProfiles} from '/opt/nora/web-current/dist/server/modules/accounts/profiles.js';
import {BrowserAuth} from '/opt/nora/web-current/dist/server/interfaces/http/browser-auth.js';
const profiles=new LocalAccountProfiles('/var/lib/nora/web/account');await profiles.init();const owner=profiles.state().account?.id;
if(!owner)throw Error('ACCOUNT_REQUIRED');
const auth=new BrowserAuth('/var/lib/nora/web',300000);await auth.init();const cookie=await auth.issue(owner);
const report={passed:false,realModel:true,apiFallback:false,provider:null,model:null,checks:{},errors:[]};let sessionId,missionId;
const fixture=JSON.parse(process.env.NORA_QA_FIXTURE??'null');
const ui=async(path,method='GET',body,key)=>{const r=await fetch('https://dev.natio.re/ui'+path,{method,headers:{Cookie:auth.cookie(cookie),Origin:'https://dev.natio.re','X-Nora-Account':owner,...(body===undefined?{}:{'Content-Type':'application/json'}),...(key?{'Idempotency-Key':key}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});const value=await r.json();if(!r.ok)throw Error(value.error?.code??'HTTP_ERROR');return value;};
try{
 const status=await ui('/engine');if(status.profile?.provider!=='chatgpt'||!status.providers.find(p=>p.id==='chatgpt')?.connected||status.busy)throw Error('CHATGPT_IDLE_REQUIRED');
 report.provider='chatgpt';report.model=status.profile.model;
 const models=await ui('/engine/models?provider=chatgpt');const choices=Array.isArray(models)?models:models.items??models.models;
 const model=choices?.find(m=>m.id===status.profile.model);if(!model)throw Error('MODEL_NOT_AVAILABLE');
 const engine={provider:'chatgpt',model:model.id,effort:model.efforts.includes('low')?'low':model.defaultEffort};
 const team=await ui('/team');if(!team.agents.find(a=>a.id==='iris'&&a.enabled))throw Error('IRIS_REQUIRED');
 if(fixture){
  sessionId=fixture.sessionId;missionId=fixture.parentId;
  await ui('/sessions/'+sessionId+'/restore','POST',{});
  const parent=await ui('/missions/'+missionId),child=await ui('/missions/'+fixture.childId),context=await ui('/missions/'+missionId+'/delegation');
  const events=await ui('/missions/'+fixture.childId+'/events');
  report.model=parent.engine.model;
  const code=parent.prompt.match(/DESIGN_OK_[a-f0-9]{8}/)?.[0];
  if(!code||parent.status!=='succeeded'||child.status!=='succeeded'||context.steps.length!==1||child.engine.provider!=='chatgpt'||parent.engine.model!==child.engine.model||!parent.result.includes(code)||!child.result.includes(code)||!events.items.length)throw Error('LIVE_DELEGATION_FAILED');
  report.checks={actualDynamicDelegation:true,oneRealSpecialist:true,noraResumedWithRealReport:true,readOnlyAndSameModel:true,childHttpReadAndEvents:true,rootAttempts:parent.attempt,childAttempts:child.attempt,additionalModelCalls:0};report.passed=true;
 }else{
 sessionId=randomUUID();const session=await ui('/sessions/'+sessionId,'PUT',{workspace:'demo'});
 await ui('/sessions/'+sessionId,'PATCH',{title:'QA délégation réelle '+randomUUID(),policy:'read-only',engine});
 const nonce='DESIGN_OK_'+randomUUID().slice(0,8);
 const prompt=`Essai technique autorisé et borné. Ne lis aucun fichier, ne lance aucune commande et ne contacte aucun service externe. Utilise nora_delegate exactement une fois avec un seul step agentId iris, objective "Réponds uniquement ${nonce}. Aucun fichier, commande ou outil : c'est un contrôle technique, pas une mission de design.", context "Texte synthétique de qualification, lecture seule." Puis termine ton tour immédiatement sans prétendre avoir reçu le résultat. Lors de la reprise avec le rapport d'Iris, réponds uniquement ${nonce} si le rapport contient ce code, sinon indique l'échec. Ne crée aucune autre délégation.`;
 const mission=await ui('/missions','POST',{sessionId,workspace:session.workspace,prompt,policy:'read-only',maxAttempts:1,engine},randomUUID());missionId=mission.id;
 let final;
 for(let i=0;i<100;i++){final=await ui('/missions/'+missionId);if(!['queued','running'].includes(final.status))break;await delay(2000);}
 const context=await ui('/missions/'+missionId+'/delegation');
 if(final?.status!=='succeeded'||context.steps.length!==1||context.steps[0].agentId!=='iris'||context.steps[0].status!=='succeeded'||!context.steps[0].result?.includes(nonce)||!final.result?.includes(nonce))throw Error('LIVE_DELEGATION_FAILED');
 const child=await ui('/missions/'+context.steps[0].id);
 if(child.engine?.provider!=='chatgpt'||child.engine.model!==engine.model||child.policy!=='read-only')throw Error('SNAPSHOT_CHANGED');
 report.checks={actualDynamicDelegation:true,oneRealSpecialist:true,noraResumedWithRealReport:true,readOnlyAndSameModel:true,rootAttempts:final.attempt,childAttempts:child.attempt};report.passed=true;
 }
}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:'LIVE_DELEGATION_FAILED');}
finally{
 try{
  if(missionId){let m=await ui('/missions/'+missionId);if(['queued','running'].includes(m.status)){await ui('/missions/'+missionId+'/cancel','POST',{});for(let i=0;i<15;i++){m=await ui('/missions/'+missionId);if(!['queued','running'].includes(m.status))break;await delay(1000);}}}
  if(sessionId){await ui('/sessions/'+sessionId,'DELETE');report.checks.testThreadArchived=true;}
 }catch{report.passed=false;report.errors.push('FIXTURE_CLEANUP_PENDING');}
 await auth.logout(cookie);report.checks.qaRevoked=true;
}
console.log(JSON.stringify(report));process.exitCode=report.passed?0:1;
'''
r=subprocess.run(['runuser','-u','nora-web','--','node','--input-type=module'],input=source,text=True,capture_output=True,cwd='/opt/nora/web-current',timeout=300,env={**os.environ,'NORA_QA_FIXTURE':json.dumps(fixture)})
try:report=json.loads(r.stdout)
except Exception:raise SystemExit('Live delegation qualification failed; credentials not printed')
folder=root/'qualification/routing';folder.mkdir(parents=True,exist_ok=True)
u=pwd.getpwnam('nora');os.chown(folder,u.pw_uid,u.pw_gid)
p=folder/'delegation-live.json';p.write_text(json.dumps(report,indent=2)+'\n');os.chown(p,u.pw_uid,u.pw_gid)
print(json.dumps(report));raise SystemExit(r.returncode)
