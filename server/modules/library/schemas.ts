import { z } from "zod";
export const libraryId = z.uuid();
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const libraryManifest = z.strictObject({
  schema: z.literal("nora-library/v1"),
  artifacts: z
    .array(
      z.strictObject({
        id: libraryId,
        kind: z.enum(["skill", "agent", "assistant"]),
        name: z.string().min(1).max(120),
        scope: z.enum(["profile", "project"]),
        projectId: libraryId.optional(),
        metadata: z.record(z.string(), z.unknown()),
        dependencies: z.array(z.string().max(160)).max(256),
        files: z
          .array(
            z.strictObject({
              path: z.string().max(240),
              digest: hash,
              size: z.number().int().min(0).max(1048576),
            }),
          )
          .min(1)
          .max(64),
      }),
    )
    .max(256),
});
export const librarySnapshot = z.object({
  id: libraryId,
  installationId: libraryId,
  sourceLabel: z.string().max(120),
  revision: z.number().int().positive(),
  version: z.number().int().positive(),
  digest: hash,
  createdAt: z.string().datetime({ offset: true }),
  archived: z.boolean(),
  artifactCount: z.number().int().min(0).max(256),
  byteCount: z.number().int().min(0).max(67108864),
});
export const libraryIndex = z.strictObject({
  version: z.literal(1),
  installationId: libraryId,
  identities: z.record(z.string().max(1024), libraryId),
  confirmed: librarySnapshot.optional(),
  pending: z
    .strictObject({
      operationId: libraryId,
      expectedRevision: z.number().int().nonnegative(),
      sourceLabel: z.string().max(120),
      digest: hash,
      manifest: libraryManifest,
    })
    .optional(),
  dirty: z.boolean(),
  error: z.string().max(100).optional(),
  previews: z.array(libraryId).max(100),
  jobs: z.array(libraryId).max(100),
  activeJob: libraryId.optional(),
});
export const libraryPreview = z.strictObject({
  id: libraryId,
  snapshot: librarySnapshot,
  manifest: libraryManifest,
  expiresAt: z.string().datetime(),
  items: z
    .array(
      z.strictObject({
        id: libraryId,
        name: z.string(),
        kind: z.enum(["skill", "agent", "assistant"]),
        scope: z.enum(["profile", "project"]),
        projectId: libraryId.optional(),
        action: z.enum(["create", "same", "conflict", "unavailable"]),
        fingerprint: z.string().max(128),
        reason: z.string().max(1000).optional(),
      }),
    )
    .max(256),
});
export const libraryJob = z.strictObject({
  id: libraryId,
  previewId: libraryId,
  snapshotId: libraryId,
  selected: z.array(libraryId).max(256),
  replacements: z.array(libraryId).max(256),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]),
  createdAt: z.string().datetime(),
  checkpointId: libraryId.optional(),
  applied: z
    .array(z.strictObject({ id: libraryId, key: z.string().max(1024) }))
    .max(256),
  error: z.string().max(100).optional(),
});
