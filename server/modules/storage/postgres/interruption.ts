import type { PoolClient } from "pg";
import { hasUnknownExternalActions } from "../../../core/continuation.js";
export async function unknownExternalActions(db: PoolClient, id: string) {
  const result = await db.query(
    "SELECT kind,data FROM nora_runtime.events WHERE mission_id=$1 AND sequence>COALESCE((SELECT max(sequence) FROM nora_runtime.events WHERE mission_id=$1 AND kind='attempt.started'),0) ORDER BY sequence",
    [id],
  );
  return hasUnknownExternalActions(result.rows);
}

export async function missionCheckpoint(
  db: PoolClient,
  id: string,
  sessionCheckpoint:
    import("../../../contracts/mission.js").EngineCheckpoint | null,
) {
  const r = await db.query(
    "SELECT data FROM nora_runtime.events WHERE mission_id=$1 AND kind='attempt.checkpoint' ORDER BY sequence DESC LIMIT 1",
    [id],
  );
  const own = r.rows[0]?.data as
    import("../../../contracts/mission.js").EngineCheckpoint | undefined;
  if (!own) return sessionCheckpoint;
  return sessionCheckpoint?.threadId === own.threadId &&
    (!sessionCheckpoint.missionId || sessionCheckpoint.missionId === id)
    ? { ...sessionCheckpoint, ...own }
    : own;
}
