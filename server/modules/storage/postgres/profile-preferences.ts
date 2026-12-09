import type { Pool } from "pg";
import { createHash } from "node:crypto";
import type {
  ProfilePreferences,
  ProfileDocumentState,
  ProfileDocument,
  ProfileOperation,
} from "../../../contracts/profile-preferences.js";
import { DomainError } from "../../../contracts/mission.js";
import { transaction } from "./database.js";
const empty = (): ProfileDocument => ({
  prompts: [],
  preferences: {},
  archived: [],
});
export class PostgresProfilePreferences implements ProfilePreferences {
  constructor(private readonly pool: Pool) {}
  async read(accountId: string): Promise<ProfileDocumentState> {
    const { rows } = await this.pool.query(
      "SELECT version,data FROM nora_runtime.profile_ui WHERE account_id=$1",
      [accountId],
    );
    return rows[0] ?? { version: 0, data: empty() };
  }
  async receipt(accountId: string, key: string) {
    const r = await this.pool.query(
      "SELECT 1 FROM nora_runtime.profile_ui_operations WHERE account_id=$1 AND key=$2",
      [accountId, key],
    );
    return { applied: !!r.rowCount };
  }
  async apply(
    accountId: string,
    key: string,
    op: ProfileOperation,
  ): Promise<ProfileDocumentState> {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "profile-ui:" + accountId,
      ]);
      const fingerprint = createHash("sha256")
        .update(JSON.stringify(op))
        .digest("hex");
      const receipt = await db.query(
        "SELECT fingerprint FROM nora_runtime.profile_ui_operations WHERE account_id=$1 AND key=$2",
        [accountId, key],
      );
      const current = await db.query(
        "SELECT version,data FROM nora_runtime.profile_ui WHERE account_id=$1 FOR UPDATE",
        [accountId],
      );
      const state: ProfileDocumentState = current.rows[0] ?? {
        version: 0,
        data: empty(),
      };
      if (receipt.rows[0]) {
        if (receipt.rows[0].fingerprint !== fingerprint)
          throw new DomainError(
            "CONFLICT",
            "Cette opération désigne une autre modification.",
          );
        return state;
      }
      if (
        op.type === "preferences" &&
        op.expectedVersion !== undefined &&
        op.expectedVersion !== state.version
      )
        throw new DomainError(
          "CONFLICT",
          "Les préférences ont changé depuis l’aperçu.",
        );
      if (state.version === 0)
        await db.query(
          "INSERT INTO nora_runtime.profile_ui(account_id,version,data) VALUES($1,1,$2) ON CONFLICT DO NOTHING",
          [accountId, JSON.stringify(state.data)],
        );
      const data = state.data;
      if (op.type === "prompt") {
        const old = data.prompts.find((p) => p.id === op.prompt.id);
        if ((old?.revision ?? 0) !== op.expectedRevision)
          throw new DomainError(
            "CONFLICT",
            "Ce prompt a changé sur un autre appareil. Actualise avant de le remplacer.",
          );
        const prompt = {
          ...op.prompt,
          revision: (old?.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        };
        data.prompts = [
          ...data.prompts.filter((p) => p.id !== prompt.id),
          prompt,
        ];
      } else if (op.type === "remove-prompt") {
        const old = data.prompts.find((p) => p.id === op.id);
        if ((old?.revision ?? 0) !== op.expectedRevision)
          throw new DomainError(
            "CONFLICT",
            "Ce prompt a changé sur un autre appareil.",
          );
        data.prompts = data.prompts.filter((p) => p.id !== op.id);
        await db.query(
          "INSERT INTO nora_runtime.profile_ui_deleted_prompts(account_id,id) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [accountId, op.id],
        );
      } else if (op.type === "preferences")
        data.preferences = { ...data.preferences, ...op.patch };
      else if (op.type === "archive")
        data.archived = op.archived
          ? [...new Set([...data.archived, op.id])]
          : data.archived.filter((id) => id !== op.id);
      else {
        const deleted = await db.query(
          "SELECT id FROM nora_runtime.profile_ui_deleted_prompts WHERE account_id=$1",
          [accountId],
        );
        const known = new Set([
          ...data.prompts.map((p) => p.id),
          ...deleted.rows.map((r) => r.id as string),
        ]);
        data.prompts = [
          ...data.prompts,
          ...[
            ...new Map(op.data.prompts.map((p) => [p.id, p] as const)).values(),
          ]
            .filter((p) => !known.has(p.id))
            .map((p) => ({ ...p, revision: 1 })),
        ];
        data.preferences = { ...op.data.preferences, ...data.preferences };
        if (state.version === 0) data.archived = [...new Set(op.data.archived)];
      }
      const version = state.version + 1;
      await db.query(
        "INSERT INTO nora_runtime.profile_ui(account_id,version,data) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET version=$2,data=$3",
        [accountId, version, JSON.stringify(data)],
      );
      await db.query(
        "INSERT INTO nora_runtime.profile_ui_operations(account_id,key,fingerprint) VALUES($1,$2,$3)",
        [accountId, key, fingerprint],
      );
      return { version, data };
    });
  }
}

/** The caller uses the same scoped transaction that captures the mission snapshot. */
export async function profileAssistantName(
  query: Pick<Pool, "query">,
  accountId: string | undefined,
) {
  const { rows } = await query.query(
    "SELECT data->'preferences'->>'assistantName' AS name FROM nora_runtime.profile_ui WHERE account_id=COALESCE($1::uuid,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton))",
    [accountId ?? null],
  );
  return typeof rows[0]?.name === "string"
    ? (rows[0].name as string)
    : undefined;
}
