"""Provision private service state without adopting an existing foreign directory."""
from pathlib import Path
import os
import stat


def private_directory(path: Path, uid: int, gid: int) -> None:
    try:
        path.mkdir(mode=0o700)
    except FileExistsError:
        pass
    else:
        os.chown(path, uid, gid)
    info = path.lstat()
    if (
        not stat.S_ISDIR(info.st_mode)
        or info.st_uid != uid
        or info.st_gid != gid
        or stat.S_IMODE(info.st_mode) != 0o700
    ):
        raise ValueError("Private service-owned state directory required")


def private_key(path: Path, uid: int, gid: int) -> None:
    """Create once, refuse symlinks/foreign ownership or malformed prior keys."""
    import secrets
    import re
    private_directory(path.parent, uid, gid)
    try:
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    except FileExistsError:
        pass
    else:
        with os.fdopen(fd, "w") as output:
            os.fchown(output.fileno(), uid, gid)
            output.write(secrets.token_hex(32) + "\n")
            output.flush()
            os.fsync(output.fileno())
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_uid != uid or info.st_gid != gid or stat.S_IMODE(info.st_mode) != 0o600:
        raise ValueError("Private service-owned key required")
    if not re.fullmatch(r"[a-f0-9]{64}\n", path.read_text()):
        raise ValueError("Invalid existing key; never overwrite it")
