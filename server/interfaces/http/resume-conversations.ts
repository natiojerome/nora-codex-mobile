import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { RemoteData } from "../../contracts/remote-data.js";
import { DataFailure } from "../../contracts/remote-data.js";
import type { EngineSetup } from "../../contracts/engine-setup.js";
import type { ProjectWorkspaces } from "../../contracts/project-workspaces.js";
import {
  ImportFailure,
  type ImportReceipt,
  type ImportState,
} from "../../contracts/conversation-import.js";
import {
  readImport,
  assertSourceCurrent,
} from "../../application/conversation-import.js";
import { projectConversation } from "./project-conversations.js";
export function registerResumeConversations(
  app: FastifyInstance,
  o: {
    data: RemoteData;
    owner: () => string;
    setup?: EngineSetup;
    workspaces?: ProjectWorkspaces;
    personal: () => Promise<string>;
    api: (method: string, path: string, body?: unknown) => Promise<unknown>;
  },
) {
  const lookup = async (id: string) =>
    o.api(
      "GET",
      "/v1/conversation-imports/" + id,
    ) as Promise<ImportReceipt | null>;
  app.get("/ui/shared-conversations/:id/resume", async (req) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    const existing = await lookup(id);
    if (existing) return { existing };
    const history = await readImport(o.data, id);
    let projectName: string | null = null;
    if (history.projectRef) {
      const value = await o.data.call("projects_overview", {
        id: history.projectRef.id,
      });
      const project = z
        .object({
          project: z.object({
            id: z.uuid(),
            name: z.string().min(1).max(200),
            status: z.string(),
          }),
        })
        .parse(value).project;
      if (project.id !== history.projectRef.id || project.status === "archived")
        throw new ImportFailure("IMPORT_PROJECT");
      projectName = project.name;
    }
    return {
      existing: null,
      remoteId: id,
      title: history.title,
      version: history.sourceVersion,
      through: history.through,
      messages: history.messages.length,
      truncated: history.truncated,
      attachments: history.attachments,
      excluded: history.messages.filter(
        (m) =>
          m.state !== "completed" || !["user", "assistant"].includes(m.role),
      ).length,
      projectName,
    };
  });
  app.post("/ui/shared-conversations/:id/resume", async (req) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    const expected = z
      .strictObject({
        version: z.number().int().positive(),
        through: z.number().int().positive(),
      })
      .parse(req.body);
    const existing = await lookup(id);
    if (existing) {
      if (existing.deleted) throw new ImportFailure("IMPORT_TRASH");
      return existing;
    }
    const history = await readImport(o.data, id, expected);
    const profile = (await o.setup?.status())?.profile;
    if (!profile) throw new DataFailure("DATA_UNAVAILABLE");
    const binding = history.projectRef
      ? await projectConversation(
          history.projectRef.id,
          o.owner(),
          o.data,
          o.workspaces,
        )
      : { workspace: await o.personal() };
    return o.api("POST", "/v1/conversation-imports", {
      history,
      binding,
      engine: {
        provider: profile.provider,
        model: profile.model,
        effort: profile.effort,
      },
    });
  });
  const guard = async (sessionId: string, key?: string) => {
    const state = (await o.api(
      "GET",
      "/v1/conversation-import-state/" + sessionId,
    )) as ImportState | null;
    if (!state) return;
    if (
      key &&
      (
        (await o.api("GET", "/v1/mission-receipts/" + key)) as {
          applied: boolean;
        }
      ).applied
    )
      return;
    if (state.error) throw new ImportFailure("IMPORT_SOURCE_CHANGED");
    if (state.busy) throw new ImportFailure("IMPORT_BUSY");
    await assertSourceCurrent(
      o.data,
      {
        ...state.history,
        title: state.sourceTitle,
        projectRef: state.sourceProject,
      },
      state.expectedSequence,
    );
  };
  app.get("/ui/sessions/:id/continuity", async (req) => {
    await guard(z.object({ id: z.uuid() }).parse(req.params).id);
    return { ready: true };
  });
  return guard;
}
