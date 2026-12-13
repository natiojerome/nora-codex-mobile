import type { Selection } from "./conversations.js";
export interface Mission {
  workPlanId?: string;
  scriptId?: string;
  automationRunId?: string;
  delegationPhase?: "planned" | "waiting" | "ready";
  version?: number;
  engine?: Selection;
  displayPrompt?: string;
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
    readonly issues: string[] = [],
  ) {
    super(message);
  }
}
let requestProfile: string | undefined;
let profileGeneration = 0;
export function bindRequestProfile(id: string | undefined) {
  if (requestProfile !== id) profileGeneration++;
  requestProfile = id;
}
export function profileHeaders(): Record<string, string> {
  return requestProfile ? { "X-Nora-Account": requestProfile } : {};
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const generation = profileGeneration;
  const currentProfile = () => {
    if (generation !== profileGeneration)
      throw new ApiError(
        "Le profil de cette requête a changé.",
        409,
        "STALE_PROFILE",
      );
  };
  const headers: Record<string, string> = {};
  if (requestProfile && path !== "/session" && !path.startsWith("/account/"))
    headers["X-Nora-Account"] = requestProfile;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (key) headers["Idempotency-Key"] = key;
  document.dispatchEvent(new CustomEvent("nora-network", { detail: 1 }));
  try {
    const res = await fetch("/ui" + path, {
      method,
      headers,
      credentials: "same-origin",
      ...(method === "GET" || path === "/lookup"
        ? { signal: AbortSignal.timeout(25000) }
        : {}),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    currentProfile();
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as {
        error?: { code?: string; issues?: unknown };
      };
      currentProfile();
      const code = body.error?.code ?? "";
      if (
        (res.status === 401 && code === "UNAUTHENTICATED") ||
        code === "PROFILE_CHANGED"
      )
        document.dispatchEvent(new Event("nora-auth-expired"));
      const message: Record<string, string> = {
        FILE_BUSY:
          "Les lectures de fichiers sont occupées. Réessaie dans quelques instants.",
        FILE_DENIED:
          "Ce chemin n’est pas accessible dans le dossier de cette conversation.",
        FILE_NOT_FOUND: "Ce fichier a été déplacé ou supprimé.",
        FILE_TOO_LARGE: "Ce fichier dépasse la limite de 8 Mio.",
        FILE_UNAVAILABLE:
          "Le fichier est indisponible ou en cours de modification. Réessaie.",
        IMPORT_SOURCE_CHANGED:
          "Cette conversation a changé sur le compte. Consulte l’original ; aucune fusion automatique n’est faite.",
        IMPORT_BUSY:
          "Une réponse ou une sauvegarde est en cours. Attends sa fin puis réessaie.",
        IMPORT_TRASH:
          "Ce fil est déjà dans ta corbeille. Restaure-le pour le poursuivre.",
        IMPORT_EMPTY:
          "Aucun échange texte terminé ne peut être repris dans ce fil.",
        IMPORT_PROJECT:
          "Le projet de cette conversation est inaccessible ou non pris en charge.",
        IMPORT_TOO_LARGE:
          "La conversation est trop volumineuse pour être importée.",

        VOICE_BUSY:
          "La reconnaissance vocale est occupée. Réessaie dans quelques instants.",
        VOICE_UNAVAILABLE:
          "La reconnaissance vocale n’est pas disponible pour le moment. Le clavier reste disponible.",
        VOICE_INVALID:
          "L’enregistrement audio n’a pas pu être lu. Réessaie avec un message plus court.",
        VOICE_NO_SPEECH: "Aucune parole reconnue. Réessaie près du microphone.",
        WORKSPACE_CONFLICT:
          "Le dossier de ce projet n’a pas pu être vérifié. Il a été conservé sans modification.",
        WORKSPACE_UNAVAILABLE:
          "Le workspace du projet est indisponible. Réessaie la même création ; aucun fil personnel ne sera créé en secours.",
        DATA_ARCHIVED:
          "Cette conversation est archivée sur le compte. Elle reste consultable mais sa reprise est suspendue.",
        DATA_CONNECTION_REQUIRED: "Autorise ce service dans Connexions.",
        DATA_AUTH_REQUIRED:
          "Cet accès MCP a expiré ou a été révoqué. Rétablis-le dans Connexions.",
        DATA_UNAVAILABLE:
          "Le serveur MCP est momentanément indisponible. Tes données restent conservées.",
        DATA_CONFLICT:
          "Cet élément a changé. Actualise puis relis la version actuelle avant de modifier.",
        DATA_GONE:
          "Ce souvenir a été oublié. Cette création ne peut pas le rétablir.",
        DATA_NOT_FOUND: "Élément introuvable ou inaccessible à ce compte.",
        DATA_INVALID: "Vérifie les champs et les informations obligatoires.",
        DATA_OUTCOME_UNKNOWN:
          "L’issue de l’écriture est inconnue. Vérifie la création avec la même demande, ou actualise l’élément avant une nouvelle modification.",
        BUSY_RUNS:
          "Termine ou annule les demandes en cours avant de modifier la connexion ou le modèle.",
        LOGIN_REQUIRED: "Connecte ce fournisseur pour choisir un modèle.",
        ATTACHMENT_LIMIT:
          "Le plafond de pièces jointes est atteint (50 Mo par fichier, 20 fichiers / 200 Mo par demande ; stockage du workspace limité à 2 Go).",
        ATTACHMENT_CONFLICT:
          "Ce fichier est incomplet, différent du transfert précédent ou réservé à un envoi à vérifier.",
        ATTACHMENT_NOT_FOUND:
          "Cette pièce jointe n’est pas disponible dans cette conversation.",
        ATTACHMENT_INVALID:
          "Ce fichier ou ce bloc de transfert n’est pas valide.",
        ATTACHMENT_UNAVAILABLE:
          "Le dépôt de fichiers est temporairement indisponible. Les fichiers déjà transférés sont conservés.",
        ATTACHMENT_BUSY:
          "Un autre transfert est en cours. Réessaie dans quelques instants.",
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
              ? path.startsWith("/preferences")
                ? "Ces réglages de profil ne sont pas compatibles. La copie locale est conservée."
                : method === "GET"
                  ? "Les données de cette page n’ont pas pu être chargées."
                  : "Certaines informations envoyées ne sont pas valides."
              : res.status === 413
                ? "Le contenu est trop volumineux pour cette installation."
                : res.status === 429
                  ? "Une limite est atteinte. Réessaie plus tard."
                  : res.status === 409
                    ? "Cette demande a changé. Actualise avant de réessayer."
                    : "La connexion a été interrompue. Ta saisie est conservée."),
        res.status,
        code,
        Array.isArray(body.error?.issues)
          ? body.error.issues
              .filter(
                (i): i is string => typeof i === "string" && i.length <= 200,
              )
              .slice(0, 5)
          : [],
      );
    }
    const value = (await res.json()) as T;
    currentProfile();
    return value;
  } finally {
    document.dispatchEvent(new CustomEvent("nora-network", { detail: -1 }));
  }
}
