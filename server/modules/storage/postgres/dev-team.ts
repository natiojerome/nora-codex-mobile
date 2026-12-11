import {
  portableAgents,
  portableTeamSkills,
  type PortableAgent,
} from "../../../core/agent-library.js";
import { libraryCanonical, libraryHash } from "../../../core/library.js";
import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { DomainError } from "../../../contracts/mission.js";
import type { AgentOverride, TeamOperation } from "../../../contracts/team.js";
import {
  resolveDevTeam,
  teamSkills,
  resolveTeamSkills,
} from "../../../core/dev-team-settings.js";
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
      availableSkills: resolveTeamSkills(rows[0]?.overrides),
      agents: all.filter((a) => !a.deleted),
      archived: all.filter((a) => a.deleted),
    };
  }
  async libraryRead(owner: string) {
    const { rows } = await this.pool.query(
      "SELECT overrides FROM nora_runtime.dev_team_settings WHERE account_id=$1",
      [owner],
    );
    return {
      agents: portableAgents(rows[0]?.overrides),
      skills: portableTeamSkills(rows[0]?.overrides),
    };
  }
  async libraryRestore(
    owner: string,
    key: string,
    expectedFingerprint: string,
    document: PortableAgent,
  ) {
    const fingerprint = libraryHash(
      libraryCanonical({ type: "library", expectedFingerprint, document }),
    );
    await transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "team:" + owner,
      ]);
      const prior = await db.query(
        "SELECT fingerprint FROM nora_runtime.dev_team_operations WHERE account_id=$1 AND key=$2",
        [owner, key],
      );
      if (prior.rows[0]) {
        if (prior.rows[0].fingerprint !== fingerprint)
          throw new DomainError("CONFLICT", "Opération différente.");
        return;
      }
      const { rows } = await db.query(
        "SELECT version,overrides FROM nora_runtime.dev_team_settings WHERE account_id=$1 FOR UPDATE",
        [owner],
      );
      const raw = { ...rows[0]?.overrides } as Record<string, AgentOverride>;
      const before = portableAgents(raw),
        current = before.find((a) => a.document.agentId === document.agentId);
      if ((current?.fingerprint ?? libraryHash("null")) !== expectedFingerprint)
        throw new DomainError(
          "CONFLICT",
          "Ce profil a changé depuis l’aperçu.",
        );
      if (
        (!current && !document.custom) ||
        (current && current.document.custom !== document.custom) ||
        (document.custom && !/^a-[a-f0-9-]{36}$/.test(document.agentId))
      )
        throw new DomainError("INVALID", "Identité de spécialiste invalide.");
      if (
        document.value.skills.some(
          (name) => !teamSkills.some((s) => s.name === name),
        )
      )
        throw new DomainError("INVALID", "Skill d’équipe inconnu.");
      // Account backups carry instructions, never resurrect execution permissions.
      raw[document.agentId] = {
        ...document.value,
        deleted: document.deleted,
        executionPolicy: current?.document.value.executionPolicy ?? "inherit",
        toolServices: raw[document.agentId]?.toolServices ?? [],
      };
      const next = portableAgents(raw);
      if (
        next.filter((a) => a.document.custom).length > 64 ||
        next.filter((a) => !a.document.deleted).length > 32
      )
        throw new DomainError("UNSUPPORTED", "Le catalogue est plein.");
      const version = (rows[0]?.version ?? 0) + 1;
      await db.query(
        "INSERT INTO nora_runtime.dev_team_settings(account_id,version,overrides) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,overrides=EXCLUDED.overrides",
        [owner, version, JSON.stringify(raw)],
      );
      await db.query(
        "INSERT INTO nora_runtime.dev_team_operations(account_id,key,fingerprint,version) VALUES($1,$2,$3,$4)",
        [owner, key, fingerprint, version],
      );
    });
    return { key: "agent:" + document.agentId };
  }
  async restoreSkill(
    owner: string,
    key: string,
    name: string,
    expectedFingerprint: string,
    value: import("../../../contracts/team.js").TeamSkillValue,
  ) {
    // Replayed restore keys must retain the original fingerprint/version.
    const fingerprint = libraryHash(
      libraryCanonical({ name, expectedFingerprint, value }),
    );
    const receipt = await this.pool.query(
      "SELECT fingerprint FROM nora_runtime.dev_team_operations WHERE account_id=$1 AND key=$2",
      [owner, key],
    );
    if (receipt.rows[0]) {
      if (receipt.rows[0].fingerprint !== fingerprint)
        throw new DomainError("CONFLICT", "Opération différente.");
      return { key: "team-skill:" + name };
    }
    await this.change(
      owner,
      {
        type: "skill",
        skillName: name,
        expectedVersion: (await this.read(owner)).version,
        expectedFingerprint,
        value,
      },
      key,
      fingerprint,
    );
    return { key: "team-skill:" + name };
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
  private async change(
    owner: string,
    op: TeamOperation,
    key?: string,
    restoreFingerprint?: string,
  ) {
    const fingerprint =
      restoreFingerprint ??
      createHash("sha256").update(JSON.stringify(op)).digest("hex");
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
        current =
          op.type === "skill"
            ? undefined
            : all.find((a) => a.id === op.agentId);
      if (op.type === "skill") {
        const skill = portableTeamSkills(overrides).find(
          (s) => s.name === op.skillName,
        );
        if (!skill) throw new DomainError("NOT_FOUND", "Skill inconnu.");
        if (
          op.expectedFingerprint &&
          libraryHash(skill.markdown) !== op.expectedFingerprint
        )
          throw new DomainError(
            "CONFLICT",
            "Ce skill a changé depuis l’aperçu.",
          );
        const data = overrides as unknown as Record<string, unknown>;
        data["$skills"] = {
          ...((data["$skills"] as object) ?? {}),
          [op.skillName]: op.value,
        };
      } else if (op.type === "create") {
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
      const changed =
        op.type === "skill" ? undefined : next.find((a) => a.id === op.agentId);
      if (
        op.type !== "skill" &&
        (!changed ||
          changed.selectedSkills.some(
            (s) => !teamSkills.some((k) => k.name === s),
          ))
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
