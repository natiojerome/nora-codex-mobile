import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
  TextLayer,
} from "pdfjs-dist";
// Keep the ES2024 Promise helper available on older mobile WebViews too.
function ensurePromiseResolvers() {
  const promise = Promise as PromiseConstructor & { withResolvers?: unknown };
  if (typeof promise.withResolvers === "function") return;
  Object.defineProperty(promise, "withResolvers", {
    configurable: true,
    writable: true,
    value: function <T>(this: PromiseConstructor) {
      let resolve!: (value: T | PromiseLike<T>) => void,
        reject!: (reason?: unknown) => void;
      const pending = new this<T>((yes, no) => {
        resolve = yes;
        reject = no;
      });
      return { promise: pending, resolve, reject };
    },
  });
}
export function mountPdfReader(
  root: HTMLElement,
  bytes: Uint8Array,
  url: string,
  name: string,
) {
  let disposed = false,
    document: PDFDocumentProxy | undefined,
    loading: PDFDocumentLoadingTask | undefined,
    rendering: RenderTask | undefined,
    sequence = 0,
    page = 1,
    zoom = 1,
    width = 0;
  let serial = Promise.resolve();
  let Layer: typeof import("pdfjs-dist").TextLayer | undefined,
    textLayer: TextLayer | undefined;
  const command = (action: string, label: string, ico: string) =>
    `<button type="button" data-pdf-command="${action}" aria-label="${label}" title="${label}">${icon(ico, 17)}</button>`;
  root.innerHTML = `<div class="pdf-reader-toolbar"><span class="pdf-page-controls">${command("previous", "Page précédente", "chevron-left")}<strong aria-live="polite" id="pdf-page-count">1 / …</strong>${command("next", "Page suivante", "chevron")}</span><span class="pdf-zoom-controls">${command("out", "Réduire", "zoom-out")}${command("fit", "Ajuster à la largeur", "expand")}${command("in", "Agrandir", "zoom-in")}<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="Ouvrir dans le lecteur du navigateur" title="Ouvrir dans le navigateur">${icon("external", 17)}</a></span></div><div class="pdf-reader-document" tabindex="0" aria-label="Page du document PDF"><div class="pdf-page-surface"></div><span class="pdf-reader-state" role="status">Chargement du PDF…</span></div><span class="pdf-reader-name" title="${esc(name)}">${esc(name)}</span>`;
  const surface = root.querySelector<HTMLElement>(".pdf-page-surface")!,
    status = root.querySelector<HTMLElement>(".pdf-reader-state")!,
    count = root.querySelector<HTMLElement>("#pdf-page-count")!;
  function controls() {
    count.textContent = page + " / " + (document?.numPages ?? "…");
    for (const button of root.querySelectorAll<HTMLButtonElement>(
      "[data-pdf-command]",
    )) {
      const action = button.dataset.pdfCommand;
      button.disabled =
        !document ||
        (action === "previous" && page <= 1) ||
        (action === "next" && page >= document.numPages) ||
        (action === "out" && zoom <= 0.75) ||
        (action === "in" && zoom >= 2);
    }
    root.dataset.page = String(page);
    root.dataset.zoom = String(zoom);
  }
  function message(text: string, error = false) {
    status.textContent = text;
    status.hidden = false;
    status.setAttribute("role", error ? "alert" : "status");
  }
  function redraw() {
    const ticket = ++sequence;
    rendering?.cancel();
    textLayer?.cancel();
    serial = serial
      .catch(() => {})
      .then(async () => {
        if (disposed || ticket !== sequence || !document) return;
        message("Chargement de la page…");
        let pdfPage;
        try {
          pdfPage = await document.getPage(page);
          if (disposed || ticket !== sequence) return;
          const base = pdfPage.getViewport({ scale: 1 }),
            scale = (Math.max(1, width - 20) / base.width) * zoom,
            viewport = pdfPage.getViewport({ scale });
          const canvas = globalThis.document.createElement("canvas"),
            ratio = window.devicePixelRatio || 1;
          canvas.width = Math.ceil(viewport.width * ratio);
          canvas.height = Math.ceil(viewport.height * ratio);
          canvas.style.width = viewport.width + "px";
          canvas.style.height = viewport.height + "px";
          canvas.setAttribute("role", "img");
          canvas.setAttribute(
            "aria-label",
            `Page ${page} sur ${document.numPages} de ${name}`,
          );
          rendering = pdfPage.render({
            canvas,
            viewport,
            transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
          });
          await rendering.promise;
          if (disposed || ticket !== sequence) return;
          const pageBox = globalThis.document.createElement("div");
          pageBox.className = "pdf-reader-page";
          pageBox.style.width = viewport.width + "px";
          pageBox.style.height = viewport.height + "px";
          pageBox.append(canvas);
          if (Layer) {
            const layer = globalThis.document.createElement("div");
            layer.className = "textLayer";
            layer.style.setProperty(
              "--total-scale-factor",
              String(viewport.scale * pdfPage.userUnit),
            );
            pageBox.append(layer);
            try {
              textLayer = new Layer({
                textContentSource: await pdfPage.getTextContent(),
                container: layer,
                viewport,
              });
              await textLayer.render();
            } catch {
              layer.remove();
            }
          }
          if (disposed || ticket !== sequence) return;
          surface.replaceChildren(pageBox);
          status.hidden = true;
          controls();
        } catch (e) {
          if (
            !disposed &&
            ticket === sequence &&
            (e as Error).name !== "RenderingCancelledException"
          )
            message(
              "Lecture de cette page impossible. Ouvrir dans le navigateur et Télécharger restent disponibles.",
              true,
            );
        } finally {
          pdfPage?.cleanup();
        }
      });
  }
  const clicked = (event: Event) => {
    const action = (event.target as Element).closest<HTMLElement>(
      "[data-pdf-command]",
    )?.dataset.pdfCommand;
    if (!action || !document) return;
    if (action === "previous") page = Math.max(1, page - 1);
    if (action === "next") page = Math.min(document.numPages, page + 1);
    if (action === "in") zoom = Math.min(2, zoom + 0.25);
    if (action === "out") zoom = Math.max(0.75, zoom - 0.25);
    if (action === "fit") zoom = 1;
    controls();
    redraw();
  };
  root.addEventListener("click", clicked);
  controls();
  const resized = () => {
    const next = root.clientWidth;
    if (next > 0 && Math.abs(next - width) > 1) {
      width = next;
      redraw();
    }
  };
  const observer = new ResizeObserver(resized);
  observer.observe(root);
  resized();
  void (async () => {
    try {
      ensurePromiseResolvers();
      const pdfjs = await import("./vendor/pdfjs/pdf.mjs");
      if (disposed) return;
      Layer = pdfjs.TextLayer;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "./vendor/pdfjs/pdf.worker.mjs",
        import.meta.url,
      ).href;
      const resources = new URL("./vendor/pdfjs/", import.meta.url).href;
      loading = pdfjs.getDocument({
        data: bytes.slice(),
        cMapUrl: resources + "cmaps/",
        cMapPacked: true,
        standardFontDataUrl: resources + "standard_fonts/",
        iccUrl: resources + "iccs/",
        wasmUrl: resources + "wasm/",
        useWasm: false,
        disableWorkerRendering: true,
      });
      document = await loading.promise;
      if (disposed) return;
      controls();
      redraw();
    } catch (e) {
      if (!disposed) {
        const password = (e as Error).name === "PasswordException";
        message(
          password
            ? "Ce PDF est protégé par un mot de passe. Ouvre-le dans le navigateur."
            : "Lecture du PDF impossible. Ouvrir dans le navigateur et Télécharger restent disponibles.",
          true,
        );
      }
    }
  })();
  return () => {
    disposed = true;
    sequence++;
    observer.disconnect();
    root.removeEventListener("click", clicked);
    rendering?.cancel();
    textLayer?.cancel();
    void loading?.destroy().catch(() => {});
    surface.replaceChildren();
  };
}
