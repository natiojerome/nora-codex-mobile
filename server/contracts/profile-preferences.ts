export interface StoredPrompt {
  id: string;
  name: string;
  body: string;
  usage: "insert" | "active";
  scope: "personal" | "conversation";
  sessionId?: string | undefined;
  active: boolean;
  updatedAt: string;
  revision?: number | undefined;
}
export const assistantAvatars = [
  "nora",
  "alma",
  "zoe",
  "adam",
  "drone",
  "visiere",
] as const;
export type AssistantAvatar = (typeof assistantAvatars)[number];
export interface UiPreferences {
  assistantName?: string | undefined;
  assistantAvatar?: AssistantAvatar | undefined;
  name?: string | undefined;
  scale?: "normal" | "large" | undefined;
  reduceMotion?: boolean | undefined;
}
export interface ProfileDocument {
  prompts: StoredPrompt[];
  preferences: UiPreferences;
  archived: string[];
}
export interface ProfileDocumentState {
  version: number;
  data: ProfileDocument;
}
export type ProfileOperation =
  | { type: "prompt"; prompt: StoredPrompt; expectedRevision: number }
  | { type: "remove-prompt"; id: string; expectedRevision: number }
  | {
      type: "preferences";
      patch: UiPreferences;
      expectedVersion?: number | undefined;
    }
  | { type: "archive"; id: string; archived: boolean }
  | { type: "import"; data: ProfileDocument };
export interface ProfilePreferences {
  read(accountId: string): Promise<ProfileDocumentState>;
  apply(
    accountId: string,
    key: string,
    operation: ProfileOperation,
  ): Promise<ProfileDocumentState>;
  receipt(accountId: string, key: string): Promise<{ applied: boolean }>;
}
