import type { Pool } from "pg";
import type { RoutingLimits } from "../../../contracts/routing.js";
import type { Mission } from "../../../contracts/mission.js";
import { DomainError } from "../../../contracts/mission.js";
import { transaction } from "./database.js";
export class PostgresRoutingLimits {
  constructor(
    private readonly pool: Pool,
    private readonly ceiling = 3,
  ) {}
  async read(owner: string) {
    const { rows } = await this.pool.query(
      "SELECT version,api_attempts_per_day,allow_paid_routing,read_only_attempts FROM nora_runtime.routing_limits WHERE account_id=$1",
      [owner],
    );
    const used = await this.pool.query(
      "SELECT count(*)::int AS n FROM nora_runtime.routing_reservations WHERE account_id=$1 AND day=(now() AT TIME ZONE 'UTC')::date",
      [owner],
    );
    const cooldowns = await this.pool.query(
      "SELECT provider,until_at FROM nora_runtime.provider_cooldowns WHERE account_id=$1 AND until_at>now()",
      [owner],
    );
    const tomorrow = new Date();
    tomorrow.setUTCHours(24, 0, 0, 0);
    return {
      version: rows[0]?.version ?? 0,
      readOnlyMaxAttempts: Math.min(
        rows[0]?.read_only_attempts ?? 1,
        this.ceiling,
      ),
      maxReadOnlyAttempts: Math.min(3, this.ceiling),
      apiAttemptsPerDay: rows[0]?.api_attempts_per_day ?? null,
      allowPaidRouting: rows[0]?.allow_paid_routing ?? false,
      reservedToday: used.rows[0].n,
      resetsAt: tomorrow.toISOString(),
      cooldowns: cooldowns.rows.map((r) => ({
        provider: r.provider,
        until: new Date(r.until_at).toISOString(),
      })),
    };
  }
  async write(owner: string, version: number, value: RoutingLimits) {
    if (
      value.readOnlyMaxAttempts !== undefined &&
      (!Number.isInteger(value.readOnlyMaxAttempts) ||
        value.readOnlyMaxAttempts < 1 ||
        value.readOnlyMaxAttempts > Math.min(3, this.ceiling))
    )
      throw new DomainError("INVALID", "Limite de tentatives non autorisée.");
    if (value.allowPaidRouting && !value.apiAttemptsPerDay)
      throw new DomainError(
        "INVALID",
        "Un plafond API positif est requis pour autoriser des routes facturées.",
      );
    await transaction(this.pool, async (db) => {
      await db.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('nora-runtime-queue-v1',0))",
      );
      const { rows } = await db.query(
        "SELECT version,read_only_attempts FROM nora_runtime.routing_limits WHERE account_id=$1 FOR UPDATE",
        [owner],
      );
      if ((rows[0]?.version ?? 0) !== version)
        throw new DomainError(
          "CONFLICT",
          "Les limites ont changé. Relis leur état.",
        );
      await db.query(
        "INSERT INTO nora_runtime.routing_limits(account_id,version,api_attempts_per_day,allow_paid_routing,read_only_attempts) VALUES($1,$2,$3,$4,$5) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,api_attempts_per_day=EXCLUDED.api_attempts_per_day,allow_paid_routing=EXCLUDED.allow_paid_routing,read_only_attempts=EXCLUDED.read_only_attempts",
        [
          owner,
          version + 1,
          value.apiAttemptsPerDay,
          value.allowPaidRouting,
          value.readOnlyMaxAttempts ?? rows[0]?.read_only_attempts ?? 1,
        ],
      );
    });
    return this.read(owner);
  }
  async outcome(mission: Mission, failed: boolean) {
    const provider = mission.engine?.provider;
    if (!provider) return;
    const { rows } = await this.pool.query(
      "SELECT COALESCE(profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) AS owner FROM nora_runtime.sessions WHERE id=$1",
      [mission.sessionId],
    );
    if (!rows[0]?.owner) return;
    if (failed)
      await this.pool.query(
        "INSERT INTO nora_runtime.provider_cooldowns(account_id,provider,failures,until_at) VALUES($1,$2,1,now()+interval '30 seconds') ON CONFLICT(account_id,provider) DO UPDATE SET failures=least(provider_cooldowns.failures+1,5),until_at=now()+least(300,30*power(2,least(provider_cooldowns.failures,4))) * interval '1 second'",
        [rows[0].owner, provider],
      );
    else
      await this.pool.query(
        "UPDATE nora_runtime.provider_cooldowns SET failures=0,until_at=now() WHERE account_id=$1 AND provider=$2",
        [rows[0].owner, provider],
      );
  }
}
