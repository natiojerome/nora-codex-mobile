import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { DomainError } from "../../../contracts/mission.js";
import type { AgentOverride, TeamOperation } from "../../../contracts/team.js";
import { resolveDevTeam, teamSkills } from "../../../core/dev-team-settings.js";
import { transaction } from "./database.js";
export class PostgresDevTeam {
  constructor(private readonly pool: Pool) {}
  async read(owner: string) {
    const { rows } = await this.pool.query(
      "SELECT version,overrides FROM nora_runtime.dev_team_settings WHERE account_id=$1",
      [owner],
    );
    const all = resolveDevTeam(rows[0]?.overrides, true);
    return {
      version: rows[0]?.version ?? 0,
      management: true,
      availableSkills: teamSkills,
      agents: all.filter((a) => !a.deleted),
      archived: all.filter((a) => a.deleted),
    };
  }
  async receipt(owner: string, key: string) {
    const { rows } = await this.pool.query(
      "SELECT version FROM nora_runtime.dev_team_operations WHERE account_id=$1 AND key=$2",
      [owner, key],
    );
    return rows[0]
      ? { applied: true, version: rows[0].version }
      : { applied: false };
  }
  async write(
    owner: string,
    id: string,
    version: number,
    value: AgentOverride,
  ) {
    await this.change(owner, {
      type: "update",
      agentId: id,
      expectedVersion: version,
      value,
    });
    return this.read(owner);
  }
  async apply(owner: string, key: string, op: TeamOperation) {
    await this.change(owner, op, key);
    return this.read(owner);
  }
  private async change(owner: string, op: TeamOperation, key?: string) {
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(op))
      .digest("hex");
    await transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "team:" + owner,
      ]);
      if (key) {
        const prior = await db.query(
          "SELECT fingerprint FROM nora_runtime.dev_team_operations WHERE account_id=$1 AND key=$2",
          [owner, key],
        );
        if (prior.rows[0]) {
          if (prior.rows[0].fingerprint !== fingerprint)
            throw new DomainError(
              "CONFLICT",
              "Cet identifiant d’opération désigne une autre modification.",
            );
          return;
        }
      }
      const { rows } = await db.query(
        "SELECT version,overrides FROM nora_runtime.dev_team_settings WHERE account_id=$1 FOR UPDATE",
        [owner],
      );
      if ((rows[0]?.version ?? 0) !== op.expectedVersion)
        throw new DomainError(
          "CONFLICT",
          "L’équipe a changé. Relis ses réglages avant d’enregistrer.",
        );
      const overrides = { ...rows[0]?.overrides } as Record<
          string,
          AgentOverride
        >,
        all = resolveDevTeam(overrides, true),
        current = all.find((a) => a.id === op.agentId);
      if (op.type === "create") {
        if (
          current ||
          !op.value.definition ||
          !/^a-[a-f0-9-]{36}$/.test(op.agentId)
        )
          throw new DomainError(
            "INVALID",
            "Cette identité existe déjà ou sa définition est invalide.",
          );
        if (all.filter((a) => a.custom).length >= 64)
          throw new DomainError(
            "UNSUPPORTED",
            "Le catalogue contient déjà 64 profils personnalisés.",
          );
        overrides[op.agentId] = { ...op.value, deleted: false };
      } else {
        if (!current)
          throw new DomainError("NOT_FOUND", "Ce profil n’existe plus.");
        if (op.type === "update") {
          if (current.deleted)
            throw new DomainError(
              "CONFLICT",
              "Restaure ce profil avant de le modifier.",
            );
          overrides[op.agentId] = {
            ...overrides[op.agentId],
            ...op.value,
            routing: op.value.routing ??
              overrides[op.agentId]?.routing ?? { mode: "inherit" },
          };
        } else {
          if ((op.type === "delete") === current.deleted)
            throw new DomainError("CONFLICT", "L’état de ce profil a changé.");
          overrides[op.agentId] = {
            enabled: current.enabled,
            personality: current.personality,
            skills: current.selectedSkills,
            ...overrides[op.agentId],
            deleted: op.type === "delete",
          };
        }
      }
      const next = resolveDevTeam(overrides, true);
      const changed = next.find((a) => a.id === op.agentId);
      if (
        !changed ||
        changed.selectedSkills.some(
          (s) => !teamSkills.some((k) => k.name === s),
        )
      )
        throw new DomainError("INVALID", "Spécialiste ou skill inconnu.");
      if (next.filter((a) => !a.deleted).length > 32)
        throw new DomainError(
          "UNSUPPORTED",
          "L’équipe contient déjà 32 profils.",
        );
      const version = op.expectedVersion + 1;
      await db.query(
        "INSERT INTO nora_runtime.dev_team_settings(account_id,version,overrides) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,overrides=EXCLUDED.overrides",
        [owner, version, JSON.stringify(overrides)],
      );
      if (key)
        await db.query(
          "INSERT INTO nora_runtime.dev_team_operations(account_id,key,fingerprint,version) VALUES($1,$2,$3,$4)",
          [owner, key, fingerprint, version],
        );
    });
  }
}
