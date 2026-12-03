#!/usr/bin/env python3
from push_state import push_keys
"""Native services + containerized PostgreSQL. No public API exposure."""
import datetime, json, os, pathlib, pwd, secrets, shutil, subprocess, sys, re
from urllib.parse import urlparse
from private_state import private_directory,private_key
ROOT = pathlib.Path(__file__).resolve().parents[2]
ETC = pathlib.Path('/etc/nora')
def run(args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)
def private(path, value, owner=0):
    fd=os.open(path,os.O_CREAT|os.O_WRONLY|os.O_TRUNC|os.O_NOFOLLOW,0o600)
    os.fchmod(fd,0o600);os.fchown(fd,owner,-1)
    with os.fdopen(fd,'w') as f:f.write(value)
def account(name):
    try: return pwd.getpwnam(name)
    except KeyError:
        run(['useradd','--system','--no-create-home','--shell','/usr/sbin/nologin',name])
        return pwd.getpwnam(name)
def envfile(name, values):
    assert all('\n' not in str(v) and '"' not in str(v) for v in values.values())
    private(ETC/name, ''.join(k+'="'+str(v)+'"\n' for k,v in values.items()))
def unit(name, user, env, command, writable, memory, extra=''):
    text=f"""[Unit]
Description=Neo Nora {name}
After=network-online.target docker.service
Wants=network-online.target
[Service]
Type=simple
User={user}
WorkingDirectory=/opt/nora/current
EnvironmentFile=/etc/nora/{env}
ExecStart={shutil.which('node')} /opt/nora/current/dist/server/app/{command}.js
Restart=on-failure
RestartSec=3
KillMode=control-group
TimeoutStopSec=20
UMask=0077
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ProtectProc=invisible
ReadWritePaths={writable}
MemoryMax={memory}
MemorySwapMax=512M
TasksMax=128
{extra}
[Install]
WantedBy=multi-user.target
"""
    pathlib.Path('/etc/systemd/system/'+name+'.service').write_text(text)
if os.geteuid()!=0: sys.exit('Root required')
if not (ROOT/'dist/server/app/api.js').is_file(): sys.exit('Build the reviewed source first')
ETC.mkdir(mode=0o755,exist_ok=True); ETC.chmod(0o755)
config_path=ETC/'installation.json'
if config_path.exists(): cfg=json.loads(config_path.read_text())
else:
    cfg={'adminPassword':secrets.token_hex(32),'appPassword':secrets.token_hex(32),'token':secrets.token_hex(32),'dbPort':54329,'capacity':1}
    private(config_path,json.dumps(cfg))
origin=os.environ.get('NORA_PUBLIC_ORIGIN') or cfg.get('origin')
if not origin: sys.exit('Set NORA_PUBLIC_ORIGIN=https://your-domain for the first installation')
parsed=urlparse(origin)
if parsed.scheme!='https' or parsed.path not in ['', '/'] or parsed.query or parsed.fragment or parsed.username or parsed.port not in [None,443] or not re.fullmatch(r'[a-zA-Z0-9.-]+',parsed.hostname or ''):sys.exit('Exact HTTPS hostname on port443 required')
cfg['origin']=origin.rstrip('/');private(config_path,json.dumps(cfg))
api=account('nora-api'); web=account('nora-web'); engine=account('nora-engine')
run(['usermod','-aG',engine.pw_name,api.pw_name])
for path,mode,uid,gid in [('/var/lib/nora',0o755,0,0),('/var/lib/nora/engine-profiles',0o755,0,0),('/var/lib/nora/codex',0o700,engine.pw_uid,engine.pw_gid),('/srv/nora/projects',0o755,0,0),('/srv/nora/projects/demo',0o750,engine.pw_uid,engine.pw_gid),('/var/lib/nora/web',0o700,web.pw_uid,web.pw_gid)]:
    dest=pathlib.Path(path);dest.mkdir(parents=True,exist_ok=True);dest.chmod(mode);os.chown(dest,uid,gid)
private_directory(pathlib.Path('/var/lib/nora/personas'),api.pw_uid,api.pw_gid)
private_key(pathlib.Path('/var/lib/nora/webhooks/master-key'),api.pw_uid,api.pw_gid)
push_keys(pathlib.Path('/var/lib/nora/web/push-vapid.json'),web.pw_uid,web.pw_gid,ROOT)
private(ETC/'api-token',cfg['token'],api.pw_uid)
private(ETC/'web-api-token',cfg['token'],web.pw_uid)
# Immutable deployment snapshot; mutable state and credentials stay outside it.
release=pathlib.Path('/opt/nora/releases')/datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%f')
release.mkdir(parents=True)
for name in ['dist','node_modules','profile','packages','mcps']:
    shutil.copytree(ROOT/name,release/name,symlinks=True,ignore=shutil.ignore_patterns('.git','node_modules') if name!='node_modules' else None)
for name in ['package.json','package-lock.json']:shutil.copyfile(ROOT/name,release/name)
if (ROOT/'apps/web/dist/index.html').exists(): shutil.copytree(ROOT/'apps/web/dist',release/'public')
current=pathlib.Path('/opt/nora/current');candidate=current.with_name('next')
if candidate.is_symlink():candidate.unlink()
candidate.symlink_to(release);candidate.replace(current)
# A full installation also advances the independently deployable web gateway.
web_current=pathlib.Path('/opt/nora/web-current');web_next=web_current.with_name('web-next')
if web_next.is_symlink():web_next.unlink()
web_next.symlink_to(release);web_next.replace(web_current)
# Dedicated DB configuration: admin credentials are not given to API or engine.
shutil.copyfile(ROOT/'deploy/postgres/compose.yaml',ETC/'postgres.compose.yaml')
private(ETC/'postgres.env','NORA_DB_ADMIN_PASSWORD='+cfg['adminPassword']+'\nNORA_DB_PORT='+str(cfg['dbPort'])+'\n')
compose=['docker','compose','--env-file',str(ETC/'postgres.env'),'-f',str(ETC/'postgres.compose.yaml')]
run(compose+['up','-d','--wait','--wait-timeout','120'])
base='postgresql://{user}:{password}@127.0.0.1:'+str(cfg['dbPort'])+'/nora'
migration_env={**os.environ,'NORA_MIGRATION_DATABASE_URL':base.format(user='nora_owner',password=cfg['adminPassword']),'NORA_RUNTIME_DATABASE_PASSWORD':cfg['appPassword'],'NORA_CAPACITY':str(cfg['capacity'])}
run([shutil.which('node'),str(current/'dist/server/app/migrate.js')],env=migration_env,cwd=current)
common={'PATH':'/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin','NORA_DATABASE_URL':base.format(user='nora_app',password=cfg['appPassword']),'NORA_WORKSPACES_ROOT':'/srv/nora/projects','NORA_CODEX_HOME':'/var/lib/nora/codex','NORA_INSTRUCTIONS_FILE':'/opt/nora/current/profile/instructions.md','NORA_CAPACITY':cfg['capacity'],'NORA_DB_POOL_SIZE':2,'NORA_MAX_ATTEMPTS':1,'NORA_ALLOW_WORKSPACE_WRITE':'false'}
envfile('api.env',{**common,'NORA_WEBHOOK_KEY_FILE':'/var/lib/nora/webhooks/master-key','NORA_API_HOST':'127.0.0.1','NORA_API_TOKEN_FILE':str(ETC/'api-token')})
worker={**common,'NORA_WEB_TOKEN_FILE':str(ETC/'web-api-token'),'NORA_CODEX_BIN':shutil.which('codex'),'NORA_CODEX_UID':engine.pw_uid,'NORA_CODEX_GID':engine.pw_gid}
provider=ETC/'provider.json'
if provider.exists():
    worker.update(json.loads(provider.read_text()))
envfile('worker.env',worker)
# AppArmor grants user namespaces to this exact pinned native Codex binary only.
npmroot=pathlib.Path(subprocess.check_output(['npm','root','-g'],text=True).strip())
binaries=list(npmroot.glob('@openai/codex/node_modules/@openai/codex-linux-x64/vendor/*/bin/codex'))
if len(binaries)!=1:sys.exit('Pinned Codex executable not found; sandbox profile not installed')
profile=pathlib.Path('/etc/apparmor.d/nora-codex-native')
profile.write_text('abi <abi/4.0>,\ninclude <tunables/global>\nprofile nora-codex-native '+str(binaries[0])+' flags=(unconfined) {\n  userns,\n}\n')
run(['apparmor_parser','-r',str(profile)])
unit('nora-api',api.pw_name,'api.env','api','/tmp /var/lib/nora/personas','128M')
unit('nora-worker','root','worker.env','worker','/tmp /var/lib/nora/codex /var/lib/nora/engine-profiles /srv/nora/projects','512M','CapabilityBoundingSet=CAP_SETUID CAP_SETGID CAP_KILL CAP_DAC_READ_SEARCH')
if (current/'dist/server/app/web.js').exists():
    envfile('web.env',{'NORA_PUSH_KEY_FILE':'/var/lib/nora/web/push-vapid.json','PATH':common['PATH'],'NORA_WEB_ORIGIN':cfg['origin'],'NORA_WEB_TOKEN_FILE':str(ETC/'web-api-token'),'NORA_WEB_STATE':'/var/lib/nora/web'})
    unit('nora-web',web.pw_name,'web.env','web','/tmp /var/lib/nora/web','128M')
if (release/'public/index.html').exists():
    public=pathlib.Path('/var/www/neo-nora');public.parent.mkdir(parents=True,exist_ok=True)
    link=public.with_name('neo-nora-next')
    if link.is_symlink():link.unlink()
    link.symlink_to(release/'public');link.replace(public)
run(['systemctl','daemon-reload'])
run(['systemctl','enable','nora-api','nora-worker'])
run(['systemctl','restart','nora-api','nora-worker'])
if (current/'dist/server/app/web.js').exists():run(['systemctl','enable','--now','nora-web']);run(['systemctl','restart','nora-web'])
if (current/'dist/server/app/engine-setup.js').exists():run([sys.executable,str(ROOT/'deploy/ubuntu/deploy-engine.py')])
print('Native services configured. No credentials printed.')

# Publish only the compiled public assets and the cookie-authenticated gateway.
site=pathlib.Path('/etc/caddy/sites-enabled')/(parsed.hostname+'.caddy')
site.parent.mkdir(parents=True,exist_ok=True)
if site.exists():
    backup=site.with_suffix('.caddy.previous')
    shutil.copyfile(site,backup)
site.write_text((ROOT/'deploy/caddy/preview.caddy').read_text().replace('dev.natio.re {',parsed.hostname+' {',1))
caddyfile=pathlib.Path('/etc/caddy/Caddyfile')
text=caddyfile.read_text()
if 'import /etc/caddy/sites-enabled/*.caddy' not in text:caddyfile.write_text(text+'\nimport /etc/caddy/sites-enabled/*.caddy\n')
run(['caddy','validate','--config',str(caddyfile)])
run(['systemctl','enable','--now','caddy']);run(['systemctl','reload','caddy'])
# Preserve the current SSH connection port as well as the configured listen ports.
ports={int(line.split()[1]) for line in subprocess.check_output(['/usr/sbin/sshd','-T'],text=True).splitlines() if line.startswith('port ')}
connection=os.environ.get('SSH_CONNECTION','').split()
if len(connection)==4 and connection[-1].isdigit():ports.add(int(connection[-1]))
if not ports:sys.exit('SSH ports could not be determined; firewall unchanged')
for port in sorted(ports|{80,443}):run(['ufw','allow',str(port)+'/tcp'])
run(['ufw','--force','enable'])

# Read-only MCP observers are available on demand, not started on this small host.
for service,group in [('nora-firewall-observer','nora-firewall-readers'),('nora-reverse-proxy-observer','nora-proxy-readers')]:
    if subprocess.run(['getent','group',group],stdout=subprocess.DEVNULL).returncode:run(['groupadd','--system',group])
    developer=pwd.getpwuid((ROOT/'package.json').stat().st_uid).pw_name
    if developer!='root':run(['usermod','-aG',group,developer])
    text=(ROOT/'deploy/systemd'/(service+'.service')).read_text().replace('ExecStart=/usr/bin/node /opt/nora/','ExecStart='+shutil.which('node')+' /opt/nora/current/')
    pathlib.Path('/etc/systemd/system/'+service+'.service').write_text(text)
shutil.copyfile(ROOT/'deploy/systemd/nora-firewall.tmpfiles.conf','/etc/tmpfiles.d/nora-firewall.conf')
run(['systemd-tmpfiles','--create','/etc/tmpfiles.d/nora-firewall.conf'])
run(['systemctl','daemon-reload'])
