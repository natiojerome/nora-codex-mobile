import { readFile as readDescriptor } from "node:fs";
import { promisify } from "node:util";
const inputName = process.argv[2] ?? "";
const send = (v: unknown) => process.stdout.write(JSON.stringify(v));
console.log = console.warn = console.error = () => {};
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";
// Fail closed if privilege separation was omitted or inherited extra groups.
if (
  process.getuid?.() === 0 ||
  (process.getuid?.() === 65534 &&
    (process.getgid?.() !== 65534 ||
      process.getgroups?.().some((g) => g !== 65534)))
)
  process.exit(1);
const max = 200_000;
const xmlText = (s: string) =>
  s
    .replace(/<\/(?:w:p|a:p|text:p|row|si|c)>/g, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
try {
  const ext = path.extname(inputName).toLowerCase();
  if (
    ![".pdf", ".docx", ".xlsx", ".pptx", ".odt", ".ods", ".odp"].includes(
      ext,
    ) &&
    !/\.(txt|md|csv|json|jsonl|ts|tsx|js|jsx|html|css|py|sh|yaml|yml|xml|log|sql|toml|ini|rst|svg)$/i.test(
      ext,
    )
  ) {
    send({
      note: "Original conservé ; pas d’extraction automatique pour ce format.",
    });
    process.exit(0);
  }
  const bytes = new Uint8Array(await promisify(readDescriptor)(3));
  let text = "",
    note = "";
  if (ext === ".pdf") {
    const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdf.getDocument({
      data: bytes,
      useSystemFonts: false,
      disableFontFace: true,
      useWorkerFetch: false,
    });
    try {
      const doc = await task.promise;
      let hasText = false;
      for (
        let p = 1;
        p <= Math.min(doc.numPages, 100) && text.length < max;
        p++
      ) {
        const page = await doc.getPage(p),
          content = await page.getTextContent();
        hasText ||= content.items.some(
          (i) => "str" in i && i.str.trim().length > 0,
        );
        text +=
          "\n--- Page " +
          p +
          " ---\n" +
          content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
      }
      if (doc.numPages > 100 || text.length >= max)
        note = "Extraction limitée à 100 pages / 200 000 caractères.";
      if (!hasText) text = "";
      if (!hasText) note = "PDF sans texte exploitable (OCR non disponible).";
    } finally {
      await task.destroy();
    }
  } else if (
    [".docx", ".xlsx", ".pptx", ".odt", ".ods", ".odp"].includes(ext)
  ) {
    let expanded = 0,
      entries = 0;
    const zip = unzipSync(bytes, {
      filter: (f) => {
        if (
          !/^(word\/document\.xml|xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)|ppt\/slides\/slide\d+\.xml|content\.xml)$/.test(
            f.name,
          )
        )
          return false;
        expanded += f.originalSize;
        entries++;
        if (
          f.originalSize > 5_000_000 ||
          expanded > 10_000_000 ||
          entries > 100
        )
          throw Error("Expansion limit");
        return true;
      },
    });
    for (const [name, value] of Object.entries(zip)) {
      text += "\n--- " + name + " ---\n" + xmlText(strFromU8(value));
      if (text.length >= max) break;
    }
    if (!text.trim()) throw Error("No document text");
    note =
      "Texte extrait ; mise en page, formules, images et tableaux complexes conservés dans l’original.";
  } else if (
    /\.(txt|md|csv|json|jsonl|ts|tsx|js|jsx|html|css|py|sh|yaml|yml|xml|log|sql|toml|ini|rst|svg)$/i.test(
      ext,
    )
  ) {
    text = new TextDecoder().decode(bytes.subarray(0, 800_000));
    if (text.includes("\0")) throw Error("Binary content");
  } else {
    send({
      note: "Original conservé ; pas d’extraction automatique pour ce format.",
    });
    process.exit(0);
  }
  if (text.length > max) note += " Texte limité à 200 000 caractères.";
  send({
    text: text.slice(0, max),
    note: note || "Texte extrait.",
  });
} catch {
  send({
    note: "Extraction indisponible ; original conservé (format, protection ou limite de traitement).",
  });
}
