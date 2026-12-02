// KI-Assistent: Seitenleiste rechts, von überall aufrufbar. Optional mit einem
// Ticket als Kontext. Der Verlauf bleibt nur bis zum Neuladen der Seite.

import { api } from "../api.js";
import { MAX_FRAGE } from "../config.js";
import { dokuQuellen, h, kiMarke, markdown, ticketNr } from "../hilfen.js";

// Beispielfragen zum Anklicken, nach Thema gruppiert. Nur Fragen, die mit den
// lokalen Daten eine sinnvolle Antwort bekommen (auch im Demo-Modus geprüft).
const BEISPIELE_ALLGEMEIN = [
  { thema: "Ticketliste (gezählt ohne KI)", fragen: [
    "Wie viele Tickets haben Priorität sehr hoch?",
    "Welche Tickets sind nicht zugewiesen?",
    "Gibt es Tickets zu VPN?",
  ] },
  { thema: "Prüfschritte und Wissen", fragen: [
    "Outlook startet nicht. Was kann ich prüfen?",
    "VPN verbindet nicht. Was prüfe ich zuerst?",
    "Wie leere ich die Druckwarteschlange auf einem Windows-Server?",
    "Woran erkenne ich eine Phishing-Mail?",
    "Was ist DNS?",
  ] },
  { thema: "Datenschutz", fragen: ["Wo finde ich Zugangsdaten?"] },
];
const BEISPIELE_TICKET = [
  { thema: "Zu diesem Ticket", fragen: ["Was ist der nächste Schritt?", "Gibt es einen ähnlichen gelösten Fall?"] },
  { thema: "Kundendokumentation", fragen: [
    "Welches Gateway hat der Kunde?",
    "Welche Drucker sind beim Kunden dokumentiert?",
    "Wo finde ich die Zugangsdaten?",
  ] },
  { thema: "Ticketliste (gezählt ohne KI)", fragen: ["Wie viele offene Tickets hat dieser Kunde?"] },
];

// Was der Assistent kann und was nicht, kurz für neue Nutzer
const FAEHIGKEITEN = [
  ["Ticketliste", "zählt und listet Tickets nach Priorität, Status, Kunde, Bearbeiter oder Stichwort. Das rechnet die Anwendung, nicht die KI."],
  ["IT-Fragen", "Begriffe und erste Prüfschritte aus dem lokalen Fachwissen, sonst antwortet das lokale Modell."],
  ["Im Ticket", "nächster Schritt, ähnliche gelöste Fälle desselben Kunden, Angaben aus der Kundendoku mit Quelle."],
  ["Nicht möglich", "Zugangsdaten anzeigen, Live-Werte von Kundensystemen abrufen, Tickets ändern."],
];

const ANTWORTHERKUNFT = {
  mock: "Demo-Modus",
  llama: "Antwort vom lokalen Modell",
  fachdialog: "Prüfanleitung aus dem Fachwissen",
  fachnotiz: "Prüfanleitung aus dem Fachwissen",
  modellvorschlag: "Prüfschritt vom lokalen Modell",
  modellrueckfrage: "Rückfrage vom lokalen Modell",
  standardpruefung: "Allgemeine Prüfhilfe",
  doku: "Aus der Kundendokumentation",
  wissen: "Aus dem lokalen Fachwissen",
  wikipedia: "Aus dem lokalen Wikipedia-Bestand",
  ticket: "Hinweis zum Ticket",
  suche: "Ergebnis der lokalen Suche",
  themenfremd: "Hinweis zum Themenbereich",
  unklarer_bezug: "Rückfrage zum Themenbereich",
  rueckfrage: "Rückfrage zur Eingabe",
  kein_it_anliegen: "Einordnung vom lokalen Modell: kein IT-Anliegen",
  ticketliste: "Gezählt aus der Ticketliste, ohne KI",
};

const verlaeufe = new Map();
const entwuerfe = new Map();
let kontext = null; // Ticket oder null
const wartend = new Set();
let beispieleOffen = false; // Beispiele auch nach dem ersten Austausch wieder einblenden

let panel, liste, eingabe, kontextZeile, senden;

export function initAssistent() {
  panel = document.getElementById("assistent");
  liste = h("div", { class: "chat", role: "log", "aria-live": "polite" });
  kontextZeile = h("div", { class: "kontext" });
  eingabe = h("textarea", {
    rows: 3, maxlength: MAX_FRAGE,
    "aria-label": "Frage an die KI",
  });
  eingabe.addEventListener("input", () => entwuerfe.set(kontext?.id, eingabe.value));
  senden = h("button", { class: "knopf knopf-ki", type: "submit" }, "Senden");

  const formular = h("form", { class: "chat-eingabe" }, eingabe, senden);
  formular.addEventListener("submit", (ev) => {
    ev.preventDefault();
    fragen(eingabe.value);
  });
  eingabe.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
      ev.preventDefault();
      fragen(eingabe.value);
    }
  });

  panel.append(
    h("div", { class: "assistent-kopf" },
      h("h2", {}, kiMarke("KI-Assistent")),
      h("div", { class: "assistent-kopf-knoepfe" },
        h("button", {
          class: "knopf-klein knopf-beispiele", type: "button", title: "Beispielfragen und was der Assistent kann",
          onclick: () => { beispieleOffen = !beispieleOffen; zeichne(); },
        }, "Was kann ich fragen?"),
        h("button", { class: "knopf-klein", "aria-label": "KI-Assistent schließen", onclick: schliessen }, "×"))),
    kontextZeile, liste, formular,
    h("p", { class: "klein gedimmt assistent-fuss" },
      "Antworten der KI können falsch sein. Die Anfrage geht nur an den lokalen KI-Server."));

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !panel.hidden && !document.querySelector("dialog[open]")) schliessen();
  });
  zeichne();
}

export function oeffneAssistent(ticket = null, vorgeschlageneFrage = "") {
  kontext = ticket;
  panel.hidden = false;
  document.body.classList.add("assistent-offen");
  eingabe.value = entwuerfe.get(ticket?.id) || vorgeschlageneFrage;
  if (eingabe.value) entwuerfe.set(ticket?.id, eingabe.value);
  zeichne();
  eingabe.focus();
}

export function aktualisiereAssistent(ticket) {
  if (panel.hidden) return;
  if (ticket === undefined) {
    schliessen();
    return;
  }
  if (kontext?.id === ticket?.id) return;
  kontext = ticket;
  eingabe.value = entwuerfe.get(ticket?.id) || "";
  zeichne();
}

function schliessen() {
  panel.hidden = true;
  document.body.classList.remove("assistent-offen");
  document.getElementById("assistent-oeffnen").focus();
}

function zeichne() {
  const id = kontext?.id;
  const verlauf = verlaeufe.get(id) || [];
  senden.disabled = wartend.has(id);
  eingabe.placeholder = kontext ? "Frage zu diesem Ticket …" : "Allgemeine IT-Frage stellen …";
  kontextZeile.textContent = kontext ? `${ticketNr(id)} ${kontext.titel}` : "Allgemeine IT-Hilfe";

  liste.replaceChildren();
  for (const n of verlauf) {
    liste.append(h("div", { class: `blase blase-${n.rolle}${n.vomModell ? " blase-modell" : ""}` },
      n.rolle === "antwort" ? h("div", { class: "md" }, markdown(n.text)) : h("p", {}, n.text),
      n.filter ? h("a", { class: "knopf-chip listenlink", href: listenAdresse(n.filter) },
        n.filter.ansicht === "spam" ? "Spam-Prüfung öffnen" : "In der Ticketliste öffnen") : null,
      n.quellen?.length ? h("details", { class: "chat-quellen" },
        h("summary", {}, n.quellen.length === 1 ? "1 Quelle" : `${n.quellen.length} Quellen`),
        dokuQuellen(n.quellen, n.text)) : null,
      n.info ? h("span", { class: "blase-info" }, n.vomModell ? kiMarke(n.info) : n.info) : null));
  }
  if (!verlauf.length || beispieleOffen) liste.append(beispiele());
  if (wartend.has(id)) {
    liste.append(h("div", { class: "blase blase-wartet" }, h("span", { class: "punkte" }, "Antwort wird vorbereitet"), h("span", { class: "sekunden" })));
  }
  const letzte = liste.lastElementChild;
  if (letzte) liste.scrollTop += letzte.getBoundingClientRect().top - liste.getBoundingClientRect().top - 8;
}

// Beispielfragen nach Thema, darüber kurz, was der Assistent kann
function beispiele() {
  const gruppen = kontext ? BEISPIELE_TICKET : BEISPIELE_ALLGEMEIN;
  return h("div", { class: "chat-leer beispiele" },
    h("details", { class: "faehigkeiten", open: beispieleOffen },
      h("summary", {}, "Was kann der Assistent?"),
      h("dl", {}, FAEHIGKEITEN.flatMap(([titel, text]) => [h("dt", {}, titel), h("dd", {}, text)]))),
    gruppen.map((g) => h("div", { class: "beispiel-gruppe" },
      h("p", { class: "beispiel-thema" }, g.thema),
      h("div", { class: "vorschlaege" },
        g.fragen.map((v) => h("button", { class: "knopf-chip", type: "button", onclick: () => fragen(v) }, v))))));
}

// Filter der Antwort zur Ticketliste als Adresse im Dashboard
export function listenAdresse(filter) {
  if (filter.ansicht === "spam") return "#/spam";
  const abfrage = new URLSearchParams(Object.entries(filter).filter(([, wert]) => wert));
  return `#/tickets${abfrage.toString() ? `?${abfrage}` : ""}`;
}

async function fragen(text) {
  const frage = text.trim();
  const id = kontext?.id;
  if (!frage || wartend.has(id)) return;
  beispieleOffen = false;
  if (!verlaeufe.has(id)) verlaeufe.set(id, []);
  const verlauf = verlaeufe.get(id);
  const vorherigeFragen = verlauf.filter(n => n.rolle === "ich" && n.alsKontext).slice(-6).map(n => n.text);
  eingabe.value = "";
  entwuerfe.delete(id);
  const nachricht = { rolle: "ich", text: frage, alsKontext: false };
  verlauf.push(nachricht);
  wartend.add(id);
  zeichne();

  const start = Date.now();
  const uhr = setInterval(() => {
    const el = liste.querySelector(".sekunden");
    if (el && kontext?.id === id) el.textContent = ` ${Math.round((Date.now() - start) / 1000)} s`;
  }, 500);

  try {
    const r = id == null ? await api.frage(frage) : await api.frageTicket(id, frage, vorherigeFragen);
    nachricht.alsKontext = !["themenfremd", "unklarer_bezug"].includes(r.modus);
    const info = ANTWORTHERKUNFT[r.modus] || "Herkunft nicht angegeben";
    const vomModell = ["llama", "modellvorschlag", "modellrueckfrage", "kein_it_anliegen"].includes(r.modus);
    verlauf.push({ rolle: "antwort", text: r.antwort, info, vomModell, quellen: r.quellen, filter: r.filter });
  } catch (e) {
    verlauf.push({ rolle: "fehler", text: `Fehler: ${e.message}` });
  } finally {
    clearInterval(uhr);
    wartend.delete(id);
    if (!panel.hidden && kontext?.id === id) zeichne();
  }
}
