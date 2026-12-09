export interface PortablePersona {
  scope: "installation" | "project";
  projectId?: string | undefined;
  workspace?: string | undefined;
  raw: string;
  fingerprint: string;
}
export interface PersonaArchive {
  validate(raw: string): Promise<void>;
  read(): Promise<PortablePersona[]>;
  inspect(target: {
    scope: "installation" | "project";
    projectId?: string | undefined;
    workspace?: string | undefined;
  }): Promise<{ fingerprint: string }>;
  restore(input: {
    scope: "installation" | "project";
    projectId?: string | undefined;
    workspace?: string | undefined;
    raw: string;
    expectedFingerprint: string;
  }): Promise<void>;
}
