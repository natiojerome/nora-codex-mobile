import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash, randomInt } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const root=path.dirname(new URL(import.meta.url).pathname);
const model='nvidia/nemotron-3-ultra-550b-a55b:free';
const secretFile='/var/lib/personal-harness/lab/api-keys.json';
const secretStat=await stat(secretFile);
assert.equal(secretStat.mode&0o077,0,'Credential source must be private');
const key=JSON.parse(await readFile(secretFile,'utf8')).openrouter;
assert(key);
const clean=value=>String(value).replaceAll(key,'[REDACTED]').replace(/Bearer\s+\S+/gi,'Bearer [REDACTED]').replace(/sk-[\w-]+/g,'[REDACTED]');
const configPath=path.join(os.homedir(),'.codex','config.toml');
const originalConfig=await readFile(configPath).catch(()=>Buffer.alloc(0));
const hash=x=>createHash('sha256').update(x).digest('hex');

class Rpc {
  constructor(home){
    this.next=0;this.pending=new Map();this.events=[];this.stderr='';
    this.proc=spawn('codex',['app-server','--stdio'],{env:{...process.env,CODEX_HOME:home,VOICE_TEST_OPENROUTER_API_KEY:key},stdio:['pipe','pipe','pipe']});
    let buffer='';
    this.proc.stdout.on('data',chunk=>{buffer+=chunk;let pos;while((pos=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,pos);buffer=buffer.slice(pos+1);let msg;try{msg=JSON.parse(line);}catch{continue;}
      if(msg.id!==undefined&&this.pending.has(msg.id)){const p=this.pending.get(msg.id);clearTimeout(p.timer);this.pending.delete(msg.id);msg.error?p.reject(new Error(clean(msg.error.message))):p.resolve(msg.result);}
      else if(msg.method&&msg.id===undefined)this.events.push(msg);
      else if(msg.id!==undefined)this.proc.stdin.write(JSON.stringify({id:msg.id,error:{code:-32601,message:'No interactive callbacks in this isolated test'}})+'\n');
    }});
    this.proc.stderr.on('data',d=>{this.stderr+=clean(d).slice(0,4000);});
  }
  call(method,params,timeout=30000){const id=++this.next;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('RPC timeout: '+method));},timeout);this.pending.set(id,{resolve,reject,timer});this.proc.stdin.write(JSON.stringify({id,method,params})+'\n');});}
  async initialize(){await this.call('initialize',{clientInfo:{name:'nora_voice_qualification',version:'0.1'},capabilities:{experimentalApi:true}});this.proc.stdin.write(JSON.stringify({method:'initialized'})+'\n');}
  async waitFor(predicate,timeout){const start=performance.now();while(performance.now()-start<timeout){const hit=this.events.find(predicate);if(hit)return hit;await new Promise(r=>setTimeout(r,100));}throw Error('Event timeout');}
  async close(){for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Closing'));}this.pending.clear();this.proc.stdin.end();this.proc.kill('SIGTERM');await new Promise(r=>{const t=setTimeout(()=>{this.proc.kill('SIGKILL');r();},1500);this.proc.once('exit',()=>{clearTimeout(t);r();});});}
}

await mkdir(path.join(root,'audio'),{recursive:true});
await mkdir(path.join(root,'workspace'),{recursive:true});
const modelCatalog=await fetch('https://openrouter.ai/api/v1/models',{signal:AbortSignal.timeout(20000)}).then(r=>r.json());
const entry=modelCatalog.data.find(x=>x.id===model);
assert(entry,'Requested model must still exist');
assert(Number(entry.pricing.prompt)===0&&Number(entry.pricing.completion)===0&&Number(entry.pricing.request??0)===0,'Only zero-price model permitted');
const cache=path.join(os.homedir(),'.cache','nora-voice-test');await mkdir(cache,{recursive:true});
const home=await mkdtemp(path.join(cache,'codex-'));
await writeFile(path.join(home,'config.toml'),`model = "${model}"\nmodel_provider = "openrouter_voice_test"\nmodel_reasoning_effort = "low"\napproval_policy = "never"\nsandbox_mode = "read-only"\n[model_providers.openrouter_voice_test]\nname = "OpenRouter qualification"\nbase_url = "https://openrouter.ai/api/v1"\nenv_key = "VOICE_TEST_OPENROUTER_API_KEY"\nwire_api = "responses"\nrequest_max_retries = 0\nstream_max_retries = 0\n[features]\napps = false\nplugins = false\nmemories = false\nmulti_agent = false\nbrowser_use = false\nimage_generation = false\nshell_snapshot = false\n[analytics]\nenabled = false\n`);
let rpc;
const result={at:new Date().toISOString(),cli:'0.167.0',model,provider:'OpenRouter',pricingVerifiedZero:true,chatgptCredentialsCopied:false};
try{
  rpc=new Rpc(home);await rpc.initialize();
  const native=await rpc.call('thread/start',{model,modelProvider:'openrouter_voice_test',cwd:path.join(root,'workspace'),ephemeral:true,approvalPolicy:'never',sandbox:'read-only',baseInstructions:'Test isolé. Ne contacte aucun service externe. Aucune donnée personnelle.'});
  const id=native.thread.id;const since=rpc.events.length;
  try{
    const started=await rpc.call('thread/realtime/start',{threadId:id,outputModality:'audio',transport:{type:'websocket'},version:'v3',includeStartupContext:false},45000);
    result.native={startResponse:started};
    const event=await rpc.waitFor(e=>['thread/realtime/error','thread/realtime/started','thread/realtime/closed'].includes(e.method)&&e.params.threadId===id,45000);
    result.native.firstEvent={method:event.method,params:event.params};
    result.native.audioProduced=rpc.events.slice(since).some(e=>e.method==='thread/realtime/outputAudio/delta');
    await rpc.call('thread/realtime/stop',{threadId:id},5000).catch(()=>{});
  }catch(e){result.native={started:false,error:clean(e.message),audioProduced:false};}
  result.native.events=rpc.events.slice(since).filter(e=>e.method.includes('realtime')).map(e=>({method:e.method,...(e.method.includes('error')?{message:clean(e.params.message)}:{})}));
  await writeFile(path.join(root,'native-probe.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({native:result.native}));

  if(process.argv.includes('--native-only'))process.exitCode=0;
  else {
    const transcript=(await readFile(path.join(root,'audio','input.txt'),'utf8')).trim();
    assert(transcript.length>15,'A real ASR transcript is required');
    const code=String(randomInt(1000,10000));
    await writeFile(path.join(root,'workspace','mission.txt'),`Statut : Le dossier est prêt.\nCode : ${code}\n`);
    const instructions='Tu es Nora dans un essai technique isolé. Réponds en français, une seule phrase courte. Lis mission.txt avec un outil pour connaître le statut et le code. Ne modifie rien et ne contacte aucun service. Donne le statut puis le code exact. N’invente aucune donnée.';
    const thread=await rpc.call('thread/start',{model,modelProvider:'openrouter_voice_test',cwd:path.join(root,'workspace'),ephemeral:true,approvalPolicy:'never',sandbox:'read-only',baseInstructions:instructions,developerInstructions:'Ne délègue pas. Tu peux utiliser une commande de lecture pour mission.txt. Aucun sous-agent.'});
    const t0=performance.now(),startAt=rpc.events.length;
    const turn=await rpc.call('turn/start',{threadId:thread.thread.id,input:[{type:'text',text:transcript,text_elements:[]}],effort:'low'},30000);
    const completed=await rpc.waitFor(e=>e.method==='turn/completed'&&e.params.threadId===thread.thread.id&&e.params.turn.id===turn.turn.id,180000);
    const events=rpc.events.slice(startAt);
    const finals=events.filter(e=>e.method==='item/completed'&&e.params.item.type==='agentMessage').map(e=>e.params.item.text);
    const answer=finals.at(-1)??'';
    const tools=events.filter(e=>e.method==='item/completed'&&e.params.item.type==='commandExecution').map(e=>({command:e.params.item.command,exitCode:e.params.item.exitCode,status:e.params.item.status}));
    const usage=events.filter(e=>e.method==='thread/tokenUsage/updated').at(-1)?.params.tokenUsage??null;
    result.pipeline={inputTranscript:transcript,answer,expectedCode:code,codeExact:answer.includes(code),toolReadProven:tools.some(x=>x.command.includes('mission')&&x.exitCode===0),commands:tools,turnStatus:completed.params.turn.status,llmSeconds:Number(((performance.now()-t0)/1000).toFixed(3)),usage,eventTypes:[...new Set(events.map(e=>e.method))],passed:false};
    result.pipeline.passed=result.pipeline.codeExact&&result.pipeline.toolReadProven&&result.pipeline.turnStatus==='completed';
    await writeFile(path.join(root,'audio','answer.txt'),answer+'\n');
    await writeFile(path.join(root,'pipeline-model.json'),JSON.stringify(result,null,2));
    console.log(JSON.stringify({pipeline:result.pipeline}));
    assert(result.pipeline.passed,'The actual Codex/model tool-reading task must pass');
  }
}catch(e){result.error=clean(e.message);await writeFile(path.join(root,'failure.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({error:result.error}));process.exitCode=1;}
finally{
  if(rpc)await rpc.close();
  await rm(home,{recursive:true,force:true});
  const after=await readFile(configPath).catch(()=>Buffer.alloc(0));
  assert.equal(hash(after),hash(originalConfig),'Existing config was not changed');
  await writeFile(path.join(root,'isolation.json'),JSON.stringify({existingConfigUnchanged:true,disposableHomeRemoved:true,chatgptCredentialsCopied:false,keyWrittenToWorkspace:false},null,2));
}
