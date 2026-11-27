export declare function icon(name?: string, size?: number): string;
export declare function brand(): string;
export declare function button(
  text: string,
  options?: { type?: string; ico?: string; disabled?: boolean },
): string;
export declare function row(
  title: string,
  sub?: string,
  options?: Record<string, unknown>,
): string;
export declare function field(
  label: string,
  value?: string,
  options?: Record<string, unknown>,
): string;
export declare function heading(text: string, sub?: string): string;
export declare function card(html: string, tone?: string): string;
export declare function nav(active?: string): string;
