import { initTheme } from "../js/theme.js";
// Mockup "Ticketansicht Neu": nur Bedienung im Browser, nichts wird gespeichert.
// Änderungen (Status, Priorität, Zuweisung) gelten sofort, mit Rückgängig, wie beim Board.
const PHASEN = ["Neu", "In Bearbeitung", "Warten auf Kunde", "Antwort erhalten", "Geparkt", "Geschlossen"];
const LEUTE = ["Marlon", "Jennan", "Ricardo", "Linus"];
const PRIOS = ["Sehr hoch", "Hoch", "Mittel", "Niedrig"];
const zustand = { phase: 0, person: null, prio: "Sehr hoch", prioKi: true };
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const jetzt = () => new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const verlauf = [
  { wer: "System", wann: "19.11. 07:35", text: "Ticket erstellt" },
  { wer: "✦ KI", wann: "19.11. 07:35", text: "Priorität Sehr hoch, Kategorie Hardware", ki: true },
];
function zeigeVerlauf() {
  $("verlauf").replaceChildren(...[...verlauf].reverse().map((e) => {
    const li = el("li", "mk-eintrag");
    const av = el("span", "mk-avatar" + (e.ki ? " ki" : e.wer === "System" ? " system" : ""), e.ki ? "✦" : e.wer[0]);
    const r = el("div"); const k = el("div");
    k.append(el("span", "mk-wer", e.wer), el("span", "mk-wann", e.wann));
    r.append(k, el("p", "mk-text", e.text)); li.append(av, r); return li;
  }));
}

let toastZeit;
function aendern(text, rueckgaengig) {
  verlauf.push({ wer: zustand.person || "Marlon", wann: jetzt(), text }); zeigeAlles();
  const t = $("toast"); t.replaceChildren(el("span", "", text));
  const b = el("button", "mk-toast-knopf", "Rückgängig"); b.type = "button";
  b.addEventListener("click", () => { rueckgaengig(); verlauf.pop(); zeigeAlles(); t.hidden = true; });
  t.append(b); t.hidden = false; clearTimeout(toastZeit); toastZeit = setTimeout(() => { t.hidden = true; }, 6000);
}

function zeigePhasen() {
  $("phasen").replaceChildren(...PHASEN.map((p, i) => {
    const b = el("button", "mk-phase" + (i < zustand.phase ? " erledigt" : ""), p); b.type = "button";
    if (i === zustand.phase) b.setAttribute("aria-current", "step");
    b.addEventListener("click", () => {
      if (i === zustand.phase) return;
      if (p === "Geschlossen" && (!$("ursache").value.trim() || !$("loesungsweg").value.trim())) {
        oeffneReiter("loesung"); $("ursache").focus();
        return hinweis("Zum Schließen bitte Ursache und Lösungsweg ausfüllen.");
      }
      const alt = zustand.phase; zustand.phase = i;
      aendern(`Status: ${PHASEN[alt]} → ${p}`, () => { zustand.phase = alt; });
    });
    return b;
  }));
  $("status-abzeichen").textContent = PHASEN[zustand.phase];
}
function hinweis(text) { const t = $("toast"); t.replaceChildren(el("span", "", text)); t.hidden = false; clearTimeout(toastZeit); toastZeit = setTimeout(() => { t.hidden = true; }, 4000); }

// Klickbares Feld mit Dropdown (Zuweisen und Priorität)
function auswahl(ziel, { werte, aktuell, anzeige, waehlen }) {
  const knopf = el("button", "mk-wahl"); knopf.type = "button";
  knopf.setAttribute("aria-haspopup", "listbox"); knopf.setAttribute("aria-expanded", "false");
  knopf.append(...anzeige(aktuell), el("span", "mk-pfeil", "▾"));
  const liste = el("ul", "mk-liste"); liste.setAttribute("role", "listbox"); liste.hidden = true;
  for (const w of werte) {
    const li = el("li"); li.setAttribute("role", "option"); li.setAttribute("aria-selected", String(w === aktuell));
    li.append(...anzeige(w)); li.addEventListener("click", () => { liste.hidden = true; if (w !== aktuell) waehlen(w); });
    liste.append(li);
  }
  knopf.addEventListener("click", (ev) => {
    ev.stopPropagation(); for (const l of document.querySelectorAll(".mk-liste")) if (l !== liste) l.hidden = true;
    liste.hidden = !liste.hidden; knopf.setAttribute("aria-expanded", String(!liste.hidden));
  });
  ziel.replaceChildren(knopf, liste);
}
document.addEventListener("click", () => { for (const l of document.querySelectorAll(".mk-liste")) l.hidden = true; });

const personAnzeige = (n) => [el("span", "mk-avatar" + (n ? "" : " leer"), n ? n[0] : "?"), el("span", "", n || "niemand")];
const prioAnzeige = (p) => [el("span", "mk-prio mk-prio-" + PRIOS.indexOf(p), p), ...(p === zustand.prio && zustand.prioKi ? [el("span", "mk-ki-text", "✦ KI")] : [])];

function zeigeFelder() {
  auswahl($("person"), { werte: [null, ...LEUTE], aktuell: zustand.person, anzeige: personAnzeige, waehlen: (n) => {
    const alt = zustand.person; zustand.person = n;
    aendern(`Zugewiesen: ${alt || "niemand"} → ${n || "niemand"}`, () => { zustand.person = alt; });
  } });
  auswahl($("prio"), { werte: PRIOS, aktuell: zustand.prio, anzeige: prioAnzeige, waehlen: (p) => {
    const alt = [zustand.prio, zustand.prioKi]; zustand.prio = p; zustand.prioKi = false;
    aendern(`Priorität: ${alt[0]} → ${p} (von Hand)`, () => { [zustand.prio, zustand.prioKi] = alt; });
  } });
}

function zeigeAntwort() {
  $("entwurf").value = `Sehr geehrte Damen und Herren,

vielen Dank für Ihre Nachricht zum PC an der Fahrzeugannahme. Wir haben die Meldung erhalten und sehen sie uns an.

Damit wir weiterkommen, benötigen wir noch folgende Angaben:
1. Seit wann tritt das Problem auf?
2. Wie lautet die Gerätenummer auf dem Aufkleber am PC?

Mit freundlichen Grüßen

${zustand.person || "Marlon"}
Ihr IT-Support`;
}

function oeffneReiter(name) {
  for (const x of document.querySelectorAll("#reiter button")) x.setAttribute("aria-selected", String(x.dataset.reiter === name));
  for (const t of document.querySelectorAll(".mk-tafel")) t.hidden = t.dataset.tafel !== name;
}
for (const b of document.querySelectorAll("#reiter button")) b.addEventListener("click", () => oeffneReiter(b.dataset.reiter));
for (const id of ["ursache", "loesungsweg"]) $(id).addEventListener("input", () => {
  $("loesung-punkt").hidden = Boolean($("ursache").value.trim() && $("loesungsweg").value.trim());
});
$("kopieren").addEventListener("click", () => hinweis("Entwurf kopiert (im Mockup nur angezeigt)."));

// Farbschema: derselbe Knopf und dieselbe gespeicherte Wahl wie im Dashboard
initTheme();

function zeigeAlles() { zeigePhasen(); zeigeFelder(); zeigeVerlauf(); }
zeigeAlles(); zeigeAntwort();

// Zurück zur bisherigen Ansicht desselben Tickets
const nr = new URLSearchParams(location.search).get("ticket");
if (/^\d+$/.test(nr || "")) $("bisherig").href = `/?jetzt=2026-11-19T11:30&mitarbeiter=marlon#/ticket/${nr}`;

// Wahl merken: diese Seite ist "Neu"; Klick auf "Bisherig" stellt zurück
try { localStorage.setItem("lf12.ticketansicht", "neu"); } catch { /* egal */ }
$("bisherig").addEventListener("click", () => { try { localStorage.setItem("lf12.ticketansicht", "bisherig"); } catch { /* egal */ } });
