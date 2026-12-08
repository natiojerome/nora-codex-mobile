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
