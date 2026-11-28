import { createHash } from "node:crypto";
import { parseDocument } from "yaml";
import type {
  SkillPackageInput,
  SkillPackagePreview,
} from "../../contracts/skill-packages.js";
import { SkillFailure } from "../../contracts/skills.js";
export const hash = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");
const invalid = (issue: string): never => {
  throw new SkillFailure("PACKAGE_INVALID", [issue]);
};
export function validatePackage(input: SkillPackageInput) {
  if (!input.files.length || input.files.length > 32)
    invalid("Choisis entre 1 et 32 fichiers.");
  const names = new Set<string>();
  let total = 0;
  const files = input.files
    .map((file) => {
      if (
        !/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/.test(
          file.path,
        ) ||
        file.path.length > 240 ||
        file.path.split("/").some((s) => s === ".." || s === ".") ||
        names.has(file.path.toLowerCase())
      )
        invalid(
          "Les chemins doivent être relatifs, distincts et sans segment caché.",
        );
      names.add(file.path.toLowerCase());
      if (
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          file.base64,
        )
      )
        invalid("Encodage de fichier invalide.");
      const bytes = Buffer.from(file.base64, "base64");
      if (bytes.toString("base64") !== file.base64)
        invalid("Encodage de fichier invalide.");
      total += bytes.length;
      if (bytes.length > 256 * 1024 || total > 512 * 1024)
        invalid(
          "Le dossier dépasse la limite de taille (512 Kio au total, 256 Kio par ressource).",
        );
      return { path: file.path, bytes };
    })
    .sort((a, b) => a.path.localeCompare(b.path));
  for (const name of names)
    if ([...names].some((other) => other.startsWith(name + "/")))
      invalid("Un chemin ne peut pas être à la fois un fichier et un dossier.");
  const entry = files.find((f) => f.path === "SKILL.md");
  if (!entry || entry.bytes.length > 64 * 1024)
    invalid("Un SKILL.md de 64 Kio maximum est requis à la racine.");
  let markdown = "";
  try {
    markdown = new TextDecoder("utf-8", { fatal: true }).decode(entry!.bytes);
  } catch {
    invalid("SKILL.md doit être un texte UTF-8 valide.");
  }
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(
    markdown,
  );
  if (!match || Buffer.byteLength(match[1]!) > 16384 || !match[2]!.trim())
    invalid("Ajoute un frontmatter YAML et des instructions non vides.");
  let meta: Record<string, unknown>;
  try {
    const document = parseDocument(match![1]!, {
      schema: "core",
      uniqueKeys: true,
    });
    if (document.errors.length || document.warnings.length) throw Error();
    const data: unknown = document.toJS({ maxAliasCount: 0 });
    if (!data || typeof data !== "object" || Array.isArray(data)) throw Error();
    meta = data as Record<string, unknown>;
  } catch {
    return invalid(
      "Le frontmatter YAML est invalide (doublons, aliases et tags non standard refusés).",
    );
  }
  if (
    typeof meta.name !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.name) ||
    meta.name.length > 64
  )
    invalid(
      "Le nom doit contenir 1 à 64 caractères minuscules, chiffres ou tirets simples.",
    );
  if (
    typeof meta.description !== "string" ||
    !meta.description.trim() ||
    meta.description.length > 1024
  )
    invalid("La description doit contenir entre 1 et 1024 caractères.");
  const allowed = new Set([
    "name",
    "description",
    "license",
    "compatibility",
    "metadata",
    "allowed-tools",
  ]);
  if (Object.keys(meta).some((k) => !allowed.has(k)))
    invalid("Le frontmatter contient un champ non standard.");
  if (
    meta.metadata !== undefined &&
    (!meta.metadata ||
      typeof meta.metadata !== "object" ||
      Array.isArray(meta.metadata) ||
      Object.values(meta.metadata).some((v) => typeof v !== "string"))
  )
    invalid("metadata doit associer des noms à des valeurs texte.");
  for (const key of ["license", "compatibility", "allowed-tools"])
    if (meta[key] !== undefined && typeof meta[key] !== "string")
      invalid("Les champs optionnels du frontmatter doivent être des textes.");
  const manifest = files.map((f) => ({
    path: f.path,
    bytes: f.bytes.length,
    sha256: hash(f.bytes),
  }));
  const preview: SkillPackagePreview = {
    name: meta.name as string,
    description: meta.description as string,
    markdown,
    scope: input.scope,
    digest: hash(
      JSON.stringify({
        workspace: input.workspace,
        scope: input.scope,
        files: manifest,
      }),
    ),
    files: manifest,
  };
  return { files, preview };
}
