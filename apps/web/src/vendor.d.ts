declare module "*vendor/marked.js" {
  export const marked: typeof import("marked").marked;
}
declare module "*vendor/purify.js" {
  const purify: typeof import("dompurify").default;
  export default purify;
}

declare module "*vendor/pdfjs/pdf.mjs" {
  export * from "pdfjs-dist";
}

declare module "*vendor/fflate.js" {
  export function zipSync(
    files: Record<string, Uint8Array>,
    options: { level: 0 },
  ): Uint8Array;
}
