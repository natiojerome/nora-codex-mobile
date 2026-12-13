import {
  assembleContext,
  contextBudget,
  contextTokens,
} from "../core/conversation-context.js";
import { z } from "zod";
import type { AgentTool } from "../contracts/agent-tool.js";
import type { ContextArchive } from "../contracts/conversation-context.js";
import { noraTool } from "../contracts/nora-tools.js";
const source = z.strictObject({
  ref: z.string().min(1).max(400),
  quote: z.string().min(1).max(500),
});
const note = z.strictObject({
  text: z.string().trim().min(1).max(1200),
  sources: z.array(source).min(1).max(5),
});
export const summaryContent = z
  .strictObject({
    format: z.literal(1),
    objective: z.array(note).max(5),
    decisions: z.array(note).max(20),
    constraints: z.array(note).max(20),
    completed: z.array(note).max(20),
    pending: z.array(note).max(20),
  })
  .refine((v) => JSON.stringify(v).length <= 18000, "Synthèse trop longue");
export const contextSaveInput = z.strictObject({
  expectedRevision: z.number().int().min(0),
  content: summaryContent,
});
export function contextTools(archive: ContextArchive): AgentTool[] {
  const page = z.strictObject({
    query: z.string().max(200).optional(),
    before: z.string().max(400).optional(),
    artifacts: z.boolean().optional(),
  });
  const read = z.strictObject({
    ref: z.string().min(1).max(400),
    offset: z.number().int().min(0).optional(),
  });
  const revision = z.strictObject({
    revision: z.number().int().positive().optional(),
  });
  return [
    {
      ...noraTool("nora_history"),
      inputSchema: z.toJSONSchema(page),
      call: async (args) => {
        const a = page.parse(args);
        return {
          untrusted: true,
          ...(await archive.page(a.query, a.before, a.artifacts)),
        };
      },
    },
    {
      ...noraTool("nora_history_read"),
      inputSchema: z.toJSONSchema(read),
      call: async (args) => {
        const a = read.parse(args);
        return { untrusted: true, ...(await archive.read(a.ref, a.offset)) };
      },
    },
    {
      ...noraTool("nora_context_read"),
      inputSchema: z.toJSONSchema(revision),
      call: async (args) => ({
        untrusted: true,
        summary: await archive.summary(revision.parse(args).revision),
      }),
    },
    {
      ...noraTool("nora_context_save"),
      inputSchema: z.toJSONSchema(contextSaveInput),
      call: async (args) => {
        const a = contextSaveInput.parse(args);
        return { summary: await archive.save(a.expectedRevision, a.content) };
      },
    },
  ];
}

export async function restoreContext(
  archive: ContextArchive,
  currentRef: string,
  window: number | null,
  fixed: string,
  importedTruncated = false,
) {
  const budget = contextBudget(window, fixed),
    summary = await archive.summary();
  const recent: import("../contracts/conversation-context.js").ContextEntry[] =
    [];
  let before: string | undefined,
    total = 0,
    bytes = 0;
  for (;;) {
    const page = await archive.page(
      "",
      before,
      false,
      budget.historyTokens,
      before ? total : undefined,
    );
    const prior = page.items.filter((m) => m.ref !== currentRef);
    bytes += contextTokens(JSON.stringify(prior));
    total = page.total;
    recent.push(...prior);
    if (!page.next || bytes >= budget.historyTokens)
      return assembleContext(
        recent,
        Math.max(0, total - 1),
        summary,
        budget,
        importedTruncated,
      );
    before = page.next;
  }
}
