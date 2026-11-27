export interface Mission {
  id: string;
  sessionId: string;
  workspace: string;
  prompt: string;
  status: string;
  result: string | null;
  errorCode: string | null;
  createdAt: string;
  updatedAt?: string;
  attempt?: number;
  cancelRequested: boolean;
}
export interface Page {
  items: Mission[];
  nextAfter: string | null;
}
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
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
    throw new ApiError(
      res.status === 401
        ? "Connecte-toi à ton compte pour accéder à Nora."
        : res.status === 400
          ? "Le moteur refuse cette demande. Vérifie la taille du texte et les options."
          : res.status === 413
            ? "Le contenu est trop volumineux pour cette installation."
            : res.status === 429
              ? "Une limite est atteinte. Réessaie plus tard."
              : res.status === 409
                ? "Cette demande a changé. Actualise avant de réessayer."
                : "La connexion a été interrompue. Ta saisie est conservée.",
      res.status,
    );
  return res.json() as Promise<T>;
}
