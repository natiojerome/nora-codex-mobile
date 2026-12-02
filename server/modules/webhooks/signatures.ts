import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import {
  WebhookFailure,
  type WebhookKeys,
  type WebhookProtocol,
} from "../../contracts/webhooks.js";
const field = (v: unknown, pattern: RegExp) =>
  typeof v === "string" && pattern.test(v) ? v : null;
const same = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && timingSafeEqual(a, b);
export class HmacWebhookKeys implements WebhookKeys {
  constructor(private readonly master: string) {
    if (master.length < 40)
      throw new Error("Private webhook master key required");
  }
  key(id: string, generation: number, protocol: WebhookProtocol) {
    const key = createHmac("sha256", this.master)
      .update("nora-webhook-v1:" + id.toLowerCase() + ":" + generation)
      .digest();
    return protocol === "standard"
      ? "whsec_" + key.toString("base64")
      : key.toString("hex");
  }
  verify(
    protocol: WebhookProtocol,
    key: string,
    raw: Uint8Array,
    h: Record<string, string | undefined>,
    now: Date,
  ) {
    if (raw.length > 32768) throw new WebhookFailure("INVALID");
    const id = field(
      h[protocol === "standard" ? "webhook-id" : "x-github-delivery"],
      /^[A-Za-z0-9_-]{1,128}$/,
    );
    if (!id) throw new WebhookFailure("AUTH");
    if (protocol === "standard") {
      const timestamp = h["webhook-timestamp"] ?? "";
      if (
        !/^[0-9]{1,12}$/.test(timestamp) ||
        Math.abs(now.getTime() / 1000 - Number(timestamp)) > 300
      )
        throw new WebhookFailure("AUTH");
      const expected = createHmac("sha256", Buffer.from(key.slice(6), "base64"))
        .update(id + "." + timestamp + ".")
        .update(raw)
        .digest();
      const signature = h["webhook-signature"] ?? "";
      if (
        signature.length > 2048 ||
        !signature
          .split(" ")
          .slice(0, 8)
          .some(
            (s) =>
              s.startsWith("v1,") &&
              /^[A-Za-z0-9+/]{43}=$/.test(s.slice(3)) &&
              same(Buffer.from(s.slice(3), "base64"), expected),
          )
      )
        throw new WebhookFailure("AUTH");
    } else {
      const signature = h["x-hub-signature-256"] ?? "";
      const expected = createHmac("sha256", key).update(raw).digest();
      if (
        !/^sha256=[a-f0-9]{64}$/.test(signature) ||
        !same(Buffer.from(signature.slice(7), "hex"), expected)
      )
        throw new WebhookFailure("AUTH");
    }
    let value: Record<string, unknown>;
    try {
      value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
    } catch {
      throw new WebhookFailure("INVALID");
    }
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new WebhookFailure("INVALID");
    const typePattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;
    let eventType: string | null, resource: unknown;
    if (protocol === "standard") {
      if (Object.keys(value).some((k) => !["type", "resourceId"].includes(k)))
        throw new WebhookFailure("INVALID");
      eventType = field(value.type, typePattern);
      resource = value.resourceId;
    } else {
      const name = field(h["x-github-event"], /^[a-z][a-z0-9_]{0,49}$/),
        action =
          value.action === undefined
            ? ""
            : field(value.action, /^[a-z][a-z0-9_]{0,49}$/);
      eventType =
        name && action !== null ? name + (action ? "." + action : "") : null;
      const issue = value.issue as Record<string, unknown> | undefined;
      resource = issue && typeof issue === "object" ? issue.number : value.id;
    }
    const resourceId =
      resource === undefined || resource === null
        ? null
        : typeof resource === "number" && Number.isSafeInteger(resource)
          ? String(resource)
          : field(resource, /^[A-Za-z0-9][A-Za-z0-9_:/.-]{0,127}$/);
    if (
      !eventType ||
      (resource !== undefined && resource !== null && !resourceId)
    )
      throw new WebhookFailure("INVALID");
    return {
      externalId: id,
      eventType,
      resourceId,
      fingerprint: createHash("sha256").update(raw).digest("hex"),
    };
  }
}
