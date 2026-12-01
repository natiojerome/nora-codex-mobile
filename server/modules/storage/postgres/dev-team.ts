import type { Pool } from "pg";
import { DomainError } from "../../../contracts/mission.js";
import { devTeam } from "../../../core/dev-team.js";
import {
  resolveDevTeam,
  type AgentOverride,
} from "../../../core/dev-team-settings.js";
import { transaction } from "./database.js";
export class PostgresDevTeam {
  constructor(private readonly pool: Pool) {}
  async read(owner: string) {
    const { rows } = await this.pool.query(
      "SELECT version,overrides FROM nora_runtime.dev_team_settings WHERE account_id=$1",
      [owner],
    );
    const r = rows[0];
    const selected = resolveDevTeam(r?.overrides);
    return {
      version: r?.version ?? 0,
      agents: selected.map((a) => ({
        ...a,
        skills: devTeam.find((d) => d.id === a.id)!.skills,
      })),
    };
  }
  async write(
    owner: string,
    id: string,
    version: number,
    value: AgentOverride,
  ) {
    const agent = devTeam.find((a) => a.id === id);
    if (
      !agent ||
      value.skills.some((s) => !agent.skills.some((a) => a.name === s))
    )
      throw new DomainError("INVALID", "Spécialiste ou skill inconnu.");
    await transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "team:" + owner,
      ]);
      const { rows } = await db.query(
        "SELECT version,overrides FROM nora_runtime.dev_team_settings WHERE account_id=$1 FOR UPDATE",
        [owner],
      );
      if ((rows[0]?.version ?? 0) !== version)
        throw new DomainError(
          "CONFLICT",
          "L’équipe a changé. Relis ses réglages avant d’enregistrer.",
        );
      await db.query(
        "INSERT INTO nora_runtime.dev_team_settings(account_id,version,overrides) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,overrides=EXCLUDED.overrides",
        [
          owner,
          version + 1,
          JSON.stringify({
            ...rows[0]?.overrides,
            [id]: {
              ...value,
              routing: value.routing ??
                rows[0]?.overrides?.[id]?.routing ?? { mode: "inherit" },
            },
          }),
        ],
      );
    });
    return this.read(owner);
  }
}
