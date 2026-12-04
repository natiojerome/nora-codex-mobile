"""Refuse an older runtime that would discard imported conversation history."""
from pathlib import Path
import subprocess


def require_import_compatibility(previous: str | None) -> None:
    if previous and (Path(previous) / "dist/server/modules/storage/postgres/conversation-imports.js").is_file():
        return

    def query(sql: str) -> str:
        return subprocess.run(
            ["docker", "exec", "nora-native-postgres-1", "psql", "-U", "nora_owner", "-d", "nora", "-Atc", sql],
            check=True, capture_output=True, text=True,
        ).stdout.strip()

    if not query("SELECT to_regclass('nora_runtime.conversation_imports')"):
        return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.conversation_imports)") != "f":
        raise SystemExit("Rollback blocked: previous release cannot preserve imported conversations")


def require_delegation_compatibility(previous: str | None) -> None:
    if previous and (Path(previous) / "dist/server/modules/storage/postgres/delegation.js").is_file():
        return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if query("SELECT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='nora_runtime' AND table_name='missions' AND column_name='delegation_parent')") == "f":
        return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE delegation_parent IS NOT NULL OR delegation_phase IS NOT NULL)") != "f":
        raise SystemExit("Rollback blocked: previous release cannot preserve durable delegation")


def require_routing_compatibility(previous: str | None) -> None:
    if previous and (Path(previous) / "dist/server/modules/storage/postgres/routing-limits.js").is_file():
        return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.routing_limits')"):
        return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.routing_limits) OR EXISTS(SELECT 1 FROM nora_runtime.dev_team_settings t CROSS JOIN LATERAL jsonb_each(t.overrides) a WHERE a.value->'routing'->>'mode' IN ('fixed','free'))") != "f":
        raise SystemExit("Rollback blocked: previous release cannot enforce model routing and API limits")


def require_automation_clock_stopped() -> None:
    result=subprocess.run(["systemctl","is-active","--quiet","nora-automations"],check=False,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    if result.returncode==0:raise SystemExit("Stop nora-automations before changing execution services")

def require_automation_compatibility(previous: str | None) -> None:
    if previous and (Path(previous)/"dist/server/modules/storage/postgres/automations.js").is_file():return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.automations')"):return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.automations) OR EXISTS(SELECT 1 FROM nora_runtime.missions WHERE script_id IS NOT NULL)")!="f":
        raise SystemExit("Rollback blocked: previous release cannot preserve recurring tasks or deterministic scripts")


def require_events_compatibility(previous: str | None) -> None:
    if previous and (Path(previous)/"dist/server/modules/storage/postgres/event-rules.js").is_file():return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.event_rules')"):return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.event_rules) OR EXISTS(SELECT 1 FROM nora_runtime.automation_runs WHERE source_event_id IS NOT NULL) OR EXISTS(SELECT 1 FROM nora_runtime.automations WHERE definition->'schedule'='null'::jsonb)")!="f":
        raise SystemExit("Rollback blocked: previous release cannot preserve event rules or event-only tasks")


def require_webhook_compatibility(previous: str | None) -> None:
    if previous and (Path(previous)/"dist/server/modules/storage/postgres/webhooks.js").is_file(): return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.webhook_sources')"): return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.webhook_sources) OR EXISTS(SELECT 1 FROM nora_runtime.domain_events WHERE webhook_source_id IS NOT NULL) OR EXISTS(SELECT 1 FROM nora_runtime.event_rules WHERE definition->'source'->>'kind'='webhook')") != "f":
        raise SystemExit("Rollback blocked: previous release cannot preserve webhook sources or events")

def require_notification_compatibility(previous: str | None) -> None:
    if previous and (Path(previous)/"dist/server/modules/storage/postgres/notifications.js").is_file():return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.notifications')"):return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.notifications) OR EXISTS(SELECT 1 FROM nora_runtime.push_subscriptions) OR EXISTS(SELECT 1 FROM nora_runtime.notification_preferences)")!="f":
        raise SystemExit("Rollback blocked: previous release cannot preserve notification state or push subscriptions")


def require_mcp_compatibility(previous: str | None, state: Path = Path("/var/lib/nora/web")) -> None:
    """Never revive legacy opt-ins after the common MCP registry has taken over."""
    import json
    if previous and (Path(previous)/"dist/server/modules/mcp-connections/managed.js").is_file():return
    files=[state/"mcp-connections/connections.json",*(state/"account/profiles").glob("*/mcp-connections/connections.json")]
    for file in files:
        if not file.exists():continue
        try:
            if file.is_symlink() or file.stat().st_size>32*1024*1024:raise ValueError()
            value=json.loads(file.read_text())
            if any(row.get("managedService") for row in value["items"]):
                raise SystemExit("Rollback blocked: previous release cannot enforce unified MCP permissions")
        except (OSError,ValueError,TypeError,KeyError):
            raise SystemExit("Rollback blocked: unified MCP state cannot be verified")


def require_identity_compatibility(previous: str | None) -> None:
    if previous and (Path(previous)/"dist/server/core/assistant-identity.js").is_file():
        contract=Path(previous)/"dist/server/contracts/profile-preferences.js"
        if contract.is_file() and all(value in contract.read_text() for value in ['"drone"','"visiere"']):return
        result=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT EXISTS(SELECT 1 FROM nora_runtime.profile_ui WHERE data->'preferences'->>'assistantAvatar' IN ('drone','visiere'))"],check=True,capture_output=True,text=True).stdout.strip()
        if result!="f":raise SystemExit("Rollback blocked: previous release rejects six-portrait identity preferences")
        return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.profile_ui')"):return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.profile_ui WHERE data->'preferences' ?| ARRAY['assistantName','assistantAvatar'])")!="f":
        raise SystemExit("Rollback blocked: previous release cannot preserve assistant identity preferences")


def require_team_catalog_compatibility(previous: str | None) -> None:
    if previous and (Path(previous)/"dist/server/core/agent-profile.js").is_file():
        if (Path(previous)/"dist/server/core/agent-execution.js").is_file():return
        value=subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc","SELECT EXISTS(SELECT 1 FROM nora_runtime.dev_team_settings t CROSS JOIN LATERAL jsonb_each(t.overrides) a WHERE a.value ? 'executionPolicy') OR EXISTS(SELECT 1 FROM nora_runtime.missions WHERE jsonb_path_exists(delegation_plan,'$.steps[*].policy'))"],check=True,capture_output=True,text=True).stdout.strip()
        if value!="f":raise SystemExit("Rollback blocked: previous release ignores specialist execution limits")
        return
    def query(sql: str) -> str:
        return subprocess.run(["docker","exec","nora-native-postgres-1","psql","-U","nora_owner","-d","nora","-Atc",sql],check=True,capture_output=True,text=True).stdout.strip()
    if not query("SELECT to_regclass('nora_runtime.dev_team_operations')"): return
    if query("SELECT EXISTS(SELECT 1 FROM nora_runtime.dev_team_operations) OR EXISTS(SELECT 1 FROM nora_runtime.dev_team_settings t CROSS JOIN LATERAL jsonb_each(t.overrides) a WHERE a.value ?| ARRAY['definition','deleted'])") != "f":
        raise SystemExit("Rollback blocked: previous release cannot preserve the managed agent catalog")
