"""Canonical HTTPS origins and Caddy sites; no application state or network mutation."""
import ipaddress
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit
from urllib.request import urlopen

ACME = "https://acme-v02.api.letsencrypt.org/directory"


def origin(value):
    """No credentials, path, custom port or Caddy syntax can enter a site."""
    try:
        if not isinstance(value,str) or any(ord(c)<=32 or ord(c)==127 for c in value) or "%" in value:
            raise ValueError()
        p = urlsplit(value)
        if p.scheme != "https" or not p.hostname or p.username is not None or p.password is not None or p.port not in (None, 443) or p.path not in ("", "/") or p.query or p.fragment:
            raise ValueError()
        host = p.hostname.lower()
        try:
            address = ipaddress.ip_address(host)
            host = address.compressed
            authority = "[" + host + "]" if address.version == 6 else host
        except ValueError:
            if re.fullmatch(r"[0-9.]+",host) or len(host) > 253 or not all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label) for label in host.split(".")):
                raise ValueError()
            authority = host
        return "https://" + authority
    except (ValueError, TypeError):
        raise ValueError("Origine HTTPS exacte requise : IP publique ou nom DNS, sans chemin ni port personnalisé.") from None


def public_ip(value):
    try:
        ip = ipaddress.ip_address(value.strip())
        return ip.compressed if ip.is_global and "%" not in value else None
    except ValueError:
        return None


def detect_origin():
    ssh = os.environ.get("SSH_CONNECTION", "").split()
    if len(ssh) == 4 and public_ip(ssh[2]):
        return origin("https://" + ("[" + ssh[2] + "]" if ":" in ssh[2] else ssh[2]))
    for version, destination in (("-4", "1.1.1.1"), ("-6", "2606:4700:4700::1111")):
        try:
            rows = json.loads(subprocess.check_output(["ip", version, "-j", "route", "get", destination], stderr=subprocess.DEVNULL, timeout=3))
            for row in rows:
                ip = public_ip(row.get("prefsrc", row.get("src", "")))
                if ip:
                    return origin("https://" + ("[" + ip + "]" if ":" in ip else ip))
        except (OSError, ValueError, subprocess.SubprocessError):
            pass
    for url in ("https://api.ipify.org", "https://api64.ipify.org"):
        try:
            with urlopen(url, timeout=5) as response:
                ip = public_ip(response.read(80).decode("ascii").strip())
            if ip:
                return origin("https://" + ("[" + ip + "]" if ":" in ip else ip))
        except (OSError, ValueError, UnicodeError):
            pass
    raise ValueError("IP publique introuvable. Précise NORA_PUBLIC_ORIGIN=https://IP-ou-domaine.")


def render_site(template, value, tls="public"):
    value = origin(value)
    host = urlsplit(value).hostname
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        address = None
    if tls not in ("public", "internal"):
        raise ValueError("Mode TLS inconnu.")
    if tls == "public" and address is not None and not address.is_global:
        raise ValueError("Une IP publique est nécessaire pour un certificat public ; TLS interne doit être demandé explicitement pour une IP privée.")
    if not template.startswith("dev.natio.re {\n"):
        raise ValueError("Modèle Caddy ambigu.")
    extra = ""
    if tls == "internal":
        extra = "  tls internal\n"
    elif address is not None:
        extra = "  tls {\n    issuer acme {\n      dir " + ACME + "\n      profile shortlived\n    }\n  }\n"
    return template.replace("dev.natio.re {\n", value + " {\n" + extra, 1)


def caddy_version(text):
    match = re.match(r"v?(\d+)\.(\d+)\.(\d+)", text)
    if not match or tuple(map(int, match.groups())) < (2, 11, 0):
        raise ValueError("Caddy>=2.11 requis pour les certificats IP publics.")


def configure_main(text, value, private_admin=False):
    """Own only a delimited defaults block and the Nora site import."""
    host = urlsplit(origin(value)).hostname
    start, end = "# Nora address defaults\n", "# End Nora address defaults\n"
    owned = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    remainder = owned.sub("", text)
    try:
        ipaddress.ip_address(host)
        # IP clients (notably behind NAT) do not send a TLS SNI extension.
        # Avoid silently replacing a co-host's existing global options.
        uncommented = "\n".join(line for line in remainder.splitlines() if not line.lstrip().startswith("#")).lstrip()
        if uncommented.startswith("{"):
            raise ValueError("Options globales Caddy existantes : ne pas écraser le default_sni du co-hôte.")
        defaults = start + "{\n  default_sni " + host + "\n}\n" + end
    except ValueError as error:
        if str(error).startswith("Options globales"):
            raise
        defaults = ""
    if "import /etc/caddy/sites-enabled/*.caddy" not in remainder:
        remainder = remainder.rstrip() + "\nimport /etc/caddy/sites-enabled/*.caddy\n"
    if private_admin or "admin unix//run/caddy-admin/admin.sock" in text:
        from native_extras import secure_main
        return secure_main(defaults + remainder)
    return defaults + remainder
