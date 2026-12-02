import {
  sendNotification,
  generateVAPIDKeys,
  generateRequestDetails,
} from "web-push";
import type { PushSender } from "../../contracts/notifications.js";
import { validatePushSubscription } from "../../core/push.js";
import { z } from "zod";
export const vapidSchema = z.strictObject({
  publicKey: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
  privateKey: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export { generateVAPIDKeys, generateRequestDetails };
export function webPushSender(
  keys: z.infer<typeof vapidSchema>,
  subject: string,
): PushSender {
  const vapidDetails = {
    subject,
    publicKey: keys.publicKey,
    privateKey: keys.privateKey,
  };
  return {
    send: async (job) => {
      validatePushSubscription(job.subscription);
      try {
        await sendNotification(
          job.subscription,
          JSON.stringify({ notificationId: job.notificationId }),
          {
            TTL: 300,
            timeout: 8000,
            contentEncoding: "aes128gcm",
            urgency: "normal",
            topic: job.notificationId.replaceAll("-", ""),
            vapidDetails,
          },
        );
        return { outcome: "accepted" };
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) return { outcome: "gone" };
        if (code === 429 || !code || code >= 500) {
          const value = (e as { headers?: Record<string, string> }).headers?.[
            "retry-after"
          ];
          let retryAfter = value ? Number(value) : 0;
          if (!Number.isFinite(retryAfter))
            retryAfter = Math.max(
              0,
              (Date.parse(value ?? "") - Date.now()) / 1000,
            );
          return {
            outcome: "retry",
            retryAfter: Math.min(3600, Math.max(0, Math.ceil(retryAfter) || 0)),
          };
        }
        return { outcome: "rejected" };
      }
    },
  };
}
