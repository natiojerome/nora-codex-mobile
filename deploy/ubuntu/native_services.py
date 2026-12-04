"""Systemd service descriptions for fresh installs; shared defaults kept explicit."""
def unit(entry, user, environment, writable, memory, node="/usr/local/bin/node", capabilities="", group=None, runtime=None):
    extra = ""
    if group:
        extra += "Group=" + group + "\n"
    if runtime:
        extra += "RuntimeDirectory=" + runtime + "\nRuntimeDirectoryMode=0750\n"
    return """[Unit]
Description=Nora """ + entry + """
After=network-online.target docker.service
Wants=network-online.target
[Service]
Type=simple
User=""" + user + "\n" + extra + """WorkingDirectory=/opt/nora/current
EnvironmentFile=/etc/nora/""" + environment + """
ExecStart=""" + node + " /opt/nora/current/dist/server/app/" + entry + """.js
Restart=on-failure
RestartSec=3
KillMode=control-group
TimeoutStopSec=25
UMask=0077
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ProtectProc=invisible
ReadWritePaths=""" + writable + """
MemoryMax=""" + memory + """
MemorySwapMax=512M
TasksMax=128
CapabilityBoundingSet=""" + capabilities + """
[Install]
WantedBy=multi-user.target
"""


def services():
    return {
        "nora-api":unit("api","nora-api","api.env","/tmp /var/lib/nora/personas","128M"),
        "nora-web":unit("web","nora-web","web.env","/tmp /var/lib/nora/web","128M"),
        "nora-worker":unit("worker","root","worker.env","/tmp /var/lib/nora/codex /var/lib/nora/engine-profiles /srv/nora/projects","512M",capabilities="CAP_SETUID CAP_SETGID CAP_KILL CAP_DAC_READ_SEARCH"),
        "nora-engine-setup":unit("engine-setup","root","worker.env","/tmp /var/lib/nora/codex /var/lib/nora/engine-profiles /etc/nora/engine /run/nora-engine-setup /srv/nora/projects","256M",capabilities="CAP_SETUID CAP_SETGID CAP_KILL CAP_DAC_READ_SEARCH CAP_DAC_OVERRIDE CAP_CHOWN",group="nora-web",runtime="nora-engine-setup"),
        "nora-automations":unit("automations","nora-api","api.env","/tmp","128M"),
    }
