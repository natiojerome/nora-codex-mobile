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
  const exchanges: typeof all = [];
  let characters = 0,
    truncated = more || !!seed?.truncated;
  for (const item of [...all].reverse()) {
    const size = item.user.length + item.assistant.length;
    if (exchanges.length >= 32 || characters + size > 64000) {
      truncated = true;
      break;
    }
    exchanges.unshift(item);
    characters += size;
  }
  return { exchanges, truncated };
}
