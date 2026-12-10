// Gemeinsamer Zustand aller Ansichten: geladene Daten, gewählter Mitarbeiter,
// Meldungen (Toasts). Die Ansichten lesen von hier und rufen neuZeichnen()
// auf, wenn sich etwas geändert hat.

import { api } from "./api.js";
import { MITARBEITER } from "./config.js";
import { h } from "./hilfen.js";

export const zustand = {
  tickets: [],
  kunden: [],
  kiStatus: null,
  mitarbeiter: mitarbeiterAusAdresse() ?? bekannt(lokalLesen("mitarbeiter", "")),
  flug: null, // Ticket, das gerade von einer Liste in eine andere fliegt (bewegung.js)
};

// Für die Demo: /?jetzt=…&mitarbeiter=marlon wählt gleich einen Mitarbeiter aus.
// Nur Kürzel aus MITARBEITER, alles andere wird ignoriert.
export function mitarbeiterAusAdresse() {
  try {
    return bekannt(new URLSearchParams(location.search).get("mitarbeiter")) || null;
  } catch {
    return null;
  }
}

// Alte Auswahl aus dem Browser (z. B. "tim") gilt nicht mehr
function bekannt(kuerzel) {
  return MITARBEITER.includes(kuerzel) ? kuerzel : "";
}

let ticketVersion = 0;

// --- Neue Tickets erkennen ----------------------------------------------------
// Beim ersten Laden merkt sich das Dashboard alle Nummern. Taucht danach eine
// unbekannte Nummer auf (z. B. über die API oder einen zweiten Browser), wird
// der Melder aufgerufen (Randleuchten, Ton). Selbst angelegte Tickets zählen nicht.
let bekannteIds = null;
let neuMelder = () => {};
// Nummer -> Zeitpunkt, damit Board und Liste die Karte einfliegen lassen
export const zuletztNeu = new Map();
export const NEU_ANIMATION_MS = 8000;

export function setzeNeuMelder(fn) {
  neuMelder = fn;
}

export function istFrischNeu(id, zeitpunkt = Date.now()) {
  const seit = zuletztNeu.get(id);
  return seit !== undefined && zeitpunkt - seit < NEU_ANIMATION_MS;
}

function neueErkennen(tickets) {
  const neu = bekannteIds ? tickets.filter((t) => !bekannteIds.has(t.id)) : [];
  bekannteIds ??= new Set();
  for (const t of tickets) bekannteIds.add(t.id);
  if (!neu.length) return;
  const zeitpunkt = Date.now();
  for (const t of neu) zuletztNeu.set(t.id, zeitpunkt);
  neuMelder(neu);
}

export async function ladeDaten() {
  const versionBeimStart = ticketVersion;
  const [tickets, kunden] = await Promise.all([api.tickets(), api.kunden()]);
  // Ein jüngeres Ergebnis aus einer eigenen Ticketänderung hat Vorrang.
  if (versionBeimStart === ticketVersion) zustand.tickets = tickets;
  zustand.kunden = kunden;
  neueErkennen(tickets);
}

// Ersetzt ein Ticket in der Liste, ohne alles neu zu laden
export function ticketErsetzen(neu) {
  ticketVersion += 1;
  bekannteIds?.add(neu.id);
  const i = zustand.tickets.findIndex((t) => t.id === neu.id);
  if (i >= 0) zustand.tickets[i] = neu;
  else zustand.tickets.push(neu);
}

export function kundeName(kuerzel) {
  if (!kuerzel) return "Unbekannter Absender";
  return zustand.kunden.find((k) => k.kunde === kuerzel)?.name || kuerzel;
}

// Feste Liste aus config.js (Team des Projekts)
export function mitarbeiterListe() {
  return [...MITARBEITER];
}

export function mitarbeiterSetzen(kuerzel) {
  zustand.mitarbeiter = kuerzel;
  lokalSchreiben("mitarbeiter", kuerzel);
}

export const anzeigeName = (kuerzel) =>
  kuerzel ? kuerzel.charAt(0).toUpperCase() + kuerzel.slice(1) : "niemand";

// --- Neu zeichnen ---------------------------------------------------------
let zeichner = () => {};
export function setzeZeichner(fn) {
  zeichner = fn;
}
export function neuZeichnen() {
  return zeichner();
}

// --- Browser-Speicher -----------------------------------------------------
// Nur für Bequemlichkeit (Mitarbeiter, To-dos). Kann leer oder gesperrt sein,
// daher immer mit try/catch.
export function lokalLesen(schluessel, standard) {
  try {
    const wert = localStorage.getItem(`lf12.${schluessel}`);
    return wert === null ? standard : JSON.parse(wert);
  } catch {
    return standard;
  }
}

export function lokalSchreiben(schluessel, wert) {
  try {
    localStorage.setItem(`lf12.${schluessel}`, JSON.stringify(wert));
  } catch {
    // Speicher nicht verfügbar: dann eben nur bis zum Neuladen
  }
}

// --- Meldungen ------------------------------------------------------------
export function meldung(text, art = "info", aktion = null) {
  const bereich = document.getElementById("meldungen");
  const el = h(
    "div",
    { class: `meldung meldung-${art}`, role: art === "fehler" ? "alert" : "status" },
    // "erledigt" (Ticket geschlossen): ein Haken, der sich zeichnet, statt des grünen Punkts
    art === "erledigt" ? h("span", { class: "haken", "aria-hidden": "true" }) : null,
    h("span", {}, text),
    // aktion: { href, text } als Link oder { text, klick } als Knopf (z. B. "Rückgängig")
    aktion?.klick
      ? h("button", { type: "button", class: "meldung-link meldung-knopf", onclick: () => { el.remove(); aktion.klick(); } }, aktion.text)
      : aktion ? h("a", { href: aktion.href, class: "meldung-link" }, aktion.text) : null,
    h("button", { class: "meldung-zu", "aria-label": "Schließen", onclick: () => el.remove() }, "×"),
  );
  bereich.append(el);
  setTimeout(() => el.remove(), art === "fehler" ? 9000 : aktion?.klick ? 8000 : 5000);
}
