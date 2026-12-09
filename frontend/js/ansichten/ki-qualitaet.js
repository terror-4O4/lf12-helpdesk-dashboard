// KI-Qualität: Wie gut arbeitet die lokale KI? Live aus den Tickets und aus den Messungen.
// Für den Support im Alltag nicht nötig, deshalb nicht in der Übersicht, sondern als eigene Seite.

import { MESSUNGEN } from "../config.js";
import { fuege, h, istImSpamfilter, istOffen, kiMarke, stil } from "../hilfen.js";
import { zustand } from "../zustand.js";
import { hinweisUnbewertet, kiImBetrieb } from "./uebersicht.js";

export function zeigeKiQualitaet(ziel) {
  const alle = zustand.tickets;
  const unbewertet = alle.filter((t) => istOffen(t) && !istImSpamfilter(t) && !t.ki?.prioritaet && !t.ki_bewertung_laeuft);
  fuege(ziel,
    h("div", { class: "hinweisleiste" },
      kiMarke("Alles läuft lokal."),
      h("span", {}, "Kein Ticket verlässt das Netz. Die KI macht Vorschläge, entscheiden tut der Support.")),
    unbewertet.length ? h("div", { class: "lage-mitte ki-seite-bewerten" }, hinweisUnbewertet(unbewertet)) : null,
    h("div", { class: "raster-ki" },
      kiImBetrieb(alle),
      messungen()));
  return "KI-Qualität";
}

// Messergebnisse als Liste: Name, Balken, Ergebnis (je Zeile ein eigener Anteil)
function messungen() {
  return h("section", { class: "karte bereich-messung", "aria-labelledby": "t-messung" },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-messung" }, "Gemessen in den Tests"),
      h("span", { class: "hinweis" }, MESSUNGEN.stand)),
    h("ul", { class: "messliste" }, MESSUNGEN.werte.map((m) => h("li", {},
      h("span", { class: "mess-name" }, m.name),
      h("span", { class: "messer messer-gruen", role: "img", "aria-label": `${m.richtig} von ${m.von}` },
        stil(h("span", { class: "messer-wert" }), { width: `${Math.round((m.richtig / m.von) * 100)}%` })),
      h("span", { class: "mess-wert" }, `${m.richtig}/${m.von}`)))),
    h("p", { class: "klein gedimmt" }, "Messskripte unter scripts/, Ergebnisse im Testprotokoll. Gleiche Prompts wie im Dashboard."));
}
