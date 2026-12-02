import type { Pool } from "pg";
import { randomUUID } from "node:crypto";
import {
  WebhookFailure,
  type Webhooks,
  type WebhookKeys,
  type WebhookDraft,
  type WebhookSource,
  type WebhookReceipt,
} from "../../../contracts/webhooks.js";
import { transaction } from "./database.js";
const source = (r: Record<string, unknown>): WebhookSource => ({
  ...(r.definition as WebhookDraft),
  id: String(r.id),
  version: Number(r.version),
  keyVersion: Number(r.key_version),
});
const gate =
  "SELECT pg_advisory_xact_lock(hashtextextended('nora-events-v1',0))";
export class PostgresWebhooks implements Webhooks {
  constructor(
    private readonly pool: Pool,
    private readonly keys?: WebhookKeys,
  ) {}
  async list(owner: string) {
    return (
      await this.pool.query(
        "SELECT * FROM nora_runtime.webhook_sources WHERE account_id=$1 ORDER BY (definition->>'archived')::boolean,id LIMIT 20",
        [owner],
      )
    ).rows.map(source);
  }
  async get(owner: string, id: string) {
    const r = await this.pool.query(
      "SELECT * FROM nora_runtime.webhook_sources WHERE id=$1 AND account_id=$2",
      [id, owner],
    );
    if (!r.rows[0]) throw new WebhookFailure("NOT_FOUND");
    const h = await this.pool.query(
      "SELECT * FROM nora_runtime.webhook_receipts WHERE source_id=$1 AND account_id=$2 ORDER BY created_at DESC,id DESC LIMIT 50",
      [id, owner],
    );
    return {
      source: source(r.rows[0]),
      receipts: h.rows.map((r) => ({
        id: r.id,
        externalId: r.external_id,
        eventType: r.event_type,
        resourceId: r.resource_id,
        eventId: r.event_id,
        status: r.status,
        reason: r.reason,
        createdAt: new Date(r.created_at).toISOString(),
      })) as WebhookReceipt[],
    };
  }
  async put(owner: string, id: string, version: number, value: WebhookDraft) {
    return transaction(this.pool, async (db) => {
      await db.query(gate);
      const old = (
        await db.query(
          "SELECT * FROM nora_runtime.webhook_sources WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (old && old.account_id !== owner)
        throw new WebhookFailure("NOT_FOUND");
      if (!old && version !== 0) throw new WebhookFailure("NOT_FOUND");
      if ((old?.version ?? 0) !== version) throw new WebhookFailure("CONFLICT");
      if (
        !old &&
        (
          await db.query(
            "SELECT count(*)::int AS n FROM nora_runtime.webhook_sources WHERE account_id=$1",
            [owner],
          )
        ).rows[0].n >= 20
      )
        throw new WebhookFailure("CONFLICT");
      if ((!old || !old.key_version) && value.active)
        throw new WebhookFailure("INVALID");
      if (old && old.definition.protocol !== value.protocol)
        throw new WebhookFailure("INVALID");
      const r = await db.query(
        "INSERT INTO nora_runtime.webhook_sources(id,account_id,version,definition) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET version=EXCLUDED.version,definition=EXCLUDED.definition RETURNING *",
        [id, owner, version + 1, JSON.stringify(value)],
      );
      await db.query(
        "UPDATE nora_runtime.automation_runs SET status='skipped',reason='SOURCE_CHANGED' WHERE status='pending' AND source_event_id IN(SELECT id FROM nora_runtime.domain_events WHERE webhook_source_id=$1)",
        [id],
      );
      return source(r.rows[0]);
    });
  }
  async rotate(
    owner: string,
    id: string,
    version: number,
    operationId: string,
  ) {
    if (!this.keys) throw new WebhookFailure("UNAVAILABLE");
    return transaction(this.pool, async (db) => {
      await db.query(gate);
      let r = (
        await db.query(
          "SELECT * FROM nora_runtime.webhook_sources WHERE id=$1 AND account_id=$2 FOR UPDATE",
          [id, owner],
        )
      ).rows[0];
      if (!r) throw new WebhookFailure("NOT_FOUND");
      if (r.key_operation === operationId) {
        if (r.key_expected_version !== version)
          throw new WebhookFailure("CONFLICT");
      } else {
        if (r.version !== version) throw new WebhookFailure("CONFLICT");
        r = (
          await db.query(
            "UPDATE nora_runtime.webhook_sources SET version=version+1,key_version=key_version+1,key_operation=$2,key_expected_version=$3,definition=jsonb_set(definition,'{active}','false') WHERE id=$1 RETURNING *",
            [id, operationId, version],
          )
        ).rows[0];
        await db.query(
          "UPDATE nora_runtime.automation_runs SET status='skipped',reason='SOURCE_CHANGED' WHERE status='pending' AND source_event_id IN(SELECT id FROM nora_runtime.domain_events WHERE webhook_source_id=$1)",
          [id],
        );
      }
      return {
        source: source(r),
        secret: this.keys!.key(id, r.key_version, r.definition.protocol),
      };
    });
  }
  async receive(
    id: string,
    raw: Uint8Array,
    headers: Record<string, string | undefined>,
    now = new Date(),
  ) {
    if (!this.keys) throw new WebhookFailure("UNAVAILABLE");
    // The public admission gate in HTTP bounds this short serialized transaction.
    return transaction(this.pool, async (db) => {
      await db.query("SET LOCAL lock_timeout='2s'");
      await db.query(gate);
      const r = (
        await db.query(
          "SELECT * FROM nora_runtime.webhook_sources WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!r || !r.key_version) throw new WebhookFailure("AUTH");
      const event = this.keys!.verify(
        r.definition.protocol,
        this.keys!.key(id, r.key_version, r.definition.protocol),
        raw,
        headers,
        now,
      );
      if (!r.definition.active || r.definition.archived)
        throw new WebhookFailure("DISABLED");
      const minute = Math.floor(now.getTime() / 60000) * 60000;
      const attempts =
        r.minute && new Date(r.minute).getTime() === minute
          ? r.minute_count
          : 0;
      if (attempts >= 60) throw new WebhookFailure("RATE_LIMIT");
      await db.query(
        "UPDATE nora_runtime.webhook_sources SET minute=$2,minute_count=$3 WHERE id=$1",
        [id, new Date(minute), attempts + 1],
      );
      let old = (
        await db.query(
          "SELECT * FROM nora_runtime.webhook_receipts WHERE source_id=$1 AND external_id=$2",
          [id, event.externalId],
        )
      ).rows[0];
      if (old && old.fingerprint !== event.fingerprint)
        throw new WebhookFailure("CONFLICT");
      if (!old && r.definition.protocol === "github")
        old = (
          await db.query(
            "SELECT * FROM nora_runtime.webhook_receipts WHERE source_id=$1 AND fingerprint=$2 LIMIT 1",
            [id, event.fingerprint],
          )
        ).rows[0];
      if (old)
        return {
          receiptId: String(old.id),
          eventId: old.event_id as string | null,
          status: old.status as "received" | "ignored",
          duplicate: true,
        };
      const day = now.toISOString().slice(0, 10);
      const daily = (
        await db.query(
          "SELECT count,day=$2::date AS current_day FROM nora_runtime.webhook_daily WHERE account_id=$1 FOR UPDATE",
          [r.account_id, day],
        )
      ).rows[0];
      const count = daily?.current_day ? daily.count : 0;
      if (count >= 1000) throw new WebhookFailure("RATE_LIMIT");
      await db.query(
        "INSERT INTO nora_runtime.webhook_daily(account_id,day,count) VALUES($1,$2,$3) ON CONFLICT(account_id) DO UPDATE SET day=EXCLUDED.day,count=EXCLUDED.count",
        [r.account_id, day, count + 1],
      );
      const receiptId = randomUUID(),
        matched = event.eventType === r.definition.eventType,
        eventId = matched ? randomUUID() : null;
      if (eventId) {
        await db.query(
          "INSERT INTO nora_runtime.event_roots(id,account_id) VALUES($1,$2)",
          [eventId, r.account_id],
        );
        await db.query(
          "INSERT INTO nora_runtime.domain_events(id,account_id,root_id,status,attempt,webhook_source_id,webhook_version,webhook_type,webhook_resource_id) VALUES($1,$2,$1,'succeeded',0,$3,$4,$5,$6)",
          [
            eventId,
            r.account_id,
            id,
            r.version,
            event.eventType,
            event.resourceId,
          ],
        );
      }
      const status = matched ? ("received" as const) : ("ignored" as const);
      await db.query(
        "INSERT INTO nora_runtime.webhook_receipts(id,source_id,account_id,external_id,fingerprint,event_type,resource_id,event_id,status,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [
          receiptId,
          id,
          r.account_id,
          event.externalId,
          event.fingerprint,
          event.eventType,
          event.resourceId,
          eventId,
          status,
          matched ? null : "TYPE_MISMATCH",
        ],
      );
      return { receiptId, eventId, status, duplicate: false };
    });
  }
}
