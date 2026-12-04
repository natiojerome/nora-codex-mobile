#!/usr/bin/env python3
"""Operator-only HTTP qualification in an isolated synthetic profile, cleaned in finally."""
from pathlib import Path
import json,os,shlex,subprocess,urllib.request,urllib.error,uuid,pwd

def main():
    if os.geteuid()!=0:raise SystemExit("Root required")
    root=Path(__file__).resolve().parents[1]
    values=dict(line.split("=",1) for line in Path("/etc/nora/api.env").read_text().splitlines() if "=" in line and not line.startswith("#"))
    token_path=shlex.split(values["NORA_API_TOKEN_FILE"])[0]
    token=Path(token_path).read_text().strip()
    owner=str(uuid.uuid4());other=str(uuid.uuid4());agent="a-"+str(uuid.uuid4())
    report={"passed":False,"isolatedSyntheticProfile":True,"modelCalls":0,"missionWrites":0,"cleaned":False}
    def call(method,path,value=None,expected=200,account=owner):
        request=urllib.request.Request("http://127.0.0.1:8787/v1"+path,data=json.dumps(value).encode() if value is not None else None,headers={"Authorization":"Bearer "+token,"x-nora-profile":account,"Content-Type":"application/json"},method=method)
        try:
            with urllib.request.urlopen(request,timeout=20) as response:status=response.status;result=json.load(response)
        except urllib.error.HTTPError as error:
            status=error.code;result=json.loads(error.read())
        if status!=expected:raise RuntimeError("Unexpected qualification status: "+str(status))
        return result
    def apply(kind,version,value=None,key=None,status=200):
        data={"id":key or str(uuid.uuid4()),"operation":{"type":kind,"agentId":agent,"expectedVersion":version}}
        if value is not None:data["operation"]["value"]=value
        return call("POST","/team/operations",data,status)
    try:
        initial=call("GET","/team")
        assert initial["management"] and initial["version"]==0
        call("POST","/team/operations",{"id":str(uuid.uuid4()),"operation":{"type":"delete","agentId":"principal","expectedVersion":0}},404)
        base=initial["agents"][0]
        value={"enabled":True,"personality":"Profil synthétique de qualification, aucun appel de modèle.","skills":[],"executionPolicy":"read-only","definition":{"name":"Qualification","role":"Test isolé","avatar":"jules","guide":base["guide"]},"routing":{"mode":"inherit"}}
        key=str(uuid.uuid4())
        first=apply("create",0,value,key);assert first["version"]==1
        assert next(a for a in first["agents"] if a["id"]==agent)["executionPolicy"]=="read-only"
        assert apply("create",0,value,key)["version"]==1
        assert call("GET","/team/operations/"+key)["applied"]
        assert not any(a["id"]==agent for a in call("GET","/team",account=other)["agents"])
        value["definition"]["name"]="Qualification modifiée"
        value["executionPolicy"]="workspace-write"
        second=apply("update",1,value);assert second["version"]==2
        apply("update",1,value,status=409)
        deleted=apply("delete",2);assert not any(a["id"]==agent for a in deleted["agents"])
        assert any(a["id"]==agent for a in deleted["archived"])
        restored=apply("restore",3);assert any(a["id"]==agent and a["name"]=="Qualification modifiée" for a in restored["agents"])
        assert next(a for a in restored["agents"] if a["id"]==agent)["executionPolicy"]=="workspace-write"
        report.update(principalProtected=True,executionPolicyPersists=True,passed=True,crudRealHttp=True,receiptReplay=True,conflict=True,separateProfile=True,restoreSameIdentity=True)
    finally:
        sql="BEGIN;DELETE FROM nora_runtime.dev_team_operations WHERE account_id='"+owner+"';DELETE FROM nora_runtime.dev_team_settings WHERE account_id='"+owner+"';COMMIT;"
        subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-c",sql],check=True,capture_output=True)
        report["cleaned"]=True
        output=root/"output/playwright/team-catalog/real-api.json";output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(report,indent=2)+"\n")
        user=pwd.getpwnam("nora");os.chown(output,user.pw_uid,user.pw_gid)
        print(json.dumps(report))
if __name__=="__main__":main()
