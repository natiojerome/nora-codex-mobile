const status = document.querySelector<HTMLElement>("#mcp-oauth-status")!;
async function complete() {
  const params = new URL(location.href).searchParams;
  const body = {
    state: params.get("state") ?? "",
    ...(params.has("code") ? { code: params.get("code") } : {}),
    ...(params.has("error") ? { error: params.get("error") } : {}),
    ...(params.has("iss") ? { iss: params.get("iss") } : {}),
  };
  history.replaceState(null, "", "/connexions");
  const session = await fetch("/ui/session", {
    credentials: "same-origin",
    cache: "no-store",
  });
  const account = (await session.json()) as {
    authenticated: boolean;
    account?: { id: string };
  };
  if (!account.authenticated || !account.account) {
    status.textContent =
      "Reconnecte-toi à Nora, puis recommence la connexion MCP.";
    return;
  }
  const result = await fetch("/ui/mcp/oauth/complete", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-Nora-Account": account.account.id,
    },
    body: JSON.stringify(body),
  });
  const outcome = (await result.json().catch(() => ({}))) as {
    connectionId?: string;
  };
  try {
    sessionStorage.setItem(
      "nora-mcp-oauth:" + account.account.id,
      JSON.stringify({
        result: result.ok ? "ok" : "error",
        connectionId: outcome.connectionId,
        at: Date.now(),
      }),
    );
  } catch {}
  location.replace("/connexions");
}
void complete().catch(() => {
  status.textContent =
    "La connexion n’a pas pu être confirmée. Reviens aux connexions MCP pour vérifier son état.";
});
export {};
