// Board: Karten mit der Maus in eine andere Spalte ziehen, um den Status zu ändern.
//
// Ablauf: Maus drücken und ein paar Pixel bewegen, dann hebt sich ein Abbild der Karte ab und
// folgt dem Zeiger (leicht gekippt in Zugrichtung). Erlaubte Spalten bleiben hell, die unter
// dem Zeiger leuchtet auf. Beim Loslassen wird der Status gespeichert und das Board neu
// gezeichnet; die Karte gleitet vom Ablagepunkt an ihren Platz (bewegung.js) und setzt sich.
// Ein einfacher Klick ohne Bewegung öffnet das Ticket wie bisher.
//
// Regeln: In Bearbeitung, Warten auf Kunde und Geparkt sind Ziele. "Neu" setzt niemand zurück,
// "Antwort erhalten" setzt die Antwort des Kunden. "Geschlossen" braucht einen Lösungsweg:
// dort öffnet sich das Ticket gleich mit dem Abschlussfeld.
// Nur Maus und Stift: auf Touch bleibt Wischen Scrollen, der Status geht dort über das Ticket.

import { STATUS } from "../config.js";
import { api } from "../api.js";
import { istImSpamfilter, ticketNr } from "../hilfen.js";
import { meldung, neuZeichnen, ticketErsetzen, zustand } from "../zustand.js";

const ZIELE = new Set(["in_bearbeitung", "warten_auf_kunde", "geparkt"]);
const SCHWELLE = 6; // Pixel Bewegung, ab denen aus einem Klick ein Ziehen wird
const wenigBewegung = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

let zug = null;
export const ziehtGerade = () => zug?.aktiv === true;

const statusVon = (spalte) => [...spalte.classList].find((k) => k.startsWith("board-status-"))?.slice(13);
const erlaubt = (status, t) => status !== t.status && (ZIELE.has(status) || status === "geschlossen");

export function ziehenStarten(ev) {
  if (ev.button !== 0 || !ev.isPrimary || ev.pointerType === "touch" || zug) return;
  const karte = ev.target.closest?.(".board-karte");
  const t = karte && zustand.tickets.find((x) => `b${x.id}` === karte.dataset.key);
  if (!t || istImSpamfilter(t)) return;
  zug = { karte, t, board: karte.closest(".board"), x0: ev.clientX, y0: ev.clientY, aktiv: false, kipp: 0, letzteX: ev.clientX };
  document.addEventListener("pointermove", bewegen);
  document.addEventListener("pointerup", loslassen);
  document.addEventListener("pointercancel", abbrechen);
  document.addEventListener("keydown", escape);
}

function beginnen() {
  const { karte, board, t } = zug;
  const r = karte.getBoundingClientRect();
  const abbild = karte.cloneNode(true);
  abbild.removeAttribute("data-key");
  abbild.removeAttribute("href");
  abbild.classList.add("zieh-abbild");
  abbild.setAttribute("aria-hidden", "true");
  abbild.style.width = `${r.width}px`;
  abbild.style.height = `${r.height}px`;
  abbild.style.left = `${r.left}px`;
  abbild.style.top = `${r.top}px`;
  document.body.append(abbild);
  Object.assign(zug, { aktiv: true, abbild, r, dx: zug.x0 - r.left, dy: zug.y0 - r.top });

  karte.classList.add("zieht-weg");
  document.body.classList.add("zieht");
  board.classList.add("ist-ziehen");
  for (const spalte of board.querySelectorAll(".board-spalte")) {
    const s = statusVon(spalte);
    spalte.classList.toggle("ist-heimat", s === t.status);
    spalte.classList.toggle("ist-gesperrt", s !== t.status && !erlaubt(s, t));
  }
}

function bewegen(ev) {
  if (!zug.aktiv) {
    if (Math.hypot(ev.clientX - zug.x0, ev.clientY - zug.y0) < SCHWELLE) return;
    beginnen();
  }
  // Kippen in Zugrichtung, sanft geglättet und begrenzt
  const vx = ev.clientX - zug.letzteX;
  zug.letzteX = ev.clientX;
  zug.kipp = wenigBewegung?.matches ? 0 : Math.max(-6, Math.min(6, zug.kipp * 0.8 + vx * 0.35));
  zug.abbild.style.transform =
    `translate(${ev.clientX - zug.dx - zug.r.left}px, ${ev.clientY - zug.dy - zug.r.top}px) rotate(${zug.kipp.toFixed(2)}deg)`;

  const spalte = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".board-spalte");
  const ziel = spalte && zug.board.contains(spalte) && erlaubt(statusVon(spalte), zug.t) ? spalte : null;
  if (ziel !== zug.ziel) {
    zug.ziel?.classList.remove("ist-drueber");
    ziel?.classList.add("ist-drueber");
    zug.ziel = ziel;
  }
}

function aufraeumen() {
  document.removeEventListener("pointermove", bewegen);
  document.removeEventListener("pointerup", loslassen);
  document.removeEventListener("pointercancel", abbrechen);
  document.removeEventListener("keydown", escape);
  document.body.classList.remove("zieht");
  zug?.board.classList.remove("ist-ziehen");
  for (const s of zug?.board.querySelectorAll(".board-spalte") ?? []) s.classList.remove("ist-heimat", "ist-gesperrt", "ist-drueber");
  const fertig = zug;
  zug = null;
  return fertig;
}

// Abbruch (Escape, losgelassen außerhalb eines Ziels): das Abbild gleitet zurück an den alten Platz
function zurueck(z) {
  const { abbild, karte } = z;
  const r = karte.getBoundingClientRect();
  const animation = abbild.animate(
    [{ transform: abbild.style.transform }, { transform: `translate(${r.left - z.r.left}px, ${r.top - z.r.top}px)` }],
    { duration: wenigBewegung?.matches ? 0 : 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" });
  const fertig = () => {
    abbild.remove();
    karte.classList.remove("zieht-weg");
  };
  animation.finished.catch(() => {}).finally(fertig);
  setTimeout(fertig, 400); // falls der Tab im Hintergrund ist und die Animation nie fertig wird
}

function abbrechen() {
  const z = aufraeumen();
  if (z?.aktiv) zurueck(z);
}

function escape(ev) {
  if (ev.key !== "Escape" || !zug) return;
  ev.preventDefault();
  abbrechen();
}

function loslassen() {
  const z = aufraeumen();
  if (!z?.aktiv) return; // nur geklickt: der Link öffnet das Ticket
  // Der Klick nach dem Loslassen darf das Ticket nicht öffnen
  const schlucken = (e) => { e.preventDefault(); e.stopPropagation(); };
  window.addEventListener("click", schlucken, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", schlucken, { capture: true }), 0);

  const status = z.ziel && statusVon(z.ziel);
  if (!status) {
    zurueck(z);
    return;
  }
  if (status === "geschlossen") {
    zurueck(z);
    location.hash = `#/ticket/${z.t.id}?abschliessen=1`;
    return;
  }
  ablegen(z, status);
}

async function ablegen(z, status) {
  const { t, abbild } = z;
  const vorher = { status: t.status, zugewiesen_an: t.zugewiesen_an ?? null };
  const aenderung = { status };
  // Wer ein freies Ticket in Bearbeitung zieht, übernimmt es (wie der Knopf "Übernehmen")
  if (status === "in_bearbeitung" && !t.zugewiesen_an && zustand.mitarbeiter) aenderung.zugewiesen_an = zustand.mitarbeiter;
  abbild.classList.add("speichert");
  try {
    ticketErsetzen(await api.ticketAendern(t.id, aenderung));
  } catch (e) {
    zurueck(z);
    meldung(e.message, "fehler");
    return;
  }
  landen(z, () => neuZeichnen());
  const zurueckDaten = { status: vorher.status };
  if (aenderung.zugewiesen_an) zurueckDaten.zugewiesen_an = vorher.zugewiesen_an;
  meldung(`${ticketNr(t.id)} ist jetzt „${STATUS[status]}“${aenderung.zugewiesen_an ? " und dir zugewiesen" : ""}`, "erfolg", {
    text: "Rückgängig",
    klick: async () => {
      try {
        ticketErsetzen(await api.ticketAendern(t.id, zurueckDaten));
        neuZeichnen();
        meldung(`${ticketNr(t.id)} wieder „${STATUS[vorher.status]}“`);
      } catch (e) {
        meldung(e.message, "fehler");
      }
    },
  });
}

// Die alte Karte an den Ablagepunkt setzen und dann neu zeichnen: bewegung.js misst sie dort
// und lässt die neue Karte von genau da an ihren Platz gleiten. Danach setzt sie sich
// (Größe und Neigung des Abbilds laufen zurück).
async function landen(z, zeichnen) {
  const { abbild, karte, kipp } = z;
  const a = abbild.getBoundingClientRect();
  const alt = karte.getBoundingClientRect();
  karte.classList.remove("zieht-weg");
  karte.style.transition = "none"; // sonst misst bewegung.js die Karte noch auf dem Weg
  karte.style.transform = `translate(${a.left - alt.left + (a.width - alt.width) / 2}px, ${a.top - alt.top + (a.height - alt.height) / 2}px)`;
  abbild.remove();
  await zeichnen();
  const neu = document.querySelector(`[data-key="b${z.t.id}"]`);
  if (!neu || wenigBewegung?.matches) return;
  neu.animate([{ scale: "1.03", rotate: `${kipp}deg` }, { scale: "1", rotate: "0deg" }],
    { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
  neu.classList.add("gelandet");
  neu.addEventListener("animationend", () => neu.classList.remove("gelandet"), { once: true });
}
