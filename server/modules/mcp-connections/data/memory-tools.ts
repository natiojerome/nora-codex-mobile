import { noraTool } from "../../../contracts/nora-tools.js";
import { z } from "zod";
import type { RemoteData } from "../../../contracts/remote-data.js";
import type { AgentTool } from "../../../contracts/agent-tool.js";
/** Explicit opt-in, same-account reads only. Remote contents are untrusted data. */
export function memoryReadTools(data: RemoteData): AgentTool[] {
  return [
    {
      ...noraTool("nora_memory_search"),
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", maxLength: 200 },
          scope: { type: "string", enum: ["personal", "company", "project"] },
          cursor: { type: "string", maxLength: 2048 },
          limit: { type: "integer", minimum: 1, maximum: 20 },
        },
        additionalProperties: false,
      },
      call: async (args) =>
        data.call(
          "memory_search",
          z
            .strictObject({
              query: z.string().max(200).optional(),
              scope: z.enum(["personal", "company", "project"]).optional(),
              cursor: z.string().max(2048).optional(),
              limit: z.number().int().min(1).max(20).default(5),
            })
            .parse(args),
        ),
    },
    {
      ...noraTool("nora_memory_get"),
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", format: "uuid" } },
        required: ["id"],
        additionalProperties: false,
      },
      call: async (args) =>
        data.call("memory_get", z.strictObject({ id: z.uuid() }).parse(args)),
    },
  ];
}
