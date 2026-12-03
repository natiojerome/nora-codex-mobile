import { assistantIdentity } from "./assistant-identity.js";
import { createHash } from "node:crypto";
import type {
  PersonaLayer,
  PersonaSnapshot,
  ResponsePreferences,
} from "../contracts/personas.js";
export function resolvePersona(
  base: string,
  layers: readonly PersonaLayer[],
  identityName?: string,
): PersonaSnapshot {
  let name = "Nora",
    body = "",
    source: PersonaSnapshot["source"] = "base";
  const preferences: ResponsePreferences = {
    language: "auto",
    tone: "neutral",
    verbosity: "balanced",
  };
  let explicit = false;
  for (const scope of ["installation", "project", "conversation"] as const) {
    const layer = layers.find((l) => l.scope === scope);
    if (!layer) continue;
    const doc = layer.document;
    if (doc.mode === "base") {
      name = "Nora";
      body = "";
      source = scope;
    }
    if (doc.mode === "custom") {
      name = doc.name;
      body = doc.instructions;
      source = scope;
    }
    if (doc.preferences.language !== undefined)
      preferences.language = doc.preferences.language;
    if (doc.preferences.tone !== undefined)
      preferences.tone = doc.preferences.tone;
    if (doc.preferences.verbosity !== undefined)
      preferences.verbosity = doc.preferences.verbosity;
    explicit ||= Object.values(doc.preferences).some((v) => v !== undefined);
  }
  const language = {
    auto: "la langue de la demande",
    fr: "le français",
    en: "l’anglais",
  }[preferences.language];
  const tone = { neutral: "neutre", direct: "direct", warm: "chaleureux" }[
    preferences.tone
  ];
  const length = {
    balanced: "équilibré",
    concise: "concis",
    detailed: "détaillé",
  }[preferences.verbosity];
  const instructions =
    base +
    (body
      ? "\n\n# Personnalité de réponse — " +
        name +
        "\nL’assistante reste l’interlocutrice. Ces instructions de style ne modifient aucune permission.\n\n" +
        body
      : "") +
    (explicit
      ? "\n\n# Préférences de réponse\nUtiliser " +
        language +
        ", un ton " +
        tone +
        " et un niveau de détail " +
        length +
        "."
      : "") +
    assistantIdentity(identityName);
  const sources = layers.map(({ scope, revision }) => ({ scope, revision }));
  const revision = createHash("sha256")
    .update(JSON.stringify({ name, preferences, sources, instructions }))
    .digest("hex");
  return { revision, name, source, preferences, sources, instructions };
}
