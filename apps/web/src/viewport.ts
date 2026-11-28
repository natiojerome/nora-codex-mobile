// Keep the fixed shell inside the visible viewport when a mobile keyboard opens.
export function initViewport() {
  const viewport = window.visualViewport;
  const update = () => {
    const height =
      viewport && viewport.scale === 1 ? viewport.height : window.innerHeight;
    document.documentElement.style.setProperty(
      "--app-height",
      Math.round(height) + "px",
    );
  };
  viewport?.addEventListener("resize", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  update();
}
