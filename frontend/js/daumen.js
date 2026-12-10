// Daumen hoch oder runter zu einem KI-Vorschlag (N). Gespeichert werden nur Funktion, Wert,
// Modus und Ticketnummer (backend/rueckmeldung.py), kein Text und kein Mitarbeitername.
// Je angezeigtem Vorschlag eine Zufallskennung, damit eine Änderung den Eintrag ersetzt.

import { api } from "./api.js";
import { h } from "./hilfen.js";
import { meldung, zustand } from "./zustand.js";

const MODI = ["llama", "mock", "vorlage", "regeln"];
const stand = new Map();

function neueKennung() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function daumen(funktion, { schluessel = "", modus = null, ticketId = null } = {}) {
  if (zustand.kiStatus?.funktionen?.daumen === false) return null;
  const k = `${funktion}|${ticketId ?? ""}|${schluessel}`;
  if (!stand.has(k)) stand.set(k, { kennung: neueKennung(), wert: 0 });
  const eintrag = stand.get(k);

  const gruppe = h("span", { class: "daumen", role: "group", "aria-label": "Rückmeldung zum KI-Vorschlag" });
  const knoepfe = [];
  const knopf = (wert, name) => {
    const b = h("button", {
      type: "button", class: `daumen-knopf${wert < 0 ? " runter" : ""}`, title: name, "aria-label": name,
      "aria-pressed": String(eintrag.wert === wert),
    }, h("span", { class: "symbol symbol-daumen", "aria-hidden": "true" }));
    b.addEventListener("click", async () => {
      const neu = eintrag.wert === wert ? 0 : wert;
      try {
        const r = await api.rueckmeldung({
          kennung: eintrag.kennung, funktion, wert: neu,
          modus: MODI.includes(modus) ? modus : null, ticket_id: ticketId,
        });
        if (r.aktiv === false) {
          gruppe.remove();
          return;
        }
        eintrag.wert = neu;
        for (const [w, andere] of knoepfe) andere.setAttribute("aria-pressed", String(w === neu));
      } catch (fehler) {
        meldung(fehler.message, "fehler");
      }
    });
    knoepfe.push([wert, b]);
    return b;
  };
  gruppe.append(knopf(1, "Hilfreich"), knopf(-1, "Nicht hilfreich"));
  return gruppe;
}
