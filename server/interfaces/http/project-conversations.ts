import { z } from "zod";
import { DataFailure, type RemoteData } from "../../contracts/remote-data.js";
import type {
  ProjectWorkspaces,
  ProjectContext,
} from "../../contracts/project-workspaces.js";
export async function projectConversation(
  projectId: string,
  accountId: string | undefined,
  data: RemoteData | undefined,
  workspaces: ProjectWorkspaces | undefined,
): Promise<{ workspace: string; project: ProjectContext }> {
  if (!accountId || !data || !workspaces)
    throw new DataFailure("DATA_CONNECTION_REQUIRED");
  const raw = await data.call("projects_overview", { id: projectId });
  const parsed = z
    .object({
      project: z.object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(200),
        objective: z.string().max(16000),
        status: z.string(),
      }),
    })
    .safeParse(raw);
  if (!parsed.success || parsed.data.project.id !== projectId)
    throw new DataFailure("DATA_UNAVAILABLE");
  const item = parsed.data.project;
  if (item.status === "archived") throw new DataFailure("DATA_CONFLICT");
  const project = { id: projectId, accountId, name: item.name };
  return {
    ...(await workspaces.prepare({ ...project, objective: item.objective })),
    project,
  };
}
