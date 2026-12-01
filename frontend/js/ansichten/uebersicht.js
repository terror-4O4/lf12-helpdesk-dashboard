// Übersicht: Kennzahlen, Handlungsbedarf, eigene Tickets, persönliche To-dos.
// Ziel laut Antrag: alles Wichtige auf einen Blick, ohne Scrollen.

import { api } from "../api.js";
import { PRIORITAET, STATUS } from "../config.js";
import {
  alter, fuege, h, hatHandlungsbedarf, istOffen, istImSpamfilter, jetzt, kiMarke, leeren, nachDringlichkeit, sla,
  slaAmpel, spamOffen, stapelBalken, stil, ticketNr, ticketPrioBadge,
} from "../hilfen.js";
import {
  anzeigeName, kundeName, lokalLesen, lokalSchreiben, meldung, neuZeichnen, ticketErsetzen, zustand,
} from "../zustand.js";
import { ticketTabelle } from "./tickets.js";

export function zeigeUebersicht(ziel) {
  const alle = zustand.tickets;
  const bezugszeit = jetzt();
  const offen = alle.filter((t) => istOffen(t) && !istImSpamfilter(t));
  const handlungsbedarf = offen
    .filter(hatHandlungsbedarf)
    .sort((a, b) => nachDringlichkeit(a, b, bezugszeit));
  const unbewertet = offen.filter((t) => !t.ki?.prioritaet);

  // Lageleiste: Kennzahlen und Prioritätsverteilung in einem Lagebild
  fuege(ziel,
    h("section", { class: "lage", "aria-label": "Lagebild" },
      kennzahlen(alle, offen, bezugszeit),
      prioVerteilung(offen)),
    h("div", { class: "raster-uebersicht" },
      h("section", { class: "karte karte-haupt bereich-queue", "aria-labelledby": "t-handlung" },
        h("div", { class: "karte-kopf" },
          h("h2", { id: "t-handlung" }, "Handlungsbedarf",
            h("span", { class: "karte-zahl" }, String(handlungsbedarf.length))),
          h("span", { class: "hinweis" }, "Neu und Antwort erhalten, dringendste zuerst")),
        handlungsbedarf.length
          ? ticketTabelle(handlungsbedarf, { kompakt: true, bezugszeit })
          : h("p", { class: "leer" }, "Alles erledigt. Gerade wartet kein Ticket auf eine Reaktion.")),
      kiImBetrieb(alle, unbewertet),
      meineTickets(offen, bezugszeit),
      todos()),
  );
}

// --- Kennzahlen -----------------------------------------------------------
function kennzahlen(alle, offen, bezugszeit) {
  const kachel = (titel, wert, link, art = "") =>
    h("a", { class: `kachel ${art}${wert ? "" : " kachel-null"}`, href: link },
      h("span", { class: "kachel-wert" }, String(wert)),
      h("span", { class: "kachel-titel" }, titel));

  const zaehle = (fn) => offen.filter(fn).length;
  const slaRot = zaehle((t) => sla(t, bezugszeit).zustand === "rot");
  const sehrHoch = zaehle((t) => t.prioritaet === "sehr_hoch");
  const spam = alle.filter(spamOffen).length;

  return h("div", { class: "kacheln" },
    kachel("Neu", zaehle((t) => t.status === "neu"), "#/tickets?status=neu"),
    kachel("Antwort erhalten", zaehle((t) => t.status === "antwort_erhalten"), "#/tickets?status=antwort_erhalten"),
    kachel("In Bearbeitung", zaehle((t) => t.status === "in_bearbeitung"), "#/tickets?status=in_bearbeitung"),
    kachel(PRIORITAET.sehr_hoch, sehrHoch, "#/tickets?prioritaet=sehr_hoch", sehrHoch ? "kachel-warn" : ""),
    kachel("SLA überschritten", slaRot, "#/tickets?sla=rot", slaRot ? "kachel-rot" : ""),
    kachel("Spam / Werbung", spam, "#/spam"),
  );
}

// --- Offene Tickets nach Priorität ------------------------------------------
function prioVerteilung(offen) {
  const teile = [
    ["sehr_hoch", PRIORITAET.sehr_hoch], ["hoch", PRIORITAET.hoch], ["mittel", PRIORITAET.mittel],
    ["niedrig", PRIORITAET.niedrig], [null, "Noch nicht bewertet"],
  ].map(([prio, titel]) => ({
    wert: offen.filter((t) => (t.prioritaet || null) === prio).length,
    klasse: `stapel-${prio || "leer"}`, titel, prio,
  }));
  return h("div", { class: "verteilung" },
    h("span", { class: "verteilung-titel" }, `${offen.length} offene Tickets nach Priorität`),
    stapelBalken(teile, teile.map((t) => `${t.titel} ${t.wert}`).join(", ")),
    h("span", { class: "legende" }, teile.filter((t) => t.wert).map((t) =>
      h("a", { class: "legende-eintrag", href: `#/tickets?prioritaet=${t.prio || "_ohne"}` },
        h("span", { class: `legende-punkt ${t.klasse}` }), `${t.titel} ${t.wert}`))));
}

// --- KI im Betrieb ---------------------------------------------------------
// Live aus den Tickets: Wie oft übernimmt der Support die KI-Vorschläge?
function kiImBetrieb(alle, unbewertet = []) {
  const bewertet = alle.filter((t) => t.ki?.prioritaet);
  const ohneSpam = bewertet.filter((t) => !t.ki.spam);
  const korrigiert = ohneSpam.filter((t) => t.prioritaet_quelle === "manuell" && t.prioritaet !== t.ki.prioritaet);
  const spamErkannt = bewertet.filter((t) => t.ki.spam === true);
  const spamBestaetigt = spamErkannt.filter((t) => t.spam_entscheidung === "spam").length;
  const fehlalarme = spamErkannt.filter((t) => t.spam_entscheidung === "kein_spam").length;
  const mitFall = alle.filter((t) => t.ki?.aehnliche_tickets?.length).length;
  const quote = ohneSpam.length ? (ohneSpam.length - korrigiert.length) / ohneSpam.length : 0;

  const messer = (anteil, art = "") => h("span", { class: `messer ${art}` },
    stil(h("span", { class: "messer-wert" }), { width: `${Math.round(anteil * 100)}%` }));
  const zeile = (titel, wert, extra = null) => h("div", { class: "ki-zeile" },
    h("span", { class: "ki-zeile-titel" }, titel), h("span", { class: "ki-zeile-wert" }, wert), extra);

  // "Tickets bewertet" zählt beim Bewerten live mit
  const bewertetZeile = zeile("Tickets bewertet", `${bewertet.length} von ${alle.length}`,
    messer(bewertet.length / (alle.length || 1)));
  const mitzaehlen = (neu) => {
    const anzahl = bewertet.length + neu;
    bewertetZeile.querySelector(".ki-zeile-wert").textContent = `${anzahl} von ${alle.length}`;
    bewertetZeile.querySelector(".messer-wert").style.width = `${Math.round((anzahl / (alle.length || 1)) * 100)}%`;
  };

  return h("section", { class: "karte karte-ki bereich-ki", "aria-labelledby": "t-ki-betrieb" },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-ki-betrieb" }, kiMarke("KI im Betrieb")),
      h("span", { class: "hinweis" }, "live aus den Tickets")),
    unbewertet.length ? hinweisUnbewertet(unbewertet, mitzaehlen) : null,
    bewertetZeile,
    zeile("Priorität übernommen", ohneSpam.length ? `${Math.round(quote * 100)} %` : "–",
      messer(quote, "messer-gruen")),
    h("p", { class: "klein gedimmt ki-fussnote" },
      korrigiert.length
        ? [`Vom Support geändert: `, korrigiert.map((t, i) => [i ? ", " : "", h("a", { href: `#/ticket/${t.id}` }, ticketNr(t.id))])]
        : "Bisher hat der Support keine KI-Priorität geändert."),
    h("div", { class: "ki-zahlen" },
      h("a", { href: "#/spam" }, h("strong", {}, String(spamErkannt.length)), h("span", {}, "Spam erkannt")),
      h("span", {}, h("strong", {}, String(spamBestaetigt)), h("span", {}, "bestätigt")),
      h("span", {}, h("strong", { class: fehlalarme ? "text-rot" : "" }, String(fehlalarme)), h("span", {}, "Fehlalarme")),
      h("span", {}, h("strong", {}, String(mitFall)), h("span", {}, "mit ähnlichem Fall"))));
}

// --- Noch nicht bewertete Tickets -----------------------------------------
function hinweisUnbewertet(liste, mitzaehlen = () => {}) {
  const text = h("span", { class: "ki-bewerten-text" },
    `${liste.length} noch nicht bewertet`);
  const knopf = h("button", { class: "knopf knopf-ki" }, "✦ Jetzt bewerten");

  const balken = stil(h("span", { class: "fortschritt-wert" }), { width: "0%" });
  const fortschritt = h("span", { class: "fortschritt", hidden: true }, balken);
  const leiste = h("div", { class: "ki-bewerten", role: "status" }, text, knopf, fortschritt);

  knopf.addEventListener("click", async () => {
    knopf.disabled = true;
    fortschritt.hidden = false;
    leiste.classList.add("laeuft");
    let fertig = 0;
    let fehler = 0;
    for (const t of liste) {
      knopf.textContent = `Bewerte ${fertig + 1} von ${liste.length} …`;
      text.textContent = `#${t.id} ${t.titel}`;
      try {
        await api.analysieren(t.id);
        ticketErsetzen(await api.ticket(t.id));
      } catch (e) {
        fehler += 1;
        if (fehler === 1) meldung(`#${t.id}: ${e.message}`, "fehler");
      }
      fertig += 1;
      mitzaehlen(fertig - fehler);
      balken.style.width = `${Math.round((fertig / liste.length) * 100)}%`;
    }
    meldung(`${fertig - fehler} von ${liste.length} Tickets bewertet.`, fehler ? "fehler" : "erfolg");
    neuZeichnen();
  });

  return leiste;
}

// --- Meine Tickets --------------------------------------------------------
function meineTickets(offen, bezugszeit) {
  const ich = zustand.mitarbeiter;
  const karte = h("section", { class: "karte bereich-meine", "aria-labelledby": "t-meine" },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-meine" }, ich ? `Meine Tickets (${anzeigeName(ich)})` : "Meine Tickets")));

  if (!ich) {
    karte.append(h("p", { class: "leer" }, "Oben rechts auswählen, wer du bist. Dann stehen hier deine Tickets."));
    return karte;
  }

  const meine = offen.filter((t) => t.zugewiesen_an === ich)
    .sort((a, b) => nachDringlichkeit(a, b, bezugszeit));
  if (!meine.length) {
    karte.append(h("p", { class: "leer" }, "Dir ist gerade nichts zugewiesen."));
    return karte;
  }

  karte.append(h("ul", { class: "liste-kurz" },
    meine.map((t) => h("li", {},
      h("a", { href: `#/ticket/${t.id}`, class: "zeile-link" },
        slaAmpel(t, false, bezugszeit),
        h("span", { class: "nr" }, ticketNr(t.id)),
        h("span", { class: "titel-kurz" }, t.titel),
        ticketPrioBadge(t)),
      h("span", { class: "unterzeile" }, `${kundeName(t.kunde)}, ${STATUS[t.status]}, ${alter(t.erstellt_am, bezugszeit)}`)))));
  return karte;
}

// --- Persönliche To-dos ---------------------------------------------------
// Bis es ein Format im Backend gibt, nur im Browser gespeichert (pro Mitarbeiter).
function todos() {
  const schluessel = `todos.${zustand.mitarbeiter || "allgemein"}`;
  let eintraege = lokalLesen(schluessel, []);

  const liste = h("ul", { class: "todos" });
  const eingabe = h("input", {
    type: "text", placeholder: "Neues To-do, z. B. Rückruf Logistik 14 Uhr", maxlength: 200,
    "aria-label": "Neues To-do",
  });

  const speichern = () => lokalSchreiben(schluessel, eintraege);

  const zeichneListe = () => {
    leeren(liste);
    eintraege.forEach((e, i) => {
      const haken = h("input", { type: "checkbox", checked: e.erledigt, "aria-label": "Erledigt" });
      haken.addEventListener("change", () => {
        e.erledigt = haken.checked;
        speichern();
        zeichneListe();
      });
      liste.append(h("li", { class: e.erledigt ? "erledigt" : "" },
        h("label", {}, haken, h("span", {}, e.text)),
        h("button", {
          class: "knopf-klein", "aria-label": "To-do löschen",
          onclick: () => { eintraege.splice(i, 1); speichern(); zeichneListe(); },
        }, "×")));
    });
  };

  const formular = h("form", { class: "todo-neu" }, eingabe, h("button", { class: "knopf", type: "submit" }, "Hinzufügen"));
  formular.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = eingabe.value.trim();
    if (!text) return;
    eintraege = [...eintraege, { text, erledigt: false }];
    speichern();
    eingabe.value = "";
    zeichneListe();
  });

  zeichneListe();
  return h("section", { class: "karte bereich-todos", "aria-labelledby": "t-todos" },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-todos" }, "Meine To-dos"),
      h("span", { class: "hinweis", title: "Wird nicht ans Backend geschickt" }, "nur in diesem Browser")),
    liste, formular);
}
