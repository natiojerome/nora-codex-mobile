export interface ProfileScope {
  current(): string | undefined;
  run(id: string | undefined, next: () => void): void;
}
