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
