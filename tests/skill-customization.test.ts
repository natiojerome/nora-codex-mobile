import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  resolveDevTeam,
  resolveTeamSkills,
} from "../server/core/dev-team-settings.js";
import {
  portableAgents,
  portableTeamSkills,
  parsePortableTeamSkill,
} from "../server/core/agent-library.js";
import {
  NoraLibrarySources,
  type LibraryApi,
} from "../server/modules/library/source.js";
import { libraryHash } from "../server/core/library.js";
import type { LibraryArtifact } from "../server/contracts/library.js";
import type { SkillArchive } from "../server/contracts/skill-archive.js";
test("Account skill customizations reach specialists and portable exports without altering defaults", () => {
  const raw = {
    $skills: {
      "ops-facture": {
        description: "Facturer selon nos pratiques",
        instructions:
          "# Facture\n\nContrôler le brouillon puis vérifier le reçu.\nUne valeur <script> reste du texte.",
      },
    },
  };
  const alma = resolveDevTeam(raw).find((a) => a.id === "comptabilite")!;
  assert.equal(
    alma.skills.find((s) => s.name === "ops-facture")!.instructions,
    raw.$skills["ops-facture"].instructions,
  );
  assert.notEqual(
    resolveTeamSkills({}).find((s) => s.name === "ops-facture")!.instructions,
    raw.$skills["ops-facture"].instructions,
  );
  const md = portableTeamSkills(raw).find(
    (s) => s.name === "ops-facture",
  )!.markdown;
  assert.deepEqual(parsePortableTeamSkill(md), {
    name: "ops-facture",
    ...raw.$skills["ops-facture"],
  });
  assert.equal(portableAgents(raw).length, 10);
  assert.throws(() =>
    parsePortableTeamSkill(md.replace("name: ops-facture", "name: ../private")),
  );
});
test("MCP restoration previews customized dependencies and restores skill contents before agents", async () => {
  let raw: Record<string, unknown> = {};
  const desired = {
    description: "Méthode privée",
    instructions: "Contrôler la facture et conserver la preuve.",
  };
  const target = { $skills: { "ops-facture": desired } },
    exported = portableTeamSkills(target).find(
      (s) => s.name === "ops-facture",
    )!;
  const api: LibraryApi = {
    call: async <T>(path: string, body?: unknown): Promise<T> => {
      let value: unknown;
      if (path === "/v1/library/agents")
        value = {
          agents: portableAgents(raw),
          skills: portableTeamSkills(raw),
        };
      else if (path === "/v1/library/agents/validate")
        value = { document: body };
      else if (path === "/v1/library/skills/restore") {
        const input = body as {
          name: string;
          expectedFingerprint: string;
          value: typeof desired;
        };
        assert.equal(
          input.expectedFingerprint,
          libraryHash(
            portableTeamSkills(raw).find((s) => s.name === input.name)!
              .markdown,
          ),
        );
        raw = { $skills: { [input.name]: input.value } };
        value = { key: "team-skill:" + input.name };
      } else if (path === "/v1/library/agents/restore")
        value = { key: "agent:comptabilite" };
      else throw Error("Unexpected route");
      return value as T;
    },
  };
  const source = new NoraLibrarySources({} as SkillArchive, api);
  const files = [
    {
      path: "SKILL.md",
      base64: Buffer.from(exported.markdown).toString("base64"),
    },
  ];
  const artifact: LibraryArtifact = {
    id: randomUUID(),
    kind: "skill",
    name: exported.name,
    scope: "profile",
    metadata: { source: "team-skill", name: exported.name },
    dependencies: [],
    files: [
      {
        path: "SKILL.md",
        size: Buffer.byteLength(exported.markdown),
        digest: libraryHash(exported.markdown),
      },
    ],
  };
  const agent = portableAgents(target).find(
    (a) => a.document.agentId === "comptabilite",
  )!;
  const builtins = agent.document.value.skills.map((name) => ({
    name,
    digest: libraryHash(
      portableTeamSkills(target).find((s) => s.name === name)!.markdown,
    ),
  }));
  const agentArtifact: LibraryArtifact = {
    ...artifact,
    id: randomUUID(),
    kind: "agent",
    name: "Alma",
    metadata: { source: "agent", document: agent.document, builtins },
    dependencies: [artifact.id],
  };
  const agentFiles = [
    {
      path: "AGENT.md",
      base64: Buffer.from(agent.markdown).toString("base64"),
    },
  ];
  assert.notEqual(
    (await source.inspect(agentArtifact, agentFiles)).action,
    "unavailable",
  );
  await assert.rejects(() =>
    source.restore(agentArtifact, agentFiles, {
      operationId: randomUUID(),
      expectedFingerprint: agent.fingerprint,
    }),
  );
  const before = await source.inspect(artifact, files);
  assert.equal(before.action, "conflict");
  await source.restore(artifact, files, {
    operationId: randomUUID(),
    expectedFingerprint: before.fingerprint,
  });
  assert.equal((await source.inspect(artifact, files)).action, "same");
  assert.equal(
    (
      await source.restore(agentArtifact, agentFiles, {
        operationId: randomUUID(),
        expectedFingerprint: agent.fingerprint,
      })
    ).key,
    "agent:comptabilite",
  );
});
