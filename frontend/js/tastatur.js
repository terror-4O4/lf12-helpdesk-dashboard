// Tastatur: mit j und k durch die Einträge der aktuellen Ansicht blättern, Enter öffnet.
//
// j/k setzen den Fokus auf den ersten Link des nächsten oder vorigen Eintrags (Zeilen im
// Handlungsbedarf und in der Ticketliste, Listen rechts, Spamkarten). Damit zeigt die Zeile
// über :focus-within dieselbe Akzentkante, denselben Pfeil und denselben Übernehmen-Knopf
// wie beim Überfahren mit der Maus, und Enter öffnet den Link ganz normal.
// Beim Tippen in Feldern, mit gedrückter Strg-, Alt- oder Cmd-Taste und bei offenem Dialog
// passiert nichts.

const EINTRAEGE = "[data-key]:not(.geht)";
const ZIEL = "a[href], button:not(:disabled)";

const tippt = (el) => el?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true']");

function ziele(wurzel) {
  return [...wurzel.querySelectorAll(EINTRAEGE)]
    .filter((e) => e.getClientRects().length) // nur sichtbare (z. B. nicht im zugeklappten Board)
    .map((e) => e.querySelector(ZIEL))
    .filter(Boolean);
}

function springe(wurzel, schritt) {
  const liste = ziele(wurzel);
  if (!liste.length) return false;
  const jetzt = document.activeElement?.closest(EINTRAEGE);
  const i = jetzt ? liste.findIndex((z) => jetzt.contains(z)) : -1;
  const n = i < 0 ? (schritt > 0 ? 0 : liste.length - 1) : Math.min(liste.length - 1, Math.max(0, i + schritt));
  const ziel = liste[n];
  ziel.focus({ preventScroll: true });
  ziel.closest(EINTRAEGE).scrollIntoView({ block: "nearest" });
  return true;
}

export function initTastatur(wurzel) {
  document.addEventListener("keydown", (ev) => {
    if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key !== "j" && ev.key !== "k") return;
    if (tippt(ev.target) || document.querySelector("dialog[open]")) return;
    if (springe(wurzel, ev.key === "j" ? 1 : -1)) ev.preventDefault();
  });
}

// Fokus über ein Neuzeichnen retten: welcher Eintrag hatte ihn (app.js ruft das vor und nach dem Zeichnen)
export function merkeFokus(wurzel) {
  const el = document.activeElement;
  if (!el || el === wurzel || !wurzel.contains(el)) return null;
  return el.closest(EINTRAEGE)?.dataset.key ?? null;
}

export function fokusZurueck(wurzel, key) {
  if (!key || (document.activeElement && document.activeElement !== document.body && document.activeElement !== wurzel)) return;
  const eintrag = [...wurzel.querySelectorAll(EINTRAEGE)].find((e) => e.dataset.key === key);
  eintrag?.querySelector(ZIEL)?.focus({ preventScroll: true });
}
