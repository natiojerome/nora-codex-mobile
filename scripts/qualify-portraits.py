#!/usr/bin/env python3
"""Verify six-portrait preferences through native HTTP using an isolated, cleaned profile."""
from pathlib import Path
import json,os,shlex,subprocess,urllib.request,uuid,pwd

def main():
    if os.geteuid()!=0:raise SystemExit("Root required")
    root=Path(__file__).resolve().parents[1]
    values=dict(line.split("=",1) for line in Path("/etc/nora/api.env").read_text().splitlines() if "=" in line and not line.startswith("#"))
    token=Path(shlex.split(values["NORA_API_TOKEN_FILE"])[0]).read_text().strip()
    owner=str(uuid.uuid4());other=str(uuid.uuid4())
    report={"passed":False,"isolatedSyntheticProfile":True,"modelCalls":0,"cleaned":False}
    def call(method,path,value=None,account=owner):
        request=urllib.request.Request("http://127.0.0.1:8787/v1"+path,data=json.dumps(value).encode() if value is not None else None,headers={"Authorization":"Bearer "+token,"x-nora-profile":account,"Content-Type":"application/json"},method=method)
        with urllib.request.urlopen(request,timeout=20) as response:return json.load(response)
    try:
        for portrait in ["nora","alma","zoe","adam","drone","visiere"]:
            key=str(uuid.uuid4());body={"id":key,"operation":{"type":"preferences","patch":{"assistantAvatar":portrait}}}
            saved=call("POST","/preferences/operations",body)
            assert saved["data"]["preferences"]["assistantAvatar"]==portrait
            assert call("POST","/preferences/operations",body)["version"]==saved["version"]
        assert call("GET","/preferences")["data"]["preferences"]["assistantAvatar"]=="visiere"
        assert call("GET","/preferences",account=other)["data"]["preferences"].get("assistantAvatar") != "visiere"
        report.update(passed=True,sixPortraits=True,receiptReplay=True,persisted=True,profileIsolation=True)
    finally:
        sql="BEGIN;"+"".join("DELETE FROM nora_runtime."+table+" WHERE account_id='"+owner+"';" for table in ["profile_ui_operations","profile_ui_deleted_prompts","profile_ui"])+"COMMIT;"
        subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-v","ON_ERROR_STOP=1","-c",sql],check=True,capture_output=True)
        report["cleaned"]=True
        output=root/"output/playwright/global-audit/real-preferences.json";output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(report,indent=2)+"\n")
        user=pwd.getpwnam("nora");os.chown(output,user.pw_uid,user.pw_gid)
        print(json.dumps(report))
if __name__=="__main__":main()
