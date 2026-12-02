import type { Notifications } from "../../contracts/notifications.js";
export function pushQueue(
  apiOrigin: string,
  token: string,
): Pick<Notifications, "claim" | "ready" | "finish"> {
  const call = async (path: string, body: unknown) => {
    const r = await fetch(apiOrigin + "/v1/push/outbox" + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error("Push queue unavailable");
    return r.json();
  };
  return {
    claim: () => call("/claim", {}) as ReturnType<Notifications["claim"]>,
    ready: (id, token) =>
      call("/" + id + "/ready", { token }).then(
        (v) => (v as { ready: boolean }).ready,
      ),
    finish: (id, token, outcome, retryAfter) =>
      call("/" + id + "/finish", { token, outcome, retryAfter }) as ReturnType<
        Notifications["finish"]
      >,
  };
}
