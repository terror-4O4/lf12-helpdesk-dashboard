// Scrollbare Listen zeigen, wo es weitergeht: Sobald gescrollt ist, wirft der Tabellenkopf
// einen Schatten (Klasse ist-gescrollt). Solange unten noch etwas kommt, blendet die Liste
// dort weich aus (Klasse hat-mehr). Das Aussehen steht in style.css.

const LISTEN = ".tabelle-huelle, .liste-kurz, .board-karten";

function pruefe(el) {
  const kannScrollen = el.scrollHeight > el.clientHeight + 1;
  el.classList.toggle("ist-gescrollt", kannScrollen && el.scrollTop > 0);
  el.classList.toggle("hat-mehr", kannScrollen && el.scrollTop + el.clientHeight < el.scrollHeight - 1);
}

export function aktualisiereScrollKanten(wurzel) {
  for (const el of wurzel.querySelectorAll(LISTEN)) pruefe(el);
}

export function initScrollKanten(wurzel) {
  // scroll steigt nicht auf, wird aber in der Capture-Phase am Inhaltsbereich gesehen
  wurzel.addEventListener("scroll", (e) => {
    if (e.target.matches?.(LISTEN)) pruefe(e.target);
  }, { capture: true, passive: true });
  let geplant = false;
  window.addEventListener("resize", () => {
    if (geplant) return;
    geplant = true;
    requestAnimationFrame(() => { geplant = false; aktualisiereScrollKanten(wurzel); });
  }, { passive: true });
}
