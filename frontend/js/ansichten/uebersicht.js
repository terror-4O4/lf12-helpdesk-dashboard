// Übersicht in einer festen Lesereihenfolge:
// 1. Was brennt? (Lage: eine Leitzahl und ein Satz)
// 2. Was mache ich als Nächstes? (Handlungsbedarf, groß)
// 3. Wie hilft die KI? (schnell lösbare Tickets mit bekannter Lösung, Frage an die KI in der Kopfzeile)
// Statistik zur KI steht auf der eigenen Seite "KI-Qualität".

import { api } from "../api.js";
import { PRIORITAET, STATUS } from "../config.js";
import {
  alter, fuege, h, hatHandlungsbedarf, istOffen, istImSpamfilter, jetzt, kiMarke, nachDringlichkeit, sla,
  slaAmpel, spamOffen, stapelBalken, stil, ticketNr, ticketPrioBadge, zahlMarke,
} from "../hilfen.js";
import {
  anzeigeName, kundeName, meldung, mitarbeiterListe, neuZeichnen, ticketErsetzen, zustand,
} from "../zustand.js";
import { daumen } from "../daumen.js";
import { ticketTabelle } from "./tickets.js";
import { flugName, mitFlug } from "../bewegung.js";

export function zeigeUebersicht(ziel) {
  const alle = zustand.tickets;
  const bezugszeit = jetzt();
  const offen = alle.filter((t) => istOffen(t) && !istImSpamfilter(t));
  const handlungsbedarf = offen
    .filter(hatHandlungsbedarf)
    .sort((a, b) => nachDringlichkeit(a, b, bezugszeit));
  const unbewertet = offen.filter((t) => !t.ki?.prioritaet && !t.ki_bewertung_laeuft);
  const loesbar = handlungsbedarf.filter((t) => t.ki?.ursachen?.length);

  // Rechte Spalte: leere Karten schrumpfen. Sind beide leer, bekommt der Handlungsbedarf
  // die ganze Breite und die zwei Karten stehen als schmale Leiste darunter.
  const rechts = [schnellLoesbar(loesbar), meineTickets(offen, bezugszeit)];
  const rechtsLeer = rechts.every((karte) => karte.className.includes("ist-leer"));

  fuege(ziel,
    zustand.mitarbeiter ? null : anmeldeLeiste(),
    lage(alle, offen, handlungsbedarf, loesbar, unbewertet, bezugszeit, ziel.classList.contains("auftritt")),
    h("div", { class: `raster-uebersicht${rechtsLeer ? " rechts-kompakt" : ""}` },
      h("section", { class: "karte karte-haupt bereich-queue", "aria-labelledby": "t-handlung" },
        h("div", { class: "karte-kopf" },
          h("h2", { id: "t-handlung" }, "Handlungsbedarf", zahlMarke(handlungsbedarf.length)),
          h("span", { class: "hinweis" }, "Neu und Antwort erhalten, dringendste zuerst")),
        handlungsbedarf.length
          ? ticketTabelle(handlungsbedarf, { kompakt: true, bezugszeit, zeilenAktion: uebernehmenKnopf })
          : h("p", { class: "leer" }, "Alles erledigt. Gerade wartet kein Ticket auf eine Reaktion.")),
      h("div", { class: "bereich-rechts" }, rechts)),
  );
}

// --- 1. Lage: eine Leitzahl, ein Satz, die Prioritäten als dünner Balken --------------
function lage(alle, offen, handlungsbedarf, loesbar, unbewertet, bezugszeit, oeffnen = false) {
  const ueberSla = offen.filter((t) => sla(t, bezugszeit).zustand === "rot").length;
  const zaehle = (status) => offen.filter((t) => t.status === status).length;
  const spam = alle.filter(spamOffen).length;
  const link = (href, text) => h("a", { href, class: "lage-link" }, text);

  const satz = h("p", { class: "lage-satz" },
    link("#/tickets?status=offen", `${offen.length} offene Tickets`), ", davon ",
    link("#/tickets?status=neu", `${zaehle("neu")} neu`), " und ",
    link("#/tickets?status=antwort_erhalten", `${zaehle("antwort_erhalten")} mit Kundenantwort`), ". ",
    loesbar.length
      ? h("span", { class: "lage-ki" }, kiMarke(`Für ${loesbar.length} kennt die KI schon eine Lösung.`), " ")
      : null,
    spam ? [link("#/spam", spam === 1 ? "1 Spamverdacht" : `${spam} Spamverdachte`),
      spam === 1 ? " wartet auf deine Entscheidung." : " warten auf deine Entscheidung."] : null);

  // Fester Name für Screenreader: die sichtbare Zahl zählt beim Öffnen hoch (app.js)
  const leitzahlName = ueberSla
    ? `${ueberSla} ${ueberSla === 1 ? "Ticket" : "Tickets"} über der Reaktionszeit (SLA), Liste öffnen`
    : "Alle Tickets in der Reaktionszeit (SLA), Liste öffnen";
  return h("section", { class: "lage", "aria-label": "Lage" },
    h("a", { class: `lage-leitzahl${ueberSla ? " ist-rot" : ""}`, href: "#/tickets?sla=rot", "aria-label": leitzahlName },
      h("span", { class: "lage-zahl" }, String(ueberSla)),
      h("span", { class: "lage-zahl-text" }, ueberSla ? "über der Reaktionszeit (SLA)" : "Alle Tickets in der Reaktionszeit")),
    h("div", { class: "lage-mitte" },
      satz,
      lageberichtZeile(lageFakten(offen, loesbar, unbewertet, spam, ueberSla, bezugszeit), oeffnen),
      unbewertet.length ? hinweisUnbewertet(unbewertet) : null),
    prioVerteilung(offen));
}

// --- Lagebericht (C): Das Dashboard zählt, die KI formuliert nur (backend/lagebericht.py) ---
// Zwischenspeicher: Gleiche Zahlen zeigen den letzten Text. Neu gefragt wird nur beim Öffnen
// der Übersicht oder per Knopf, nicht beim automatischen Aktualisieren im Hintergrund.
const bericht = { schluessel: null, fakten: null, daten: null, stand: null, laeuft: false, aus: false, fehler: null };

function zaehleNach(liste, name) {
  const anzahl = new Map();
  for (const t of liste) {
    const n = name(t);
    if (n) anzahl.set(n, (anzahl.get(n) || 0) + 1);
  }
  return [...anzahl].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, offen]) => ({ name: n, offen }));
}

// Nur Zahlen gehen an das Backend: keine Tickettexte, keine Mitarbeiternamen
export function lageFakten(offen, loesbar, unbewertet, spam, ueberSla, bezugszeit = jetzt()) {
  const zaehle = (liste, status) => liste.filter((t) => t.status === status).length;
  const ich = zustand.mitarbeiter;
  const meine = ich ? offen.filter((t) => t.zugewiesen_an === ich) : null;
  return {
    offen: offen.length,
    neu: zaehle(offen, "neu"),
    mit_kundenantwort: zaehle(offen, "antwort_erhalten"),
    ueber_sla: ueberSla,
    loesbar: loesbar.length,
    spamverdacht: spam,
    unbewertet: unbewertet.length,
    prioritaet: Object.fromEntries(["sehr_hoch", "hoch", "mittel", "niedrig"]
      .map((p) => [p, offen.filter((t) => t.prioritaet === p).length])),
    kunden: zaehleNach(offen, (t) => t.kunde && kundeName(t.kunde)),
    kategorien: zaehleNach(offen, (t) => t.ki?.kategorie),
    meine: meine && {
      offen: meine.length,
      ueber_sla: meine.filter((t) => sla(t, bezugszeit).zustand === "rot").length,
      mit_kundenantwort: zaehle(meine, "antwort_erhalten"),
    },
  };
}

function lageberichtZeile(fakten, oeffnen) {
  if (bericht.aus) return null;
  const el = h("div", { class: "lagebericht", id: "lagebericht", "aria-live": "polite" });
  const schluessel = JSON.stringify(fakten);
  bericht.fakten = fakten;
  const neuFragen = !bericht.laeuft && bericht.schluessel !== schluessel && (oeffnen || !bericht.daten);
  if (neuFragen) holeBericht(fakten, schluessel, false);
  fuelleBericht(el);
  return el;
}

async function holeBericht(fakten, schluessel, neu) {
  bericht.laeuft = true;
  bericht.fehler = null;
  const vorher = document.getElementById("lagebericht");
  if (vorher) fuelleBericht(vorher);
  try {
    const d = await api.lagebericht({ ...fakten, neu_formulieren: neu });
    if (!d.aktiv) {
      bericht.aus = true;
      document.getElementById("lagebericht")?.remove();
      return;
    }
    Object.assign(bericht, { schluessel, daten: d, stand: jetzt() });
  } catch (fehler) {
    bericht.fehler = fehler.message;
  } finally {
    bericht.laeuft = false;
    const el = document.getElementById("lagebericht");
    if (el) fuelleBericht(el);
  }
}

function fuelleBericht(el) {
  el.replaceChildren();
  const d = bericht.daten;
  if (!d) {
    if (bericht.laeuft) {
      el.append(h("span", { class: "laden-block", "aria-hidden": "true" }),
        h("span", { class: "laden-block laden-kurz", "aria-hidden": "true" }),
        h("span", { class: "nur-sr" }, "Lagebericht wird formuliert"));
    } else if (bericht.fehler) {
      el.append(h("p", { class: "lagebericht-fuss" }, `Lagebericht nicht verfügbar: ${bericht.fehler}`));
    }
    return;
  }
  const ki = d.modus !== "vorlage";
  el.classList.toggle("ist-ki", ki);
  const uhr = bericht.stand?.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  el.append(
    h("p", { class: "lagebericht-text" },
      ki ? h("span", { class: "ki-marke", title: "Von der KI formuliert, gezählt hat das Dashboard" }, "✦ ") : null,
      d.gesamt,
      d.meine ? [" ", h("span", { class: "lagebericht-meine" }, d.meine)] : null),
    h("p", { class: "lagebericht-fuss" },
      uhr ? `Stand ${uhr}` : null,
      d.modus === "mock" ? " · Beispieltext (KI_MOCK)" : null,
      d.hinweis ? ` · ${d.hinweis}` : null,
      " ",
      h("button", {
        type: "button", class: "lagebericht-knopf", disabled: bericht.laeuft,
        onclick: () => bericht.fakten && holeBericht(bericht.fakten, JSON.stringify(bericht.fakten), true),
      }, bericht.laeuft ? "Wird formuliert …" : "Neu formulieren"),
      d.modus === "vorlage" ? null : daumen("lagebericht", { modus: d.modus, schluessel: `${d.gesamt}|${d.meine}` })));
}

// --- 3. Schnell lösbar: Tickets mit bekannter Lösung aus einem früheren Fall ------------
function schnellLoesbar(liste) {
  // Leer: kompakt in einer Kopfzeile und einem Satz, ohne "0" und ohne KI-Fläche
  const leer = !liste.length;
  const karte = h("section", {
    class: `karte karte-ki bereich-loesbar${leer ? " ist-leer" : ""}`, "aria-labelledby": "t-loesbar",
  },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-loesbar" }, kiMarke("Schnell lösbar"), leer ? null : zahlMarke(liste.length)),
      h("span", { class: "hinweis" }, leer ? "Noch keine bekannte Lösung" : "Lösung aus einem gelösten Fall")));
  if (leer) {
    karte.append(h("p", { class: "leer" },
      "Erscheint, sobald die KI zu einem offenen Ticket einen ähnlichen gelösten Fall findet."));
    return karte;
  }
  const kurz = (text, max = 110) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")} …` : text);
  karte.append(h("ul", { class: "liste-kurz liste-loesbar" }, liste.map((t) => {
    const u = t.ki.ursachen[0];
    return h("li", { "data-key": `l${t.id}` },
      h("a", { href: `#/ticket/${t.id}`, class: "zeile-link" },
        h("span", { class: "nr" }, ticketNr(t.id)),
        h("span", { class: "titel-kurz" }, t.titel),
        ticketPrioBadge(t)),
      h("span", { class: "unterzeile" },
        h("strong", {}, u.fremdkunde ? "Anderer Kunde: " : `Wie ${ticketNr(u.tickets[0])}: `), kurz(u.loesungsweg)));
  })));
  return karte;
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
export function kiImBetrieb(alle, unbewertet = []) {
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
export function hinweisUnbewertet(liste, mitzaehlen = () => {}) {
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
        let aktuell = await api.ticket(t.id);
        if (!spamOffen(aktuell)) {
          await api.loesungsvorschlag(t.id);
          aktuell = await api.ticket(t.id);
        }
        ticketErsetzen(aktuell);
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

// --- Wer bist du? ----------------------------------------------------------
// Ohne gewählten Mitarbeiter fehlen "Meine Tickets" und "Übernehmen". Darum fragt die
// Übersicht als Erstes danach. Ein Klick nutzt die Auswahl in der Kopfzeile, damit
// Speichern, To-dos und Meldung genauso laufen wie dort.
function anmeldeLeiste() {
  const waehlen = (kuerzel) => {
    const auswahl = document.getElementById("mitarbeiter");
    if (!auswahl) return;
    auswahl.value = kuerzel;
    auswahl.dispatchEvent(new Event("change", { bubbles: true }));
  };
  return h("section", { class: "anmelde-leiste", "aria-labelledby": "t-anmelden" },
    h("h2", { id: "t-anmelden" }, "Wer bist du?"),
    h("span", { class: "anmelde-text" }, "Dann zeigt die Übersicht deine Tickets und du kannst Tickets übernehmen."),
    h("div", { class: "anmelde-wahl", role: "group", "aria-label": "Mitarbeiter wählen" },
      mitarbeiterListe().map((m) => h("button", { type: "button", class: "chip", onclick: () => waehlen(m) }, anzeigeName(m)))));
}

// --- Meine Tickets --------------------------------------------------------
function meineTickets(offen, bezugszeit) {
  const ich = zustand.mitarbeiter;
  const meine = ich
    ? offen.filter((t) => t.zugewiesen_an === ich).sort((a, b) => nachDringlichkeit(a, b, bezugszeit))
    : [];
  const karte = h("section", { class: `karte bereich-meine${meine.length ? "" : " ist-leer"}`, "aria-labelledby": "t-meine" },
    h("div", { class: "karte-kopf" },
      h("h2", { id: "t-meine" }, ich ? `Meine Tickets (${anzeigeName(ich)})` : "Meine Tickets")));

  if (!ich) {
    karte.append(h("p", { class: "leer" }, "Oben auswählen, wer du bist. Dann stehen hier deine Tickets."));
    return karte;
  }

  if (!meine.length) {
    karte.append(h("p", { class: "leer" }, "Dir ist gerade nichts zugewiesen."));
    return karte;
  }

  karte.append(h("ul", { class: "liste-kurz" },
    meine.map((t) => fliegtHierher(t.id, h("li", { "data-key": `m${t.id}` },
      h("a", { href: `#/ticket/${t.id}`, class: "zeile-link" },
        slaAmpel(t, false, bezugszeit),
        h("span", { class: "nr" }, ticketNr(t.id)),
        h("span", { class: "titel-kurz" }, t.titel),
        ticketPrioBadge(t)),
      h("span", { class: "unterzeile" }, `${kundeName(t.kunde)}, ${STATUS[t.status]}, ${alter(t.erstellt_am, bezugszeit)}`))))));
  return karte;
}

// Ziel eines Flugs: trägt denselben view-transition-name wie die Zeile, aus der es kommt
function fliegtHierher(id, el) {
  if (zustand.flug !== id) return el;
  el.classList.add("fliegt");
  el.style.setProperty("view-transition-name", flugName(id));
  el.style.setProperty("view-transition-class", "flug");
  return el;
}

// --- Übernehmen direkt aus dem Handlungsbedarf -------------------------------------
// Wie "Übernehmen" im Ticket: mir zuweisen, neue Tickets gleich "In Bearbeitung" (stoppt
// die SLA). Die Zeile fliegt dabei sichtbar zu "Meine Tickets" (bewegung.js).
function uebernehmenKnopf(t) {
  const ich = zustand.mitarbeiter;
  if (!ich || t.zugewiesen_an === ich) return null;
  const knopf = h("button", {
    type: "button", class: "knopf zeile-aktion",
    title: "Mir zuweisen, neue Tickets gehen auf In Bearbeitung",
    "aria-label": `Ticket ${ticketNr(t.id)} übernehmen`,
  }, "Übernehmen");
  knopf.addEventListener("click", () => uebernehmen(t, knopf));
  return knopf;
}

async function uebernehmen(t, knopf) {
  knopf.disabled = true;
  const aenderung = { zugewiesen_an: zustand.mitarbeiter };
  if (t.status === "neu") aenderung.status = "in_bearbeitung";
  try {
    ticketErsetzen(await api.ticketAendern(t.id, aenderung));
    await mitFlug(t.id, knopf.closest("tr"), () => neuZeichnen());
    meldung(`Ticket ${ticketNr(t.id)} übernommen`, "erfolg");
  } catch (e) {
    meldung(e.message, "fehler");
    knopf.disabled = false;
  }
}
