#!/usr/bin/env bash
# Read-only preflight. Does not install packages, activate UFW or restart services.
set -euo pipefail
python3 - <<'PY'
import json, pathlib, shutil, subprocess
checks = {}
release = {}
for line in pathlib.Path('/etc/os-release').read_text().splitlines():
    if '=' in line:
        key,value=line.split('=',1); release[key]=value.strip('"')
checks['system'] = {key:release.get(key) for key in ['ID','VERSION_ID']}
commands={
    'node':['node','--version'], 'docker':['docker','--version'],
    'compose':['docker','compose','version','--short'], 'codex':['codex','--version'],
    'caddy':['caddy','version'], 'ufw':['ufw','--version'],
    'git':['git','--version'], 'systemd':['systemctl','--version'],
    'bubblewrap':['bwrap','--version'],
}
for name,args in commands.items():
    if not shutil.which(args[0]):
        checks[name]={'available':False};continue
    try:
        result=subprocess.run(args,capture_output=True,text=True,timeout=8,
            env={'PATH':'/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin','LANG':'C'})
        checks[name]={'available':result.returncode==0}
        if result.returncode==0 and result.stdout.strip():
            checks[name]['version']=result.stdout.strip().splitlines()[0][:200]
    except (subprocess.SubprocessError,OSError):checks[name]={'available':False}
checks['deployment']={'nativeInstallerReady':False,'systemdUnitsQualified':False,
    'note':'Inspection only. No configuration or host service changed.'}
print(json.dumps(checks,indent=2))
PY
