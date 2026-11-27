import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { serveObserver, failure } from "@nora/admin-core";
import { configuredServer } from "./index.js";
import { observer } from "./observer.js";
async function main() {
  const mode = process.argv[2];
  if (mode === "--observer") {
    const socket =
      process.env.NORA_PROXY_SOCKET ?? "/run/nora-reverse-proxy/observer.sock";
    const server = await serveObserver(socket, observer());
    for (const signal of ["SIGINT", "SIGTERM"])
      process.once(signal, () => {
        void server.close().catch(() => {
          process.exitCode = 1;
        });
      });
  } else if (mode === undefined) {
    serveStdio(configuredServer);
  } else throw Error("Unsupported mode");
}
main().catch((error) => {
  console.error(JSON.stringify(failure(error)));
  process.exitCode = 1;
});
