// KI-Qualität: Wie gut arbeitet die lokale KI? Live aus den Tickets und aus den Messungen.
// Für den Support im Alltag nicht nötig, deshalb nicht in der Übersicht, sondern als eigene Seite.

import { api } from "../api.js";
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
      messungen(),
      rueckmeldungen()));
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

// Daumen aus dem Alltag (N): gezählt vom Backend, je Funktion hoch und runter
function rueckmeldungen() {
  if (zustand.kiStatus?.funktionen?.daumen === false) return null;
  const liste = h("ul", { class: "messliste" }, h("li", { class: "gedimmt" }, "Wird geladen …"));
  const karte = h("section", { class: "karte bereich-rueckmeldung", "aria-labelledby": "t-rueckmeldung" },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-rueckmeldung" }, "Rückmeldungen aus dem Alltag"),
      h("span", { class: "hinweis" }, "Daumen an KI-Vorschlägen")),
    liste,
    h("p", { class: "klein gedimmt" }, "Gespeichert werden nur Funktion, Daumen, Modus und Ticketnummer. Kein Text, kein Name."));
  api.rueckmeldungen().then((r) => {
    if (!r.aktiv) {
      karte.remove();
      return;
    }
    liste.replaceChildren(...r.funktionen.map((f) => h("li", {},
      h("span", { class: "mess-name" }, f.name),
      h("span", { class: "messer messer-gruen", role: "img", "aria-label": `${f.hoch} von ${f.gesamt} hilfreich` },
        stil(h("span", { class: "messer-wert" }), { width: `${f.gesamt ? Math.round((f.hoch / f.gesamt) * 100) : 0}%` })),
      h("span", { class: "mess-wert" }, f.gesamt ? `${f.hoch} hoch, ${f.runter} runter` : "noch keine"))));
  }).catch(() => liste.replaceChildren(h("li", { class: "gedimmt" }, "Rückmeldungen nicht verfügbar")));
  return karte;
}
