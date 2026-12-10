// Farbschema wählen: 3 Paletten, je Hell, Dunkel oder Automatisch (folgt dem System).
// Die Werte stehen in css/themes.css, das erste Setzen macht js/theme-start.js im <head>.

import { h } from "./hilfen.js";
import { lokalLesen, lokalSchreiben } from "./zustand.js";

export const PALETTEN = [
  { id: "kohle", name: "Kohle", text: "Kohleschwarz, Königsblau, Mandarinenorange" },
  { id: "galaxie", name: "Galaxie", text: "Marshmallowweiß, Galaxieviolett, Kaugummirosa" },
  { id: "aqua", name: "Aqua", text: "Mitternachtsblau, Aquajade, Babyrosa" },
];
const MODI = [["hell", "Hell"], ["dunkel", "Dunkel"], ["auto", "Automatisch"]];

const html = document.documentElement;
const systemDunkel = window.matchMedia("(prefers-color-scheme: dark)");
const wenigBewegung = window.matchMedia("(prefers-reduced-motion: reduce)");

export function aktuellesTheme() {
  return { farbe: html.dataset.farbe || "kohle", modus: html.dataset.modusWahl || "auto" };
}

function anwenden({ farbe, modus }) {
  html.dataset.farbe = farbe;
  html.dataset.modusWahl = modus;
  html.dataset.modus = modus === "auto" ? (systemDunkel.matches ? "dunkel" : "hell") : modus;
}

// Wechsel mit View Transition: das neue Theme breitet sich als Kreis vom Klickpunkt aus.
// Ohne Unterstützung oder bei "Bewegung reduzieren" wechselt es sofort.
// Gibt die neue Wahl zurück: mit View Transition ist sie erst ein Bild später in <html> gesetzt.
let wechselLaeuft = false;
export function setzeTheme(neu, ereignis = null) {
  const wahl = { ...aktuellesTheme(), ...neu };
  lokalSchreiben("theme", wahl);
  if (!document.startViewTransition || wenigBewegung.matches) {
    anwenden(wahl);
    return wahl;
  }
  const x = ereignis?.clientX ?? window.innerWidth - 80;
  const y = ereignis?.clientY ?? 30;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const uebergang = document.startViewTransition(() => anwenden(wahl));
  // Während des Wechsels liegt das Bild der Seite über allem: Klicks treffen dann <html>, nicht das Feld
  wechselLaeuft = true;
  uebergang.finished.finally(() => { wechselLaeuft = false; });
  uebergang.ready.then(() => {
    html.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 560, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  }).catch(() => {});
  return wahl;
}

function muster(id) {
  return h("span", { class: `muster muster-${id}`, "aria-hidden": "true" }, h("span"), h("span"), h("span"));
}

export function initTheme() {
  // Gespeicherte Wahl gilt (theme-start.js hat sie schon gesetzt); Automatisch folgt dem System live
  const gespeichert = lokalLesen("theme", null);
  if (gespeichert && !new URLSearchParams(location.search).has("farbe")) anwenden({ ...aktuellesTheme(), ...gespeichert });
  systemDunkel.addEventListener("change", () => {
    if (aktuellesTheme().modus === "auto") anwenden(aktuellesTheme());
  });

  const knopfMuster = muster(aktuellesTheme().farbe);
  const knopf = h("button", {
    type: "button", class: "knopf theme-knopf", id: "theme-oeffnen", "aria-expanded": "false",
    "aria-haspopup": "true", title: "Farbschema wählen",
  }, knopfMuster, h("span", { class: "nur-sr" }, "Farbschema wählen"));
  const feld = h("div", { class: "theme-feld", role: "group", "aria-label": "Farbschema", hidden: true });
  const wahl = h("div", { class: "theme-wahl" }, knopf, feld);

  // Knöpfe einmal bauen und danach nur die Markierung umsetzen: so bleibt der Fokus beim Klicken
  // erhalten, und die Markierung kommt aus der neuen Wahl statt aus dem noch alten <html>.
  const paletten = PALETTEN.map((p) => h("button", {
    type: "button", class: "theme-palette", role: "radio", title: p.text,
    onclick: (ev) => markiere(setzeTheme({ farbe: p.id }, ev)),
  }, muster(p.id), p.name));
  const modi = MODI.map(([id, name]) => h("button", {
    type: "button", role: "radio",
    onclick: (ev) => markiere(setzeTheme({ modus: id }, ev)),
  }, name));
  feld.append(
    h("h2", {}, "Farbschema"),
    h("div", { class: "theme-paletten", role: "radiogroup", "aria-label": "Palette" }, paletten),
    h("div", { class: "theme-modi", role: "radiogroup", "aria-label": "Hell oder dunkel" }, modi),
    h("p", { class: "klein gedimmt" }, "Die dritte Farbe jeder Palette markiert alles, was von der KI kommt (✦)."));

  function markiere(jetzt = aktuellesTheme()) {
    knopfMuster.className = `muster muster-${jetzt.farbe}`;
    paletten.forEach((k, i) => k.setAttribute("aria-checked", String(PALETTEN[i].id === jetzt.farbe)));
    modi.forEach((k, i) => k.setAttribute("aria-checked", String(MODI[i][0] === jetzt.modus)));
  }
  markiere();

  const schliessen = () => {
    feld.hidden = true;
    knopf.setAttribute("aria-expanded", "false");
  };
  knopf.addEventListener("click", () => {
    const auf = feld.hidden;
    if (auf) markiere();
    feld.hidden = !auf;
    knopf.setAttribute("aria-expanded", String(auf));
    if (auf) feld.querySelector("[aria-checked='true']")?.focus();
  });
  document.addEventListener("click", (ev) => {
    if (!wechselLaeuft && !ev.composedPath().includes(wahl)) schliessen();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !feld.hidden) {
      schliessen();
      knopf.focus();
    }
  });

  const ziel = document.querySelector(".kopf-rechts");
  ziel?.insertBefore(wahl, ziel.querySelector(".mitarbeiter"));
}
