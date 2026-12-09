// KI-Assistent: Seitenleiste rechts, von überall aufrufbar. Optional mit einem
// Ticket als Kontext. Der Verlauf bleibt nur bis zum Neuladen der Seite.

import { api } from "../api.js";
import { MAX_FRAGE } from "../config.js";
import { dokuQuellen, h, kiMarke, markdown, spamOffen, ticketNr } from "../hilfen.js";
import { meldung, neuZeichnen, zustand } from "../zustand.js";
import { anlegenUndBewerten } from "./neues-ticket.js";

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
  { thema: "Ticket anlegen (du bestätigst)", fragen: ["Leg ein Ticket an: Bau, Outlook startet nicht mehr"] },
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

// Für die Karte in der Übersicht: was der Assistent dem Support abnimmt, und ein Einstieg je Thema
export const FAEHIGKEITEN_KURZ = [
  "Prüfschritte zu IT-Problemen, ohne Doku zu durchsuchen",
  "Tickets zählen und filtern per Frage",
  "Ticket aus einer Notiz anlegen, du bestätigst",
];
export const BEISPIELE_START = [
  "Wie viele Tickets haben Priorität sehr hoch?",
  "VPN verbindet nicht. Was prüfe ich zuerst?",
  "Leg ein Ticket an: Bau, Outlook startet nicht mehr",
  "Woran erkenne ich eine Phishing-Mail?",
];

// Was der Assistent kann und was nicht, kurz für neue Nutzer
const FAEHIGKEITEN = [
  ["Ticketliste", "zählt und listet Tickets nach Priorität, Status, Kunde, Bearbeiter oder Stichwort. Das rechnet die Anwendung, nicht die KI."],
  ["IT-Fragen", "Begriffe und erste Prüfschritte aus dem lokalen Fachwissen, sonst antwortet das lokale Modell."],
  ["Im Ticket", "nächster Schritt, ähnliche gelöste Fälle (zuerst desselben Kunden, sonst anonymisiert von anderen Kunden), Angaben aus der Kundendoku mit Quelle."],
  ["Tickets anlegen", "„Leg ein Ticket an: …“ füllt Kunde, Betreff und Beschreibung als Entwurf. Gespeichert wird erst, wenn du ihn bestätigst."],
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
  fremdkunde: "Anonymisierter Fall eines anderen Kunden, ohne Kundendaten",
  ticketentwurf: "Entwurf vom lokalen Modell, gespeichert wird erst nach Bestätigung",
  ticketentwurf_regeln: "Entwurf nach Regeln (Demo-Modus), gespeichert wird erst nach Bestätigung",
};

const verlaeufe = new Map();
const entwuerfe = new Map();
let kontext = null; // Ticket oder null
const wartend = new Set();
let beispieleOffen = false; // Beispiele auch nach dem ersten Austausch wieder einblenden

let panel, liste, eingabe, kontextZeile, senden, zuvor;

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
  // Immer nur eine Seitenleiste rechts offen (Assistent oder To-dos)
  document.addEventListener("seitenpanel", (ev) => { if (ev.detail !== "assistent" && !panel.hidden) schliessen(false); });
  zeichne();
}

// Aus der Übersicht: allgemeine Frage stellen und Antwort im Assistenten zeigen
export function frageAnAssistent(frage) {
  oeffneAssistent(null);
  fragen(frage);
}

export function oeffneAssistent(ticket = null, vorgeschlageneFrage = "") {
  document.dispatchEvent?.(new CustomEvent("seitenpanel", { detail: "assistent" }));
  if (panel.hidden) zuvor = document.activeElement;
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

function schliessen(fokusZurueck = true) {
  panel.hidden = true;
  document.body.classList.remove("assistent-offen");
  if (fokusZurueck && zuvor?.isConnected) zuvor.focus();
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
      n.entwurf ? entwurfKarte(n.entwurf) : null,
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
    const herkunft = r.modus === "ticketentwurf" && r.entwurf_modus === "regeln" ? "ticketentwurf_regeln" : r.modus;
    const info = ANTWORTHERKUNFT[herkunft] || "Herkunft nicht angegeben";
    const vomModell = ["llama", "modellvorschlag", "modellrueckfrage", "kein_it_anliegen", "ticketentwurf"].includes(herkunft);
    const entwurf = r.entwurf ? { ...r.entwurf, kunde: r.entwurf.kunde || "", zustand: "offen" } : null;
    verlauf.push({ rolle: "antwort", text: r.antwort, info, vomModell, quellen: r.quellen, filter: r.filter, entwurf });
  } catch (e) {
    verlauf.push({ rolle: "fehler", text: `Fehler: ${e.message}` });
  } finally {
    clearInterval(uhr);
    wartend.delete(id);
    if (!panel.hidden && kontext?.id === id) zeichne();
  }
}

// --- Ticket anlegen aus einem Entwurf ------------------------------------------
// Der Entwurf kommt vom Modell (bzw. im Demo-Modus aus Regeln). Gespeichert wird erst
// mit „Ticket anlegen“, vorher kann alles geändert werden. Änderungen bleiben im Entwurf,
// auch wenn der Verlauf neu gezeichnet wird.
function entwurfKarte(e) {
  if (e.zustand === "angelegt") {
    return h("div", { class: "entwurf entwurf-fertig" },
      h("span", {}, `✓ ${ticketNr(e.ticketId)} angelegt`),
      h("a", { class: "knopf-chip", href: `#/ticket/${e.ticketId}` }, "Ticket öffnen"));
  }
  if (e.zustand === "verworfen") return h("div", { class: "entwurf entwurf-fertig gedimmt" }, "Entwurf verworfen");

  const kunde = h("select", { required: true, "aria-label": "Kunde" },
    h("option", { value: "", disabled: true, selected: !e.kunde }, "Kunde wählen"),
    zustand.kunden.map((k) => h("option", { value: k.kunde, selected: k.kunde === e.kunde }, k.name)),
    h("option", { value: "_ohne", selected: e.kunde === "_ohne" }, "Unbekannter Absender"));
  const titel = h("input", { type: "text", required: true, maxlength: 200, value: e.titel, placeholder: "Kurze Zusammenfassung" });
  const text = h("textarea", { required: true, rows: 4, maxlength: 5000, placeholder: "Was ist das Problem?" });
  text.value = e.beschreibung;
  const bewerten = h("input", { type: "checkbox", checked: e.bewerten !== false });
  const anlegen = h("button", { class: "knopf knopf-ki", type: "submit" }, "✦ Ticket anlegen");
  const verwerfen = h("button", { class: "knopf", type: "button" }, "Verwerfen");

  kunde.addEventListener("change", () => { e.kunde = kunde.value; });
  titel.addEventListener("input", () => { e.titel = titel.value; });
  text.addEventListener("input", () => { e.beschreibung = text.value; });
  bewerten.addEventListener("change", () => { e.bewerten = bewerten.checked; });
  verwerfen.addEventListener("click", () => {
    e.zustand = "verworfen";
    zeichne();
  });

  const formular = h("form", { class: "formular entwurf", "aria-label": "Entwurf für ein neues Ticket" },
    h("p", { class: "entwurf-titel" }, kiMarke("Entwurf"), " Neues Ticket"),
    h("label", {}, "Kunde", kunde),
    h("label", {}, "Betreff", titel),
    h("label", {}, "Beschreibung", text),
    zustand.kiStatus?.auto_bewertung
      ? h("p", { class: "klein gedimmt" }, "✦ Die KI bewertet das Ticket nach dem Anlegen automatisch.")
      : h("label", { class: "inline" }, bewerten, " ", h("span", { class: "ki-marke" }, "✦ KI-Bewertung"), " danach starten"),
    h("div", { class: "knopfreihe" }, anlegen, verwerfen));

  formular.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!formular.reportValidity()) return;
    anlegen.disabled = verwerfen.disabled = true;
    anlegen.textContent = "Lege an …";
    try {
      const t = await anlegenUndBewerten({
        kunde: kunde.value === "_ohne" ? null : kunde.value,
        titel: titel.value.trim(),
        beschreibung: text.value.trim(),
      }, { bewerten: bewerten.checked, fortschritt: (stand) => { anlegen.textContent = stand; } });
      Object.assign(e, { zustand: "angelegt", ticketId: t.id });
      neuZeichnen(); // Ticketliste und Übersicht zeigen das neue Ticket gleich
      meldung(spamOffen(t) ? `Ticket ${ticketNr(t.id)} liegt unter Spam / Werbung.` : `Ticket ${ticketNr(t.id)} angelegt`, "erfolg");
      if (!panel.hidden) zeichne();
    } catch (fehler) {
      meldung(fehler.message, "fehler");
      anlegen.disabled = verwerfen.disabled = false;
      anlegen.textContent = "✦ Ticket anlegen";
    }
  });
  return formular;
}
