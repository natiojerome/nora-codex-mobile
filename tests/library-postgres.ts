import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { PostgresDevTeam } from "../server/modules/storage/postgres/dev-team.js";
import { PostgresProfilePreferences } from "../server/modules/storage/postgres/profile-preferences.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { libraryHash } from "../server/core/library.js";
import { DomainError } from "../server/contracts/mission.js";
export async function qualifyLibraryAccount(pool: Pool, admin: Pool) {
  const owner = randomUUID(),
    other = randomUUID(),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    team = new PostgresDevTeam(scoped),
    preferences = new PostgresProfilePreferences(scoped);
  const run = <T>(id: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(id, () => void work().then(resolve, reject)),
    );
  try {
    const initial = await run(owner, () => team.read(owner)),
      skill = initial.availableSkills[0]!;
    const skillKey = randomUUID(),
      skillValue = {
        description: "Méthode privée du compte",
        instructions: "Procédure personnalisée avec preuve vérifiable.",
      };
    const op = {
      type: "skill" as const,
      skillName: skill.name,
      expectedVersion: initial.version,
      value: skillValue,
    };
    await run(owner, () => team.apply(owner, skillKey, op));
    await run(owner, () => team.apply(owner, skillKey, op));
    const updated = await run(owner, () => team.read(owner));
    assert.equal(updated.version, initial.version + 1);
    assert.equal(
      updated.availableSkills.find((s) => s.name === skill.name)!.instructions,
      skillValue.instructions,
    );
    assert(
      updated.agents.some((a) =>
        a.skills.some(
          (s) =>
            s.name === skill.name && s.instructions === skillValue.instructions,
        ),
      ),
    );
    assert.equal(
      (await run(other, () => team.read(other))).availableSkills.find(
        (s) => s.name === skill.name,
      )!.instructions,
      skill.instructions,
    );
    await assert.rejects(
      run(owner, () =>
        team.apply(owner, randomUUID(), {
          ...op,
          value: { ...skillValue, instructions: "Écriture obsolète" },
        }),
      ),
      (e) => e instanceof DomainError && e.code === "CONFLICT",
    );
    const customized = (
      await run(owner, () => team.libraryRead(owner))
    ).skills.find((s) => s.name === skill.name)!;
    assert(customized.markdown.includes(skillValue.instructions));
    const restoreKey = randomUUID();
    await run(owner, () =>
      team.restoreSkill(
        owner,
        restoreKey,
        skill.name,
        libraryHash(customized.markdown),
        { description: skill.description, instructions: skill.instructions },
      ),
    );
    await run(owner, () =>
      team.restoreSkill(
        owner,
        restoreKey,
        skill.name,
        libraryHash(customized.markdown),
        { description: skill.description, instructions: skill.instructions },
      ),
    );
    assert.equal(
      (await run(owner, () => team.read(owner))).availableSkills.find(
        (s) => s.name === skill.name,
      )!.instructions,
      skill.instructions,
    );
    const defaults = await run(owner, () => team.libraryRead(owner)),
      base = defaults.agents[0]!,
      document = {
        ...structuredClone(base.document),
        agentId: "a-" + randomUUID(),
        custom: true,
        deleted: true,
        value: {
          ...structuredClone(base.document.value),
          personality: "Archive complète",
          executionPolicy: "yolo" as const,
          definition: {
            ...base.document.value.definition!,
            name: "Profil archivé",
          },
        },
      },
      key = randomUUID();
    await run(owner, () =>
      team.libraryRestore(owner, key, libraryHash("null"), document),
    );
    const current = (
      await run(owner, () => team.libraryRead(owner))
    ).agents.find((a) => a.document.agentId === document.agentId)!;
    assert.equal(current.document.deleted, true);
    assert.equal(current.document.value.enabled, true);
    assert.equal(current.document.value.personality, "Archive complète");
    assert.equal(current.document.value.executionPolicy, "inherit");
    assert.equal(current.document.value.definition!.name, "Profil archivé");
    assert.deepEqual(current.document.value.skills, document.value.skills);
    assert(current.markdown.includes("Archive complète"));
    await run(owner, () =>
      team.libraryRestore(owner, key, libraryHash("null"), document),
    );
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.dev_team_operations WHERE account_id=$1 AND key=$2",
          [owner, key],
        )
      ).rows[0].n,
      1,
    );
    await assert.rejects(
      run(owner, () =>
        team.libraryRestore(owner, key, libraryHash("null"), {
          ...document,
          deleted: false,
        }),
      ),
      (e) => e instanceof DomainError && e.code === "CONFLICT",
    );
    await assert.rejects(
      run(owner, () =>
        team.libraryRestore(owner, randomUUID(), libraryHash("null"), document),
      ),
      (e) => e instanceof DomainError && e.code === "CONFLICT",
    );
    assert(
      !(await run(other, () => team.libraryRead(other))).agents.some(
        (a) => a.document.agentId === document.agentId,
      ),
    );
    assert(
      !(await run(other, () => team.libraryRead(owner))).agents.some(
        (a) => a.document.agentId === document.agentId,
      ),
    );
    await assert.rejects(
      run(other, () =>
        team.libraryRestore(owner, randomUUID(), libraryHash("null"), {
          ...document,
          agentId: "a-" + randomUUID(),
        }),
      ),
    );
    const identityKey = randomUUID(),
      patch = {
        assistantName: "Nora restaurée",
        assistantAvatar: "drone" as const,
      };
    await run(owner, () =>
      preferences.apply(owner, identityKey, {
        type: "preferences",
        patch,
        expectedVersion: 0,
      }),
    );
    await run(owner, () =>
      preferences.apply(owner, identityKey, {
        type: "preferences",
        patch,
        expectedVersion: 0,
      }),
    );
    assert.equal((await run(owner, () => preferences.read(owner))).version, 1);
    await assert.rejects(
      run(owner, () =>
        preferences.apply(owner, randomUUID(), {
          type: "preferences",
          patch: { assistantName: "Écrasement" },
          expectedVersion: 0,
        }),
      ),
      (e) => e instanceof DomainError && e.code === "CONFLICT",
    );
    assert.equal(
      (await run(owner, () => preferences.read(owner))).data.preferences
        .assistantName,
      "Nora restaurée",
    );
    assert.equal(
      (await run(other, () => preferences.read(other))).data.preferences
        .assistantName,
      undefined,
    );
  } finally {
    for (const table of [
      "dev_team_operations",
      "dev_team_settings",
      "profile_ui_operations",
      "profile_ui",
    ])
      await admin.query(
        "DELETE FROM nora_runtime." +
          table +
          " WHERE account_id=ANY($1::uuid[])",
        [[owner, other]],
      );
  }
}
