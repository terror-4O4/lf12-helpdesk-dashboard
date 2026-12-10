// Ticketliste mit Filtern. Filter stehen in der Adresse (#/tickets?status=neu),
// damit die Kacheln der Übersicht direkt gefilterte Listen öffnen können.
// Zwei Ansichten derselben Liste: Tabelle oder Board (Kanban, Spalten nach Status).
// Im Board ändert man den Status per Ziehen in eine andere Spalte (board-ziehen.js).

import { PRIORITAET, STATUS } from "../config.js";
import {
  dauer, h, istOffen, istImSpamfilter, jetzt, nachDringlichkeit, prioRang, sla, slaAmpel, slaSchiene,
  spamBadge, statusBadge, ticketNr, ticketPrioBadge, wartezeit, zahlMarke, zeit,
} from "../hilfen.js";
import { anzeigeName, istFrischNeu, kundeName, lokalLesen, lokalSchreiben, mitarbeiterListe, zustand } from "../zustand.js";
import { ziehenStarten } from "./board-ziehen.js";

const STATUS_RANG = { neu: 6, antwort_erhalten: 5, in_bearbeitung: 4, warten_auf_kunde: 3, geparkt: 2, geschlossen: 1 };
// Spalten des Boards: links steht, wo der Support handeln muss (dort läuft die SLA)
const BOARD_SPALTEN = Object.keys(STATUS_RANG);
const ANSICHTEN = { liste: "Liste", board: "Board" };
const text = (a, b) => a.localeCompare(b, "de");

// Spalten der Liste: Überschrift, Sortierwert (aufsteigend). "sla" = Dringlichkeit.
const SPALTEN = {
  sla: { titel: "SLA", fn: (a, b, z) => nachDringlichkeit(a, b, z) },
  nr: { titel: "Nr.", fn: (a, b) => a.id - b.id },
  betreff: { titel: "Nr. und Betreff", fn: (a, b) => a.id - b.id },
  kunde: { titel: "Kunde", fn: (a, b) => text(kundeName(a.kunde), kundeName(b.kunde)) },
  kategorie: { titel: "Kategorie", fn: (a, b) => text(a.ki?.kategorie || "~", b.ki?.kategorie || "~") },
  status: { titel: "Status", fn: (a, b) => STATUS_RANG[b.status] - STATUS_RANG[a.status] },
  prioritaet: { titel: "Priorität", fn: (a, b) => prioRang(b) - prioRang(a) },
  bearbeiter: { titel: "Bearbeiter", fn: (a, b) => text(a.zugewiesen_an || "~", b.zugewiesen_an || "~") },
  alter: { titel: "Ticketalter", fn: (a, b) => zeit(a.erstellt_am) - zeit(b.erstellt_am) },
  wartezeit: { titel: "Wartezeit", fn: (a, b, z) => (wartezeit(b, z)?.minuten ?? -1) - (wartezeit(a, z)?.minuten ?? -1) },
};

// Schnellfilter: ein Klick setzt bzw. entfernt einen Filter in der Adresse
const CHIPS = [
  { text: "Nicht zugewiesen", name: "bearbeiter", wert: "_ohne", passt: (t) => !t.zugewiesen_an },
  { text: "SLA überschritten", name: "sla", wert: "rot", passt: (t, z) => sla(t, z).zustand === "rot", art: "chip-rot" },
  { text: "Sehr hoch und hoch", name: "prioritaet", wert: "dringend", passt: (t) => prioRang(t) >= 3 },
  { text: "✦ Noch nicht bewertet", name: "prioritaet", wert: "_ohne", passt: (t) => !t.prioritaet, art: "chip-ki" },
];

export function zeigeTickets(ziel, { abfrage }) {
  const filter = {
    suche: abfrage.get("suche") || "",
    status: abfrage.get("status") || "offen",
    kunde: abfrage.get("kunde") || "",
    prioritaet: abfrage.get("prioritaet") || "",
    bearbeiter: abfrage.get("bearbeiter") || "",
    sla: abfrage.get("sla") || "",
    sortierung: SPALTEN[abfrage.get("sortierung")] ? abfrage.get("sortierung") : "sla",
    richtung: abfrage.get("richtung") === "ab" ? "ab" : "auf",
    // Ohne Angabe in der Adresse gilt die zuletzt gewählte Ansicht
    ansicht: ANSICHTEN[abfrage.get("ansicht")] ? abfrage.get("ansicht")
      : (ANSICHTEN[lokalLesen("ticketansicht", "liste")] ? lokalLesen("ticketansicht", "liste") : "liste"),
  };

  // Filter ändern = Adresse ändern, das zeichnet die Ansicht neu
  const setze = (werte) => {
    const neu = new URLSearchParams(abfrage);
    for (const [name, wert] of Object.entries(werte)) {
      if (wert) neu.set(name, wert);
      else neu.delete(name);
    }
    if (neu.get("status") === "offen") neu.delete("status");
    if (neu.get("sortierung") === "sla" && neu.get("richtung") !== "ab") { neu.delete("sortierung"); neu.delete("richtung"); }
    location.hash = `#/tickets${neu.toString() ? `?${neu}` : ""}`;
  };

  const auswahl = (name, beschriftung, optionen) => {
    const el = h("select", { "aria-label": beschriftung },
      optionen.map(([wert, beschr]) => h("option", { value: wert, selected: filter[name] === wert }, beschr)));
    el.addEventListener("change", () => setze({ [name]: el.value }));
    return el;
  };

  const suche = h("input", {
    type: "search", value: filter.suche, placeholder: "Suche in Betreff, Text, Nummer …",
    "aria-label": "Tickets durchsuchen",
  });
  suche.addEventListener("change", () => setze({ suche: suche.value.trim() }));

  const leiste = h("div", { class: "filterleiste" },
    suche,
    auswahl("status", "Status", [
      ["offen", "Alle offenen"], ...Object.entries(STATUS), ["alle", "Alle inkl. geschlossen"],
    ]),
    auswahl("kunde", "Kunde", [["", "Alle Kunden"], ...zustand.kunden.map((k) => [k.kunde, k.name]), ["_ohne", "Unbekannter Absender"]]),
    auswahl("bearbeiter", "Bearbeiter", [
      ["", "Alle Bearbeiter"], ["_ohne", "Nicht zugewiesen"],
      ...mitarbeiterListe().map((m) => [m, anzeigeName(m)]),
    ]),
  );

  const bezugszeit = jetzt();
  // Zahlen an den Chips: wie viele Tickets der aktuellen Liste (ohne diesen Chip) passen
  const basis = filtern(zustand.tickets, { ...filter, sla: "", prioritaet: "", bearbeiter: "" }, bezugszeit);
  const chips = h("div", { class: "chips", role: "group", "aria-label": "Schnellfilter" },
    CHIPS.map((c) => {
      const aktiv = filter[c.name] === c.wert;
      return h("button", {
        class: `chip ${c.art || ""}${aktiv ? " aktiv" : ""}`, "aria-pressed": aktiv ? "true" : "false",
        onclick: () => setze({ [c.name]: aktiv ? "" : c.wert }),
      }, c.text, zahlMarke(basis.filter((t) => c.passt(t, bezugszeit)).length, "chip-zahl"));
    }));

  const vergleich = SPALTEN[filter.sortierung].fn;
  const faktor = filter.richtung === "ab" ? -1 : 1;
  const liste = filtern(zustand.tickets, filter, bezugszeit)
    .sort((a, b) => faktor * vergleich(a, b, bezugszeit) || a.id - b.id);
  const aktiveFilter = ["suche", "kunde", "prioritaet", "bearbeiter", "sla"].some((f) => filter[f])
    || filter.status !== "offen";

  const sortiere = (spalte) => setze({
    sortierung: spalte,
    richtung: filter.sortierung === spalte && filter.richtung === "auf" ? "ab" : "auf",
  });

  const umschalter = h("div", { class: "ansicht-umschalter", role: "group", "aria-label": "Ansicht" },
    Object.entries(ANSICHTEN).map(([wert, beschriftung]) => h("button", {
      type: "button", class: filter.ansicht === wert ? "aktiv" : "", "aria-pressed": filter.ansicht === wert ? "true" : "false",
      title: wert === "board" ? "Tickets als Karten in Spalten nach Status" : "Tickets als Tabelle",
      onclick: () => {
        lokalSchreiben("ticketansicht", wert);
        setze({ ansicht: wert });
      },
    }, beschriftung)));

  const board = filter.ansicht === "board";
  ziel.append(
    h("section", { class: `karte karte-haupt ticketliste${board ? " ist-board" : ""}` },
      h("div", { class: "liste-steuerung" }, leiste, chips),
      h("div", { class: "liste-info" },
        h("span", {}, `${liste.length} ${liste.length === 1 ? "Ticket" : "Tickets"}`),
        PRIORITAET[filter.prioritaet] ? h("span", { class: "badge" }, `Priorität: ${PRIORITAET[filter.prioritaet]}`) : null,
        aktiveFilter ? h("a", { href: "#/tickets", class: "link" }, "Filter zurücksetzen") : null,
        umschalter),
      !liste.length
        ? h("p", { class: "leer" }, "Keine Tickets für diese Filter. Einen Filter abwählen oder zurücksetzen.")
        : board
          ? ticketBoard(liste, { status: filter.status, bezugszeit })
          : ticketTabelle(liste, { bezugszeit, sortierung: filter.sortierung, richtung: filter.richtung, sortiere })),
  );
}

// Board (Kanban): eine Spalte je Status, in jeder Spalte die Reihenfolge der Liste.
// Bei "Alle offenen" stehen alle offenen Status da, auch leere, damit das Bild gleich bleibt.
export function ticketBoard(tickets, { status = "offen", bezugszeit = jetzt() } = {}) {
  const spalten = status === "alle" ? BOARD_SPALTEN
    : status === "offen" ? BOARD_SPALTEN.filter((s) => s !== "geschlossen")
      : BOARD_SPALTEN.filter((s) => s === status);
  const board = h("div", { class: "board", onpointermove: karteKippen, onpointerout: karteGerade, onpointerdown: ziehenStarten },
    spalten.map((s) => {
      const karten = tickets.filter((t) => t.status === s);
      return h("section", { class: `board-spalte board-status-${s}`, "aria-label": `${STATUS[s]}, ${karten.length} Tickets` },
        h("h3", { class: "board-kopf" }, statusBadge(s), zahlMarke(karten.length, "chip-zahl")),
        h("div", { class: "board-karten" },
          karten.length ? karten.map((t) => boardKarte(t, bezugszeit)) : h("p", { class: "board-leer" }, "Keine Tickets")));
    }));
  // Ein gerade eingetroffenes Ticket in seiner Spalte sichtbar machen
  globalThis.requestAnimationFrame?.(() => board.querySelector(".ist-neu")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  return board;
}

// Hover-Effekt: Karte kippt leicht zur Maus, der Lichtkegel folgt ihr.
// Nur mit Maus und nur, wenn das System Bewegung nicht reduzieren will.
const bewegungReduziert = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function karteKippen(e) {
  if (e.pointerType !== "mouse" || bewegungReduziert()) return;
  const karte = e.target.closest?.(".board-karte");
  if (!karte) return;
  const r = karte.getBoundingClientRect();
  const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
  const y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
  karte.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
  karte.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  karte.style.setProperty("--rx", `${((0.5 - y) * 9).toFixed(2)}deg`);
  karte.style.setProperty("--ry", `${((x - 0.5) * 11).toFixed(2)}deg`);
}

function karteGerade(e) {
  const karte = e.target.closest?.(".board-karte");
  if (!karte || karte.contains(e.relatedTarget)) return;
  karte.style.removeProperty("--rx");
  karte.style.removeProperty("--ry");
}

function boardKarte(t, bezugszeit) {
  const spam = istImSpamfilter(t);
  const prio = spam ? "spam" : t.prioritaet || "leer";
  const klasse = `board-karte board-prio-${prio}${spam ? " zeile-spam" : ""}${istFrischNeu(t.id) ? " ist-neu" : ""}`;
  // draggable=false: sonst zieht der Browser den Link als Adresse, statt dass board-ziehen.js greift
  return h("a", { href: `#/ticket/${t.id}`, class: klasse, title: t.titel, "data-key": `b${t.id}`, draggable: "false" },
    h("span", { class: "board-karte-kopf" },
      h("span", { class: "betreff-nr" }, ticketNr(t.id)),
      spam ? spamBadge(t) : ticketPrioBadge(t)),
    h("span", { class: "board-titel" }, t.titel),
    h("span", { class: "board-kunde" }, kundeName(t.kunde),
      t.ki?.kategorie ? h("span", { class: "kategorie", title: "Kategorie von der KI" },
        ` · ${t.ki.kategorie}`, h("span", { class: "ki-zeichen-klein" }, " ✦")) : null),
    h("span", { class: "board-fuss" },
      h("span", { class: "board-sla" }, slaAmpel(t, "kurz", bezugszeit), slaSchiene(t, bezugszeit)),
      h("span", { class: t.zugewiesen_an ? "board-bearbeiter" : "board-bearbeiter gedimmt" },
        t.zugewiesen_an ? anzeigeName(t.zugewiesen_an) : "nicht zugewiesen")));
}

function filtern(tickets, f, bezugszeit) {
  const suchtext = f.suche.toLowerCase().replace(/^#/, "");
  return tickets.filter((t) => {
    if (f.status !== "alle" && f.status !== "geschlossen" && istImSpamfilter(t)) return false;
    if (f.status === "offen" && !istOffen(t)) return false;
    if (f.status !== "offen" && f.status !== "alle" && t.status !== f.status) return false;
    if (f.kunde === "_ohne" ? t.kunde : f.kunde && t.kunde !== f.kunde) return false;
    if (f.prioritaet === "dringend" ? prioRang(t) < 3
      : f.prioritaet === "_ohne" ? t.prioritaet : f.prioritaet && t.prioritaet !== f.prioritaet) return false;
    if (f.bearbeiter === "_ohne" ? t.zugewiesen_an : f.bearbeiter && t.zugewiesen_an !== f.bearbeiter) return false;
    if (f.sla && sla(t, bezugszeit).zustand !== f.sla) return false;
    if (suchtext) {
      const inhalt = `${t.id} ${t.titel} ${t.beschreibung} ${kundeName(t.kunde)}`.toLowerCase();
      if (!inhalt.includes(suchtext)) return false;
    }
    return true;
  });
}

// Tabelle, die auch die Übersicht verwendet. Ganze Zeile ist klickbar.
// kompakt (Übersicht): Kunde unter dem Betreff, ohne Kategorie, Bearbeiter, Ticketalter.
// Volle Liste: jede Zelle trägt die Klasse spalte-<name>. Das CSS blendet je nach Breite
// Spalten aus; fehlt die Kundenspalte, steht der Kunde unter dem Betreff (kunde-ersatz).
// sortiere: Funktion(spalte) macht die Überschriften klickbar.
export function ticketTabelle(tickets, {
  kompakt = false, bezugszeit = jetzt(), sortierung = null, richtung = "auf", sortiere = null,
  zeilenAktion = null, // (ticket) => Knopf oder null, erscheint beim Überfahren am Zeilenende
} = {}) {
  const spalten = kompakt
    ? ["sla", "betreff", "prioritaet"]
    : ["sla", "betreff", "kunde", "kategorie", "status", "prioritaet", "bearbeiter", "alter", "wartezeit"];

  const kopfzelle = (s) => {
    const titel = kompakt && s === "betreff" ? "Ticket und Kunde" : kompakt && s === "sla" ? "Dringlichkeit" : SPALTEN[s].titel;
    if (!sortiere) return h("th", { scope: "col", class: `kopf-${s}` }, titel);
    const aktiv = sortierung === s;
    return h("th", { scope: "col", class: `kopf-${s}`, "aria-sort": aktiv ? (richtung === "auf" ? "ascending" : "descending") : "none" },
      h("button", { class: `sortierknopf${aktiv ? " aktiv" : ""}`, onclick: () => sortiere(s) },
        titel, h("span", { class: "pfeil", "aria-hidden": "true" }, aktiv ? (richtung === "auf" ? " ▲" : " ▼") : "")));
  };

  const zelle = {
    sla: (t) => h("td", { class: "spalte-sla" }, slaAmpel(t, "kurz", bezugszeit), slaSchiene(t, bezugszeit)),
    nr: (t) => h("td", { class: "nr spalte-nr" }, h("a", { href: `#/ticket/${t.id}` }, ticketNr(t.id))),
    betreff: (t) => h("td", { class: "betreff spalte-betreff", title: t.titel },
      h("span", { class: "betreff-titel" },
        h("a", { href: `#/ticket/${t.id}`, class: "betreff-nr" }, ticketNr(t.id)), t.titel, spamBadge(t)),
      kompakt ? h("span", { class: "betreff-kunde" }, kundeName(t.kunde),
        t.status === "antwort_erhalten" ? h("span", { class: "status-inline" }, "Antwort erhalten") : null,
        t.ki?.ursachen?.length ? h("span", { class: "loesung-bekannt", title: "Die KI hat einen ähnlichen gelösten Fall gefunden" },
          "✦ Lösung bekannt") : null)
        : h("span", { class: "betreff-kunde kunde-ersatz" }, kundeName(t.kunde))),
    kunde: (t) => h("td", { class: "gedimmt spalte-kunde", title: kundeName(t.kunde) }, kundeName(t.kunde)),
    kategorie: (t) => h("td", { class: "spalte-kategorie" }, t.ki?.kategorie
      ? h("span", { class: "kategorie", title: "Kategorie von der KI" }, t.ki.kategorie, h("span", { class: "ki-zeichen-klein" }, " ✦"))
      : h("span", { class: "gedimmt" }, "–")),
    status: (t) => h("td", { class: "spalte-status" }, statusBadge(t.status)),
    prioritaet: (t) => h("td", { class: "spalte-prioritaet" }, istImSpamfilter(t) ? "–" : ticketPrioBadge(t)),
    bearbeiter: (t) => h("td", { class: "spalte-bearbeiter" }, t.zugewiesen_an ? anzeigeName(t.zugewiesen_an) : h("span", { class: "gedimmt" }, "–")),
    alter: (t) => h("td", { class: "gedimmt spalte-alter", title: t.erstellt_am },
      zeit(t.erstellt_am) ? dauer((bezugszeit - zeit(t.erstellt_am)) / 60000) : "–"),
    wartezeit: (t) => {
      const warten = wartezeit(t, bezugszeit);
      return h("td", { class: "gedimmt spalte-wartezeit", title: warten ? `Wartezeit auf ${warten.auf}` : null },
        warten ? dauer(warten.minuten) : "–");
    },
  };

  return h("div", { class: "tabelle-huelle" },
    h("table", { class: `tabelle${kompakt ? " tabelle-kompakt" : ""}` },
      h("thead", {}, h("tr", {}, spalten.map(kopfzelle))),
      h("tbody", {}, tickets.map((t) => {
        const klasse = [istImSpamfilter(t) ? "zeile-spam" : "", istFrischNeu(t.id) ? "ist-neu" : ""].filter(Boolean).join(" ");
        const zeile = h("tr", { class: klasse, "data-key": `t${t.id}` }, spalten.map((s) => zelle[s](t)));
        const aktion = zeilenAktion?.(t);
        if (aktion) zeile.lastElementChild.append(aktion);
        zeile.addEventListener("click", (ev) => {
          if (ev.target.closest("a, button")) return;
          location.hash = `#/ticket/${t.id}`;
        });
        return zeile;
      }))));
}
