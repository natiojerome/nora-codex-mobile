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
    readonly code?: string,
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
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: { code?: string };
    };
    const code = body.error?.code ?? "";
    const message: Record<string, string> = {
      BUSY_RUNS:
        "Termine ou annule les demandes en cours avant de modifier la connexion ou le modèle.",
      LOGIN_REQUIRED: "Connecte ce fournisseur pour choisir un modèle.",
      INVALID_KEY: "La clé API est refusée par le fournisseur.",
      MODEL_NOT_AVAILABLE:
        "Ce modèle ou cet effort n’est pas disponible pour cette connexion.",
      ENGINE_SETUP_IN_PROGRESS:
        "Une connexion ou modification de fournisseur est en cours. Termine-la ou annule-la avant d’envoyer une demande.",
      ENGINE_SETUP_REQUIRED:
        "Termine la configuration du fournisseur et du modèle avant d’envoyer une demande.",
    };
    throw new ApiError(
      message[code] ??
        (res.status === 401
          ? "Connecte-toi à ton compte pour accéder à Nora."
          : res.status === 400
            ? "Le moteur refuse cette demande. Vérifie la taille du texte et les options."
            : res.status === 413
              ? "Le contenu est trop volumineux pour cette installation."
              : res.status === 429
                ? "Une limite est atteinte. Réessaie plus tard."
                : res.status === 409
                  ? "Cette demande a changé. Actualise avant de réessayer."
                  : "La connexion a été interrompue. Ta saisie est conservée."),
      res.status,
      code,
    );
  }
  return res.json() as Promise<T>;
}
