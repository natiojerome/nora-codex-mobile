import { lstat, readFile, mkdir, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
export const profileSchema = z.strictObject({
  version: z.literal(1),
  provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
  model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
  effort: z
    .string()
    .regex(/^[a-z]{1,24}$/)
    .nullable(),
  name: z.string().trim().min(1).max(100),
  timezone: z
    .string()
    .min(1)
    .max(100)
    .refine((s) => {
      try {
        new Intl.DateTimeFormat("fr", { timeZone: s });
        return true;
      } catch {
        return false;
      }
    }),
  completedAt: z.string().datetime(),
});
export const selectionSchema = profileSchema.omit({
  version: true,
  completedAt: true,
});
export async function privateText(file: string): Promise<string | null> {
  try {
    const s = await lstat(file);
    if (!s.isFile() || s.isSymbolicLink() || s.mode & 0o077)
      throw Error("Private file required");
    return await readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}
export async function readProfile(file: string) {
  const text = await privateText(file);
  return text === null ? null : profileSchema.parse(JSON.parse(text));
}
export async function writePrivate(file: string, value: string) {
  const parent = path.dirname(file);
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const s = await lstat(parent);
  if (
    !s.isDirectory() ||
    s.isSymbolicLink() ||
    s.mode & 0o077 ||
    s.uid !== process.getuid?.()
  )
    throw Error("Private directory required");
  const temp = file + "." + randomUUID();
  const fd = await open(temp, "wx", 0o600);
  try {
    await fd.writeFile(value);
    await fd.sync();
  } finally {
    await fd.close();
  }
  try {
    await rename(temp, file);
    const dir = await open(parent, "r");
    try {
      await dir.sync();
    } finally {
      await dir.close();
    }
  } finally {
    await unlink(temp).catch(() => {});
  }
}
