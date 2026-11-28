export type PersonaScope = "installation" | "project" | "conversation";
export interface ResponsePreferences {
  language: "auto" | "fr" | "en";
  tone: "neutral" | "direct" | "warm";
  verbosity: "balanced" | "concise" | "detailed";
}
export interface PersonaDocument {
  mode: "inherit" | "base" | "custom";
  name: string;
  instructions: string;
  preferences: {
    [K in keyof ResponsePreferences]?: ResponsePreferences[K] | undefined;
  };
}
export interface PersonaContext {
  workspace: string;
  sessionId?: string;
  project: boolean;
}
export interface PersonaLayer {
  scope: PersonaScope;
  revision: string;
  document: PersonaDocument;
}
export interface PersonaSnapshot {
  revision: string;
  name: string;
  source: PersonaScope | "base";
  preferences: ResponsePreferences;
  sources: { scope: PersonaScope; revision: string }[];
  instructions: string;
}
export interface PersonaSettings {
  layers: PersonaLayer[];
  effective: Omit<PersonaSnapshot, "instructions">;
}
export interface PersonaRepository {
  read(context: PersonaContext): Promise<PersonaLayer[]>;
  write(
    context: PersonaContext,
    scope: PersonaScope,
    expectedRevision: string,
    document: PersonaDocument,
  ): Promise<void>;
  base(): Promise<string>;
}
export type PersonaResolver = (
  context: PersonaContext,
) => Promise<PersonaSnapshot>;
