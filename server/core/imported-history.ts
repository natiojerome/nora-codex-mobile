import { assembleContext, contextBudget } from "./conversation-context.js";
import type { ImportedHistory } from "../contracts/conversation-import.js";
export function recoveryHistory(
  seed: ImportedHistory | null,
  local: { prompt: string; result: string | null }[],
  more = false,
) {
  const all: { user: string; assistant: string }[] = [];
  if (seed)
    for (const message of seed.messages) {
      if (message.state !== "completed") continue;
      if (message.role === "user")
        all.push({ user: message.content, assistant: "" });
      else if (message.role === "assistant" && all.length)
        all[all.length - 1]!.assistant +=
          (all[all.length - 1]!.assistant ? "\n" : "") + message.content;
    }
  all.push(
    ...local.map((m) => ({ user: m.prompt, assistant: m.result ?? "" })),
  );
  const selected = assembleContext(
    all.map((e, i) => ({ ...e, ref: String(i), status: "imported" })).reverse(),
    all.length,
    null,
    contextBudget(null, ""),
    more || !!seed?.truncated,
  );
  return {
    exchanges: selected.exchanges.map(({ user, assistant }) => ({
      user,
      assistant,
    })),
    truncated: selected.truncated,
  };
}
