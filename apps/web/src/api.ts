export interface Mission {
  id: string;
  sessionId: string;
  workspace: string;
  prompt: string;
  status: string;
  result: string | null;
  errorCode: string | null;
  createdAt: string;
  cancelRequested: boolean;
}
export interface Page {
  items: Mission[];
  nextAfter: string | null;
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (key) headers["Idempotency-Key"] = key;
  const res = await fetch("/ui" + path, {
    method,
    headers,
    credentials: "same-origin",
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!res.ok)
    throw Error(
      res.status === 401
        ? "Ouvre ton lien personnel pour accéder à Nora."
        : res.status === 409
          ? "Cette demande a changé. Actualise avant de réessayer."
          : "La connexion a été interrompue. Ta saisie est conservée.",
    );
  return res.json() as Promise<T>;
}
