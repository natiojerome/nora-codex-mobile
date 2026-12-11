import { z } from "zod";
import type { CodexRpc } from "./rpc.js";
import type { EngineCheckpoint } from "../../../contracts/mission.js";
const turn = z
  .object({
    id: z.string(),
    status: z.enum(["completed", "inProgress", "interrupted", "failed"]),
    items: z
      .array(
        z
          .object({
            type: z.string(),
            text: z.string().optional(),
            phase: z.string().optional().nullable(),
            clientId: z.string().optional().nullable(),
          })
          .passthrough(),
      )
      .default([]),
  })
  .passthrough();
export type SavedTurn = z.infer<typeof turn>;
export async function savedTurn(
  rpc: CodexRpc,
  threadId: string,
  checkpoint: EngineCheckpoint,
): Promise<SavedTurn | null> {
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    let response: unknown;
    try {
      response = await rpc.call("thread/turns/list", {
        threadId,
        limit: 20,
        sortDirection: "desc",
        itemsView: "full",
        ...(cursor ? { cursor } : {}),
      });
    } catch (e) {
      if (
        !checkpoint.turnId &&
        e instanceof Error &&
        e.message.includes("is not materialized yet")
      )
        return null;
      throw e;
    }
    const data = z
      .object({
        data: z.array(turn),
        nextCursor: z.string().nullable().optional(),
      })
      .parse(response);
    const found = data.data.find((t) =>
      checkpoint.turnId
        ? t.id === checkpoint.turnId
        : t.items.some(
            (i) =>
              i.type === "userMessage" &&
              i.clientId === checkpoint.clientMessageId,
          ),
    );
    if (found) return found;
    if (!data.nextCursor) {
      if (checkpoint.turnId)
        throw Error("Saved turn not found; no replacement turn created");
      return null;
    }
    cursor = data.nextCursor;
  }
  throw Error("Saved turn history incomplete; no replacement turn created");
}
export function savedAnswer(turn: SavedTurn) {
  return (
    turn.items
      .filter(
        (i) => i.type === "agentMessage" && (i.phase === "final" || !i.phase),
      )
      .at(-1)
      ?.text?.trim() ?? ""
  );
}
