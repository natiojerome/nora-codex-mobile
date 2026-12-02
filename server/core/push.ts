import type { PushSubscription } from "../contracts/notifications.js";
import { DomainError } from "../contracts/mission.js";
export const pushHosts = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);
export function validatePushSubscription(value: PushSubscription) {
  let url: URL;
  try {
    url = new URL(value.endpoint);
  } catch {
    throw new DomainError("INVALID", "Adresse push invalide.");
  }
  const base64 = (s: string) => /^[A-Za-z0-9_-]+={0,2}$/.test(s);
  if (
    url.protocol !== "https:" ||
    !pushHosts.has(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    url.hash ||
    url.href !== value.endpoint ||
    url.pathname === "/" ||
    value.endpoint.length > 2048 ||
    !base64(value.keys.p256dh) ||
    !base64(value.keys.auth) ||
    value.keys.p256dh.replace(/=/g, "").length !== 87 ||
    value.keys.auth.replace(/=/g, "").length !== 22
  )
    throw new DomainError("INVALID", "Abonnement push non pris en charge.");
}
export const pushRetryDelay = (attempt: number, retryAfter = 0) =>
  Math.min(3600, Math.max(retryAfter, 15 * 2 ** Math.min(attempt, 8)));
