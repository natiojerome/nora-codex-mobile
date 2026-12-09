import { constants } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  lstat,
  readFile,
  open,
  rename,
  unlink,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import { parseDocument, stringify } from "yaml";
import { z } from "zod";
import type {
  PersonaRepository,
  PersonaContext,
  PersonaScope,
  PersonaDocument,
  PersonaLayer,
} from "../../contracts/personas.js";
import { DomainError } from "../../contracts/mission.js";
export const personaDocumentSchema = z
  .strictObject({
    mode: z.enum(["inherit", "base", "custom"]),
    name: z.string().trim().min(1).max(80),
    instructions: z.string().trim().max(12000),
    preferences: z.strictObject({
      language: z.enum(["auto", "fr", "en"]).optional(),
      tone: z.enum(["neutral", "direct", "warm"]).optional(),
      verbosity: z.enum(["balanced", "concise", "detailed"]).optional(),
    }),
  })
  .refine((d) =>
    d.mode === "custom"
      ? d.instructions.length > 0
      : d.instructions.length === 0,
  );
const empty = (): PersonaDocument => ({
  mode: "inherit",
  name: "Nora",
  instructions: "",
  preferences: {},
});
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function parsePersonaMarkdown(raw: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(raw);
  if (!match) throw Error();
  const parsed = parseDocument(match[1]!, {
    schema: "core",
    uniqueKeys: true,
  });
  if (parsed.errors.length || parsed.warnings.length) throw Error();
  const meta = z
    .strictObject({
      version: z.literal(1),
      mode: z.enum(["inherit", "base", "custom"]),
      name: z.string(),
      preferences: z.unknown(),
    })
    .parse(parsed.toJS({ maxAliasCount: 0 }));
  return personaDocumentSchema.parse({
    mode: meta.mode,
    name: meta.name,
    preferences: meta.preferences,
    instructions: match[2]!.trim(),
  });
}
export class FilePersonas implements PersonaRepository {
  private tail: Promise<void> = Promise.resolve();
  constructor(
    private readonly root: string,
    private readonly baseFile: string,
  ) {}
  private async serial<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((r) => {
      release = r;
    });
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
  private key(context: PersonaContext, scope: PersonaScope) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(context.workspace))
      throw new DomainError("INVALID", "Workspace invalide.");
    if (scope === "installation") return "installation.md";
    if (scope === "project" && context.project)
      return "projects/" + context.workspace + ".md";
    if (
      scope === "conversation" &&
      context.sessionId &&
      /^[a-f0-9-]{36}$/i.test(context.sessionId)
    )
      return "conversations/" + context.sessionId + ".md";
    throw new DomainError("INVALID", "Portée indisponible.");
  }
  private async directory(folder: string, create = false) {
    try {
      if (create) await mkdir(folder, { mode: 0o700 });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
    const s = await lstat(folder);
    if (
      !s.isDirectory() ||
      s.isSymbolicLink() ||
      s.uid !== process.getuid?.() ||
      s.mode & 0o077
    )
      throw new DomainError(
        "INVALID",
        "Le dossier de préférences doit être privé.",
      );
  }
  private async layer(
    context: PersonaContext,
    scope: PersonaScope,
  ): Promise<PersonaLayer> {
    const key = this.key(context, scope),
      file = path.join(this.root, key);
    try {
      await this.directory(this.root);
      if (path.dirname(file) !== this.root)
        await this.directory(path.dirname(file));
      const before = await lstat(file, { bigint: true });
      if (
        !before.isFile() ||
        before.isSymbolicLink() ||
        Number(before.uid) !== process.getuid?.() ||
        Number(before.mode) & 0o077 ||
        before.size > 65536n
      )
        throw Error();
      const raw = new TextDecoder("utf-8", { fatal: true }).decode(
        await readFile(file),
      );
      const after = await lstat(file, { bigint: true });
      if (
        before.ino !== after.ino ||
        before.mtimeNs !== after.mtimeNs ||
        before.ctimeNs !== after.ctimeNs
      )
        throw new DomainError(
          "CONFLICT",
          "Le profil a changé pendant sa lecture.",
        );
      const document = parsePersonaMarkdown(raw);
      return {
        scope,
        document,
        revision: hash(
          raw + ":" + before.ino + ":" + before.mtimeNs + ":" + before.ctimeNs,
        ),
      };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT")
        return { scope, document: empty(), revision: hash("absent:" + key) };
      if (e instanceof DomainError) throw e;
      throw new DomainError(
        "UNSUPPORTED",
        "Le profil est illisible ou invalide. Aucun profil de secours n’a été appliqué.",
      );
    }
  }
  private async raw(
    context: PersonaContext,
    scope: "installation" | "project",
  ) {
    const before = await this.layer(context, scope),
      file = path.join(this.root, this.key(context, scope));
    try {
      const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
      let raw: string;
      try {
        const stamp = await fd.stat();
        if (!stamp.isFile() || stamp.nlink !== 1 || stamp.size > 65536)
          throw Error();
        raw = new TextDecoder("utf-8", { fatal: true }).decode(
          await fd.readFile(),
        );
      } finally {
        await fd.close();
      }
      if ((await this.layer(context, scope)).revision !== before.revision)
        throw new DomainError("CONFLICT", "Le fichier a changé.");
      parsePersonaMarkdown(raw);
      return { raw, fingerprint: hash(raw) };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT")
        return { raw: null, fingerprint: hash("null") };
      throw e;
    }
  }
  async portableRead() {
    return this.serial(async () => {
      const result: {
        scope: "installation" | "project";
        workspace: string;
        raw: string;
        fingerprint: string;
      }[] = [];
      const installation = await this.raw(
        { workspace: "demo", project: false },
        "installation",
      );
      if (installation.raw !== null)
        result.push({
          scope: "installation",
          workspace: "demo",
          ...installation,
          raw: installation.raw,
        });
      const folder = path.join(this.root, "projects");
      let names: string[];
      try {
        await this.directory(folder);
        names = await readdir(folder);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return result;
        throw e;
      }
      if (names.length > 256)
        throw new DomainError("UNSUPPORTED", "Trop de personnalités projet.");
      for (const name of names.sort()) {
        if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}\.md$/.test(name))
          throw new DomainError("INVALID", "Nom de personnalité invalide.");
        const workspace = name.slice(0, -3),
          entry = await this.raw({ workspace, project: true }, "project");
        if (entry.raw !== null)
          result.push({
            scope: "project",
            workspace,
            ...entry,
            raw: entry.raw,
          });
      }
      return result;
    });
  }
  portableInspect(context: PersonaContext, scope: "installation" | "project") {
    return this.serial(async () => ({
      fingerprint: (await this.raw(context, scope)).fingerprint,
    }));
  }
  async portableRestore(
    context: PersonaContext,
    scope: "installation" | "project",
    raw: string,
    expectedFingerprint: string,
  ) {
    return this.serial(async () => {
      if (Buffer.byteLength(raw) > 65536)
        throw new DomainError("INVALID", "Personnalité trop longue.");
      parsePersonaMarkdown(raw);
      const current = await this.raw(context, scope);
      if (current.raw === raw) return;
      if (current.fingerprint !== expectedFingerprint)
        throw new DomainError(
          "CONFLICT",
          "La personnalité a changé depuis l’aperçu.",
        );
      await this.directory(this.root, true);
      const file = path.join(this.root, this.key(context, scope)),
        folder = path.dirname(file);
      if (folder !== this.root) await this.directory(folder, true);
      const temporary = file + "." + randomUUID(),
        fd = await open(temporary, "wx", 0o600);
      try {
        await fd.writeFile(raw);
        await fd.sync();
      } finally {
        await fd.close();
      }
      try {
        await rename(temporary, file);
        const parent = await open(folder, "r");
        try {
          await parent.sync();
        } finally {
          await parent.close();
        }
      } finally {
        await unlink(temporary).catch(() => undefined);
      }
    });
  }
  async base() {
    const bytes = await readFile(this.baseFile);
    if (bytes.length > 65536)
      throw new DomainError(
        "UNSUPPORTED",
        "Le socle d’instructions est trop volumineux.",
      );
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  async read(context: PersonaContext) {
    return this.serial(async () => {
      const scopes: PersonaScope[] = ["installation"];
      if (context.project) scopes.push("project");
      if (context.sessionId) scopes.push("conversation");
      return Promise.all(scopes.map((s) => this.layer(context, s)));
    });
  }
  async write(
    context: PersonaContext,
    scope: PersonaScope,
    expectedRevision: string,
    document: PersonaDocument,
  ) {
    return this.serial(async () => {
      const validated = personaDocumentSchema.parse(document),
        key = this.key(context, scope);
      if ((await this.layer(context, scope)).revision !== expectedRevision)
        throw new DomainError(
          "CONFLICT",
          "Ce profil a changé ailleurs. Relis sa version avant d’enregistrer.",
        );
      await this.directory(this.root, true);
      const folder = path.dirname(path.join(this.root, key));
      if (folder !== this.root) await this.directory(folder, true);
      const file = path.join(this.root, key),
        temp = file + "." + randomUUID(),
        content =
          "---\n" +
          stringify({
            version: 1,
            mode: validated.mode,
            name: validated.name,
            preferences: validated.preferences,
          }) +
          "---\n\n" +
          validated.instructions +
          "\n";
      const fd = await open(temp, "wx", 0o600);
      try {
        await fd.writeFile(content);
        await fd.sync();
      } finally {
        await fd.close();
      }
      try {
        await rename(temp, file);
        const parent = await open(folder, "r");
        try {
          await parent.sync();
        } finally {
          await parent.close();
        }
      } finally {
        await unlink(temp).catch(() => {});
      }
    });
  }
}
