export interface ContextSource {
  ref: string;
  quote: string;
}
export interface ContextNote {
  text: string;
  sources: ContextSource[];
}
export interface ContextSummaryInput {
  format: 1;
  objective: ContextNote[];
  decisions: ContextNote[];
  constraints: ContextNote[];
  completed: ContextNote[];
  pending: ContextNote[];
}
export interface ContextSummary {
  revision: number;
  missionId: string;
  content: ContextSummaryInput;
}
export interface ContextEntry {
  ref: string;
  status: string;
  user: string;
  assistant: string;
  excerpted?: boolean;
}
export interface ContextArchive {
  page(
    query?: string,
    before?: string,
    artifacts?: boolean,
    characters?: number,
    knownTotal?: number,
  ): Promise<{ items: ContextEntry[]; next: string | null; total: number }>;
  read(
    ref: string,
    offset?: number,
  ): Promise<{
    ref: string;
    text: string;
    nextOffset: number | null;
    totalCharacters: number;
  }>;
  summary(revision?: number): Promise<ContextSummary | null>;
  save(
    expectedRevision: number,
    content: ContextSummaryInput,
  ): Promise<ContextSummary>;
  artifact(key: string, text: string): Promise<string>;
}
export interface PortableContext {
  exchanges: {
    user: string;
    assistant: string;
    ref?: string;
    status?: string;
    excerpted?: boolean;
  }[];
  truncated: boolean;
  summary?: ContextSummary | null;
  archive?: {
    total: number;
    omitted: boolean;
    importedTruncated: boolean;
    lookup: string;
    summaryMissing: boolean;
  };
  budget?: {
    contextWindow: number;
    assumed: boolean;
    historyTokens: number;
    estimatedTokens: number;
  };
}
