import { createHash, randomUUID } from "node:crypto";
import { mkdir, lstat, readFile, open, rename, unlink } from "node:fs/promises";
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
      const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(
        raw,
      );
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
      const document = personaDocumentSchema.parse({
        mode: meta.mode,
        name: meta.name,
        preferences: meta.preferences,
        instructions: match[2]!.trim(),
      });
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
