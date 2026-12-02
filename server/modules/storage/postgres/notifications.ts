import type { Pool } from "pg";
import { createHash, ECDH } from "node:crypto";
import { DomainError } from "../../../contracts/mission.js";
import type {
  Notifications,
  NotificationItem,
  NotificationPreferences,
  PushSubscription,
  PushJob,
  PushOutcome,
} from "../../../contracts/notifications.js";
import {
  validatePushSubscription,
  pushRetryDelay,
} from "../../../core/push.js";
import { transaction } from "./database.js";
const defaults: NotificationPreferences = {
  completed: true,
  failed: true,
  attention: true,
  pushEnabled: false,
};
const row = (r: Record<string, unknown>): NotificationItem => ({
  id: String(r.id),
  seq: String(r.seq),
  kind: r.kind as NotificationItem["kind"],
  sessionId: r.session_id as string | null,
  missionId: r.mission_id as string | null,
  title: String(r.title ?? "Nora"),
  status: r.mission_status as string | null,
  createdAt: new Date(r.created_at as string).toISOString(),
  readAt: r.read_at ? new Date(r.read_at as string).toISOString() : null,
});
const selection =
  "SELECT n.*,s.title,m.status AS mission_status FROM nora_runtime.notifications n LEFT JOIN nora_runtime.sessions s ON s.id=n.session_id LEFT JOIN nora_runtime.missions m ON m.id=n.mission_id";
const visible = "(n.session_id IS NULL OR s.deleted_at IS NULL)";
export class PostgresNotifications implements Notifications {
  constructor(private readonly pool: Pool) {}
  async list(owner: string, before?: string, unreadOnly = false) {
    const entries = await this.pool.query(
      selection +
        " WHERE n.account_id=$1 AND " +
        visible +
        " AND ($2::bigint IS NULL OR n.seq<$2) AND (NOT $3::boolean OR n.read_at IS NULL) ORDER BY n.seq DESC LIMIT 50",
      [owner, before ?? null, unreadOnly],
    );
    const total = (
      await this.pool.query(
        "SELECT count(*)::int AS unread,COALESCE(max(n.seq),0)::text AS through FROM nora_runtime.notifications n LEFT JOIN nora_runtime.sessions s ON s.id=n.session_id WHERE n.account_id=$1 AND " +
          visible +
          " AND n.read_at IS NULL",
        [owner],
      )
    ).rows[0];
    return {
      items: entries.rows.map(row),
      unread: total.unread,
      next:
        entries.rows.length === 50 ? String(entries.rows.at(-1)!.seq) : null,
      through: entries.rows[0] ? String(entries.rows[0].seq) : "0",
    };
  }
  async get(owner: string, id: string) {
    const r = (
      await this.pool.query(
        selection + " WHERE n.id=$1 AND n.account_id=$2 AND " + visible,
        [id, owner],
      )
    ).rows[0];
    if (!r)
      throw new DomainError(
        "NOT_FOUND",
        "Notification introuvable pour ce profil.",
      );
    return row(r);
  }
  async seen(owner: string, id: string) {
    await this.get(owner, id);
    await this.pool.query(
      "UPDATE nora_runtime.notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND account_id=$2",
      [id, owner],
    );
    return { ok: true as const };
  }
  async seenThrough(owner: string, seq: string) {
    await this.pool.query(
      "UPDATE nora_runtime.notifications SET read_at=COALESCE(read_at,now()) WHERE account_id=$1 AND seq<=$2",
      [owner, seq],
    );
    return { ok: true as const };
  }
  async preferences(owner: string) {
    const r = (
      await this.pool.query(
        "SELECT * FROM nora_runtime.notification_preferences WHERE account_id=$1",
        [owner],
      )
    ).rows[0];
    return {
      version: r?.version ?? 0,
      value: (r?.value as NotificationPreferences) ?? { ...defaults },
    };
  }
  async savePreferences(
    owner: string,
    version: number,
    value: NotificationPreferences,
  ) {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "notifications:" + owner,
      ]);
      const old = (
        await db.query(
          "SELECT version FROM nora_runtime.notification_preferences WHERE account_id=$1 FOR UPDATE",
          [owner],
        )
      ).rows[0];
      if ((old?.version ?? 0) !== version)
        throw new DomainError(
          "CONFLICT",
          "Les préférences ont changé. Relis-les.",
        );
      await db.query(
        "INSERT INTO nora_runtime.notification_preferences(account_id,version,value) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,value=EXCLUDED.value",
        [owner, version + 1, JSON.stringify(value)],
      );
      await db.query(
        "UPDATE nora_runtime.push_deliveries d SET status='skipped' FROM nora_runtime.notifications n WHERE d.notification_id=n.id AND d.account_id=$1 AND d.status IN('pending','sending') AND (NOT $2::boolean OR (n.kind<>'test' AND NOT COALESCE(($3::jsonb->>n.kind)::boolean,true)))",
        [owner, value.pushEnabled, JSON.stringify(value)],
      );
      return { version: version + 1, value };
    });
  }
  async browser(owner: string, hash: string) {
    const r = (
      await this.pool.query(
        "SELECT active,expires_at FROM nora_runtime.push_subscriptions WHERE account_id=$1 AND browser_hash=$2 ORDER BY active DESC,created_at DESC LIMIT 1",
        [owner, hash],
      )
    ).rows[0];
    const count = (
      await this.pool.query(
        "SELECT count(*)::int AS n FROM nora_runtime.push_subscriptions WHERE account_id=$1 AND active AND expires_at>now()",
        [owner],
      )
    ).rows[0].n;
    const test = (
      await this.pool.query(
        "SELECT d.status FROM nora_runtime.notifications n JOIN nora_runtime.push_deliveries d ON d.notification_id=n.id WHERE n.account_id=$1 AND n.test_browser=$2 ORDER BY n.seq DESC LIMIT 1",
        [owner, hash],
      )
    ).rows[0];
    return {
      active: !!r?.active && new Date(r.expires_at) > new Date(),
      devices: count,
      expiresAt: r ? new Date(r.expires_at).toISOString() : null,
      lastTest: test?.status ?? null,
    };
  }
  async subscribe(
    owner: string,
    hash: string,
    expiresAt: string,
    value: PushSubscription,
    version: number,
  ) {
    validatePushSubscription(value);
    try {
      if (
        Buffer.from(value.keys.auth, "base64url").length !== 16 ||
        ECDH.convertKey(
          Buffer.from(value.keys.p256dh, "base64url"),
          "prime256v1",
          undefined,
          undefined,
          "uncompressed",
        ).length !== 65
      )
        throw Error();
    } catch {
      throw new DomainError("INVALID", "Clé d’abonnement push invalide.");
    }

    const endpointHash = createHash("sha256")
      .update(value.endpoint)
      .digest("hex");
    return transaction(this.pool, async (db) => {
      await db.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('nora-push-bind',0))",
      );
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "notifications:" + owner,
      ]);
      const existing = (
        await db.query(
          "SELECT * FROM nora_runtime.push_subscriptions WHERE endpoint_hash=$1",
          [endpointHash],
        )
      ).rows[0];
      if (existing?.active && existing.account_id !== owner)
        throw new DomainError(
          "CONFLICT",
          "Cet abonnement appartient à un autre profil. Recrée-le sur cet appareil.",
        );
      const pref = (
        await db.query(
          "SELECT * FROM nora_runtime.notification_preferences WHERE account_id=$1 FOR UPDATE",
          [owner],
        )
      ).rows[0];
      if ((pref?.version ?? 0) !== version)
        throw new DomainError(
          "CONFLICT",
          "Relis les préférences avant d’activer.",
        );
      const count = (
        await db.query(
          "SELECT count(*)::int AS n FROM nora_runtime.push_subscriptions WHERE account_id=$1 AND active AND browser_hash<>$2 AND expires_at>now()",
          [owner, hash],
        )
      ).rows[0].n;
      if (count >= 5)
        throw new DomainError(
          "CONFLICT",
          "Limite de cinq appareils actifs atteinte.",
        );
      await db.query(
        "UPDATE nora_runtime.push_deliveries SET status='skipped' WHERE status IN('pending','sending') AND subscription_id IN(SELECT id FROM nora_runtime.push_subscriptions WHERE account_id=$1 AND (browser_hash=$2 OR endpoint_hash=$3))",
        [owner, hash, endpointHash],
      );
      // Replace this browser's expired/old subscription without leaving two active endpoints.
      await db.query(
        "UPDATE nora_runtime.push_subscriptions SET active=false WHERE account_id=$1 AND browser_hash=$2",
        [owner, hash],
      );
      if (existing && existing.account_id !== owner)
        throw new DomainError(
          "CONFLICT",
          "Recrée l’abonnement sur cet appareil pour ce profil.",
        );
      await db.query(
        "INSERT INTO nora_runtime.push_subscriptions(account_id,browser_hash,endpoint_hash,definition,expires_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(endpoint_hash) DO UPDATE SET browser_hash=EXCLUDED.browser_hash,definition=EXCLUDED.definition,expires_at=EXCLUDED.expires_at,active=true",
        [owner, hash, endpointHash, JSON.stringify(value), expiresAt],
      );
      const next = { ...(pref?.value ?? defaults), pushEnabled: true };
      await db.query(
        "INSERT INTO nora_runtime.notification_preferences(account_id,version,value) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET version=EXCLUDED.version,value=EXCLUDED.value",
        [owner, version + 1, JSON.stringify(next)],
      );
      return { ok: true as const };
    });
  }
  async unsubscribe(owner: string, hash: string) {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "notifications:" + owner,
      ]);
      await db.query(
        "UPDATE nora_runtime.push_deliveries SET status='skipped' WHERE status IN('pending','sending') AND subscription_id IN(SELECT id FROM nora_runtime.push_subscriptions WHERE account_id=$1 AND browser_hash=$2)",
        [owner, hash],
      );
      await db.query(
        "UPDATE nora_runtime.push_subscriptions SET active=false WHERE account_id=$1 AND browser_hash=$2",
        [owner, hash],
      );
      return { ok: true as const };
    });
  }
  async test(owner: string, hash: string, id: string) {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "notification-test:" + owner,
      ]);
      const old = (
        await db.query(
          "SELECT account_id,test_browser FROM nora_runtime.notifications WHERE id=$1",
          [id],
        )
      ).rows[0];
      if (old) {
        if (old.account_id !== owner || old.test_browser !== hash)
          throw new DomainError("CONFLICT", "Test différent.");
        return { id };
      }
      if (
        (
          await db.query(
            "SELECT 1 FROM nora_runtime.notifications WHERE account_id=$1 AND test_browser=$2 AND created_at>now()-interval '1 minute' LIMIT 1",
            [owner, hash],
          )
        ).rowCount
      )
        throw new DomainError(
          "CONFLICT",
          "Attends une minute entre deux tests.",
        );
      const sub = (
        await db.query(
          "SELECT id FROM nora_runtime.push_subscriptions WHERE account_id=$1 AND browser_hash=$2 AND active AND expires_at>now()",
          [owner, hash],
        )
      ).rows[0];
      const pref = (
        await db.query(
          "SELECT value FROM nora_runtime.notification_preferences WHERE account_id=$1",
          [owner],
        )
      ).rows[0]?.value;
      if (!sub || !pref?.pushEnabled)
        throw new DomainError(
          "INVALID",
          "Active les notifications sur cet appareil.",
        );
      await db.query(
        "INSERT INTO nora_runtime.notifications(id,account_id,kind,test_browser) VALUES($1,$2,'test',$3)",
        [id, owner, hash],
      );
      await db.query(
        "INSERT INTO nora_runtime.push_deliveries(account_id,notification_id,subscription_id) VALUES($1,$2,$3)",
        [owner, id, sub.id],
      );
      return { id };
    });
  }
  async ready(id: string, token: string) {
    const r = (
      await this.pool.query(
        "SELECT s.active,s.expires_at,n.read_at,n.kind,n.session_id,ses.deleted_at,p.value,d.lease_until FROM nora_runtime.push_deliveries d JOIN nora_runtime.push_subscriptions s ON s.id=d.subscription_id JOIN nora_runtime.notifications n ON n.id=d.notification_id LEFT JOIN nora_runtime.notification_preferences p ON p.account_id=d.account_id LEFT JOIN nora_runtime.sessions ses ON ses.id=n.session_id WHERE d.id=$1 AND d.token=$2 AND d.status='sending'",
        [id, token],
      )
    ).rows[0];
    return !!(
      !!r &&
      r.active &&
      new Date(r.expires_at) > new Date() &&
      new Date(r.lease_until) > new Date() &&
      !r.read_at &&
      (!r.session_id || !r.deleted_at) &&
      r.value?.pushEnabled &&
      (r.kind === "test" || r.value[r.kind] === true)
    );
  }
  async claim() {
    return transaction(this.pool, async (db) => {
      await db.query(
        "UPDATE nora_runtime.push_deliveries SET status='expired' WHERE status IN('pending','sending') AND (created_at<now()-interval '24 hours' OR attempt>=5 AND (lease_until IS NULL OR lease_until<now()))",
      );
      const values = (
        await db.query(
          "SELECT d.*,s.browser_hash,s.definition,s.expires_at,s.active,n.read_at,n.kind,p.value FROM nora_runtime.push_deliveries d JOIN nora_runtime.push_subscriptions s ON s.id=d.subscription_id JOIN nora_runtime.notifications n ON n.id=d.notification_id LEFT JOIN nora_runtime.notification_preferences p ON p.account_id=d.account_id WHERE (d.status='pending' AND d.available_at<=now() OR d.status='sending' AND d.lease_until<now()) ORDER BY d.available_at,d.id LIMIT 4 FOR UPDATE OF d SKIP LOCKED",
        )
      ).rows;
      const jobs: PushJob[] = [];
      for (const r of values) {
        if (
          !r.active ||
          new Date(r.expires_at) <= new Date() ||
          r.read_at ||
          !r.value?.pushEnabled ||
          (r.kind !== "test" && !r.value[r.kind])
        ) {
          await db.query(
            "UPDATE nora_runtime.push_deliveries SET status='skipped' WHERE id=$1",
            [r.id],
          );
          continue;
        }
        const v = (
          await db.query(
            "UPDATE nora_runtime.push_deliveries SET status='sending',attempt=attempt+1,token=gen_random_uuid(),lease_until=now()+interval '60 seconds' WHERE id=$1 RETURNING token",
            [r.id],
          )
        ).rows[0];
        jobs.push({
          id: r.id,
          token: v.token,
          owner: r.account_id,
          browserHash: r.browser_hash,
          subscription: r.definition,
          notificationId: r.notification_id,
        });
      }
      return jobs;
    });
  }
  async finish(
    id: string,
    token: string,
    outcome: PushOutcome,
    retryAfter = 0,
  ) {
    return transaction(this.pool, async (db) => {
      const r = (
        await db.query(
          "SELECT * FROM nora_runtime.push_deliveries WHERE id=$1 AND token=$2 FOR UPDATE",
          [id, token],
        )
      ).rows[0];
      if (!r)
        throw new DomainError("CONFLICT", "Bail de notification remplacé.");
      if (r.status !== "sending") return { ok: true as const };
      const status =
        outcome === "accepted"
          ? "accepted"
          : outcome === "retry" && r.attempt < 5
            ? "pending"
            : outcome === "stale" || outcome === "skipped"
              ? "skipped"
              : "rejected";
      await db.query(
        "UPDATE nora_runtime.push_deliveries SET status=$2,available_at=now()+($3*interval '1 second'),lease_until=NULL WHERE id=$1",
        [id, status, pushRetryDelay(r.attempt, retryAfter)],
      );
      if (outcome === "gone" || outcome === "stale")
        await db.query(
          "UPDATE nora_runtime.push_subscriptions SET active=false WHERE id=$1",
          [r.subscription_id],
        );
      return { ok: true as const };
    });
  }
}
