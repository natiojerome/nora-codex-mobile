#!/usr/bin/env python3
"""Read-only verification of the automatic backup explicitly requested by the owner."""
import json,os,pwd,subprocess
from pathlib import Path
if os.geteuid()!=0:raise SystemExit("Operator root required")
workspace=Path(__file__).resolve().parents[1]
source=r'''
import {readFile} from "node:fs/promises";
import {setTimeout as delay} from "node:timers/promises";
import {LocalAccountProfiles} from "/opt/nora/web-current/dist/server/modules/accounts/profiles.js";
import {McpData} from "/opt/nora/web-current/dist/server/modules/mcp-connections/data/client.js";
const report={at:new Date().toISOString(),passed:false,readOnlyVerifier:true,modelCalls:0,localConversations:0,backedConversations:0,userMessages:0,assistantMessages:0,verifiedRemoteMessages:0,archivedEmptyConversations:0,errors:[]};
try {
 const account=new LocalAccountProfiles("/var/lib/nora/web/account");await account.init();
 const owner=account.state().account?.id;if(!owner||!account.credential("conversations"))throw Error("CONNECTION_REQUIRED");
 const token=(await readFile("/etc/nora/web-api-token","utf8")).trim();
 const api=async path=>{const r=await fetch("http://127.0.0.1:8787/v1"+path,{headers:{Authorization:"Bearer "+token,"X-Nora-Profile":owner},signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("API_READ_FAILED");return r.json();};
 let status;
 for(let i=0;i<180;i++){
  status=await api("/conversations/sync?accountId="+owner);
  if(status.errors>0)throw Error("SYNC_INCIDENT");
  if(status.pending===0)break;
  if(i===179)throw Error("SYNC_TIMEOUT");
  await delay(2000);
 }
 const data=new McpData(name=>account.credential(name));
 let sessions=[],after;
 do {const p=await api("/sessions?limit=100"+(after?"&after="+after:""));sessions.push(...p.items);after=p.nextAfter;}while(after);
 sessions=sessions.filter(s=>!s.project||s.project.accountId===owner);
 report.localConversations=sessions.length;
 const bindings=new Map(status.bindings.map(b=>[b.sessionId,b.remoteId]));
 const remoteIds=new Set();
 const frequencies=messages=>{const result={};for(const m of messages){const k=JSON.stringify([m.role,m.content]);result[k]=(result[k]??0)+1;}return result;};
 for(const session of sessions){
  const remoteId=bindings.get(session.id);if(!remoteId||remoteIds.has(remoteId))throw Error("MAPPING_MISSING_OR_DUPLICATED");remoteIds.add(remoteId);
  const thread=await data.call("conversations_get",{id:remoteId});
  if(thread.title!==session.title)throw Error("TITLE_NOT_SYNCED");
  if(session.project&&(thread.projectRef?.id!==session.project.id||thread.projectRef?.namespace!=="nora-projects"))throw Error("PROJECT_NOT_SYNCED");
  let missions=[],cursor;
  do {const p=await api("/missions?sessionId="+session.id+"&limit=100"+(cursor?"&after="+cursor:""));missions.push(...p.items);cursor=p.nextAfter;}while(cursor);
  const expected=[];for(const m of missions){expected.push({role:"user",content:m.displayPrompt??m.prompt});report.userMessages++;if(m.status==="succeeded"&&m.result!==null){expected.push({role:"assistant",content:m.result});report.assistantMessages++;}}
  let messages=[],position;
  do {const p=await data.call("conversations_messages",{conversationId:remoteId,limit:100,...(position?{after:position}:{})});messages.push(...p.items);position=p.nextAfter;}while(position!==null&&position!==undefined);
  const detail=await api("/sessions/"+session.id),imported=detail.imported;
  let recent=messages;
  if(imported){
   for(const seed of imported.messages){
    const original=messages.find(m=>m.sequence===seed.sequence);
    if(!original||original.role!==seed.role||!(imported.truncated?original.content.endsWith(seed.content):original.content===seed.content))throw Error("IMPORTED_SNAPSHOT_CHANGED");
   }
   report.verifiedRemoteMessages+=imported.messages.length;
   report.omittedHistoricalMessages=(report.omittedHistoricalMessages??0)+imported.through-imported.messages.length;
   recent=messages.filter(m=>m.sequence>imported.through);
  }
  const local=frequencies(expected),remote=frequencies(recent);
  if(expected.length!==recent.length||Object.keys(local).some(k=>local[k]!==remote[k]))throw Error("MESSAGES_MISSING_OR_DUPLICATED");
  report.verifiedRemoteMessages+=recent.length;report.backedConversations++;
 }
 for(const binding of status.bindings.filter(b=>b.draft&&!b.deleted&&b.remoteId)){
  const r=await data.call("conversations_get",{id:binding.remoteId});if(r.status!=="archived"||r.lastSequence!==0)throw Error("EMPTY_COPY_NOT_ARCHIVED");report.archivedEmptyConversations++;
 }
 if(report.backedConversations!==status.conversations)throw Error("CONVERSATION_COUNT_CHANGED");
 report.passed=true;
}catch(e){report.errors.push(/^[A-Z_]+$/.test(e.message)?e.message:"BACKUP_VERIFICATION_FAILED");}
console.log(JSON.stringify(report));process.exitCode=report.passed?0:1;
'''
result=subprocess.run(["runuser","-u","nora-web","--","node","--input-type=module"],input=source,text=True,capture_output=True,cwd="/opt/nora/web-current")
try:report=json.loads(result.stdout)
except Exception:raise SystemExit("Automatic backup verifier failed without exposing credentials")
folder=workspace/"qualification/conversation-sync";folder.mkdir(parents=True,exist_ok=True)
owner=pwd.getpwnam("nora")
os.chown(folder,owner.pw_uid,owner.pw_gid)
output=folder/"live.json";output.write_text(json.dumps(report,indent=2)+"\n");os.chown(output,owner.pw_uid,owner.pw_gid)
print(json.dumps(report));raise SystemExit(result.returncode)
