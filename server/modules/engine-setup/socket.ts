import http from "node:http";
export class ControlFailure extends Error {
  constructor(
    readonly code: string,
    readonly issues: string[] = [],
  ) {
    super(code);
  }
}
export function callControl<T>(
  socket: string,
  path: string,
  body?: unknown,
  profileId?: string,
  maxResponseBytes = 2 * 1024 * 1024,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        socketPath: socket,
        path,
        method: payload === undefined ? "GET" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...(profileId ? { "X-Nora-Profile": profileId } : {}),
          ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          data += chunk;
          if (Buffer.byteLength(data) > maxResponseBytes) req.destroy();
        });
        res.on("error", () => reject(new ControlFailure("UNAVAILABLE")));
        res.on("end", () => {
          try {
            const value = JSON.parse(data) as T & {
              error?: { code?: string; issues?: unknown };
            };
            if (res.statusCode !== 200)
              reject(
                new ControlFailure(
                  value.error?.code ?? "UNAVAILABLE",
                  Array.isArray(value.error?.issues)
                    ? value.error.issues
                        .filter(
                          (i): i is string =>
                            typeof i === "string" && i.length <= 200,
                        )
                        .slice(0, 5)
                    : [],
                ),
              );
            else resolve(value);
          } catch {
            reject(new ControlFailure("UNAVAILABLE"));
          }
        });
      },
    );
    req.setTimeout(25000, () => req.destroy());
    req.on("error", () => reject(new ControlFailure("UNAVAILABLE")));
    req.end(payload);
  });
}
