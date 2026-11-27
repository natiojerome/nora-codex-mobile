import http from "node:http";
import { lstat, chmod, realpath, unlink } from "node:fs/promises";
import path from "node:path";
import { AdminError, failure } from "./errors.js";
export interface Observer {
  snapshot(): Promise<unknown>;
}
const MAX_BYTES = 1024 * 1024;
// Unix permissions are the authorization boundary. The observer exposes reads only.
export async function serveObserver(socketPath: string, observer: Observer) {
  if (!path.isAbsolute(socketPath))
    throw new AdminError("INVALID_INPUT", "Socket path must be absolute.");
  const parent = path.dirname(socketPath),
    stat = await lstat(parent);
  if (
    (await realpath(parent)) !== parent ||
    !stat.isDirectory() ||
    (stat.mode & 0o022) !== 0 ||
    stat.uid !== process.getuid?.()
  )
    throw new AdminError(
      "PERMISSION_DENIED",
      "Socket directory must be owned by the observer user and not writable by other users or groups.",
    );
  // Existing sockets/files are never unlinked during startup.
  const server = http.createServer(async (request, response) => {
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Connection", "close");
    if (
      request.method !== "GET" ||
      request.url !== "/v1/snapshot" ||
      request.headers["transfer-encoding"] ||
      Number(request.headers["content-length"] ?? 0) !== 0
    ) {
      response.writeHead(404).end(
        JSON.stringify({
          code: "UNSUPPORTED",
          message: "Only GET /v1/snapshot is available.",
        }),
      );
      return;
    }
    try {
      const data = JSON.stringify(await observer.snapshot());
      if (Buffer.byteLength(data) > MAX_BYTES)
        throw new AdminError("LIMIT_EXCEEDED", "Snapshot too large.");
      response.end(data);
    } catch (error) {
      response.writeHead(503).end(JSON.stringify(failure(error)));
    }
  });
  server.requestTimeout = 10_000;
  server.headersTimeout = 10_000;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(socketPath, resolve);
  });
  await chmod(socketPath, 0o660);
  const socketIdentity = await lstat(socketPath);
  let closing: Promise<void> | undefined;
  return {
    close: () =>
      (closing ??= (async () => {
        await new Promise<void>((resolve, reject) =>
          server.close((e) => (e ? reject(e) : resolve())),
        );
        // Node normally removes its own socket. Never delete a replaced path.
        try {
          const current = await lstat(socketPath);
          if (
            current.ino === socketIdentity.ino &&
            current.dev === socketIdentity.dev
          )
            await unlink(socketPath);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
      })()),
  };
}
export async function readSnapshot(socketPath: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = http.get(
      { socketPath, path: "/v1/snapshot", timeout: 12_000 },
      (response) => {
        let size = 0;
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES)
            request.destroy(
              new AdminError("LIMIT_EXCEEDED", "Snapshot too large."),
            );
          else chunks.push(chunk);
        });
        response.once("error", reject);
        response.once("end", () => {
          try {
            if (response.statusCode !== 200)
              throw new AdminError(
                "UNAVAILABLE",
                "Observer could not read system state.",
              );
            resolve(
              JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown,
            );
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.once("timeout", () =>
      request.destroy(new AdminError("UNAVAILABLE", "Observer timed out.")),
    );
    request.once("error", reject);
  });
}
