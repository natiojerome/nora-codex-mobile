import { noraTool } from "../../../contracts/nora-tools.js";
import { z } from "zod";
import type { RemoteData } from "../../../contracts/remote-data.js";
import type { AgentTool } from "../../../contracts/agent-tool.js";
export function projectReadTools(data: RemoteData): AgentTool[] {
  return [
    {
      ...noraTool("nora_projects_search"),
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          status: {
            type: "string",
            enum: [
              "planning",
              "active",
              "blocked",
              "paused",
              "completed",
              "archived",
            ],
          },
          limit: { type: "integer", minimum: 1, maximum: 30 },
        },
        additionalProperties: false,
      },
      call: async (args: Record<string, unknown>) =>
        data.call(
          "projects_search",
          z
            .strictObject({
              query: z.string().max(200).optional(),
              status: z
                .enum([
                  "planning",
                  "active",
                  "blocked",
                  "paused",
                  "completed",
                  "archived",
                ])
                .optional(),
              limit: z.number().int().min(1).max(30).default(10),
            })
            .parse(args),
        ),
    },
    {
      ...noraTool("nora_projects_overview"),
      inputSchema: {
        type: "object",
        properties: {
          projectId: { type: "string", format: "uuid" },
          limit: { type: "integer", minimum: 1, maximum: 30 },
        },
        required: ["projectId"],
        additionalProperties: false,
      },
      call: async (args: Record<string, unknown>) =>
        data.call(
          "projects_overview",
          z
            .strictObject({
              projectId: z.string().uuid(),
              limit: z.number().int().min(1).max(30).default(10),
            })
            .transform(({ projectId, ...page }) => ({ id: projectId, ...page }))
            .parse(args),
        ),
    },
  ];
}
