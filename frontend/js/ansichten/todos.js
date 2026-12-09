// Persönliche To-dos als Seitenleiste rechts, geöffnet über den Knopf unten links.
// Bis es ein Format im Backend gibt, nur im Browser gespeichert (pro Mitarbeiter).

import { h, leeren } from "../hilfen.js";
import { anzeigeName, lokalLesen, lokalSchreiben, zustand } from "../zustand.js";

let panel, inhalt, kopfZeile, zuvor;

const schluessel = () => `todos.${zustand.mitarbeiter || "allgemein"}`;

export function offeneTodos() {
  return lokalLesen(schluessel(), []).filter((e) => !e.erledigt).length;
}

export function initTodos() {
  panel = document.getElementById("todos");
  kopfZeile = h("div", { class: "kontext" });
  inhalt = h("div", { class: "todo-inhalt" });
  panel.append(
    h("div", { class: "assistent-kopf" },
      h("h2", {}, "Meine To-dos"),
      h("button", { class: "knopf-klein", "aria-label": "To-dos schließen", onclick: schliesseTodos }, "×")),
    kopfZeile, inhalt,
    h("p", { class: "klein gedimmt assistent-fuss" },
      "Nur in diesem Browser gespeichert, nicht im Backend und nicht bei der KI."));

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !panel.hidden && !document.querySelector("dialog[open]")) schliesseTodos();
  });
  // Immer nur eine Seitenleiste rechts offen
  document.addEventListener("seitenpanel", (ev) => { if (ev.detail !== "todos" && !panel.hidden) schliesseTodos(false); });
  aktualisiereZaehler();
}

export function oeffneTodos() {
  document.dispatchEvent?.(new CustomEvent("seitenpanel", { detail: "todos" }));
  zuvor = document.activeElement;
  panel.hidden = false;
  document.body.classList.add("assistent-offen");
  zeichneTodos();
  panel.querySelector(".todo-neu input")?.focus();
}

export function schliesseTodos(fokusZurueck = true) {
  panel.hidden = true;
  document.body.classList.remove("assistent-offen");
  if (fokusZurueck && zuvor?.isConnected) zuvor.focus();
}

// Nach Wechsel des Mitarbeiters neu zeichnen
export function zeichneTodos() {
  aktualisiereZaehler();
  if (!panel || panel.hidden) return;
  kopfZeile.textContent = zustand.mitarbeiter ? `To-dos von ${anzeigeName(zustand.mitarbeiter)}` : "Kein Mitarbeiter gewählt";
  leeren(inhalt);
  inhalt.append(todoListe());
}

function aktualisiereZaehler() {
  const el = document.getElementById("todo-zaehler");
  if (!el) return;
  const anzahl = offeneTodos();
  el.textContent = anzahl;
  el.hidden = anzahl === 0;
}

function todoListe() {
  let eintraege = lokalLesen(schluessel(), []);
  const liste = h("ul", { class: "todos" });
  const eingabe = h("input", {
    type: "text", placeholder: "Neues To-do, z. B. Rückruf Logistik 14 Uhr", maxlength: 200,
    "aria-label": "Neues To-do",
  });
  const speichern = () => { lokalSchreiben(schluessel(), eintraege); aktualisiereZaehler(); };

  const zeichneListe = () => {
    leeren(liste);
    if (!eintraege.length) {
      liste.append(h("li", { class: "leer" }, "Noch keine To-dos. Termine, Rückrufe oder Meetings hier notieren."));
      return;
    }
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
  return h("div", { class: "todo-block" }, formular, liste);
}
