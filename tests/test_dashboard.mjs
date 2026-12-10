import assert from "node:assert/strict";
import test from "node:test";

import {
  aehnlichkeitsBalken, alter, formatZeit, h, hatHandlungsbedarf, istDemoZeit, istImSpamfilter, jetzt, markdown, nachDringlichkeit, sla, spamOffen, ticketPrioBadge, wartezeit,
} from "../frontend/js/hilfen.js";
import { ticketBoard, ticketTabelle } from "../frontend/js/ansichten/tickets.js";
import { zeigeTicket } from "../frontend/js/ansichten/ticket.js";
import { spamAktionen, zeigeSpam } from "../frontend/js/ansichten/spam.js";
import { aktualisiereAssistent, initAssistent, listenAdresse, oeffneAssistent } from "../frontend/js/ansichten/assistent.js";
import { api, ApiFehler } from "../frontend/js/api.js";
import {
  istFrischNeu, ladeDaten, mitarbeiterAusAdresse, mitarbeiterListe, setzeNeuMelder, ticketErsetzen, zustand,
} from "../frontend/js/zustand.js";

const jetztImTest = new Date("2026-11-19T11:30:00Z");
const davor = (minuten) => new Date(jetztImTest.getTime() - minuten * 60000).toISOString();

function ticket({ id = 1, status = "neu", prioritaet = "sehr_hoch", seit = 15, alterInMinuten = 120 } = {}) {
  return {
    id, status, prioritaet, titel: "Beispielticket", erstellt_am: davor(alterInMinuten),
    statushistorie: [{ status, seit: davor(seit) }],
  };
}

function browserGlobal(t, name, wert) {
  const vorher = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value: wert, configurable: true, writable: true });
  t.after(() => {
    if (vorher) Object.defineProperty(globalThis, name, vorher);
    else delete globalThis[name];
  });
}

test("Halbzeit und Reaktionsfrist haben für jede Priorität feste Grenzen", () => {
  const fristen = { sehr_hoch: 30, hoch: 120, mittel: 480, niedrig: 1440, unbewertet: 120 };
  for (const [prioritaet, frist] of Object.entries(fristen)) {
    const farbe = (seit) => sla(ticket({ prioritaet, seit }), jetztImTest).zustand;
    assert.equal(farbe(frist / 2 - 1 / 60), "gruen", prioritaet);
    assert.equal(farbe(frist / 2), "gelb", prioritaet);
    assert.equal(farbe(frist - 1 / 60), "gelb", prioritaet);
    assert.equal(farbe(frist), "rot", prioritaet);
    assert.equal(farbe(frist + 1 / 60), "rot", prioritaet);
  }
  assert.equal(sla(ticket({ seit: 30 }), jetztImTest).text, "Reaktionsfrist erreicht");
});

test("die Wartezeit beginnt beim neuen Status und das Ticketalter bleibt erhalten", () => {
  const antwort = ticket({ status: "antwort_erhalten", seit: 7, alterInMinuten: 120 });
  antwort.statushistorie.unshift({ status: "warten_auf_kunde", seit: davor(45) });
  assert.deepEqual(wartezeit(antwort, jetztImTest), { auf: "Support", minuten: 7 });
  assert.equal(alter(antwort.erstellt_am, jetztImTest), "vor 2 Std.");
  assert.equal(sla(antwort, jetztImTest).zustand, "gruen");

  const wartet = ticket({ status: "warten_auf_kunde", seit: 35 });
  assert.deepEqual(wartezeit(wartet, jetztImTest), { auf: "Kunde", minuten: 35 });
  assert.equal(sla(wartet, jetztImTest).zustand, "pausiert");
  for (const status of ["in_bearbeitung", "geparkt", "geschlossen"]) {
    assert.equal(wartezeit(ticket({ status }), jetztImTest), null);
  }
  assert.equal(sla(ticket({ status: "geschlossen" }), jetztImTest).zustand, "keine");
});

test("Neu und Antwort erhalten haben Vorrang, bei Gleichstand entscheidet das tatsächliche Alter", () => {
  const spaeterErstellt = ticket({ id: 1, seit: 15, alterInMinuten: 120 });
  const frueherErstellt = ticket({ id: 2, seit: 15, alterInMinuten: 140 });
  const wartend = ticket({ id: 3, status: "warten_auf_kunde", seit: 80 });
  const ueberfaellig = ticket({ id: 4, status: "antwort_erhalten", seit: 45 });
  const spam = { ...ticket({ id: 5, seit: 75 }), ki: { spam: true } };
  assert.equal(hatHandlungsbedarf(spam), false);
  assert.equal(hatHandlungsbedarf({ ...spam, spam_entscheidung: "kein_spam" }), true);

  const visuell = [wartend, spaeterErstellt, frueherErstellt, ueberfaellig, spam]
    .sort((a, b) => nachDringlichkeit(a, b, jetztImTest));
  assert.deepEqual(visuell.filter(hatHandlungsbedarf).map((t) => t.id), [4, 2, 1]);
  assert.equal(visuell[0].id, 4);
  assert.equal(visuell[2].id, 1);
});

test("ungültige Zeitstempel und eine Demo-Zeit vor Erstellung bleiben darstellbar", (t) => {
  browserGlobal(t, "location", { search: "?jetzt=ungueltig" });
  assert.equal(istDemoZeit(), false);
  assert.equal(formatZeit("ungueltig"), "");
  assert.equal(sla({ ...ticket(), erstellt_am: "kaputt", statushistorie: [] }, jetztImTest).zustand, "keine");
  assert.deepEqual(wartezeit(ticket({ seit: -20 }), jetztImTest), { auf: "Support", minuten: 0 });
  globalThis.location.search = "?jetzt=2026-11-19T11%3A30%3A00Z";
  assert.equal(istDemoZeit(), true);
  assert.deepEqual(jetzt(), jetztImTest);
});

function testDokument(t) {
  class Element {
    constructor(tag, text = "") {
      this.tag = tag;
      this.text = text;
      this.children = [];
      this.attributes = {};
    }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.text = ""; this.children = children; }
    focus() {}
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) { return this.attributes[name]; }
    get childNodes() { return this.children; }
    addEventListener(name, handler) { this[name] = handler; }
    get tagName() { return this.tag.toUpperCase(); }
    get textContent() { return this.text + this.children.map((child) => child.textContent).join(""); }
    set textContent(text) { this.text = text; this.children = []; }
  }
  browserGlobal(t, "Node", Element);
  const meldungen = new Element("div");
  browserGlobal(t, "document", {
    createElement: (tag) => new Element(tag),
    createDocumentFragment: () => new Element("#fragment"),
    createTextNode: (text) => new Element("#text", text),
    getElementById: (id) => id === "meldungen" ? meldungen : null,
  });
}

test("Beratungspunkte erscheinen als Liste und Modellprioritäten tragen eine lesbare Kennzeichnung", t => {
  testDokument(t);
  const [liste] = markdown("- **Prüfe** den Gerätestatus.\n- Notiere die angezeigte Meldung.").children;
  assert.equal(liste.tag, "ul");
  assert.deepEqual(liste.children.map(el => el.tag), ["li", "li"]);
  const basis = { prioritaet: "hoch", prioritaet_quelle: "ki" };
  const bewertet = (modus, t = basis) => ticketPrioBadge({ ...t, ki: { modus } });
  assert.equal(bewertet("llama").textContent, "Hoch ✦");
  assert.match(bewertet("llama").attributes.title, /Sprachmodell/);
  assert.equal(bewertet("mock").textContent, "Hoch");
  assert.match(bewertet("mock").attributes.title, /Demo/);
  assert.equal(bewertet("llama", { ...basis, prioritaet_quelle: "manuell" }).attributes.title, "Von Hand gesetzt");
  assert.equal(ticketPrioBadge(basis).textContent, "Hoch ✦");
});

test("der Assistent trennt offene Anfragen, Entwürfe und Folgefragen beim Ticketwechsel", async t => {
  testDokument(t);
  const panel = document.createElement("aside");
  document.getElementById = () => panel;
  document.addEventListener = () => {};
  document.body = { classList: { add() {}, remove() {} } };
  let antwortePraxis;
  const aufrufe = [];
  t.mock.method(api, "frageTicket", async (id, frage, verlauf) => {
    aufrufe.push([id, frage, verlauf]);
    if (id === 1021) return new Promise(resolve => { antwortePraxis = resolve; });
    if (frage === "Wie ist das Wetter?") return { antwort: "- Hier geht es um IT-Hilfe.", modus: "themenfremd" };
    return { antwort: "Datenbankdienst prüfen.", modus: "modellvorschlag" };
  });
  t.mock.method(api, "frage", async frage => ({ antwort: `Allgemeine Antwort auf ${frage}` }));
  initAssistent();
  const [, kontext, chat, formular] = panel.children;
  const [eingabe, senden] = formular.children;
  const abschicken = frage => {
    eingabe.value = frage;
    formular.submit({ preventDefault() {} });
  };
  const fertig = () => new Promise(resolve => setImmediate(resolve));
  const praxis = { id: 1021, titel: "Postfach fast voll" };
  const kanzlei = { id: 1017, titel: "Datenbankfehler" };
  oeffneAssistent(praxis);
  abschicken("Postfach prüfen?");
  assert.equal(senden.disabled, true);
  eingabe.value = "Entwurf der Praxis";
  eingabe.input();
  aktualisiereAssistent(kanzlei);
  assert.match(kontext.textContent, /#1017/);
  assert.equal(eingabe.value, "");
  assert.equal(senden.disabled, false);
  abschicken("Alle Arbeitsplätze betroffen.");
  await fertig();
  antwortePraxis({ antwort: "Postfachbelegung prüfen." });
  await fertig();
  assert.match(chat.textContent, /Datenbankdienst/);
  assert.match(chat.textContent, /✦ Prüfschritt vom lokalen Modell/);
  assert.doesNotMatch(chat.textContent, /Postfach/);
  abschicken("Und danach?");
  await fertig();
  abschicken("Die Datenbank läuft bereits.");
  await fertig();
  assert.deepEqual(aufrufe, [
    [1021, "Postfach prüfen?", []],
    [1017, "Alle Arbeitsplätze betroffen.", []],
    [1017, "Und danach?", ["Alle Arbeitsplätze betroffen."]],
    [1017, "Die Datenbank läuft bereits.", ["Alle Arbeitsplätze betroffen.", "Und danach?"]],
  ]);
  const weitereFragen = Array.from({ length: 7 }, (_, i) => `Rückmeldung ${i + 1}`);
  for (const frage of weitereFragen) {
    abschicken(frage);
    await fertig();
  }
  assert.deepEqual(aufrufe.at(-1), [1017, weitereFragen[6], weitereFragen.slice(0, 6)]);
  abschicken("Wie ist das Wetter?");
  await fertig();
  assert.match(chat.textContent, /Hinweis zum Themenbereich/);
  assert.doesNotMatch(chat.textContent, /✦ Hinweis zum Themenbereich/);
  abschicken("Der Dienst läuft.");
  await fertig();
  assert.match(chat.textContent, /Wie ist das Wetter\?/);
  assert.deepEqual(aufrufe.at(-1)[2], weitereFragen.slice(1));
  aktualisiereAssistent(praxis);
  assert.match(chat.textContent, /Postfachbelegung/);
  assert.equal(eingabe.value, "Entwurf der Praxis");
  aktualisiereAssistent(null);
  assert.equal(eingabe.value, "");
  abschicken("Was ist eine Datenbank?");
  await fertig();
  assert.match(chat.textContent, /Allgemeine Antwort/);
  assert.doesNotMatch(chat.textContent, /Postfachbelegung|Datenbankdienst/);
});

test("in der Ticketliste stehen Alter und Wartezeit in getrennten Spalten", (t) => {
  testDokument(t);
  const wrapper = ticketTabelle([ticket({ status: "warten_auf_kunde", seit: 35 })], { bezugszeit: jetztImTest });
  const [thead, tbody] = wrapper.children[0].children;
  const koepfe = thead.children[0].children.map((el) => el.textContent);
  assert.deepEqual(koepfe, ["SLA", "Nr. und Betreff", "Kunde", "Kategorie", "Status", "Priorität", "Bearbeiter", "Ticketalter", "Wartezeit"]);
  const [alterZelle, wartezeitZelle] = tbody.children[0].children.slice(-2);
  assert.equal(alterZelle.textContent, "2 Std.");
  assert.equal(wartezeitZelle.textContent, "35 Min.");
  assert.equal(wartezeitZelle.attributes.title, "Wartezeit auf Kunde");
});

test("das Board ordnet Tickets nach Status, zeigt leere Spalten und verlinkt jede Karte", (t) => {
  testDokument(t);
  const offen = [ticket({ id: 1 }), ticket({ id: 2, status: "in_bearbeitung" }), ticket({ id: 3 })];
  const spalten = ticketBoard(offen, { bezugszeit: jetztImTest }).children;
  const kopf = (spalte) => spalte.children[0].children.map((el) => el.textContent);
  assert.deepEqual(spalten.map((s) => kopf(s)[0]),
    ["Neu", "Antwort erhalten", "In Bearbeitung", "Warten auf Kunde", "Geparkt"]);
  assert.deepEqual(spalten.map((s) => kopf(s).at(-1)), ["2", "0", "1", "0", "0"]); // Zahl steht hinter einem Trenner für Screenreader
  assert.equal(spalten[0].children[0].textContent, "Neu, 2");
  const karten = spalten[0].children[1].children;
  assert.deepEqual(karten.map((k) => k.attributes.href), ["#/ticket/1", "#/ticket/3"]);
  assert.match(karten[0].textContent, /#1.*Beispielticket.*nicht zugewiesen/);
  assert.equal(spalten[1].children[1].textContent, "Keine Tickets");

  const geschlossen = [ticket({ id: 4, status: "geschlossen" })];
  assert.equal(ticketBoard(geschlossen, { status: "alle", bezugszeit: jetztImTest }).children.length, 6);
  const nurGeschlossen = ticketBoard(geschlossen, { status: "geschlossen", bezugszeit: jetztImTest }).children;
  assert.deepEqual(nurGeschlossen.map((s) => kopf(s)[0]), ["Geschlossen"]);
});

test("der Handlungsbedarf hat drei Spalten, die Dringlichkeit steht als Text in der Zeile", (t) => {
  testDokument(t);
  const wrapper = ticketTabelle([ticket({ prioritaet: "hoch", seit: 170 })], { kompakt: true, bezugszeit: jetztImTest });
  const [thead, tbody] = wrapper.children[0].children;
  assert.deepEqual(thead.children[0].children.map((el) => el.textContent),
    ["Dringlichkeit", "Ticket und Kunde", "Priorität"]);
  assert.equal(tbody.children[0].children[0].textContent, "+50 Min.");
});

test("sortierbare Spaltenköpfe melden die gewählte Spalte und zeigen die Richtung", (t) => {
  testDokument(t);
  const gewaehlt = [];
  const wrapper = ticketTabelle([ticket()], {
    bezugszeit: jetztImTest, sortierung: "kunde", richtung: "ab", sortiere: (s) => gewaehlt.push(s),
  });
  const koepfe = wrapper.children[0].children[0].children[0].children;
  const kunde = koepfe.find((th) => th.textContent.startsWith("Kunde"));
  assert.equal(kunde.textContent, "Kunde ▼");
  assert.equal(kunde.attributes["aria-sort"], "descending");
  koepfe[0].children[0].click();
  assert.deepEqual(gewaehlt, ["sla"]);
});

test("SLA-Kurztext, ausstehende Priorität und Ähnlichkeitsbalken sind ohne Hover lesbar", (t) => {
  testDokument(t);
  assert.equal(sla(ticket({ prioritaet: "hoch", seit: 30 }), jetztImTest).kurz, "noch 1 Std. 30 Min.");
  assert.equal(sla(ticket({ prioritaet: "sehr_hoch", seit: 95 }), jetztImTest).kurz, "+1 Std. 5 Min.");
  assert.equal(sla(ticket({ status: "in_bearbeitung" }), jetztImTest).kurz, "pausiert");
  assert.equal(ticketPrioBadge({ prioritaet: null }).textContent, "ausstehend");
  assert.equal(sla(ticket({ seit: 45 }), jetztImTest).stark, false);
  assert.equal(sla(ticket({ seit: 90 }), jetztImTest).stark, true);
  assert.equal(aehnlichkeitsBalken(0.864, 0.75).textContent, "86 %");
});

test("nur das Projektteam steht als Mitarbeiter zur Auswahl, auch per Adresse", (t) => {
  assert.deepEqual(mitarbeiterListe(), ["marlon", "jennan", "ricardo", "linus"]);
  browserGlobal(t, "location", { search: "?jetzt=2026-11-19T11:30&mitarbeiter=marlon" });
  assert.equal(mitarbeiterAusAdresse(), "marlon");
  location.search = "?mitarbeiter=tim";
  assert.equal(mitarbeiterAusAdresse(), null);
  location.search = "?mitarbeiter=<script>";
  assert.equal(mitarbeiterAusAdresse(), null);
  location.search = "";
  assert.equal(mitarbeiterAusAdresse(), null);
});

test("Modellverdacht steuert die Spamprüfung, Freigaben und Abschlüsse haben Vorrang", () => {
  const offen = { ...ticket(), ki: { spam: true } };
  const freigegeben = { ...offen, spam_entscheidung: "kein_spam", ki: { spam: true } };
  const bestaetigt = { ...offen, spam_entscheidung: "spam", status: "geschlossen" };
  const regelhinweis = { ...ticket(), regelhinweise: ["Werbesprache erkannt."], spampruefung: { verdaechtig: true } };
  assert.equal(spamOffen(offen), true);
  assert.equal(hatHandlungsbedarf(offen), false);
  assert.equal(sla(offen, jetztImTest).zustand, "keine");
  for (const frei of [freigegeben, regelhinweis, { ...regelhinweis, ki: { spam: false } }]) {
    assert.equal(spamOffen(frei), false);
    assert.equal(hatHandlungsbedarf(frei), true);
    assert.equal(sla(frei, jetztImTest).zustand, "gelb");
  }
  assert.equal(spamOffen(bestaetigt), false);
  const archivierterVerdacht = { ...offen, status: "geschlossen" };
  assert.equal(istImSpamfilter(archivierterVerdacht), true);
  assert.equal(spamOffen(archivierterVerdacht), false);
});

test("Spam-Prüfung zeigt offene Modellverdachte und deren Modellbegründung", (t) => {
  testDokument(t);
  browserGlobal(t, "location", { search: "" });
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  const ki = { spam: true, begruendung: "Unaufgeforderte Verkaufsnachricht." };
  zustand.tickets = [
    { ...ticket({ id: 11 }), titel: "Werbesendung", ki },
    { ...ticket({ id: 12 }), titel: "Monitor anfordern", ki: { spam: false }, regelhinweise: ["Werbehinweis"] },
    { ...ticket({ id: 13 }), titel: "Freigegeben", spam_entscheidung: "kein_spam", ki },
    { ...ticket({ id: 14, status: "geschlossen" }), titel: "Bestätigte Werbung", spam_entscheidung: "spam", ki },
    { ...ticket({ id: 15 }), titel: "Manuelle Korrektur", spam_entscheidung: "kein_spam", ki: { spam: false } },
  ];
  const ziel = document.createElement("main");
  zeigeSpam(ziel);
  const [kopf, queue, freigegeben] = ziel.children;
  assert.match(kopf.textContent, /Bestätigt: 1/);
  assert.match(queue.textContent, /#11 Werbesendung/);
  assert.match(queue.textContent, /Unaufgeforderte Verkaufsnachricht/);
  assert.match(queue.textContent, /✦ Spam-Verdacht/);
  assert.doesNotMatch(queue.textContent, /#12|#13|#14|#15/);
  assert.equal(freigegeben.tag, "details");
  assert.match(freigegeben.textContent, /Vom Support freigegeben \(1\)/);
  assert.match(freigegeben.textContent, /#13 Freigegeben/);
});

test("Detailansicht hält Modellwerte, Regelhinweis und manuelle Entscheidungen auseinander", t => {
  testDokument(t);
  browserGlobal(t, "location", { search: "" });
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  const fall = {
    ...ticket(), prioritaet_quelle: "manuell", ki: {
      modus: "llama", prioritaet: "mittel", kategorie: "Software", spam: true, begruendung: "Modellbegründung",
    }, regelhinweise: ["Separater Hinweis"],
  };
  for (const entscheidung of [null, "kein_spam", "spam"]) {
    zustand.tickets = [{ ...fall, spam_entscheidung: entscheidung }];
    const ziel = document.createElement("main");
    zeigeTicket(ziel, { teile: [String(fall.id)] });
    const karten = ziel.children.find(el => el.className === "raster-detail").children[1].children;
    const analyse = karten.find(el => el.attributes["aria-labelledby"] === "t-ki");
    assert.match(analyse.textContent, /✦ KI-EinschätzungPrioritätMittel ✦KategorieSoftwareSpamJa/);
    assert.match(analyse.textContent, /„Sehr hoch“/);
    assert.match(analyse.textContent, /Modellbegründung/);
    assert.doesNotMatch(analyse.textContent, /Separater Hinweis/);
    assert.equal(karten.find(el => el.textContent === "RegelhinweiseSeparater Hinweis").className, "karte");
    if (entscheidung === "kein_spam") {
      assert.doesNotMatch(ziel.children[1].textContent, /Spam-Verdacht/);
      assert.match(ziel.children[1].textContent, /Sehr hoch/);
    } else if (entscheidung === null) {
      assert.match(ziel.children[1].textContent, /✦ Spam-Verdacht/);
      assert.match(analyse.textContent, /✦ Neu bewerten/);
    } else {
      assert.match(ziel.children[1].textContent, /Spam bestätigt/);
      assert.doesNotMatch(analyse.textContent, /Neu bewerten/);
    }
  }
});

test("Ähnliche gelöste Fälle trägt das ✦ schon vor der ersten Suche", t => {
  testDokument(t);
  browserGlobal(t, "location", { search: "" });
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  zustand.tickets = [ticket({ id: 1021 })];
  const ziel = document.createElement("main");
  zeigeTicket(ziel, { teile: ["1021"] });
  const karten = ziel.children.find(el => el.className === "raster-detail").children[1].children;
  const faelle = karten.find(el => el.attributes["aria-labelledby"] === "t-faelle");
  assert.equal(faelle.children[0].textContent, "✦ Ähnliche gelöste Fälle");
});

test("im Kundenticket öffnet die direkte Aktensuche und zeigt die genaue Fundstelle", async t => {
  testDokument(t);
  browserGlobal(t, "location", { search: "" });
  const { tickets, kunden } = zustand;
  t.after(() => { Object.assign(zustand, { tickets, kunden }); });
  zustand.tickets = [{ ...ticket({ id: 1021 }), kunde: "praxis" }];
  zustand.kunden = [{ kunde: "praxis", name: "Praxis" }];
  t.mock.method(api, "kundendoku", async () => ({ markdown: "# Praxis" }));
  t.mock.method(api, "ticketDoku", async () => ({ quellen: [] }));
  const suche = t.mock.method(api, "frageKundendoku", async () => ({
    antwort: "Postfach Praxis", modus: "doku",
    quellen: [{ titel: "Software", quelle: "doku/praxis.md#software", text: "Postfach Praxis" }],
  }));
  const ziel = document.createElement("main");
  zeigeTicket(ziel, { teile: ["1021"] });
  const karte = ziel.children.find(el => el.className === "raster-detail").children[1].children.at(-1);
  const finde = (el, passt) => passt(el) ? el : el.children.map(kind => finde(kind, passt)).find(Boolean);
  const oeffnen = finde(karte, el => el.tag === "button" && el.textContent === "Kundendoku anzeigen");
  await oeffnen.click();
  const feld = finde(karte, el => el.tag === "input" && el.attributes.type === "search");
  feld.value = "Wie heißt das gemeinsame Postfach?";
  await finde(karte, el => el.className === "aktensuche").submit({ preventDefault() {} });
  assert.deepEqual(suche.mock.calls[0].arguments, ["praxis", feld.value]);
  assert.match(karte.textContent, /Postfach Praxis/);
  assert.match(karte.textContent, /Fundstelle doku\/praxis.md#software/);
});

test("eine Hintergrundabfrage darf eine jüngere Ticketänderung nicht überschreiben", async (t) => {
  let stelleTicketsZu;
  const response = (inhalt) => ({ ok: true, json: async () => inhalt });
  t.mock.method(globalThis, "fetch", (adresse) => {
    if (adresse === "/api/tickets") return new Promise((resolve) => { stelleTicketsZu = resolve; });
    return Promise.resolve(response([]));
  });
  const vorher = ticket();
  const nachher = { ...vorher, status: "in_bearbeitung" };
  zustand.tickets = [vorher];
  const abfrage = ladeDaten();
  ticketErsetzen(nachher);
  stelleTicketsZu(response([vorher]));
  await abfrage;
  assert.equal(zustand.tickets[0].status, "in_bearbeitung");
});

test("eine überholte Spam-Freigabe lädt die aktuelle Entscheidung, auch wenn das alte Ticket kein Entscheidungsfeld hat", async (t) => {
  testDokument(t);
  t.mock.method(globalThis, "setTimeout", () => 0);
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  const alt = { ...ticket(), ki: { spam: true } };
  const aktuell = { ...alt, status: "geschlossen", spam_entscheidung: "spam" };
  zustand.tickets = [alt];
  const patch = t.mock.method(api, "ticketAendern", async () => { throw new ApiFehler("Überholt", 409); });
  const abruf = t.mock.method(api, "ticket", async () => aktuell);
  const freigabe = spamAktionen(alt).children.find((k) => k.textContent === "Kein Spam");
  await freigabe.click();
  assert.deepEqual(patch.mock.calls[0].arguments, [alt.id, {
    spam_entscheidung: "kein_spam", erwartete_spam_entscheidung: null, erwarteter_status: "neu",
  }]);
  assert.deepEqual(abruf.mock.calls[0].arguments, [alt.id]);
  assert.deepEqual(zustand.tickets, [aktuell]);
  assert.match(document.getElementById("meldungen").textContent, /inzwischen geändert/);
  assert.equal(spamOffen(zustand.tickets[0]), false);
});

test("Freigabe aufheben aktiviert den gespeicherten Modellverdacht wieder", async (t) => {
  testDokument(t);
  t.mock.method(globalThis, "setTimeout", () => 0);
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  const frei = { ...ticket(), spam_entscheidung: "kein_spam", ki: { spam: true } };
  const erneut = { ...frei, spam_entscheidung: null };
  zustand.tickets = [frei];
  const patch = t.mock.method(api, "ticketAendern", async () => erneut);
  const aktion = spamAktionen(frei).children.find((k) => k.textContent === "Freigabe aufheben");
  await aktion.click();
  assert.deepEqual(patch.mock.calls[0].arguments, [frei.id, {
    spam_entscheidung: null, erwartete_spam_entscheidung: "kein_spam", erwarteter_status: "neu",
  }]);
  assert.equal(spamOffen(zustand.tickets[0]), true);
  assert.match(document.getElementById("meldungen").textContent, /nach Spam \/ Werbung verschoben/);
});

test("Antworten zur Ticketliste öffnen die passend gefilterte Liste", () => {
  assert.equal(listenAdresse({ prioritaet: "sehr_hoch" }), "#/tickets?prioritaet=sehr_hoch");
  assert.equal(listenAdresse({ kunde: "bau", bearbeiter: "_ohne", suche: "VPN" }),
    "#/tickets?kunde=bau&bearbeiter=_ohne&suche=VPN");
  assert.equal(listenAdresse({ ansicht: "spam" }), "#/spam");
  assert.equal(listenAdresse({}), "#/tickets");
});

test("nur unbekannte Tickets lösen das Signal aus, selbst angelegte nicht", async (t) => {
  let antwort = [];
  t.mock.method(globalThis, "fetch", (adresse) =>
    Promise.resolve({ ok: true, json: async () => (adresse === "/api/tickets" ? antwort : []) }));
  const gemeldet = [];
  t.after(() => setzeNeuMelder(() => {}));

  antwort = [ticket({ id: 9001 })];
  await ladeDaten(); // Stand merken, egal was vorher bekannt war
  setzeNeuMelder((neu) => gemeldet.push(neu.map((x) => x.id)));

  antwort = [ticket({ id: 9001 }), ticket({ id: 9002 })];
  await ladeDaten();
  assert.deepEqual(gemeldet, [[9002]]);
  assert.ok(istFrischNeu(9002));

  ticketErsetzen(ticket({ id: 9003 })); // im Dashboard selbst angelegt
  antwort = [ticket({ id: 9001 }), ticket({ id: 9002 }), ticket({ id: 9003 })];
  await ladeDaten();
  assert.deepEqual(gemeldet, [[9002]]);
});

test("Eingabefelder merken sich keine früheren Eingaben", t => {
  testDokument(t);
  for (const tag of ["input", "textarea", "form"]) {
    assert.equal(h(tag).attributes.autocomplete, "off");
  }
  assert.equal(h("input", { type: "checkbox" }).attributes.autocomplete, "off");
  assert.equal(h("div").attributes.autocomplete, undefined);
});

test("Fälle anderer Kunden erscheinen anonymisiert, Auf einen Blick nennt keine fremde Nummer", t => {
  testDokument(t);
  browserGlobal(t, "location", { search: "", hash: "" });
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  const eigen = { ...ticket({ id: 2000 }), kunde: "logistik", ki: {
    modus: "llama", prioritaet: "hoch", kategorie: "Software", spam: false, loesungsmodus: "llama",
    ursachen: [{ ursache: "Add-In defekt", loesungsweg: "Add-In deaktiviert", tickets: [1001], fremdkunde: true }],
    aehnliche_tickets: [1001], treffer: [{ id: 1001, aehnlichkeit: 0.8 }],
  } };
  const fremd = { ...ticket({ id: 1001, status: "geschlossen" }), kunde: "bau", titel: "Outlook beim Bau" };
  zustand.tickets = [eigen, fremd];
  const ziel = document.createElement("main");
  zeigeTicket(ziel, { teile: ["2000"] });
  const blick = ziel.children.find(el => el.className === "blick");
  assert.match(blick.textContent, /Gelöst bei einem anderen Kunden: Add-In deaktiviert/);
  assert.doesNotMatch(blick.textContent, /#1001/);
  const faelle = ziel.children.find(el => el.className === "raster-detail").children[1].children
    .find(el => el.attributes["aria-labelledby"] === "t-faelle");
  assert.match(faelle.textContent, /anderen Kunden \(anonymisiert, ohne Kundendaten\)/);
  assert.doesNotMatch(faelle.textContent, /Outlook beim Bau|#1001/);
});

test("Spam-Karte: Einschätzung, Nachricht, Begründung und Entscheidung in fester Reihenfolge", t => {
  testDokument(t);
  browserGlobal(t, "location", { search: "", hash: "" });
  const vorher = zustand.tickets;
  t.after(() => { zustand.tickets = vorher; });
  zustand.tickets = [{ ...ticket({ id: 1003 }), kunde: null, beschreibung: "Postfach voll",
    ki: { modus: "llama", spam: true, begruendung: "Fordert Zugangsdaten an" } }];
  const ziel = document.createElement("main");
  zeigeSpam(ziel);
  const karte = ziel.children[1].children[0];
  assert.deepEqual(karte.children.map(el => el.className),
    ["spam-kopf", "spam-titel", "spam-absender", "spam-abschnitt", "spam-abschnitt spam-grund", "knopfreihe"]);
  assert.match(karte.children[4].textContent, /Fordert Zugangsdaten an/);
});

test("der Lagebericht bekommt nur gezählte Zahlen, keine Texte und keine Namen", async () => {
  const { lageFakten } = await import("../frontend/js/ansichten/uebersicht.js");
  const vorher = zustand.mitarbeiter;
  zustand.mitarbeiter = "marlon";
  try {
    const offen = [
      { ...ticket({ id: 1, status: "neu", seit: 400 }), kunde: "bau", zugewiesen_an: "marlon", ki: { kategorie: "Netzwerk" } },
      { ...ticket({ id: 2, status: "antwort_erhalten", prioritaet: "mittel" }), kunde: "bau", ki: { kategorie: "Netzwerk" } },
      { ...ticket({ id: 3, status: "in_bearbeitung", prioritaet: "niedrig" }), kunde: "praxis" },
    ];
    const f = lageFakten(offen, [offen[0]], [], 1, 1, jetztImTest);
    assert.deepEqual([f.offen, f.neu, f.mit_kundenantwort, f.loesbar, f.spamverdacht], [3, 1, 1, 1, 1]);
    assert.deepEqual(f.prioritaet, { sehr_hoch: 1, hoch: 0, mittel: 1, niedrig: 1 });
    assert.equal(f.kunden[0].offen, 2);
    assert.deepEqual(f.kategorien, [{ name: "Netzwerk", offen: 2 }]);
    assert.deepEqual(f.meine, { offen: 1, ueber_sla: 1, mit_kundenantwort: 0 });
    assert.ok(!JSON.stringify(f).includes("Beispielticket"));
    assert.ok(!JSON.stringify(f).includes("marlon"));
  } finally {
    zustand.mitarbeiter = vorher;
  }
});

test("Daumen schicken nur Kennung, Funktion, Wert, Modus und Ticketnummer", async (t) => {
  testDokument(t);
  const gesendet = [];
  browserGlobal(t, "fetch", async (pfad, optionen) => {
    gesendet.push([pfad, JSON.parse(optionen.body)]);
    return { ok: true, status: 200, json: async () => ({ aktiv: true, gespeichert: true }) };
  });
  const { daumen } = await import("../frontend/js/daumen.js");
  const gruppe = daumen("antwort", { ticketId: 1002, modus: "unbekannt", schluessel: "Sehr geehrte Frau Muster" });
  const [hoch, runter] = gruppe.children;
  await hoch.click();
  await runter.click();
  await runter.click();
  assert.deepEqual(gesendet.map(([, d]) => d.wert), [1, -1, 0]);
  assert.equal(gesendet[0][0], "/api/rueckmeldung");
  assert.deepEqual(Object.keys(gesendet[0][1]).sort(), ["funktion", "kennung", "modus", "ticket_id", "wert"]);
  assert.equal(gesendet[0][1].modus, null);
  assert.equal(new Set(gesendet.map(([, d]) => d.kennung)).size, 1);
  assert.ok(!JSON.stringify(gesendet).includes("Muster"));
  assert.equal(hoch.getAttribute("aria-pressed"), "false");
});
