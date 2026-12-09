import { z } from "zod";
import {
  DataFailure,
  type RemoteData,
  type DataMethod,
} from "../../contracts/remote-data.js";
import { LibraryFailure, type LibraryRemote } from "../../contracts/library.js";
import { libraryManifest, librarySnapshot } from "./schemas.js";
export class McpLibraryRemote implements LibraryRemote {
  constructor(
    private readonly data: Pick<RemoteData, "call">,
    private readonly connected: () => boolean,
  ) {}
  available() {
    return this.connected();
  }
  private async call(method: DataMethod, args: Record<string, unknown>) {
    try {
      return await this.data.call(method, args);
    } catch (e) {
      throw new LibraryFailure(
        e instanceof DataFailure
          ? e.code === "DATA_CONFLICT"
            ? "CONFLICT"
            : e.code === "DATA_NOT_FOUND"
              ? "NOT_FOUND"
              : e.code === "DATA_INVALID"
                ? "INVALID"
                : e.code === "DATA_OUTCOME_UNKNOWN"
                  ? "OUTCOME_UNKNOWN"
                  : e.code === "DATA_CONNECTION_REQUIRED" ||
                      e.code === "DATA_AUTH_REQUIRED"
                    ? "CONNECTION_REQUIRED"
                    : "UNAVAILABLE"
          : "UNAVAILABLE",
      );
    }
  }
  async putBlob(digest: string, base64: string) {
    await this.call("library_blob_put", { digest, base64 });
  }
  async getBlob(digest: string) {
    return z
      .object({
        base64: z.string().max(1398104),
        size: z.number().int().min(0).max(1048576),
      })
      .parse(await this.call("library_blob_get", { digest }));
  }
  async head(installationId: string) {
    return z
      .object({ head: librarySnapshot.nullable() })
      .parse(await this.call("library_list", { installationId, limit: 1 }))
      .head;
  }
  async commit(input: Parameters<LibraryRemote["commit"]>[0]) {
    return librarySnapshot.parse(await this.call("library_commit", input));
  }
  async receipt(operationId: string) {
    const value = z
      .discriminatedUnion("applied", [
        z.object({ applied: z.literal(false) }),
        z.object({ applied: z.literal(true), snapshot: librarySnapshot }),
      ])
      .parse(await this.call("library_receipt", { operationId }));
    return value.applied ? value.snapshot : null;
  }
  async list(cursor?: string) {
    return z
      .object({
        items: z.array(librarySnapshot).max(50),
        nextCursor: z.string().max(256).nullable(),
      })
      .parse(
        await this.call("library_list", {
          ...(cursor ? { cursor } : {}),
          limit: 20,
        }),
      );
  }
  async get(id: string) {
    return librarySnapshot
      .extend({ manifest: libraryManifest })
      .parse(await this.call("library_get", { id }));
  }
}
