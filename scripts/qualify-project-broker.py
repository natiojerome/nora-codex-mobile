#!/usr/bin/env python3
"""Operator-only disposable workspace qualification through the deployed broker."""
from pathlib import Path
import http.client, socket, json, uuid, subprocess, shutil, os
if os.geteuid()!=0: raise SystemExit('Root operator required')
root=Path('/srv/nora/projects')
identity={'id':str(uuid.uuid4()),'accountId':str(uuid.uuid4())}
payload={**identity,'name':'Disposable operator qualification','objective':'Verify filesystem isolation only'}
def call():
 connection=http.client.HTTPConnection('localhost',timeout=25)
 connection.sock=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM)
 connection.sock.settimeout(25);connection.sock.connect('/run/nora-engine-setup/control.sock')
 try:
  connection.request('POST','/workspaces/project',body=json.dumps(payload),headers={'Content-Type':'application/json'})
  response=connection.getresponse();value=json.loads(response.read())
  if response.status!=200: raise RuntimeError('Broker prepare failed: '+str(response.status))
  return value
 finally: connection.close()
folder=None
report={'passed':False,'modelCalls':0,'deployed':True,'temporaryWorkspaceRemoved':False,'checks':{}}
try:
 value=call(); name=value.get('workspace','')
 if not name.startswith('p-') or len(name)!=66 or not all(c in '0123456789abcdef' for c in name[2:]):raise RuntimeError('Invalid workspace identifier')
 folder=root/name
 marker=json.loads((folder/'.nora-project.json').read_text())
 if any(marker[k]!=identity[k] for k in identity):raise RuntimeError('Identity mismatch')
 if call()!=value:raise RuntimeError('Not idempotent')
 for user in ['nora-api','nora-engine']:
  subprocess.run(['runuser','-u',user,'--','test','-r',str(folder/'AGENTS.md')],check=True)
  if subprocess.run(['runuser','-u',user,'--','test','-w',str(folder)],check=False).returncode==0:raise RuntimeError('Workspace unexpectedly writable')
 report['checks']={'brokerPrepareAndReuse':True,'apiAndEngineCanRead':True,'apiAndEngineCannotWriteDirectory':True,'ownerIdentityVerified':True}
 report['passed']=True
finally:
 if folder and folder.parent==root and not folder.is_symlink():
  marker=json.loads((folder/'.nora-project.json').read_text())
  if all(marker[k]==identity[k] for k in identity):
   shutil.rmtree(folder);report['temporaryWorkspaceRemoved']=True
 output=Path(__file__).resolve().parents[1]/'qualification/native/project-broker-live.json'
 output.write_text(json.dumps(report,indent=2)+'\n')
 subprocess.run(['chown','nora:nora',str(output)],check=True)
print(json.dumps(report))
