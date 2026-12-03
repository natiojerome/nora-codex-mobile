import https from "node:https";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Readable, Transform } from "node:stream";
import { McpConnectionFailure } from "../../contracts/mcp-connections.js";
export function publicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const [a = 0, b = 0, c = 0] = address.split(".").map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    );
  }
  if (isIP(address) !== 6) return false;
  const a = address.toLowerCase();
  const head = parseInt(a.split(":")[0] ?? "0", 16);
  return (
    head >= 0x2000 &&
    head <= 0x3fff &&
    !/^2002:|^2001:db8:|^3fff:/i.test(a) &&
    !(a.startsWith("2001:") && parseInt(a.split(":")[1] || "0", 16) < 0x200)
  );
}
export function publicUrl(value: string | URL) {
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    throw new McpConnectionFailure("INVALID");
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.hash ||
    u.href.length > 4096
  )
    throw new McpConnectionFailure("INVALID");
  return u;
}
async function lookupBounded(host: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      lookup(host, { all: true, verbatim: true }),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new McpConnectionFailure("UNAVAILABLE")),
          5000,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
export async function assertPublicUrl(value: string | URL) {
  const u = publicUrl(value),
    host = u.hostname.replace(/^\[|\]$/g, "");
  const records = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookupBounded(host);
  if (!records.length || records.some((r) => !publicAddress(r.address)))
    throw new McpConnectionFailure("DENIED");
  return {
    url: u,
    address: records.find((r) => r.family === 4) ?? records[0]!,
  };
}
/** Pin the verified address in the TLS request, including every OAuth metadata/token request. */
export function createPublicFetch(
  limits = { request: 131072, response: 2 * 1024 * 1024 },
): typeof fetch {
  return async (input, init) => {
    const supplied = input instanceof Request ? input : null;
    const target = await assertPublicUrl(supplied?.url ?? String(input));
    const method = init?.method ?? supplied?.method ?? "GET";
    if (!["GET", "POST", "DELETE"].includes(method))
      throw new McpConnectionFailure("DENIED");
    const headers = new Headers(init?.headers ?? supplied?.headers);
    if (!headers.has("User-Agent")) headers.set("User-Agent", "Nora-MCP/0.1");
    for (const key of [
      "host",
      "cookie",
      "proxy-authorization",
      "connection",
      "content-length",
    ])
      headers.delete(key);
    let body = init?.body;
    if (body == null && supplied && method !== "GET")
      body = new Uint8Array(await supplied.arrayBuffer());
    if (body instanceof URLSearchParams) body = body.toString();
    if (
      body != null &&
      typeof body !== "string" &&
      !(body instanceof Uint8Array)
    )
      throw new McpConnectionFailure("INVALID");
    const bytes =
      body == null
        ? undefined
        : typeof body === "string"
          ? Buffer.from(body)
          : (body as Uint8Array);
    if (bytes && bytes.byteLength > limits.request)
      throw new McpConnectionFailure("LIMIT");
    const signal = AbortSignal.any([
      AbortSignal.timeout(15000),
      ...(init?.signal ? [init.signal] : supplied ? [supplied.signal] : []),
    ]);
    return await new Promise<Response>((resolve, reject) => {
      const req = https.request(
        target.url,
        {
          method,
          headers: Object.fromEntries(headers),
          signal,
          family: target.address.family,
          lookup: (_host, _options, done) =>
            done(null, target.address.address, target.address.family),
        },
        (res) => {
          if ((res.statusCode ?? 500) >= 300 && (res.statusCode ?? 500) < 400) {
            res.destroy();
            reject(new McpConnectionFailure("DENIED"));
            return;
          }
          let count = 0;
          const limit = new Transform({
            transform(chunk: Buffer, _encoding, callback) {
              count += chunk.byteLength;
              callback(
                count > limits.response
                  ? new McpConnectionFailure("LIMIT")
                  : null,
                chunk,
              );
            },
          });
          res.on("error", (e) => limit.destroy(e));
          limit.on("error", () => res.destroy());
          res.pipe(limit);
          const responseHeaders = new Headers();
          for (const [name, value] of Object.entries(res.headers))
            if (value)
              responseHeaders.set(
                name,
                Array.isArray(value) ? value.join(", ") : value,
              );
          const status = res.statusCode ?? 502;
          resolve(
            new Response(
              [204, 205, 304].includes(status)
                ? null
                : (Readable.toWeb(limit) as ReadableStream<Uint8Array>),
              { status, headers: responseHeaders },
            ),
          );
        },
      );
      req.on("error", reject);
      req.end(bytes);
    });
  };
}
export const publicFetch = createPublicFetch();
export const applicationFetch = createPublicFetch({
  request: 4 * 1024 * 1024,
  response: 4 * 1024 * 1024,
});
