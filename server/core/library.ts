import { createHash } from "node:crypto";
import { LibraryFailure, type LibraryManifest } from "../contracts/library.js";
export const libraryHash = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");
export function libraryCanonical(value: unknown, depth = 0): string {
  if (depth > 64) throw new LibraryFailure("INVALID");
  if (Array.isArray(value))
    return (
      "[" + value.map((v) => libraryCanonical(v, depth + 1)).join(",") + "]"
    );
  if (value !== null && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(
          ([k, v]) => JSON.stringify(k) + ":" + libraryCanonical(v, depth + 1),
        )
        .join(",") +
      "}"
    );
  const encoded = JSON.stringify(value);
  if (
    encoded === undefined ||
    (typeof value === "number" && !Number.isFinite(value))
  )
    throw new LibraryFailure("INVALID");
  return encoded;
}
export function libraryBytes(base64: string) {
  const bytes = Buffer.from(base64, "base64");
  if (bytes.toString("base64") !== base64 || bytes.length > 1048576)
    throw new LibraryFailure("INVALID");
  return bytes;
}
export function validateLibrary(manifest: LibraryManifest) {
  if (
    manifest.schema !== "nora-library/v1" ||
    !Array.isArray(manifest.artifacts) ||
    manifest.artifacts.length > 256 ||
    Buffer.byteLength(libraryCanonical(manifest)) > 2097152
  )
    throw new LibraryFailure("INVALID");
  const ids = new Set<string>(),
    uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  let count = 0,
    total = 0;
  for (const a of manifest.artifacts) {
    if (
      !uuid.test(a.id) ||
      ids.has(a.id) ||
      !["skill", "agent", "assistant"].includes(a.kind) ||
      !["profile", "project"].includes(a.scope) ||
      !a.name?.trim() ||
      a.name.length > 120 ||
      (a.scope === "project"
        ? !a.projectId || !uuid.test(a.projectId)
        : a.projectId !== undefined) ||
      !a.metadata ||
      typeof a.metadata !== "object" ||
      Array.isArray(a.metadata) ||
      Buffer.byteLength(libraryCanonical(a.metadata)) > 131072 ||
      !Array.isArray(a.dependencies) ||
      a.dependencies.length > 256 ||
      !Array.isArray(a.files) ||
      !a.files.length ||
      a.files.length > 64
    )
      throw new LibraryFailure("INVALID");
    ids.add(a.id);
    const paths = new Set<string>();
    for (const f of a.files) {
      if (
        !/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/.test(
          f.path,
        ) ||
        f.path.length > 240 ||
        f.path.split("/").some((p) => p === "." || p === "..") ||
        paths.has(f.path.toLowerCase()) ||
        !Number.isSafeInteger(f.size) ||
        f.size < 0 ||
        f.size > 1048576 ||
        !/^[a-f0-9]{64}$/.test(f.digest)
      )
        throw new LibraryFailure("INVALID");
      paths.add(f.path.toLowerCase());
      total += f.size;
      count++;
    }
    for (const p of paths)
      if ([...paths].some((other) => other.startsWith(p + "/")))
        throw new LibraryFailure("INVALID");
    if (
      (a.kind === "skill" && !a.files.some((f) => f.path === "SKILL.md")) ||
      (a.kind === "agent" && !a.files.some((f) => f.path === "AGENT.md"))
    )
      throw new LibraryFailure("INVALID");
  }
  for (const a of manifest.artifacts)
    for (const d of a.dependencies)
      if (
        typeof d !== "string" ||
        d.length > 160 ||
        !(ids.has(d) || /^builtin:[A-Za-z0-9._/-]+$/.test(d))
      )
        throw new LibraryFailure("INVALID");
  if (count > 4096 || total > 67108864) throw new LibraryFailure("LIMIT");
}
