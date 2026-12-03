#!/usr/bin/env python3
"""Qualify only nonce-scoped synthetic MCP connections; always remove the proxy and revoke QA."""
import json,os,pwd,secrets,signal,subprocess,sys
from pathlib import Path
from datetime import datetime,timezone

if os.geteuid()!=0 or "--fixture-only" not in sys.argv:
 raise SystemExit("Operator fixture-only mode required")
root=Path(__file__).resolve().parents[1]
nonce=secrets.token_hex(12)
prefix="/_qa/mcp/"+nonce
base="https://dev.natio.re"+prefix
site=Path("/etc/caddy/sites-enabled/dev.natio.re.caddy")
if not site.is_file() or site.is_symlink() or site.stat().st_uid!=0:
 raise SystemExit("Expected root-owned site")
backup=Path("/var/backups/nora")/("mcp-qa-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%f"))
backup.mkdir(parents=True,mode=0o700)
before=site.read_text()
saved=backup/"site.caddy";saved.write_text(before);saved.chmod(0o600)
auth_module=(Path("/opt/nora/web-current")/"dist/server/interfaces/http/browser-auth.js").as_uri()
env={**os.environ,"NORA_OPERATOR_QA":"mcp-fixture","NORA_QA_AUTH_MODULE":auth_module}
fixture=None;block="";credentials=None;browser_passed=False;runtime_passed=False;revoked=False;restored=False
log=open(backup/"qualification.log","xb");os.chmod(log.name,0o600)
def run(args,**kw):
 return subprocess.run(args,cwd=root,check=True,**kw)
def caddy():
 run(["caddy","validate","--config","/etc/caddy/Caddyfile"],stdout=log,stderr=log)
 run(["systemctl","reload","caddy"],stdout=log,stderr=log)
try:
 fixture=subprocess.Popen(["runuser","-u","nora","--","/usr/local/bin/node","tests/e2e/mcp-live-server.mjs",base],cwd=root,stdout=subprocess.PIPE,stderr=log,start_new_session=True)
 port=json.loads(fixture.stdout.readline())["port"]
 if not isinstance(port,int) or not 1024<=port<=65535:raise RuntimeError("Invalid fixture port")
 block="  # mcp-fixture-"+nonce+"\n  @mcp_qa_"+nonce+" path "+prefix+"/* /.well-known/oauth-authorization-server"+prefix+"/auth /.well-known/openid-configuration"+prefix+"/auth\n  handle @mcp_qa_"+nonce+" {\n    reverse_proxy 127.0.0.1:"+str(port)+"\n  }\n"
 marker="  handle /ui/* {"
 if before.count(marker)!=1:raise RuntimeError("Ambiguous UI route")
 site.write_text(before.replace(marker,block+marker,1));caddy()
 issued=run(["runuser","-u","nora-web","--","env","NORA_OPERATOR_QA=mcp-fixture","NORA_QA_AUTH_MODULE="+auth_module,"/usr/local/bin/node","--input-type=module"],input=(root/"scripts/issue-mcp-qa-session.mjs").read_bytes(),stdout=subprocess.PIPE,stderr=log)
 credentials=issued.stdout
 if not isinstance(json.loads(credentials).get("token"),str):raise RuntimeError("Invalid QA issue")
 browser=subprocess.run(["runuser","-u","nora","--","env","PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright","/usr/local/bin/node","tests/e2e/mcp-connections-live.mjs","--fixture-only","--fixture-base",base],cwd=root,input=credentials,stdout=log,stderr=log)
 browser_passed=browser.returncode==0
 runtime=subprocess.run(["/usr/local/bin/node","scripts/qualify-mcp-runtime.mjs",base],cwd=root,env=env,input=credentials,stdout=log,stderr=log)
 runtime_passed=runtime.returncode==0
finally:
 if credentials:
  try:
   source='import {BrowserAuth} from "'+auth_module+'"; let raw="";for await(const c of process.stdin)raw+=c;const value=JSON.parse(raw);raw="";const auth=new BrowserAuth("/var/lib/nora/web",600000);await auth.init();await auth.logout(value.token);process.stdout.write(JSON.stringify({revoked:!(await auth.valid(value.token))}));'
   result=subprocess.run(["runuser","-u","nora-web","--","/usr/local/bin/node","--input-type=module","-e",source],cwd=root,input=credentials,stdout=subprocess.PIPE,stderr=log)
   revoked=result.returncode==0 and json.loads(result.stdout).get("revoked") is True
  except Exception:
   revoked=False
  credentials=None
 try:
  current=site.read_text()
  if block and block in current:site.write_text(current.replace(block,"",1))
  caddy();restored=not block or block not in site.read_text()
 finally:
  if fixture:
   try:os.killpg(fixture.pid,signal.SIGTERM)
   except ProcessLookupError:pass
   try:fixture.wait(timeout=5)
   except subprocess.TimeoutExpired:
    os.killpg(fixture.pid,signal.SIGKILL);fixture.wait()
 log.close()
 output=root/"output/playwright/mcp-connections";output.mkdir(parents=True,exist_ok=True)
 report={"passed":browser_passed and runtime_passed and revoked and restored,"fixtureOnly":True,"modelCalls":0,"browserPassed":browser_passed,"runtimePassed":runtime_passed,"qaSessionRevoked":revoked,"temporaryProxyRemoved":restored,"fixtureProcessStopped":fixture is None or fixture.poll() is not None,"privateBackup":True}
 (output/"live.json").write_text(json.dumps(report,indent=2)+"\n")
 owner=pwd.getpwnam("nora")
 for name in ["live.json","live-browser.json","live-runtime.json"]:
  p=output/name
  if p.is_file():os.chown(p,owner.pw_uid,owner.pw_gid)
 print(json.dumps(report))
if not report["passed"]:raise SystemExit("Synthetic MCP qualification failed; private diagnostics retained in backup directory")
