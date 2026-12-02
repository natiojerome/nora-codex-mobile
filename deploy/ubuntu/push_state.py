"""Provision one service-owned VAPID pair, preserving existing key material."""
from pathlib import Path
import json,os,re,stat,subprocess
from private_state import private_directory
def push_keys(path:Path,uid:int,gid:int,source:Path):
 private_directory(path.parent,uid,gid)
 if not path.exists() and not path.is_symlink():
  result=subprocess.run(["/usr/local/bin/node","--input-type=module","-e","import {generateVAPIDKeys} from 'web-push';process.stdout.write(JSON.stringify(generateVAPIDKeys()));"],cwd=source,capture_output=True,text=True,check=True)
  fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
  with os.fdopen(fd,"w") as out:
   os.fchown(out.fileno(),uid,gid);out.write(result.stdout+"\n");out.flush();os.fsync(out.fileno())
 info=path.lstat()
 if not stat.S_ISREG(info.st_mode) or info.st_uid!=uid or info.st_gid!=gid or stat.S_IMODE(info.st_mode)!=0o600:raise ValueError("Private VAPID key required")
 data=json.loads(path.read_text())
 if set(data)!={"publicKey","privateKey"} or not re.fullmatch(r"[A-Za-z0-9_-]{87}",data["publicKey"]) or not re.fullmatch(r"[A-Za-z0-9_-]{43}",data["privateKey"]):raise ValueError("Invalid existing VAPID key; never overwrite")
