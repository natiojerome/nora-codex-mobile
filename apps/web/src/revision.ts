import { request } from "./api.js";
import { state } from "./state.js";
export async function revisionFor(session: string) {
  const key = state.account?.account?.id;
  try {
    const r = await request<{ revision: string }>("/revision/" + session);
    return typeof r?.revision === "string" && r.revision.length
      ? [key, session, r.revision].join(":")
      : null;
  } catch {
    return null;
  }
}
