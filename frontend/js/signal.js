// Signal bei neuen Tickets: Randleuchten wie bei Siri, auf Wunsch ein Ton.
// Einstellungen über die Glocke oben rechts, gespeichert nur in diesem Browser.
//
// Töne werden im Browser erzeugt (Web Audio), es wird nichts nachgeladen.
// "Systemmitteilung" nutzt die Mitteilungen des Betriebssystems mit dessen
// Standardton. Die Mitteilung enthält nur die Ticketnummer, keinen Betreff,
// damit nichts aus dem Ticket in der Mitteilungszentrale landet.

import { h } from "./hilfen.js";
import { lokalLesen, lokalSchreiben, meldung } from "./zustand.js";

export const TOENE = {
  aus: "Kein Ton",
  ping: "Ping",
  glocke: "Glocke",
  sanft: "Sanft",
  aufsteigend: "Aufsteigend",
  system: "Systemmitteilung (Ton vom Betriebssystem)",
};

const STANDARD = { rand: true, ton: "aus" };
const DAUER_MS = 2600;

let einstellungen = { ...STANDARD, ...lokalLesen("signal", {}) };
if (!TOENE[einstellungen.ton]) einstellungen.ton = STANDARD.ton;

let audio = null;
let randEl = null;

// --- Randleuchten -------------------------------------------------------------
export function randLeuchten() {
  // Im Hintergrund-Tab sieht es niemand: dann beim Zurückkommen leuchten
  if (document.hidden) {
    document.addEventListener("visibilitychange", randLeuchten, { once: true });
    return;
  }
  if (!randEl) {
    randEl = h("div", { class: "rand-licht", "aria-hidden": "true" },
      h("div", { class: "rand-licht-schein" }, h("span", {})),
      h("span", { class: "rand-licht-linie" }));
    document.body.append(randEl);
  }
  randEl.classList.remove("aktiv");
  void randEl.offsetWidth; // Animation neu starten, auch wenn sie noch läuft
  randEl.classList.add("aktiv");
  clearTimeout(randEl.timer);
  randEl.timer = setTimeout(() => randEl.classList.remove("aktiv"), DAUER_MS);
}

// --- Töne ---------------------------------------------------------------------
function audioKontext() {
  const Kontext = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Kontext) return null;
  audio ??= new Kontext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
  return audio;
}

// Ein Ton mit weichem Ein- und Ausklang
function note(ctx, frequenz, start, dauer, { form = "sine", lautstaerke = 0.2, anschlag = 0.01 } = {}) {
  const osz = ctx.createOscillator();
  const pegel = ctx.createGain();
  const t0 = ctx.currentTime + start;
  osz.type = form;
  osz.frequency.setValueAtTime(frequenz, t0);
  pegel.gain.setValueAtTime(0.0001, t0);
  pegel.gain.exponentialRampToValueAtTime(lautstaerke, t0 + anschlag);
  pegel.gain.exponentialRampToValueAtTime(0.0001, t0 + dauer);
  osz.connect(pegel).connect(ctx.destination);
  osz.start(t0);
  osz.stop(t0 + dauer + 0.05);
}

const KLAENGE = {
  ping: (ctx) => {
    note(ctx, 1318.5, 0, 0.35, { lautstaerke: 0.22 });
    note(ctx, 1975.5, 0.06, 0.4, { lautstaerke: 0.1 });
  },
  glocke: (ctx) => {
    note(ctx, 659.3, 0, 1.4, { lautstaerke: 0.22 });
    note(ctx, 1318.5, 0, 0.9, { lautstaerke: 0.06 });
    note(ctx, 830.6, 0.2, 1.6, { lautstaerke: 0.2 });
    note(ctx, 1661.2, 0.2, 1.0, { lautstaerke: 0.05 });
  },
  sanft: (ctx) => {
    for (const f of [523.3, 659.3, 784]) note(ctx, f, 0, 1.1, { form: "triangle", lautstaerke: 0.07, anschlag: 0.06 });
  },
  aufsteigend: (ctx) => {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => note(ctx, f, i * 0.07, 0.45, { lautstaerke: 0.14 }));
  },
};

export function spieleTon(name = einstellungen.ton) {
  const klang = KLAENGE[name];
  const ctx = klang && audioKontext();
  if (ctx) klang(ctx);
}

function systemMitteilung(tickets) {
  if (!("Notification" in globalThis) || Notification.permission !== "granted") {
    spieleTon("ping");
    return;
  }
  const titel = tickets.length === 1 ? `Neues Ticket #${tickets[0].id}` : `${tickets.length} neue Tickets`;
  const mitteilung = new Notification(titel, { body: "Helpdesk-Dashboard", tag: "lf12-neues-ticket", silent: false });
  mitteilung.onclick = () => {
    globalThis.focus();
    location.hash = `#/ticket/${tickets[0].id}`;
    mitteilung.close();
  };
}

// --- Aufruf, wenn neue Tickets da sind -----------------------------------------
export function neueTicketsMelden(tickets) {
  if (!tickets.length) return;
  if (einstellungen.rand) randLeuchten();
  if (einstellungen.ton === "system") systemMitteilung(tickets);
  else spieleTon();
  const erstes = tickets[0];
  meldung(
    tickets.length === 1 ? `Neues Ticket #${erstes.id}: ${erstes.titel}` : `${tickets.length} neue Tickets`,
    "neu",
    { href: `#/ticket/${erstes.id}`, text: "Öffnen" },
  );
}

// --- Einstellungen (Glocke in der Kopfzeile) -------------------------------------
function speichern(aenderung) {
  einstellungen = { ...einstellungen, ...aenderung };
  lokalSchreiben("signal", einstellungen);
}

async function systemErlauben() {
  if (!("Notification" in globalThis)) {
    meldung("Dieser Browser kann keine Systemmitteilungen anzeigen.", "fehler");
    return false;
  }
  const erlaubnis = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (erlaubnis !== "granted") {
    meldung("Systemmitteilungen sind für diese Seite nicht erlaubt (Browser- bzw. Systemeinstellungen).", "fehler");
    return false;
  }
  return true;
}

export function initSignal() {
  // Browser spielen Töne erst nach einer Bedienung ab. Safari zählt nicht jedes
  // Ereignis als Bedienung, deshalb bei mehreren freischalten, bis der Ton läuft.
  const BEDIENUNG = ["pointerup", "click", "keydown", "touchend"];
  const freischalten = () => {
    const ctx = audioKontext();
    if (ctx?.state === "running") for (const art of BEDIENUNG) removeEventListener(art, freischalten, true);
  };
  for (const art of BEDIENUNG) addEventListener(art, freischalten, true);

  const rand = h("input", { type: "checkbox", checked: einstellungen.rand });
  rand.addEventListener("change", () => speichern({ rand: rand.checked }));

  const ton = h("select", { title: "Ton bei neuen Tickets" },
    Object.entries(TOENE).map(([wert, text]) => h("option", { value: wert, selected: wert === einstellungen.ton }, text)));
  ton.addEventListener("change", async () => {
    if (ton.value === "system" && !(await systemErlauben())) {
      ton.value = einstellungen.ton;
      return;
    }
    speichern({ ton: ton.value });
    if (ton.value !== "system") spieleTon(ton.value);
  });

  const testen = h("button", { type: "button", class: "knopf knopf-ki voll" }, "✦ Vorschau");
  testen.addEventListener("click", () => {
    randLeuchten();
    if (einstellungen.ton === "system") systemMitteilung([{ id: "Vorschau" }]);
    else spieleTon();
  });

  const menue = h("details", { class: "signal" },
    h("summary", { class: "signal-knopf", title: "Signal bei neuen Tickets", "aria-label": "Signal bei neuen Tickets" },
      glockeSymbol()),
    h("div", { class: "signal-feld" },
      h("p", { class: "signal-titel" }, "Bei neuen Tickets"),
      h("label", { class: "signal-zeile" }, rand, h("span", {}, "Bildschirmrand leuchten")),
      h("label", { class: "signal-zeile signal-ton" }, h("span", {}, "Ton"), ton),
      testen,
      h("p", { class: "signal-hinweis" }, "Gilt nur in diesem Browser. Prüfung alle 10 Sekunden.")));

  addEventListener("click", (e) => {
    if (menue.open && !menue.contains(e.target)) menue.open = false;
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menue.open) menue.open = false;
  });

  document.getElementById("neues-ticket")?.before(menue);
}

function glockeSymbol() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of ["M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z", "M10 20.5a2 2 0 0 0 4 0"]) {
    const pfad = document.createElementNS(ns, "path");
    pfad.setAttribute("d", d);
    svg.append(pfad);
  }
  return svg;
}
