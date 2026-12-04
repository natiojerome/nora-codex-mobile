"""Host compatibility checks, independent from package/service mutations."""
from pathlib import Path
import platform
import re
import subprocess


def ubuntu(version, system="ubuntu", architecture=None):
    if system != "ubuntu" or not re.fullmatch(r"\d{2}\.\d{2}", version) or tuple(map(int, version.split("."))) < (22, 4):
        raise ValueError("Ubuntu22.04 ou plus récent avec dépôts actifs requis.")
    arch = architecture or platform.machine()
    if arch not in ("x86_64", "aarch64"):
        raise ValueError("Architecture prise en charge : amd64 ou arm64.")
    return "amd64" if arch == "x86_64" else "arm64"


def host():
    values = {}
    for line in Path("/etc/os-release").read_text().splitlines():
        if "=" in line:
            key, value = line.split("=", 1)
            values[key] = value.strip('"')
    return ubuntu(values.get("VERSION_ID", ""), values.get("ID", ""))


def configure_codex_apparmor(binary, destination=Path("/etc/apparmor.d/nora-codex-native"), sysctl=Path("/proc/sys/kernel/apparmor_restrict_unprivileged_userns")):
    # Ubuntu22's parser need not support userns rules: the extra grant is only
    # needed when the kernel actually restricts them. Never change host sysctls.
    if not sysctl.exists() or sysctl.read_text().strip() == "0":
        return False
    if not re.fullmatch(r"/[A-Za-z0-9_./@+-]+", str(binary)):
        raise ValueError("Chemin de binaire Codex inattendu.")
    text = "abi <abi/4.0>,\ninclude <tunables/global>\nprofile nora-codex-native " + str(binary) + " flags=(unconfined) {\n  userns,\n}\n"
    checked = subprocess.run(["apparmor_parser", "--preprocess"], input=text, text=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if checked.returncode:
        raise ValueError("Le noyau exige un grant userns mais le parseur AppArmor ne le prend pas en charge.")
    destination.write_text(text)
    destination.chmod(0o644)
    subprocess.run(["apparmor_parser", "-r", str(destination)], check=True)
    return True
