#!/usr/bin/env python3
"""Native acceptance on an explicitly isolated localhost installation only."""
import argparse
import hashlib
import http.cookiejar
import json
import os
from pathlib import Path
import re
import ssl
import stat
import subprocess
import sys
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPSHandler, HTTPCookieProcessor

ETC=Path("/etc/nora")


def diagnostics():
    record=json.loads((ETC/"bootstrap.json").read_text()) if (ETC/"bootstrap.json").is_file() else {}
    if record.get("tls")!="internal" or record.get("origin") not in ("https://127.0.0.1","https://localhost"):
        print("Diagnostics publics limités aux VM isolées de qualification.")
        return
    files=sorted(Path("/var/log/nora").glob("installation-*.log"))
    text=files[-1].read_text(errors="replace") if files else "No installation journal."
    units=("nora-api","nora-web","nora-worker","nora-engine-setup","nora-automations")
    command=["journalctl","--no-pager","-o","cat","-n","60"]
    for unit in units:command.extend(["-u",unit])
    journal=subprocess.run(command,capture_output=True,text=True)
    text="\n".join(text.splitlines()[-80:])+"\nNative services:\n"+journal.stdout
    # This host has only installer-generated synthetic state, no connected account.
    text=re.sub(r"postgres(?:ql)?://\S+","[DATABASE_URI]",text,flags=re.I)
    text=re.sub(r"Bearer\s+\S+","Bearer [REDACTED]",text,flags=re.I)
    text=re.sub(r"[A-Za-z0-9_+/=-]{32,}","[REDACTED]",text)
    print(text)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--isolated-host",action="store_true")
    parser.add_argument("--diagnostics",action="store_true")
    args=parser.parse_args()
    if os.geteuid()!=0:raise ValueError("Root required")
    if args.diagnostics:diagnostics();return
    if not args.isolated_host:raise ValueError("--isolated-host is required; this changes a test address.")
    record=json.loads((ETC/"bootstrap.json").read_text())
    if not record.get("completed") or record["tls"]!="internal" or record["origin"]!="https://127.0.0.1":
        raise ValueError("Only a new isolated internal-TLS loopback installation may be qualified.")
    report={"passed":False,"modelCalls":0,"isolatedHost":True,"checks":{}}
    def run(*args,expected=0):
        result=subprocess.run(args,capture_output=True,text=True)
        if result.returncode!=expected:raise ValueError("Qualification command failed: "+Path(args[0]).name)
        return result.stdout
    def read_json(path):return json.loads(Path(path).read_text())
    units=("nora-api","nora-web","nora-worker","nora-engine-setup","nora-automations","caddy")
    run("systemctl","is-active","--quiet",*units)
    report["checks"]["allNativeServicesActive"]=True
    assert Path("/opt/nora/current/install.sh").is_file()
    assert json.loads(run("bash","/opt/nora/current/deploy/ubuntu/bootstrap.sh","--check"))["installed"]
    report["checks"]["canonicalInstallerAvailableInRelease"]=True
    # Real fresh-database schema and receipts, isolated from account onboarding.
    import uuid
    from urllib.request import urlopen
    profile=str(uuid.uuid4());agent="a-"+str(uuid.uuid4());operation=str(uuid.uuid4())
    token=(ETC/"api-token").read_text().strip()
    def api(method,path,value=None,owner=profile):
        headers={"Authorization":"Bearer "+token,"x-nora-profile":owner,"Content-Type":"application/json"}
        data=json.dumps(value).encode() if value is not None else None
        with urlopen(Request("http://127.0.0.1:8787/v1"+path,headers=headers,data=data,method=method),timeout=10) as response:
            return json.load(response)
    try:
        team=api("GET","/team");base=team["agents"][0]
        value={"enabled":True,"personality":"Qualification synthétique.","skills":[],"definition":{"name":"Qualification","role":"Test isolé","avatar":"jules","guide":base["guide"]},"routing":{"mode":"inherit"},"executionPolicy":"read-only"}
        payload={"id":operation,"operation":{"type":"create","agentId":agent,"expectedVersion":0,"value":value}}
        saved=api("POST","/team/operations",payload)
        assert saved["version"]==1 and api("POST","/team/operations",payload)["version"]==1
        assert api("GET","/team/operations/"+operation)["applied"]
        assert next(a for a in api("GET","/team")["agents"] if a["id"]==agent)["executionPolicy"]=="read-only"
        assert not any(a["id"]==agent for a in api("GET","/team",owner=str(uuid.uuid4()))["agents"])
    finally:
        sql="BEGIN;DELETE FROM nora_runtime.dev_team_operations WHERE account_id='"+profile+"';DELETE FROM nora_runtime.dev_team_settings WHERE account_id='"+profile+"';COMMIT;"
        run("docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-c",sql)
    report["checks"]["freshDatabaseRealCrudReceiptsModesAndProfileIsolation"]=True
    sandbox=Path("/var/lib/nora/installation-checks/qualification")
    reports=list(sandbox.rglob("*.json"))
    values=[read_json(p) for p in reports]
    assert any(v.get("passed") and v.get("realCodex") and v.get("modelCalls")==0 for v in values)
    report["checks"]["realCodexSandboxWithoutGeneration"]=True
    context=ssl.create_default_context(cafile="/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt")
    jar=http.cookiejar.CookieJar()
    browser=build_opener(HTTPSHandler(context=context),HTTPCookieProcessor(jar))
    def request(url,method="GET",value=None,origin=None,expected=200):
        headers={"Content-Type":"application/json"}
        if origin:headers["Origin"]=origin
        body=json.dumps(value).encode() if value is not None else None
        try:
            with browser.open(Request(url,headers=headers,data=body,method=method),timeout=10) as response:
                status=response.status;result=json.load(response);cookie=response.headers.get("Set-Cookie","")
        except HTTPError as error:
            status=error.code;result=json.load(error);cookie=""
        assert status==expected
        return result,cookie
    identity,_=request(record["origin"]+"/release.json")
    assert identity["installationId"]==record["installationId"] and identity["sourceCommit"]==record["sha"]
    report["checks"]["ownReleaseOverTrustedIpTls"]=True
    link=ETC/"owner-link-prive"
    assert stat.S_IMODE(link.stat().st_mode)==0o600 and link.stat().st_uid==0
    ticket=urlsplit(link.read_text()).fragment.removeprefix("access=")
    assert re.fullmatch(r"[a-f0-9]{64}",ticket)
    response,cookie=request(record["origin"]+"/ui/session","POST",{"ticket":ticket},record["origin"])
    for token in ("__Host-nora-session=","Secure","HttpOnly","SameSite=Strict"):
        assert token in cookie
    assert "Domain=" not in cookie
    state,_=request(record["origin"]+"/ui/session")
    assert state.get("bootstrapReady") is True
    request(record["origin"]+"/ui/session","POST",{"ticket":ticket},record["origin"],401)
    request(record["origin"]+"/ui/logout","POST",{}, "https://wrong.example",403)
    report["checks"]["oneUseBootstrapSecureHostCookieAndExactOrigin"]=True
    marker=Path("/var/lib/nora/web/installer-qualification-sentinel")
    marker.write_text("SYNTHETIC-PRESERVED");marker.chmod(0o600)
    config=read_json(ETC/"installation.json")
    paths=[ETC/"api-token",ETC/"web-api-token",Path("/var/lib/nora/web/push-vapid.json"),Path("/var/lib/nora/webhooks/master-key")]
    before={str(p):p.read_bytes() for p in paths}
    run("bash","/opt/nora/installer-current/deploy/ubuntu/install-native.sh")
    assert config==read_json(ETC/"installation.json") and record==read_json(ETC/"bootstrap.json")
    assert all(Path(path).read_bytes()==data for path,data in before.items())
    report["checks"]["completedRerunDoesNotRegenerateState"]=True
    run("nora-server","address","http://invalid.example",expected=1)
    assert config==read_json(ETC/"installation.json")
    report["checks"]["invalidAddressCannotChangeState"]=True
    run("nora-server","address","https://localhost","--tls","internal")
    moved=read_json(ETC/"installation.json")
    assert moved["origin"]=="https://localhost"
    assert {k:v for k,v in moved.items() if k!="origin"}=={k:v for k,v in config.items() if k!="origin"}
    assert marker.read_text()=="SYNTHETIC-PRESERVED"
    assert all(Path(path).read_bytes()==data for path,data in before.items())
    response,_=request("https://localhost/ui/session")
    assert response.get("accountRequired") is True and response.get("bootstrapReady") is False
    report["checks"]["addressChangePreservesDataKeysAndSeparatesBrowserOrigin"]=True
    run("nora-server","address","https://127.0.0.1","--tls","internal")
    assert config==read_json(ETC/"installation.json")
    run("systemctl","restart",*units[:-1]);run("systemctl","is-active","--quiet",*units)
    import time
    for _ in range(30):
        try:
            status,_=request("https://127.0.0.1/ui/session")
            if status.get("accountRequired"):break
        except (OSError,ValueError,AssertionError):pass
        time.sleep(1)
    else:raise ValueError("Restart health not confirmed")
    report["checks"]["servicesHealthyAfterRestart"]=True
    report["ubuntu"]=read_json_from_release()
    report["passed"]=True
    marker.unlink()
    print(json.dumps(report))


def read_json_from_release():
    release={}
    for line in Path("/etc/os-release").read_text().splitlines():
        if line.startswith(("ID=","VERSION_ID=")):
            name,value=line.split("=",1);release[name]=value.strip('"')
    import platform
    release["architecture"]=platform.machine()
    return release


if __name__=="__main__":
    try:main()
    except Exception as error:
        print(json.dumps({"passed":False,"error":type(error).__name__,"detail":str(error) if isinstance(error,ValueError) else "Assertion or host qualification failed; inspect isolated diagnostics."}))
        sys.exit(1)
