import { createHash } from "node:crypto";
export const fingerprint = (value: unknown): string =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function preview<T>(
  kind: string,
  expectedState: string,
  change: T,
  warnings: string[],
) {
  const createdAt = new Date().toISOString();
  return {
    schemaVersion: 1,
    previewId: fingerprint({ kind, expectedState, change }),
    kind,
    expectedState,
    createdAt,
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    change,
    warnings,
    executable: false,
    reason:
      "Preview only. Privileged application and rollback are not implemented in this release.",
  };
}
