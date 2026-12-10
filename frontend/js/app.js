// Einstieg: Navigation (Router), Kopfzeile, KI-Status.
// Die einzelnen Ansichten liegen in js/ansichten/.

import { api } from "./api.js";
import { NEUE_TICKETS_ABFRAGE_MS, STATUS_ABFRAGE_MS } from "./config.js";
import { h, istDemoZeit, istImSpamfilter, jetzt, formatZeit, leeren, spamOffen } from "./hilfen.js";
import {
  anzeigeName, ladeDaten, meldung, mitarbeiterListe, mitarbeiterSetzen, setzeNeuMelder, setzeZeichner, zustand,
} from "./zustand.js";
import { initSignal, neueTicketsMelden } from "./signal.js";
import { zeigeUebersicht } from "./ansichten/uebersicht.js";
import { zeigeTickets } from "./ansichten/tickets.js";
import { zeigeTicket } from "./ansichten/ticket.js";
import { zeigeSpam } from "./ansichten/spam.js";
import { oeffneNeuesTicket } from "./ansichten/neues-ticket.js";
import { aktualisiereAssistent, frageAnAssistent, initAssistent, oeffneAssistent } from "./ansichten/assistent.js";
import { zeigeKiQualitaet } from "./ansichten/ki-qualitaet.js";
import { initTodos, oeffneTodos, zeichneTodos } from "./ansichten/todos.js";
import { initTheme } from "./theme.js";
import { merkeZustand, staffeln, uebergang, zaehleHoch } from "./bewegung.js";
import { aktualisiereScrollKanten, initScrollKanten } from "./scrollkanten.js";
import { fokusZurueck, initTastatur, merkeFokus } from "./tastatur.js";

const ANSICHTEN = {
  uebersicht: { titel: "Übersicht", zeige: zeigeUebersicht },
  tickets: { titel: "Tickets", zeige: zeigeTickets },
  ticket: { titel: "Ticket", zeige: zeigeTicket, nav: "tickets" },
  spam: { titel: "Spam / Werbung", zeige: zeigeSpam },
  ki: { titel: "KI-Qualität", zeige: zeigeKiQualitaet },
};

// "#/tickets?status=neu" -> { name: "tickets", teile: [], abfrage: URLSearchParams }
function leseAdresse() {
  const [pfad, abfrage = ""] = location.hash.replace(/^#\/?/, "").split("?");
  const [name, ...teile] = pfad.split("/").filter(Boolean);
  return { name: ANSICHTEN[name] ? name : "uebersicht", teile, abfrage: new URLSearchParams(abfrage) };
}

function ticketFuerAssistent() {
  const { name, teile } = leseAdresse();
  if (name !== "ticket") return null;
  const ticket = zustand.tickets.find(t => t.id === Number(teile[0]));
  return ticket && istImSpamfilter(ticket) ? null : ticket;
}

function synchronisiereAssistent() {
  aktualisiereAssistent(ticketFuerAssistent());
}

let zeichnet = false;
let nochmal = null; // Wunsch zum Neuzeichnen, während gerade gezeichnet wird
let letzteAnsicht = null; // für die Auftritt-Animation nur beim Wechsel der Ansicht

function darfAnsichtAktualisieren() {
  return ["uebersicht", "spam", "ki"].includes(leseAdresse().name)
    && !document.activeElement?.closest("#inhalt :focus, #mitarbeiter, #assistent")
    && !document.querySelector("dialog[open], #inhalt button:disabled");
}

async function zeichnen({ neuLaden = true, imHintergrund = false } = {}) {
  if (imHintergrund && (zeichnet || document.hidden)) return;
  if (zeichnet) {
    nochmal = { neuLaden: neuLaden || nochmal?.neuLaden };
    return;
  }
  zeichnet = true;
  const ziel = document.getElementById("inhalt");
  const adresse = leseAdresse();
  const ansicht = ANSICHTEN[adresse.name];

  for (const a of document.querySelectorAll("#nav a")) {
    const aktiv = a.dataset.ansicht === (ansicht.nav || adresse.name);
    a.classList.toggle("aktiv", aktiv);
    if (aktiv) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }

  try {
    if (neuLaden) await ladeDaten();
    synchronisiereAssistent();
    aktualisiereSpamZaehler();
    if (imHintergrund && (!darfAnsichtAktualisieren() || adresse.name !== leseAdresse().name)) return;
    aktualisiereKopf();
    const schluessel = `${adresse.name}/${adresse.teile.join("/")}`;
    const auftritt = !imHintergrund && schluessel !== letzteAnsicht;
    // Erstes Zeichnen nach dem Laden: große Startanimation, sonst kurzes Einblenden
    const start = auftritt && letzteAnsicht === null;
    letzteAnsicht = schluessel;
    const vorher = auftritt ? null : merkeZustand(ziel);
    const fokus = auftritt ? null : merkeFokus(ziel);
    document.body.dataset.ansicht = adresse.name;
    ziel.classList.toggle("auftritt", auftritt);
    ziel.classList.toggle("auftritt-start", start);
    leeren(ziel);
    const titel = await ansicht.zeige(ziel, adresse);
    setzeTitel(titel || ansicht.titel);
    if (auftritt) {
      staffeln(ziel);
      zaehleHoch(ziel, start ? { dauer: 900, verzoegerung: 150 } : {});
    } else {
      uebergang(ziel, vorher)?.then(() => aktualisiereScrollKanten(ziel));
      fokusZurueck(ziel, fokus);
    }
    aktualisiereScrollKanten(ziel);
  } catch (fehler) {
    if (imHintergrund) return;
    leeren(ziel);
    ziel.append(
      h("div", { class: "karte leer-zustand" },
        h("h2", {}, "Daten konnten nicht geladen werden"),
        h("p", {}, fehler.message),
        h("button", { class: "knopf", onclick: () => zeichnen() }, "Erneut versuchen")),
    );
  } finally {
    zeichnet = false;
    if (nochmal) {
      const wunsch = nochmal;
      nochmal = null;
      zeichnen(wunsch);
    }
  }
}

function setzeTitel(titel) {
  document.getElementById("seitentitel").textContent = titel;
  document.title = `${titel} · Helpdesk-Dashboard`;
}

function aktualisiereSpamZaehler() {
  const anzahl = zustand.tickets.filter(spamOffen).length;
  const zaehler = document.getElementById("spam-zaehler");
  zaehler.textContent = anzahl;
  zaehler.hidden = anzahl === 0;
}

function aktualisiereKopf() {
  const auswahl = document.getElementById("mitarbeiter");
  leeren(auswahl);
  auswahl.append(h("option", { value: "" }, "Mitarbeiter wählen"));
  for (const m of mitarbeiterListe()) {
    auswahl.append(h("option", { value: m, selected: m === zustand.mitarbeiter }, anzeigeName(m)));
  }
}

async function pruefeKiStatus() {
  const el = document.getElementById("ki-status");
  const fuss = document.getElementById("fuss-modell");
  try {
    const s = await api.status();
    zustand.kiStatus = s;
    const chatname = s.chat_datei || s.ki_modell;
    fuss.title = chatname || "";
    const beratung = s.beratung_datei || s.beratung_modell;
    if (s.ki_modus === "mock") {
      el.textContent = "KI: Mock";
      el.className = "ki-status ki-mock";
      el.title = "Beispielantworten ohne KI-Server (KI_MOCK=true in der .env)";
      fuss.textContent = "KI im Mock-Modus (Beispielantworten)";
    } else if ((s.ki_erreichbar && (s.embedding_erreichbar === false || s.beratung_erreichbar === false))
        || (!s.ki_erreichbar && s.beratung_erreichbar)) {
      const aus = [!s.ki_erreichbar && "Ticketbewertung", s.embedding_erreichbar === false && "Fallsuche",
        s.beratung_erreichbar === false && "Beratungsmodell"].filter(Boolean);
      el.textContent = "KI eingeschränkt";
      el.className = "ki-status ki-mock";
      el.title = `Zurzeit nicht erreichbar: ${aus.join(", ")}`;
      fuss.textContent = chatname ? `KI: ${chatname}` : "";
    } else if (s.ki_erreichbar) {
      el.textContent = "KI online";
      el.className = "ki-status ki-online";
      el.title = [chatname && `Ticketbewertung: ${chatname}`, beratung && `Beratung: ${beratung}`,
        s.embedding_datei && `Fallsuche: ${s.embedding_datei}`]
        .filter(Boolean).join("\n") || "Lokaler llama-server erreichbar";
      fuss.textContent = chatname ? `KI: ${chatname}` : "KI: llama.cpp";
    } else {
      el.textContent = "KI nicht erreichbar";
      el.className = "ki-status ki-aus";
      el.title = "Backend läuft, aber der llama-server antwortet nicht";
      fuss.textContent = "";
    }
  } catch {
    zustand.kiStatus = null;
    el.textContent = "Backend nicht erreichbar";
    el.className = "ki-status ki-aus";
    el.title = "";
    fuss.textContent = "";
  }
}

function start() {
  setzeZeichner(() => zeichnen({ neuLaden: false }));

  document.getElementById("neues-ticket").addEventListener("click", oeffneNeuesTicket);
  document.getElementById("todos-oeffnen").addEventListener("click", oeffneTodos);
  // Frage an die KI aus der Kopfzeile: im Ticket mit dem Ticket als Kontext, sonst allgemein
  document.getElementById("ki-frage").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const feld = document.getElementById("ki-frage-text");
    const frage = feld.value.trim();
    feld.value = "";
    const ticket = ticketFuerAssistent();
    if (!frage) oeffneAssistent(ticket || null);
    else if (ticket) { oeffneAssistent(ticket, frage); document.querySelector("#assistent form")?.requestSubmit(); }
    else frageAnAssistent(frage);
  });
  document.getElementById("mitarbeiter").addEventListener("change", (e) => {
    mitarbeiterSetzen(e.target.value);
    zeichneTodos();
    meldung(e.target.value ? `Angemeldet als ${anzeigeName(e.target.value)}` : "Kein Mitarbeiter gewählt");
    zeichnen({ neuLaden: false });
  });

  if (istDemoZeit()) {
    const el = document.getElementById("demo-zeit");
    el.textContent = `Demo-Zeit: ${formatZeit(jetzt().toISOString())}`;
    el.title = "Feste Uhrzeit für die Demo (Adresse ?jetzt=... oder DEMO_JETZT in config.js)";
    el.hidden = false;
  }

  initTheme();
  initScrollKanten(document.getElementById("inhalt"));
  initTastatur(document.getElementById("inhalt"));
  initAssistent();
  initTodos();
  synchronisiereAssistent();
  window.addEventListener("hashchange", () => {
    synchronisiereAssistent();
    zeichnen();
    document.getElementById("inhalt").focus({ preventScroll: true });
  });

  // Neue Tickets: Randleuchten, Ton, Meldung. Spam im Filter löst nichts aus.
  initSignal();
  setzeNeuMelder((neu) => {
    neueTicketsMelden(neu.filter((t) => !istImSpamfilter(t)));
    // In der Ticketliste die neuen Karten gleich zeigen, wenn niemand gerade tippt
    // Nicht während eine Karte gezogen wird (board-ziehen.js), sonst verschwindet sie unter der Maus
    if (leseAdresse().name === "tickets" && !document.hidden && !document.body.classList.contains("zieht")
      && !document.activeElement?.closest("#inhalt input, #inhalt select")
      && !document.querySelector("dialog[open]")) zeichnen({ neuLaden: false });
  });

  pruefeKiStatus();
  setInterval(pruefeKiStatus, STATUS_ABFRAGE_MS);
  setInterval(() => {
    if (document.hidden) ladeDaten().catch(() => {});
    else zeichnen({ imHintergrund: true });
  }, NEUE_TICKETS_ABFRAGE_MS);
  zeichnen();
}

start();
