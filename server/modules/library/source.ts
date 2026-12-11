import { parsePortableTeamSkill } from "../../core/agent-library.js";
import { z } from "zod";
import {
  LibraryFailure,
  type LibraryLocal,
  type LibraryArtifact,
  type LibraryLocalEntry,
  type LibraryInspection,
} from "../../contracts/library.js";
import type { SkillArchive } from "../../contracts/skill-archive.js";
import type { PortablePersona } from "../../contracts/persona-archive.js";
import type { ProfileDocumentState } from "../../contracts/profile-preferences.js";
import { assistantAvatars } from "../../contracts/profile-preferences.js";
import { agentMarkdown } from "../../core/agent-profile.js";
import type { PortableAgent } from "../../core/agent-library.js";
import {
  libraryCanonical,
  libraryHash,
  libraryBytes,
} from "../../core/library.js";
type AgentCatalog = {
  agents: { document: PortableAgent; markdown: string; fingerprint: string }[];
  skills: { name: string; markdown: string }[];
};
export interface LibraryApi {
  call<T>(path: string, body?: unknown): Promise<T>;
}
const identityPatch = z.strictObject({
  assistantName: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u)
    .transform((v) => v.normalize("NFC")),
  assistantAvatar: z.enum(assistantAvatars),
});
const metadata = z.discriminatedUnion("source", [
  z.strictObject({
    source: z.literal("native-skill"),
    placement: z.enum(["installation", "personal", "project"]),
    enabled: z.boolean(),
    executablePaths: z.array(z.string().max(240)).max(32),
  }),
  z.strictObject({ source: z.literal("team-skill"), name: z.string().max(64) }),
  z.strictObject({
    source: z.literal("agent"),
    document: z.unknown(),
    builtins: z
      .array(
        z.strictObject({
          name: z.string().max(64),
          digest: z.string().regex(/^[a-f0-9]{64}$/),
        }),
      )
      .max(12),
  }),
  z.strictObject({
    source: z.literal("persona"),
    scope: z.enum(["installation", "project"]),
  }),
  z.strictObject({ source: z.literal("identity"), patch: identityPatch }),
]);
const file = (path: string, body: string) => ({
  path,
  base64: Buffer.from(body).toString("base64"),
});
const absent = libraryHash("null");
export class NoraLibrarySources implements LibraryLocal {
  constructor(
    private readonly skills: SkillArchive,
    private readonly api: LibraryApi,
  ) {}
  private agents() {
    return this.api.call<AgentCatalog>("/v1/library/agents");
  }
  private identity(state: ProfileDocumentState) {
    return {
      assistantName: state.data.preferences.assistantName ?? "Nora",
      assistantAvatar: state.data.preferences.assistantAvatar ?? "nora",
    };
  }
  private identityMarkdown(patch: z.infer<typeof identityPatch>) {
    return (
      "# Identité de Nora\n\nNom : " +
      patch.assistantName +
      "\nAvatar : " +
      patch.assistantAvatar +
      "\n"
    );
  }
  async capture() {
    const entries: LibraryLocalEntry[] = [];
    for (const item of await this.skills.inventory()) {
      const content = await this.skills.export(item.key);
      if (content.fingerprint !== item.fingerprint)
        throw new LibraryFailure("CONFLICT");
      entries.push({
        key: "native:" + item.key,
        kind: "skill",
        name: item.name,
        scope: item.placement === "project" ? "project" : "profile",
        ...(item.projectId ? { projectId: item.projectId } : {}),
        metadata: {
          source: "native-skill",
          placement: item.placement,
          enabled: item.enabled,
          executablePaths: item.executablePaths,
        },
        dependencies: [],
        files: content.files,
      });
    }
    const team = await this.agents();
    for (const s of team.skills)
      entries.push({
        key: "team-skill:" + s.name,
        kind: "skill",
        name: s.name,
        scope: "profile",
        metadata: { source: "team-skill", name: s.name },
        dependencies: [],
        files: [file("SKILL.md", s.markdown)],
      });
    for (const a of team.agents) {
      const builtins = a.document.value.skills.map((name) => {
        const s = team.skills.find((s) => s.name === name);
        if (!s) throw new LibraryFailure("INVALID");
        return { name, digest: libraryHash(s.markdown) };
      });
      entries.push({
        key: "agent:" + a.document.agentId,
        kind: "agent",
        name: a.document.value.definition!.name,
        scope: "profile",
        metadata: { source: "agent", document: a.document, builtins },
        dependencies: builtins.map((s) => "team-skill:" + s.name),
        files: [file("AGENT.md", a.markdown)],
      });
    }
    const personas = await this.api.call<PortablePersona[]>(
        "/v1/library/personas",
      ),
      projects = personas.some((p) => p.scope === "project")
        ? await this.skills.workspaces()
        : [];
    for (const p of personas) {
      const projectId =
        p.scope === "project"
          ? projects.find((entry) => entry.workspace === p.workspace)?.projectId
          : undefined;
      if (p.scope === "project" && !projectId)
        throw new LibraryFailure("CONFLICT");
      entries.push({
        key: "persona:" + (projectId ?? "installation"),
        kind: "assistant",
        name:
          p.scope === "project"
            ? "Personnalité du projet"
            : "Personnalité de Nora",
        scope: p.scope === "project" ? "project" : "profile",
        ...(projectId ? { projectId } : {}),
        metadata: { source: "persona", scope: p.scope },
        dependencies: [],
        files: [file("PERSONA.md", p.raw)],
      });
    }
    const patch = this.identity(
      await this.api.call<ProfileDocumentState>("/v1/preferences"),
    );
    entries.push({
      key: "identity",
      kind: "assistant",
      name: patch.assistantName,
      scope: "profile",
      metadata: { source: "identity", patch },
      dependencies: [],
      files: [file("IDENTITY.md", this.identityMarkdown(patch))],
    });
    return entries;
  }
  private text(files: { path: string; base64: string }[], name: string) {
    if (files.length !== 1 || files[0]!.path !== name)
      throw new LibraryFailure("INVALID");
    return new TextDecoder("utf-8", { fatal: true }).decode(
      libraryBytes(files[0]!.base64),
    );
  }
  private async parse(
    a: LibraryArtifact,
    files: { path: string; base64: string }[],
  ) {
    const m = metadata.parse(a.metadata);
    if (m.source === "native-skill") {
      if (
        a.kind !== "skill" ||
        (m.placement === "project") !== (a.scope === "project")
      )
        throw new LibraryFailure("INVALID");
      return {
        type: "skill" as const,
        input: {
          placement: m.placement,
          ...(a.projectId ? { projectId: a.projectId } : {}),
          name: a.name,
          enabled: m.enabled,
          executablePaths: m.executablePaths,
          files,
        },
      };
    }
    if (m.source === "team-skill") {
      if (a.kind !== "skill" || a.scope !== "profile" || a.name !== m.name)
        throw new LibraryFailure("INVALID");
      const raw = this.text(files, "SKILL.md");
      const value = parsePortableTeamSkill(raw);
      if (value.name !== m.name) throw new LibraryFailure("INVALID");
      return {
        type: "builtin" as const,
        name: m.name,
        raw,
        value: {
          description: value.description,
          instructions: value.instructions,
        },
      };
    }
    if (m.source === "agent") {
      if (a.kind !== "agent" || a.scope !== "profile")
        throw new LibraryFailure("INVALID");
      const { document } = await this.api.call<{ document: PortableAgent }>(
        "/v1/library/agents/validate",
        m.document,
      );
      const d = document.value.definition!;
      if (
        this.text(files, "AGENT.md") !==
        agentMarkdown({
          ...d,
          personality: document.value.personality,
          selectedSkills: document.value.skills,
        })
      )
        throw new LibraryFailure("INVALID");
      if (
        libraryCanonical(m.builtins.map((s) => s.name).sort()) !==
        libraryCanonical([...document.value.skills].sort())
      )
        throw new LibraryFailure("INVALID");
      return { type: "agent" as const, document, builtins: m.builtins };
    }
    if (m.source === "persona") {
      if (
        a.kind !== "assistant" ||
        (m.scope === "project") !== (a.scope === "project")
      )
        throw new LibraryFailure("INVALID");
      const workspace =
        m.scope === "project"
          ? (await this.skills.workspaces()).find(
              (p) => p.projectId === a.projectId,
            )?.workspace
          : undefined;
      if (m.scope === "project" && !workspace)
        throw new LibraryFailure("NOT_FOUND");
      const raw = this.text(files, "PERSONA.md");
      await this.api.call("/v1/library/personas/validate", { raw });
      return {
        type: "persona" as const,
        input: {
          scope: m.scope,
          ...(workspace ? { workspace } : {}),
          ...(a.projectId ? { projectId: a.projectId } : {}),
          raw,
        },
      };
    }
    if (
      a.kind !== "assistant" ||
      a.scope !== "profile" ||
      this.text(files, "IDENTITY.md") !== this.identityMarkdown(m.patch)
    )
      throw new LibraryFailure("INVALID");
    return { type: "identity" as const, patch: m.patch };
  }
  async inspect(
    a: LibraryArtifact,
    files: { path: string; base64: string }[],
  ): Promise<LibraryInspection> {
    try {
      const parsed = await this.parse(a, files);
      if (parsed.type === "skill")
        return await this.skills.inspect(parsed.input);
      if (parsed.type === "builtin") {
        const s = (await this.agents()).skills.find(
          (s) => s.name === parsed.name,
        );
        return s
          ? {
              action: s.markdown === parsed.raw ? "same" : "conflict",
              fingerprint: libraryHash(s.markdown),
            }
          : {
              action: "unavailable",
              fingerprint: "",
              reason: "Ce skill nécessite une version compatible de Nora.",
            };
      }
      if (parsed.type === "agent") {
        const team = await this.agents();
        if (
          parsed.builtins.some(
            (b) => !team.skills.some((s) => s.name === b.name),
          )
        )
          return {
            action: "unavailable",
            fingerprint: "",
            reason: "Un skill requis est absent de cette version de Nora.",
          };
        const current = team.agents.find(
          (e) => e.document.agentId === parsed.document.agentId,
        );
        return {
          action: !current
            ? "create"
            : libraryCanonical(current.document) ===
                libraryCanonical(parsed.document)
              ? "same"
              : "conflict",
          fingerprint: current?.fingerprint ?? absent,
          reason: "Les permissions d’exécution actuelles sont conservées.",
        };
      }
      if (parsed.type === "persona") {
        const current = await this.api.call<{ fingerprint: string }>(
          "/v1/library/personas/inspect",
          {
            scope: parsed.input.scope,
            ...(parsed.input.workspace
              ? { workspace: parsed.input.workspace }
              : {}),
            ...(parsed.input.projectId
              ? { projectId: parsed.input.projectId }
              : {}),
          },
        );
        return {
          action:
            current.fingerprint === libraryHash(parsed.input.raw)
              ? "same"
              : current.fingerprint === absent
                ? "create"
                : "conflict",
          fingerprint: current.fingerprint,
        };
      }
      const current = this.identity(
          await this.api.call<ProfileDocumentState>("/v1/preferences"),
        ),
        fingerprint = libraryHash(libraryCanonical(current));
      return {
        action:
          libraryCanonical(current) === libraryCanonical(parsed.patch)
            ? "same"
            : "conflict",
        fingerprint,
      };
    } catch (e) {
      if (e instanceof LibraryFailure && e.code === "NOT_FOUND")
        return {
          action: "unavailable",
          fingerprint: "",
          reason: "Le projet doit être présent sur cette installation.",
        };
      throw e;
    }
  }
  async restore(
    a: LibraryArtifact,
    files: { path: string; base64: string }[],
    input: { operationId: string; expectedFingerprint: string },
  ) {
    const parsed = await this.parse(a, files);
    if (parsed.type === "skill") {
      const restored = await this.skills.restore({ ...parsed.input, ...input });
      return { key: "native:" + restored.key };
    }
    if (parsed.type === "builtin") {
      return this.api.call<{ key: string }>("/v1/library/skills/restore", {
        id: input.operationId,
        name: parsed.name,
        expectedFingerprint: input.expectedFingerprint,
        value: parsed.value,
      });
    }
    if (parsed.type === "agent") {
      // Preview permits restoring changed dependencies first; execution checks exact contents.
      const team = await this.agents();
      if (
        parsed.builtins.some(
          (b) =>
            !team.skills.some(
              (s) => s.name === b.name && libraryHash(s.markdown) === b.digest,
            ),
        )
      )
        throw new LibraryFailure("CONFLICT");
      const inspection = await this.inspect(a, files);
      if (inspection.action === "unavailable")
        throw new LibraryFailure("CONFLICT");
      return this.api.call<{ key: string }>("/v1/library/agents/restore", {
        id: input.operationId,
        expectedFingerprint: input.expectedFingerprint,
        document: parsed.document,
      });
    }
    if (parsed.type === "persona") {
      await this.api.call("/v1/library/personas/restore", {
        ...parsed.input,
        expectedFingerprint: input.expectedFingerprint,
      });
      return { key: "persona:" + (parsed.input.projectId ?? "installation") };
    }
    const receipt = await this.api.call<{ applied: boolean }>(
      "/v1/preferences/operations/" + input.operationId,
    );
    if (receipt.applied) return { key: "identity" };
    const state = await this.api.call<ProfileDocumentState>("/v1/preferences");
    if (
      libraryHash(libraryCanonical(this.identity(state))) !==
      input.expectedFingerprint
    )
      throw new LibraryFailure("CONFLICT");
    await this.api.call("/v1/preferences/operations", {
      id: input.operationId,
      operation: {
        type: "preferences",
        patch: parsed.patch,
        expectedVersion: state.version,
      },
    });
    return { key: "identity" };
  }
}
