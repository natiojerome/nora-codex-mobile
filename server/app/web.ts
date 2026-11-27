import { readPrivate } from "./config.js";
import { BrowserAuth } from "../interfaces/http/browser-auth.js";
import { buildBrowser } from "../interfaces/http/browser.js";
async function main() {
  const origin = process.env.NORA_WEB_ORIGIN;
  if (!origin || !origin.startsWith("https://"))
    throw Error("HTTPS origin required");
  const auth = new BrowserAuth(
    process.env.NORA_WEB_STATE ?? "/var/lib/nora/web",
  );
  await auth.init();
  const app = buildBrowser({
    origin,
    auth,
    apiToken: await readPrivate(
      process.env.NORA_WEB_TOKEN_FILE ?? "/etc/nora/web-api-token",
    ),
    apiOrigin: "http://127.0.0.1:8787",
  });
  await app.listen({ host: "127.0.0.1", port: 8788 });
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      void app.close();
    });
}
main().catch(() => {
  console.error('{"event":"web_startup_failed"}');
  process.exitCode = 1;
});
