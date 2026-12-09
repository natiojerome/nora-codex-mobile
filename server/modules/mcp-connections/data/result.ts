import {
  DataFailure,
  type DataMethod,
} from "../../../contracts/remote-data.js";
import { writes } from "./methods.js";
export function dataResult(
  method: DataMethod,
  r: { structuredContent?: unknown; isError?: boolean | undefined },
): Record<string, unknown> {
  const body = r.structuredContent as Record<string, unknown> | undefined;
  if (r.isError) {
    const code = (body?.error as { code?: string } | undefined)?.code;
    throw new DataFailure(
      code === "LEASE_EXPIRED"
        ? "DATA_LEASE_EXPIRED"
        : code === "ARCHIVED"
          ? "DATA_ARCHIVED"
          : code === "CONFLICT" || code === "TURN_BUSY"
            ? "DATA_CONFLICT"
            : code === "GONE"
              ? "DATA_GONE"
              : code === "NOT_FOUND"
                ? "DATA_NOT_FOUND"
                : code === "INVALID" || code === "LIMIT"
                  ? "DATA_INVALID"
                  : writes.has(method)
                    ? "DATA_OUTCOME_UNKNOWN"
                    : "DATA_UNAVAILABLE",
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new DataFailure(
      writes.has(method) ? "DATA_OUTCOME_UNKNOWN" : "DATA_UNAVAILABLE",
    );
  return body;
}
