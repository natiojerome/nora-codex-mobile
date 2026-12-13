"""Pin the first ticket-authorized primary account. Never follow profile changes."""
import json
import os
from pathlib import Path
import pwd
import secrets
import stat
import subprocess
import uuid

CLIENT = Path("/etc/nora/local-admin-client.json")
STATE = Path("/var/lib/nora/web")


def primary(folder, uid):
    flags = os.O_RDONLY | os.O_NOFOLLOW
    root = os.open(folder, flags | os.O_DIRECTORY)
    try:
        account = os.open("account", flags | os.O_DIRECTORY, dir_fd=root)
        try:
            fd = os.open("installation.json", flags | os.O_NONBLOCK, dir_fd=account)
            with os.fdopen(fd, "rb") as stream:
                info = os.fstat(fd)
                if (not stat.S_ISREG(info.st_mode) or info.st_uid != uid
                        or info.st_mode & 0o077 or info.st_size > 65536):
                    raise ValueError("Invalid account state")
                data = json.loads(stream.read(65537))
        finally:
            os.close(account)
    finally:
        os.close(root)
    if data["server"] != "https://mcps.natio.re" or data["version"] not in (1, 2):
        raise ValueError("Unexpected account server")
    if not data.get("account"):
        return None
    owner = data["account"]["id"]
    if str(uuid.UUID(owner)) != owner or not data.get("services"):
        raise ValueError("Invalid primary account")
    return owner


def bind():
    from native_install import atomic
    if CLIENT.exists():
        return
    web = pwd.getpwnam("nora-web")
    owner = primary(STATE, web.pw_uid)
    if not owner:
        return
    payload = {"format": 1, "owner": owner, "token": secrets.token_hex(32),
               "socket": "/run/nora-local-admin/control.sock"}
    # Only this serialized systemd unit writes the private client.
    atomic(CLIENT, json.dumps(payload), 0o640, gid=web.pw_gid)
    subprocess.run(["systemctl", "start", "--no-block", "nora-local-admin.service"], check=True)


if __name__ == "__main__":
    try:
        bind()
    except Exception:
        raise SystemExit("Local administration binding failed")
