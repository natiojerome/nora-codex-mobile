export function missionFailureMessage(code: string | null) {
  const messages: Record<string, string> = {
    RATE_LIMITED:
      "Le fournisseur limite temporairement les demandes pour ce modèle. Ton avancement est conservé ; réessaie plus tard.",
    AUTH_REQUIRED:
      "Le fournisseur refuse l’authentification. Vérifie sa connexion avant de reprendre ; ton avancement est conservé.",
    CONTEXT_BUDGET:
      "La capacité connue de ce modèle ne permet pas de préparer le contexte avec les instructions, la demande et la synthèse. Ton historique est conservé ; choisis un modèle plus large pour reprendre.",
    CONTEXT_LIMIT:
      "L’historique dépasse la capacité de ce modèle. Choisis un modèle avec davantage de contexte pour poursuivre.",
    HISTORY_INCOMPATIBLE:
      "Le fournisseur a refusé un ancien état de raisonnement. Reprendre restaurera les échanges visibles dans un fil propre ; ton avancement est conservé.",
    PROVIDER_UNAVAILABLE:
      "Le fournisseur est temporairement indisponible. Ton avancement est conservé ; tu peux reprendre plus tard.",
  };
  return (
    messages[code ?? ""] ??
    "Le travail s’est interrompu. Son avancement est conservé ; tu peux le reprendre dans ce fil."
  );
}
