import importlib.util
from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("compatibility", Path(__file__).resolve().parents[1] / "deploy/ubuntu/compatibility.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class CompatibilityTests(unittest.TestCase):
    def test_unified_mcp_blocks_legacy_grants_on_rollback(self):
        import json
        with tempfile.TemporaryDirectory() as folder:
            state=Path(folder)/"state"
            file=state/"account/profiles/fixture/mcp-connections/connections.json"
            file.parent.mkdir(parents=True)
            file.write_text(json.dumps({"items":[]}))
            module.require_mcp_compatibility("/absent-fixture-release",state)
            file.write_text(json.dumps({"items":[{"managedService":"projects"}]}))
            with self.assertRaises(SystemExit):module.require_mcp_compatibility("/absent-fixture-release",state)
            marker=Path(folder)/"release/dist/server/modules/mcp-connections/managed.js"
            marker.parent.mkdir(parents=True);marker.touch()
            module.require_mcp_compatibility(str(Path(folder)/"release"),state)
            file.write_text("{bad")
            with self.assertRaises(SystemExit):module.require_mcp_compatibility(None,state)

    def test_identity_preferences_block_old_validators(self):
        for replies in [[""],["profile_ui","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_identity_compatibility("/absent-fixture-release")
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="profile_ui"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_identity_compatibility("/absent-fixture-release")

    def test_six_portraits_block_four_portrait_release(self):
        with tempfile.TemporaryDirectory() as folder:
            marker=Path(folder)/"dist/server/core/assistant-identity.js"
            marker.parent.mkdir(parents=True);marker.touch()
            with patch.object(module.subprocess,"run",return_value=SimpleNamespace(stdout="t")):
                with self.assertRaises(SystemExit):module.require_identity_compatibility(folder)
            with patch.object(module.subprocess,"run",return_value=SimpleNamespace(stdout="f")):module.require_identity_compatibility(folder)
            contract=Path(folder)/"dist/server/contracts/profile-preferences.js"
            contract.parent.mkdir(parents=True);contract.write_text('export const assistantAvatars=["drone","visiere"]')
            with patch.object(module.subprocess,"run") as query:
                module.require_identity_compatibility(folder);query.assert_not_called()

    def test_existing_delegations_block_old_workers(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="t"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_delegation_compatibility("/absent-fixture-release")
        for replies in [["f"],["t","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_delegation_compatibility("/absent-fixture-release")

    def test_routing_limits_block_an_older_worker(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="routing_limits"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_routing_compatibility("/absent-fixture-release")
        for replies in [[""],["routing_limits","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_routing_compatibility("/absent-fixture-release")

    def test_automation_rollback_and_active_clock(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="automations"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_automation_compatibility("/absent-fixture-release")
        with patch.object(module.subprocess,"run",return_value=SimpleNamespace(returncode=0)):
            with self.assertRaises(SystemExit):module.require_automation_clock_stopped()
        with patch.object(module.subprocess,"run",return_value=SimpleNamespace(returncode=3)):
            module.require_automation_clock_stopped()

    def test_events_and_event_only_tasks_block_old_releases(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="event_rules"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_events_compatibility("/absent-fixture-release")
        for replies in [[""],["event_rules","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_events_compatibility("/absent-fixture-release")

    def test_webhooks_block_incompatible_previous_release(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="webhook_sources"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit): module.require_webhook_compatibility("/absent-fixture-release")
        for replies in [[""],["webhook_sources","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_webhook_compatibility("/absent-fixture-release")

    def test_notifications_block_incompatible_code(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="notifications"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_notification_compatibility("/absent-fixture-release")
        for replies in [[""],["notifications","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_notification_compatibility("/absent-fixture-release")

    def test_existing_imports_block_older_code(self):
        with patch.object(module.subprocess, "run", side_effect=[SimpleNamespace(stdout="conversation_imports"), SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):
                module.require_import_compatibility("/absent-fixture-release")

    def test_empty_or_missing_import_table_allows_additive_rollback(self):
        for replies in [[""], ["conversation_imports", "f"]]:
            with patch.object(module.subprocess, "run", side_effect=[SimpleNamespace(stdout=v) for v in replies]):
                module.require_import_compatibility("/absent-fixture-release")

    def test_capable_release_needs_no_database_probe(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "dist/server/modules/storage/postgres/conversation-imports.js"
            file.parent.mkdir(parents=True)
            file.touch()
            with patch.object(module.subprocess, "run") as query:
                module.require_import_compatibility(folder)
                query.assert_not_called()


    def test_team_catalog_blocks_incompatible_rollback(self):
        with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout="dev_team_operations"),SimpleNamespace(stdout="t")]):
            with self.assertRaises(SystemExit):module.require_team_catalog_compatibility("/absent-fixture-release")

    def test_empty_team_catalog_allows_rollback(self):
        for replies in [[""],["dev_team_operations","f"]]:
            with patch.object(module.subprocess,"run",side_effect=[SimpleNamespace(stdout=v) for v in replies]):module.require_team_catalog_compatibility("/absent-fixture-release")

    def test_specialist_limits_block_old_team_release(self):
        with tempfile.TemporaryDirectory() as folder:
            file=Path(folder)/"dist/server/core/agent-profile.js";file.parent.mkdir(parents=True);file.touch()
            with patch.object(module.subprocess,"run",return_value=SimpleNamespace(stdout="t")):
                with self.assertRaises(SystemExit):module.require_team_catalog_compatibility(folder)
            with patch.object(module.subprocess,"run",return_value=SimpleNamespace(stdout="f")):module.require_team_catalog_compatibility(folder)

    def test_team_catalog_marker_needs_no_probe(self):
        with tempfile.TemporaryDirectory() as folder:
            file=Path(folder)/"dist/server/core/agent-profile.js";file.parent.mkdir(parents=True);file.touch();(file.parent/"agent-execution.js").touch()
            with patch.object(module.subprocess,"run") as query:
                module.require_team_catalog_compatibility(folder);query.assert_not_called()

if __name__ == "__main__":
    unittest.main()
