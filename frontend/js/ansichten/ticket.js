// Ticket-Detail: links was vom Menschen kommt (Beschreibung, Verlauf, Bearbeiten),
// rechts was die KI beiträgt (Bewertung, Lösungsvorschlag) und die Kundendoku.

import { api } from "../api.js";
import { MAX_FRAGE, PRIORITAET, RAG_SCHWELLE, STATUS } from "../config.js";
import {
  aehnlichkeitsBalken, alter, dauer, dokuQuellen, formatZeit, fuege, h, istImSpamfilter, jetzt, kiMarke, leeren, markdown, prioBadge, slaAmpel,
  schlossSymbol, spamBadge, statusBadge, ticketNr, ticketPrioBadge, wartezeit,
} from "../hilfen.js";
import {
  anzeigeName, kundeName, meldung, mitarbeiterListe, neuZeichnen, ticketErsetzen, zustand,
} from "../zustand.js";
import { daumen } from "../daumen.js";
import { oeffneAssistent } from "./assistent.js";
import { spamAktionen } from "./spam.js";

export function zeigeTicket(ziel, { teile, abfrage }) {
  const id = Number(teile[0]);
  const t = zustand.tickets.find((x) => x.id === id);
  if (!t) {
    ziel.append(h("div", { class: "karte leer-zustand" },
      h("h2", {}, `Ticket #${teile[0] ?? ""} nicht gefunden`),
      h("a", { href: "#/tickets", class: "knopf" }, "Zur Ticketliste")));
    return "Ticket";
  }

  const bezugszeit = jetzt();
  const warten = wartezeit(t, bezugszeit);
  const imFilter = istImSpamfilter(t);
  // Handlungen stehen oben im Ticketkopf (bleibt beim Scrollen sichtbar),
  // Ursache und Lösungsweg als eigene Karte in der linken Spalte
  // ?abschliessen=1 kommt vom Board (Karte auf "Geschlossen" gezogen): gleich mit Abschlussfeld öffnen
  const abschliessen = abfrage?.get("abschliessen") === "1";
  if (abschliessen) history.replaceState(null, "", `#/ticket/${t.id}`);
  // Gewählte Ansicht merken: wer "Neu" gewählt hat, landet direkt in der neuen Ansicht
  if (gewaehlteAnsicht() === "neu" && typeof location !== "undefined") {
    location.replace(`/mockup/ticketansicht.html?ticket=${t.id}`);
    return `Ticket ${ticketNr(t.id)}`;
  }
  const aktionen = imFilter ? null : bearbeiten(t, { abschliessen });
  fuege(ziel,
    h("div", { class: "ticket-oben" },
      h("a", { href: "#/tickets", class: "zurueck" }, "← Alle Tickets"),
      ansichtSchalter(t)),
    h("div", { class: `ticket-kopf${aktionen ? " mit-aktionen" : ""}` },
      h("div", { class: "ticket-kopf-text" },
        h("h2", {}, h("span", { class: "nr" }, ticketNr(t.id)), " ", t.titel),
        h("div", { class: "badges" },
          statusBadge(t.status),
          imFilter ? null : ticketPrioBadge(t),
          slaAmpel(t, true, bezugszeit),
          warten ? h("span", { class: "hinweis" }, `Wartezeit auf ${warten.auf}: ${dauer(warten.minuten)}`) : null,
          spamBadge(t),
          h("span", { id: "sprach-abzeichen", class: "sprach-abzeichen" }))),
      aktionen?.leiste),
    imFilter ? null : aufEinenBlick(t),
    h("div", { class: "raster-detail" },
      h("div", { class: "spalte" }, beschreibung(t, bezugszeit), datenschutzKarte(t), aktionen?.abschluss,
        verlauf(t, bezugszeit)),
      h("div", { class: "spalte" },
        imFilter ? h("section", { class: "karte" },
          h("div", { class: "karte-kopf" }, h("h3", {}, "Spam / Werbung")),
          t.spam_entscheidung === "spam" ? h("p", {}, "Vom Support als Spam bestätigt.") : null,
          spamAktionen(t)) : null,
        kiBlock(t),
        imFilter ? null : antwortKarte(t),
        t.regelhinweise?.length ? h("section", { class: "karte" },
          h("h3", {}, "Regelhinweise"),
          h("ul", {}, t.regelhinweise.map(text => h("li", {}, text)))) : null,
        imFilter ? null : [kiFaelle(t), kundeKarte(t)])),
  );
  if (t.ki_bewertung_laeuft) warteAufBewertung(t.id);
  zeigeUebersetzung(t);
  zeigeKurzfassung(t);
  return `Ticket ${ticketNr(t.id)}`;
}

// Läuft die automatische Bewertung im Hintergrund, das Ticket nachladen, bis sie fertig ist
let wartet = null;
function warteAufBewertung(id) {
  if (wartet === id) return;
  wartet = id;
  const ende = Date.now() + 5 * 60 * 1000;
  const pruefen = async () => {
    if (wartet !== id || !location.hash.startsWith(`#/ticket/${id}`) || Date.now() > ende) {
      wartet = null;
      return;
    }
    try {
      const aktuell = await api.ticket(id);
      if (!aktuell.ki_bewertung_laeuft) {
        wartet = null;
        ticketErsetzen(aktuell);
        meldung(aktuell.ki?.spam === true ? `${ticketNr(id)}: ✦ Spam-Verdacht, liegt unter Spam / Werbung.`
          : `${ticketNr(id)}: ✦ KI-Bewertung fertig`, "erfolg");
        neuZeichnen();
        return;
      }
    } catch { /* nächster Versuch */ }
    setTimeout(pruefen, 1500);
  };
  setTimeout(pruefen, 1500);
}

// --- Oben: Auf einen Blick -------------------------------------------------
// Was die KI für dieses Ticket herausgefunden hat, in einer Zeile: Einschätzung und bester Lösungsvorschlag.
function aufEinenBlick(t) {
  const ki = t.ki || {};
  if (t.ki_bewertung_laeuft && !ki.prioritaet) {
    return h("section", { class: "blick blick-laeuft", role: "status" },
      h("span", { class: "blick-titel" }, kiMarke("Auf einen Blick")),
      h("span", { class: "punkte" }, "Die KI prüft auf Spam, schätzt Priorität und Kategorie und sucht ähnliche gelöste Fälle"));
  }
  if (!ki.prioritaet) return null;
  const bester = ki.ursachen?.[0];
  const kurz = (text, max = 170) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")} …` : text);
  return h("section", { class: "blick", "aria-label": "Auf einen Blick" },
    h("span", { class: "blick-titel" }, kiMarke("Auf einen Blick")),
    h("span", { class: "blick-werte" },
      h("span", {}, "Priorität ", h("strong", {}, PRIORITAET[ki.prioritaet] || ki.prioritaet)),
      ki.kategorie ? h("span", {}, "Kategorie ", h("strong", {}, ki.kategorie)) : null,
      h("span", {}, ki.spam ? h("strong", { class: "text-rot" }, "Spam-Verdacht") : "kein Spam")),
    bester
      ? h("span", { class: "blick-loesung" },
        h("strong", {}, bester.fremdkunde ? "Gelöst bei einem anderen Kunden: " : `Gelöst in ${ticketNr(bester.tickets[0])}: `),
        kurz(bester.loesungsweg))
      : h("span", { class: "blick-loesung gedimmt" }, ki.loesungsvorschlag ? "Kein passender gelöster Fall." : ""),
    h("button", { class: "knopf knopf-ki", type: "button", onclick: () => oeffneAssistent(t, "Was ist der nächste Schritt?") },
      "✦ Nächster Schritt?"));
}

// --- Links: Datenschutz-Hinweis ----------------------------------------------
// Erkennung im Backend ohne KI (backend/datenschutz.py), gespeichert wird nur die Art, nicht der Wert
function datenschutzKarte(t) {
  const d = t.datenschutz;
  if (!d || (!d.beleidigend && !d.personenbezogen?.length)) return null;
  return h("section", { class: "karte karte-datenschutz", "aria-labelledby": "t-datenschutz" },
    h("div", { class: "karte-kopf" }, h("h3", { id: "t-datenschutz" }, schlossSymbol(), "Datenschutz")),
    h("ul", { class: "datenschutz-liste" },
      d.beleidigend ? h("li", {}, h("strong", {}, "Beleidigende Formulierungen. "),
        "Sachlich bleiben, nichts davon zitieren oder in Lösungsweg und Doku übernehmen. Bei Bedarf an die Teamleitung.") : null,
      d.personenbezogen?.length ? h("li", {}, h("strong", {}, `Personenbezogene Daten: ${d.personenbezogen.join(", ")}. `),
        "Nicht in Ursache, Lösungsweg oder Kundendoku übernehmen. Andere Kunden sehen diese Angaben nie.") : null,
      d.personenbezogen?.includes("Gesundheitsdaten") ? h("li", {}, h("strong", {}, "Besondere Kategorie (Art. 9 DSGVO). "),
        "Gesundheitsdaten nur so weit lesen, wie es für die technische Lösung nötig ist.") : null));
}

// --- Links: Mensch --------------------------------------------------------
function beschreibung(t, bezugszeit) {
  return h("section", { class: "karte karte-nachricht" },
    h("div", { class: "karte-kopf" },
      h("h3", {}, "Nachricht"),
      h("span", { class: "hinweis" }, `${kundeName(t.kunde)} · ${formatZeit(t.erstellt_am)} (${alter(t.erstellt_am, bezugszeit)})`)),
    h("div", { id: "kurzfassung", class: "kurzfassung-platz", "aria-live": "polite" }),
    h("p", { class: "nachricht" }, t.beschreibung),
    h("div", { id: "uebersetzung", class: "uebersetzung-platz", "aria-live": "polite" }),
    t.ursache || t.loesungsweg
      ? h("div", { class: "loesung" },
        t.ursache ? [h("h4", {}, "Ursache"), h("p", {}, t.ursache)] : null,
        t.loesungsweg ? [h("h4", {}, "Lösungsweg"), h("p", {}, t.loesungsweg)] : null)
      : null,
    t.spam_entscheidung === "kein_spam" ? h("p", { class: "feld-hinweis" },
      t.status === "geschlossen" ? "Vom Support freigegeben." :
        "Als Supportticket freigegeben. Die Freigabe hat Vorrang vor dem Spam-Vorschlag.") : null,
    t.status !== "geschlossen" && !istImSpamfilter(t)
      ? h("details", { class: "nachrichtenaktionen", open: t.spam_entscheidung === "kein_spam" },
        h("summary", {}, "Nachrichtenaktionen"), spamAktionen(t)) : null);
}

function bearbeiten(t, { abschliessen = false } = {}) {
  const status = h("select", { id: "f-status" },
    Object.entries(STATUS).map(([w, txt]) => h("option", { value: w, selected: t.status === w }, txt)));

  const prio = h("select", { id: "f-prio" },
    h("option", { value: "", disabled: true, selected: !t.prioritaet }, "noch nicht bewertet"),
    Object.entries(PRIORITAET).map(([w, txt]) => h("option", { value: w, selected: t.prioritaet === w }, txt)));

  const bearbeiter = h("select", { id: "f-bearbeiter" },
    h("option", { value: "", selected: !t.zugewiesen_an }, "niemand"),
    mitarbeiterListe().map((m) => h("option", { value: m, selected: t.zugewiesen_an === m }, anzeigeName(m))));

  // Die Textfelder stehen in der Karte "Ursache und Lösungsweg", gehören aber zum Formular im Ticketkopf
  const ursache = h("textarea", {
    id: "f-ursache", form: "f-ticket", rows: 2, maxlength: 1000,
    placeholder: "Was war die Ursache? z. B. Add-In nach Update fehlerhaft",
  });
  ursache.value = t.ursache || "";
  const loesung = h("textarea", {
    id: "f-loesung", form: "f-ticket", rows: 3, maxlength: 4000,
    placeholder: "Was hat geholfen? Kurze Schritte, damit Kollegen es nachmachen können.",
  });
  loesung.value = t.loesungsweg || "";

  // Lösungsweg aus Stichpunkten (B): Die KI formuliert nur um, das Original bleibt sichtbar
  // und erst "Speichern" im Ticketkopf speichert (backend/loesungsweg.py)
  const formulierKnopf = zustand.kiStatus?.funktionen?.loesungsweg === false ? null
    : h("button", { class: "knopf knopf-ki", type: "button" }, "✦ Aus Stichpunkten formulieren");
  const vorschlagBox = h("div", { class: "vorschlag-box", "aria-live": "polite" });
  const zeigeVorschlag = (original, r) => {
    const ki = r.modus === "llama";
    const uebernehmen = h("button", { class: "knopf knopf-haupt", type: "button" }, "Übernehmen");
    const zurueck = h("button", { class: "knopf", type: "button" }, "Rückgängig");
    const verwerfen = h("button", { class: "knopf", type: "button" }, "Verwerfen");
    zurueck.hidden = true;
    uebernehmen.addEventListener("click", () => {
      loesung.value = r.vorschlag;
      uebernehmen.hidden = true;
      zurueck.hidden = false;
    });
    zurueck.addEventListener("click", () => {
      loesung.value = original;
      zurueck.hidden = true;
      uebernehmen.hidden = false;
    });
    verwerfen.addEventListener("click", () => {
      if (loesung.value === r.vorschlag) loesung.value = original;
      vorschlagBox.replaceChildren();
    });
    // replaceChildren macht aus null den Text "null", daher über fuege()
    vorschlagBox.replaceChildren();
    fuege(vorschlagBox,
      h("div", { class: "vorschlag-spalten" },
        h("div", { class: "vorschlag-spalte" },
          h("span", { class: "vorschlag-titel" }, "Deine Stichpunkte"),
          h("p", { class: "vorschlag-text" }, original)),
        h("div", { class: `vorschlag-spalte${ki ? " ist-ki" : ""}` },
          h("span", { class: "vorschlag-titel" },
            ki ? kiMarke("Vorschlag") : r.modus === "mock" ? "Als Liste formatiert (KI_MOCK)" : "Als Liste formatiert, ohne KI"),
          h("p", { class: "vorschlag-text" }, r.vorschlag))),
      r.hinweis ? h("p", { class: "feld-hinweis" }, r.hinweis) : null,
      h("div", { class: "knopfreihe" }, uebernehmen, zurueck, verwerfen,
        daumen("loesungsweg", { ticketId: t.id, modus: r.modus, schluessel: `${original}|${r.vorschlag}` })));
  };
  formulierKnopf?.addEventListener("click", async () => {
    const original = loesung.value;
    if (!original.trim()) {
      meldung("Bitte zuerst Stichpunkte in das Feld Lösungsweg schreiben.", "fehler");
      loesung.focus();
      return;
    }
    formulierKnopf.disabled = true;
    formulierKnopf.textContent = "KI formuliert …";
    try {
      const r = await api.loesungswegFormulieren(original, ursache.value);
      if (!r.aktiv) {
        formulierKnopf.remove();
        return;
      }
      zeigeVorschlag(original, r);
    } catch (e) {
      meldung(e.message, "fehler");
    } finally {
      formulierKnopf.disabled = false;
      formulierKnopf.textContent = "✦ Aus Stichpunkten formulieren";
    }
  });

  const speichern = h("button", { class: "knopf knopf-haupt", type: "submit" }, "Speichern");
  const mir = zustand.mitarbeiter && zustand.mitarbeiter !== t.zugewiesen_an
    ? h("button", { class: "knopf", type: "button", title: "Mir zuweisen, neue Tickets gehen auf In Bearbeitung" }, "Übernehmen")
    : null;

  const senden = async (aenderung, text) => {
    if (!Object.keys(aenderung).length) {
      meldung("Nichts geändert.");
      return;
    }
    speichern.disabled = true;
    try {
      const neu = await api.ticketAendern(t.id, aenderung);
      ticketErsetzen(neu);
      if (aenderung.status === "geschlossen") {
        // Abschluss bekommt den Haken (zustand.js), und es steht dabei, wohin der Lösungsweg geht
        meldung(neu.loesungsweg && neu.spam_entscheidung !== "spam"
          ? `${ticketNr(t.id)} geschlossen, Lösungsweg ist in der Wissensbasis`
          : `${ticketNr(t.id)} geschlossen`, "erledigt");
      } else {
        meldung(text, "erfolg");
      }
      neuZeichnen();
    } catch (e) {
      meldung(e.message, "fehler");
      speichern.disabled = false;
    }
  };

  // Übernehmen: zuweisen und bei neuen Tickets gleich "In Bearbeitung" (stoppt die SLA)
  mir?.addEventListener("click", () => {
    const aenderung = { zugewiesen_an: zustand.mitarbeiter };
    if (t.status === "neu") aenderung.status = "in_bearbeitung";
    senden(aenderung, `Ticket ${ticketNr(t.id)} übernommen`);
  });

  const abschluss = h("details", { class: "karte abschluss" },
    h("summary", {}, h("h3", {}, "Ursache und Lösungsweg"),
      h("span", { class: "hinweis" }, "zum Schließen nötig")),
    h("label", { for: "f-ursache" }, "Ursache", ursache),
    h("label", { for: "f-loesung" }, "Lösungsweg", loesung),
    formulierKnopf ? h("div", { class: "knopfreihe" }, formulierKnopf) : null,
    vorschlagBox,
    h("p", { class: "feld-hinweis" },
      "Beim Schließen wird der Lösungsweg in die Wissensbasis übernommen. Bitte Zugangsdaten weglassen. "
      + "Gespeichert wird mit „Speichern“ oben im Ticketkopf."));
  // Karte aufklappen und ins Bild holen (der Ticketkopf oben bleibt dabei sichtbar)
  const abschlussZeigen = (el = abschluss) => {
    abschluss.open = true;
    el.scrollIntoView?.({ block: "nearest" });
  };
  status.addEventListener("change", () => {
    if (status.value === "geschlossen") abschlussZeigen();
  });
  if (abschliessen && t.status !== "geschlossen") {
    status.value = "geschlossen";
    abschluss.open = true;
    // erst wenn die Ansicht steht (app.js setzt beim Adresswechsel den Fokus auf den Inhalt)
    setTimeout(() => {
      abschlussZeigen(loesung);
      loesung.focus({ preventScroll: true });
    }, 0);
  }

  const formular = h("form", { class: "formular aktionsleiste", id: "f-ticket", "aria-label": "Ticket bearbeiten" },
    h("label", { for: "f-status" }, "Status", status),
    h("label", { for: "f-prio" },
      t.prioritaet_quelle === "manuell" ? "Priorität (von Hand)" : "Priorität",
      prio),
    h("label", { for: "f-bearbeiter" }, "Bearbeiter", bearbeiter),
    h("div", { class: "knopfreihe" }, mir, speichern));

  formular.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const aenderung = {};
    if (prio.value && prio.value !== t.prioritaet) aenderung.prioritaet = prio.value;
    if (bearbeiter.value !== (t.zugewiesen_an || "")) aenderung.zugewiesen_an = bearbeiter.value || null;
    if (ursache.value.trim() !== (t.ursache || "")) aenderung.ursache = ursache.value.trim();
    if (loesung.value.trim() !== (t.loesungsweg || "")) aenderung.loesungsweg = loesung.value.trim();
    if (status.value !== t.status) {
      if (status.value === "geschlossen" && !loesung.value.trim() && t.spam_entscheidung !== "spam") {
        meldung("Zum Schließen bitte einen Lösungsweg eintragen.", "fehler");
        abschlussZeigen(loesung);
        loesung.focus({ preventScroll: true });
        return;
      }
      aenderung.status = status.value;
    }
    pruefeUndSende(aenderung);
  });

  // Ursache und Lösungsweg landen in der Wissensbasis und können anderen Kunden helfen.
  // Darum vorher auf personenbezogene Daten und Beleidigungen prüfen (ohne KI, nichts wird gespeichert).
  const pruefhinweis = h("div", { class: "pruefhinweis", hidden: true, role: "alert" });
  abschluss.append(pruefhinweis);
  const pruefeUndSende = async (aenderung) => {
    const felder = ["ursache", "loesungsweg"].filter((f) => aenderung[f]);
    if (!felder.length || pruefhinweis.dataset.bestaetigt === "ja") {
      senden(aenderung, `Ticket ${ticketNr(t.id)} gespeichert`);
      return;
    }
    let befunde = [];
    try {
      befunde = await Promise.all(felder.map((f) => api.datenschutzPruefen(aenderung[f])));
    } catch {
      senden(aenderung, `Ticket ${ticketNr(t.id)} gespeichert`); // Prüfung ist eine Hilfe, kein Hindernis
      return;
    }
    const arten = [...new Set(befunde.flatMap((b) => b.personenbezogen))];
    const beleidigend = befunde.some((b) => b.beleidigend);
    if (!arten.length && !beleidigend) {
      senden(aenderung, `Ticket ${ticketNr(t.id)} gespeichert`);
      return;
    }
    pruefhinweis.hidden = false;
    abschlussZeigen(pruefhinweis);
    pruefhinweis.replaceChildren(
      h("p", {}, h("strong", {}, schlossSymbol(), "Bitte prüfen: "),
        [arten.length ? `personenbezogene Daten (${arten.join(", ")})` : null, beleidigend ? "beleidigende Formulierungen" : null]
          .filter(Boolean).join(" und "),
        " im Lösungsweg. Der Text wird beim Schließen für ähnliche Fälle wiederverwendet."),
      h("div", { class: "knopfreihe" },
        h("button", { class: "knopf knopf-haupt", type: "button", onclick: () => {
          felder.forEach((f, i) => { aenderung[f] = befunde[i].geschwaerzt; });
          ursache.value = aenderung.ursache ?? ursache.value;
          loesung.value = aenderung.loesungsweg ?? loesung.value;
          pruefhinweis.hidden = true;
          senden(aenderung, `Ticket ${ticketNr(t.id)} gespeichert, Angaben geschwärzt`);
        } }, "Geschwärzt speichern"),
        h("button", { class: "knopf", type: "button", onclick: () => {
          pruefhinweis.dataset.bestaetigt = "ja";
          pruefhinweis.hidden = true;
          senden(aenderung, `Ticket ${ticketNr(t.id)} gespeichert`);
        } }, "Unverändert speichern")));
  };

  return { leiste: formular, abschluss };
}

function verlauf(t, bezugszeit) {
  const eintraege = [...(t.statushistorie || [])].reverse();
  return h("section", { class: "karte karte-verlauf" },
    h("div", { class: "karte-kopf" }, h("h3", {}, "Verlauf")),
    h("ol", { class: "verlauf" },
      eintraege.map((e) => h("li", {},
        statusBadge(e.status),
        h("span", { class: "gedimmt" }, `${formatZeit(e.seit)} (${alter(e.seit, bezugszeit)})`)))));
}

// --- Rechts: KI -----------------------------------------------------------
function kiBlock(t) {
  const demo = t.ki?.modus === "mock";
  const kopf = h("div", { class: "karte-kopf" }, h("h3", { id: "t-ki" },
    demo ? "Demo-Bewertung (ohne Sprachmodell)" : kiMarke("KI-Einschätzung")));
  const karte = h("section", { class: demo ? "karte" : "karte karte-ki", "aria-labelledby": "t-ki" }, kopf);
  const bewertet = Boolean(t.ki?.prioritaet);
  const knopf = h("button", { class: "knopf knopf-ki" }, bewertet ? "✦ Neu bewerten" : "✦ Jetzt bewerten lassen");
  const chat = istImSpamfilter(t) ? null : h("button", {
    class: "knopf knopf-ki", onclick: () => oeffneAssistent(t),
  }, "✦ KI zu diesem Ticket fragen");
  knopf.addEventListener("click", async () => {
    knopf.disabled = true;
    knopf.textContent = "KI bewertet …";
    try {
      const r = await api.analysieren(t.id);
      ticketErsetzen(await api.ticket(t.id));
      meldung(`Bewertet in ${(r.dauer_ms / 1000).toFixed(1)} s (${r.modus})`, "erfolg");
      neuZeichnen();
    } catch (e) {
      meldung(e.message, "fehler");
      knopf.disabled = false;
      knopf.textContent = "Erneut versuchen";
    }
  });

  if (!bewertet && t.ki_bewertung_laeuft) {
    karte.append(h("p", { class: "leer punkte", role: "status" }, "Die KI bewertet dieses Ticket gerade automatisch"));
    return karte;
  }
  if (!bewertet) {
    karte.append(h("p", { class: "leer" }, "Die KI hat dieses Ticket noch nicht bewertet."),
      h("div", { class: "knopfreihe" }, t.spam_entscheidung === "spam" ? null : knopf, chat));
    return karte;
  }

  const ki = t.ki;
  const abweichung = t.prioritaet_quelle === "manuell" && t.prioritaet !== ki.prioritaet;
  if (!demo) {
    fuege(kopf, daumen("bewertung", {
      ticketId: t.id, modus: ki.modus || "llama", schluessel: `${ki.prioritaet}|${ki.kategorie}|${ki.spam}|${ki.begruendung}`,
    }));
  }

  fuege(karte,
    h("dl", { class: "werte" },
      h("dt", {}, "Priorität"), h("dd", {}, prioBadge(ki.prioritaet, demo ? "mock" : "ki")),
      h("dt", {}, "Kategorie"), h("dd", {}, ki.kategorie || "–"),
      h("dt", {}, "Spam"), h("dd", {}, ki.spam === true ? "Ja" : ki.spam === false ? "Nein" : "–")),
    abweichung
      ? h("p", { class: "feld-hinweis" },
        `Der Support hat die gültige Priorität auf „${PRIORITAET[t.prioritaet]}“ gesetzt.`)
      : null,
    ki.begruendung ? h("p", { class: "begruendung" }, h("strong", {}, "Begründung: "), ki.begruendung) : null,
    h("div", { class: "knopfreihe" }, t.spam_entscheidung === "spam" ? null : knopf, chat),
    h("p", { class: "klein gedimmt" }, "KI-Vorschläge können falsch sein. Entscheidung immer durch einen Mitarbeiter."),
  );
  return karte;
}

// --- Fremdsprache (O): Sprache erkennt das Backend ohne KI, Übersetzung durch die KI ---------
// Original bleibt stehen, die Übersetzung kommt darunter. Gleicher Text: Zwischenspeicher.
const uebersetzungen = new Map();

function zeigeUebersetzung(t) {
  if (zustand.kiStatus?.funktionen?.fremdsprache === false) return;
  const schluessel = `${t.id}|${t.titel}|${t.beschreibung}`;
  const fuellen = (u) => {
    const abzeichen = document.getElementById("sprach-abzeichen");
    const platz = document.getElementById("uebersetzung");
    if (!u?.aktiv || u.sprache === "de" || !platz) return;
    abzeichen?.replaceChildren(h("span", { class: "badge", title: "Sprache vom Dashboard erkannt (ohne KI)" }, u.sprache_name));
    platz.replaceChildren();
    if (u.modus === "llama") {
      platz.className = "uebersetzung-platz uebersetzung ist-ki";
      fuege(platz,
        h("span", { class: "vorschlag-titel" }, kiMarke(`Übersetzung aus dem ${u.sprache_name}en`)),
        h("p", { class: "uebersetzung-betreff" }, u.titel),
        h("p", { class: "nachricht" }, u.beschreibung),
        h("p", { class: "klein gedimmt" }, "Maschinell übersetzt. Im Zweifel gilt das Original oben."));
    } else if (u.hinweis) {
      platz.className = "uebersetzung-platz uebersetzung";
      fuege(platz, h("p", { class: "feld-hinweis" }, `${u.sprache_name}: ${u.hinweis}`));
    }
  };
  // Eine Anfrage je Text: Sprache und Übersetzung kommen zusammen (deutsche Tickets ohne KI-Aufruf)
  const bekannt = uebersetzungen.get(schluessel);
  if (bekannt) {
    fuellen(bekannt);
    return;
  }
  uebersetzungen.set(schluessel, { laeuft: true });
  api.uebersetzung(t.id).then((u) => {
    // Fehler nicht merken, damit es beim nächsten Öffnen erneut versucht wird
    if (u.modus === "fehler") uebersetzungen.delete(schluessel);
    else uebersetzungen.set(schluessel, u);
    fuellen(u);
  }).catch(() => uebersetzungen.delete(schluessel));
}

// --- Kurzfassung langer Nachrichten (F) ---------------------------------------
// Ob eine Nachricht lang ist, entscheidet das Backend (KURZFASSUNG_AB). Kurze Nachrichten
// fragen erst gar nicht nach. Einmal erzeugt, liegt die Kurzfassung im Ticket.
const KURZFASSUNG_ANFRAGE_AB = 400;
const kurzfassungen = new Map();

function zeigeKurzfassung(t) {
  if (zustand.kiStatus?.funktionen?.kurzfassung === false) return;
  if ((t.beschreibung || "").length < KURZFASSUNG_ANFRAGE_AB) return;
  const schluessel = `${t.id}|${t.beschreibung}`;
  const fuellen = (k) => {
    const platz = document.getElementById("kurzfassung");
    if (!platz) return;
    platz.replaceChildren();
    platz.className = "kurzfassung-platz";
    if (k?.laeuft) {
      platz.className = "kurzfassung-platz kurzfassung ist-ki";
      fuege(platz, h("span", { class: "vorschlag-titel" }, kiMarke("Kurzfassung wird erstellt …")));
      return;
    }
    if (!k?.aktiv || !k.lang) return;
    const zeichen = `Lange Nachricht, ${k.zeichen.toLocaleString("de-DE")} Zeichen.`;
    if (k.modus === "llama" || k.modus === "mock") {
      const demo = k.modus === "mock";
      platz.className = demo ? "kurzfassung-platz kurzfassung" : "kurzfassung-platz kurzfassung ist-ki";
      fuege(platz,
        h("div", { class: "kurzfassung-kopf" },
          h("span", { class: "vorschlag-titel" }, demo ? "Demo-Kurzfassung (ohne Sprachmodell)" : kiMarke("Kurzfassung")),
          demo ? null : daumen("kurzfassung", { ticketId: t.id, modus: k.modus, schluessel: k.erzeugt_am })),
        h("ul", { class: "kurzfassung-liste" }, k.stichpunkte.map((s) => h("li", {}, s))),
        h("p", { class: "klein gedimmt" }, `${zeichen} Im Zweifel gilt die Nachricht unten.`));
    } else {
      platz.className = "kurzfassung-platz kurzfassung";
      fuege(platz, h("p", { class: "feld-hinweis" }, `${zeichen} ${k.hinweis || ""}`.trim()));
    }
  };
  const bekannt = kurzfassungen.get(schluessel);
  if (bekannt) {
    fuellen(bekannt);
    return;
  }
  kurzfassungen.set(schluessel, { laeuft: true });
  fuellen({ laeuft: true });
  api.kurzfassung(t.id).then((k) => {
    // Fehlschläge nicht merken, damit es beim nächsten Öffnen erneut versucht wird
    if (k.modus === "vorlage") kurzfassungen.delete(schluessel);
    else kurzfassungen.set(schluessel, k);
    fuellen(k);
  }).catch(() => {
    kurzfassungen.delete(schluessel);
    fuellen(null);
  });
}

// --- Rechts: Antwort an den Kunden (A mit fehlenden Angaben E) ---------------
// Anrede, Rückfragen und Signatur setzt die Anwendung, die KI nur den Mittelteil
// (backend/antwortentwurf.py). Nichts wird gespeichert oder gesendet. Der letzte Entwurf
// bleibt nur in diesem Tab, damit er beim Neuzeichnen nicht verloren geht.
const entwuerfe = new Map();

function antwortKarte(t) {
  if (zustand.kiStatus?.funktionen?.antwortentwurf === false) return null;
  const karte = h("section", { class: "karte karte-ki karte-antwort", "aria-labelledby": "t-antwort" },
    h("div", { class: "karte-kopf" }, h("h3", { id: "t-antwort" }, kiMarke("Antwort an den Kunden"))));
  const inhalt = h("div", { class: "antwort-inhalt", "aria-live": "polite" });
  const knopf = h("button", { class: "knopf knopf-ki", type: "button" }, "✦ Antwort entwerfen");

  const zeigen = (e) => {
    const feld = h("textarea", { class: "antwort-text", rows: 12, "aria-label": "Entwurf der Antwort an den Kunden" });
    feld.value = e.text;
    feld.addEventListener("input", () => { e.text = feld.value; });
    const kopieren = h("button", { class: "knopf", type: "button" }, "Kopieren");
    kopieren.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(feld.value);
        meldung("Entwurf kopiert", "erfolg");
      } catch {
        feld.select();
        meldung("Kopieren nicht erlaubt. Text ist markiert, bitte mit Cmd+C kopieren.", "fehler");
      }
    });
    const fa = e.fehlende_angaben;
    inhalt.replaceChildren();
    fuege(inhalt,
      fa?.punkte?.length ? h("div", { class: "checkliste" },
        h("span", { class: "checkliste-titel" }, `Angaben laut Checkliste ${fa.kategorie}`),
        h("ul", {}, fa.punkte.map((p) => h("li", { class: p.genannt ? "ist-genannt" : "fehlt" },
          p.genannt ? h("span", { "aria-label": "genannt" }, "✓ ") : h("span", {}, "fehlt: "), p.punkt)))) : null,
      e.kontrolle ? h("span", { class: "vorschlag-titel" }, `Entwurf auf ${{ en: "Englisch", fr: "Französisch" }[e.sprache] || e.sprache}`) : null,
      feld,
      e.kontrolle ? h("details", { class: "kontrollfassung" },
        h("summary", {}, "Deutsche Kontrollfassung"),
        h("p", { class: "vorschlag-text" }, e.kontrolle)) : null,
      h("div", { class: "knopfreihe" }, kopieren, knopf,
        daumen("antwort", { ticketId: t.id, modus: e.modus, schluessel: `${e.mittelteil}|${e.sprache || "de"}` })),
      h("p", { class: "klein gedimmt" },
        e.modus === "vorlage" ? "Ohne KI erstellt. " : e.modus === "mock" ? "Beispieltext ohne Sprachmodell (KI_MOCK). " : "",
        e.hinweis ? `${e.hinweis} ` : "",
        "Nur ein Entwurf: bitte prüfen und anpassen. Gespeichert oder gesendet wird nichts."));
    knopf.textContent = "✦ Neu entwerfen";
  };

  knopf.addEventListener("click", async () => {
    knopf.disabled = true;
    knopf.textContent = "KI schreibt …";
    try {
      const e = await api.antwortentwurf(t.id, zustand.mitarbeiter ? anzeigeName(zustand.mitarbeiter) : null);
      if (!e.aktiv) {
        karte.remove();
        return;
      }
      entwuerfe.set(t.id, e);
      zeigen(e);
    } catch (fehler) {
      meldung(fehler.message, "fehler");
      knopf.textContent = entwuerfe.has(t.id) ? "✦ Neu entwerfen" : "✦ Antwort entwerfen";
    } finally {
      knopf.disabled = false;
    }
  });

  if (entwuerfe.has(t.id)) zeigen(entwuerfe.get(t.id));
  else inhalt.append(h("p", { class: "leer" }, "Entwurf einer Antwort mit Rückfragen zu fehlenden Angaben."),
    h("div", { class: "knopfreihe" }, knopf));
  karte.append(inhalt);
  return karte;
}

// --- Rechts: Ähnliche gelöste Fälle (RAG) -----------------------------------
function kiFaelle(t) {
  const ki = t.ki || {};
  const gesucht = Boolean(ki.loesungsvorschlag || ki.treffer?.length || ki.ursachen?.length);
  const modell = ki.loesungsmodus === "llama";
  const kopf = h("div", { class: "karte-kopf" }, h("h3", { id: "t-faelle" }, kiMarke("Ähnliche gelöste Fälle")));
  const karte = h("section", { class: modell ? "karte karte-ki" : "karte", "aria-labelledby": "t-faelle" }, kopf);

  const knopf = h("button", { class: "knopf knopf-ki" }, gesucht ? "✦ Neu suchen" : "✦ Ähnliche Fälle suchen");
  knopf.addEventListener("click", async () => {
    knopf.disabled = true;
    knopf.textContent = "Suche und KI laufen …";
    try {
      const r = await api.loesungsvorschlag(t.id);
      ticketErsetzen(await api.ticket(t.id));
      const anzahl = r.ergebnis.vorschlaege.length;
      meldung(anzahl
        ? `${anzahl} ${anzahl === 1 ? "Vorschlag" : "Vorschläge"} in ${(r.dauer_ms / 1000).toFixed(1)} s`
        : "Kein passender gelöster Fall gefunden", anzahl ? "erfolg" : "info");
      neuZeichnen();
    } catch (e) {
      meldung(e.message, "fehler");
      knopf.disabled = false;
      knopf.textContent = "Erneut versuchen";
    }
  });

  if (!gesucht) {
    karte.append(
      h("p", { class: "leer" }, "Sucht in bereits gelösten Tickets nach demselben Problem, bevorzugt beim selben Kunden. "
        + "Fälle anderer Kunden erscheinen nur anonymisiert."),
      knopf);
    return karte;
  }

  if (ki.loesungsmodus === "mock") {
    karte.append(h("p", { class: "feld-hinweis" }, "Demo-Auswahl aus gespeicherten Fällen."));
  } else if (!ki.loesungsmodus) {
    karte.append(h("p", { class: "feld-hinweis" }, "Für diesen gespeicherten Vorschlag ist die Herkunft nicht hinterlegt."));
  }

  if (ki.ursachen?.length || ki.loesungsvorschlag) {
    fuege(kopf, daumen("faelle", {
      ticketId: t.id, modus: ki.loesungsmodus, schluessel: ki.loesungsvorschlag || JSON.stringify(ki.ursachen),
    }));
  }
  const aehnlichkeit = Object.fromEntries((ki.treffer || []).map((x) => [x.id, x.aehnlichkeit]));
  const fall = (id) => zustand.tickets.find((x) => x.id === id);
  // Fälle anderer Kunden: kein Betreff, kein Kundenname, kein Link (Datenminimierung)
  const fremd = (id) => fall(id)?.kunde !== t.kunde || !t.kunde;
  const titel = (id) => (fremd(id) ? "" : fall(id)?.titel || "");
  const verweis = (id) => (fremd(id)
    ? h("span", { class: "fremdfall", title: "Gelöst bei einem anderen Kunden. Kundendaten werden nicht angezeigt." }, "anderer Kunde")
    : h("a", { href: `#/ticket/${id}`, title: titel(id) }, ticketNr(id)));

  if (ki.ursachen?.length) {
    karte.append(h("ol", { class: "ursachen" }, ki.ursachen.map((u) => h("li", {},
      h("p", { class: "ursache" }, u.ursache),
      h("p", { class: "loesungsweg" }, u.loesungsweg),
      h("p", { class: "quelle" }, u.fremdkunde
        ? ["aus einem gelösten Fall bei einem ", h("strong", {}, "anderen Kunden"), " (anonymisiert, ohne Kundendaten)"]
        : ["aus ", u.tickets.map((id, i) => [i ? ", " : "", verweis(id)])])))));
  } else if (ki.loesungsvorschlag) {
    karte.append(h("div", { class: "md" }, markdown(ki.loesungsvorschlag)));
  }

  // Alle Treffer der Suche mit Ähnlichkeit; die von der KI verwendeten sind markiert
  if (ki.treffer?.length) {
    const verwendet = new Set(ki.aehnliche_tickets || []);
    karte.append(
      h("h4", { class: "treffer-titel" }, "Gefundene Fälle"),
      h("ul", { class: "treffer" }, ki.treffer.map((x) => h("li", { class: verwendet.has(x.id) ? "verwendet" : "" },
        h("span", { class: "treffer-text" }, verweis(x.id), " ",
          h("span", { class: "gedimmt" }, fremd(x.id) ? "anonymisiert" : titel(x.id))),
        aehnlichkeitsBalken(aehnlichkeit[x.id], RAG_SCHWELLE),
        h("span", { class: "treffer-marke" }, verwendet.has(x.id) ? "✦ verwendet" : "nicht passend")))),
      h("p", { class: "klein gedimmt" }, `Strich = Schwelle ${Math.round(RAG_SCHWELLE * 100)} %. Darunter gilt ein Fall nicht als ähnlich.`));
  }
  karte.append(
    h("div", { class: "knopfreihe" }, knopf),
    h("p", { class: "klein gedimmt" }, "Vorschläge stammen nur aus gelösten Tickets. Fälle anderer Kunden nur anonymisiert. Vor dem Anwenden prüfen."));
  return karte;
}

// --- Rechts: Kunde und Doku -----------------------------------------------
function kundeKarte(t) {
  const karte = h("section", { class: "karte karte-kunde" }, h("div", { class: "karte-kopf" }, h("h3", {}, "Kunde")));
  const kunde = zustand.kunden.find((k) => k.kunde === t.kunde);
  if (!kunde) {
    karte.append(h("p", { class: "leer" }, "Absender keinem Kunden zugeordnet."));
    return karte;
  }

  const doku = h("div", { class: "doku md", hidden: true });
  const knopf = h("button", { class: "knopf", "aria-expanded": "false" }, "Kundendoku anzeigen");
  knopf.addEventListener("click", async () => {
    const offen = knopf.getAttribute("aria-expanded") === "true";
    if (offen) {
      doku.hidden = true;
      knopf.setAttribute("aria-expanded", "false");
      knopf.textContent = "Kundendoku anzeigen";
      return;
    }
    if (!doku.childNodes.length) {
      knopf.disabled = true;
      try {
        const d = await api.kundendoku(kunde.kunde);
        leeren(doku);
        doku.append(aktensuche(kunde), markdown(d.markdown));
      } catch (e) {
        meldung(e.message, "fehler");
        knopf.disabled = false;
        return;
      }
      knopf.disabled = false;
    }
    doku.hidden = false;
    knopf.setAttribute("aria-expanded", "true");
    knopf.textContent = "Kundendoku ausblenden";
  });

  const fundstellen = h("div", { "aria-live": "polite" });
  const ladeFundstellen = async () => {
    fundstellen.replaceChildren(h("p", { class: "leer" }, "Suche passende Fundstellen …"));
    try {
      const ergebnis = await api.ticketDoku(t.id);
      fundstellen.replaceChildren(dokuQuellen(ergebnis.quellen) ||
        h("p", { class: "leer" }, "Keine passende Fundstelle in der Kundendoku."));
    } catch (e) {
      fundstellen.replaceChildren(
        h("p", { class: "leer" }, `Fundstellen konnten nicht geladen werden. ${e.message}`),
        h("button", { class: "knopf", type: "button", onclick: ladeFundstellen }, "Erneut versuchen"));
    }
  };

  karte.append(
    h("dl", { class: "werte" },
      h("dt", {}, "Name"), h("dd", {}, kunde.name),
      h("dt", {}, "Ort"), h("dd", {}, kunde.ort),
      h("dt", {}, "Ansprechpartner"), h("dd", {}, kunde.ansprechpartner)),
    h("p", { class: "klein gedimmt" }, schlossSymbol(), "Zugangsdaten stehen nie in der Doku, nur der Verweis auf den Passwortmanager."),
    h("div", { class: "knopfreihe" }, knopf,
      h("button", { class: "knopf knopf-ki", type: "button",
        onclick: () => oeffneAssistent(t, "Welche Angaben zur Kundenumgebung helfen mir bei diesem Ticket? Was prüfe ich zuerst?"),
      }, "✦ KI zur Kundenumgebung fragen")),
    doku,
    h("div", { class: "doku-fundstellen" }, h("h4", {}, "Fundstellen zum Ticket"), fundstellen));
  ladeFundstellen();
  return karte;
}

function aktensuche(kunde) {
  const feld = h("input", { type: "search", maxlength: MAX_FRAGE, required: true,
    "aria-label": `Suche in der Kundenakte von ${kunde.name}`, placeholder: "Begriff oder Frage zur Kundenakte" });
  const suchen = h("button", { type: "submit", class: "knopf" }, "Kundenakte durchsuchen");
  const ergebnis = h("div", { "aria-live": "polite" });
  const formular = h("form", { class: "aktensuche" }, feld, suchen, ergebnis);
  formular.addEventListener("submit", async ev => {
    ev.preventDefault();
    const frage = feld.value.trim();
    if (!frage || suchen.disabled) return;
    suchen.disabled = true;
    ergebnis.textContent = "Suche in der Kundenakte …";
    try {
      const antwort = await api.frageKundendoku(kunde.kunde, frage);
      ergebnis.replaceChildren(markdown(antwort.antwort));
      if (antwort.quellen?.length) ergebnis.append(dokuQuellen(antwort.quellen, antwort.antwort));
    } catch (e) {
      ergebnis.textContent = e.message;
    } finally {
      suchen.disabled = false;
    }
  });
  return formular;
}

// Umschalter zwischen bisheriger Ansicht und der neuen Reiter-Ansicht (vorerst Mockup unter /mockup/)
function ansichtSchalter(t) {
  return h("div", { class: "ansicht-schalter", role: "radiogroup", "aria-label": "Ansicht" },
    h("span", { class: "ansicht-schalter-titel" }, "Ansicht"),
    h("span", { role: "radio", "aria-checked": "true", class: "ansicht-wahl aktiv" }, "Bisherig"),
    h("a", { role: "radio", "aria-checked": "false", class: "ansicht-wahl", href: `/mockup/ticketansicht.html?ticket=${t.id}`,
      onclick: () => merkeAnsicht("neu") }, "Neu"));
}

const ANSICHT_SCHLUESSEL = "lf12.ticketansicht";
function gewaehlteAnsicht() {
  try { return globalThis.localStorage?.getItem(ANSICHT_SCHLUESSEL) || "bisherig"; } catch { return "bisherig"; }
}
function merkeAnsicht(wert) {
  try { globalThis.localStorage?.setItem(ANSICHT_SCHLUESSEL, wert); } catch { /* ohne Speicher: bleibt bisherig */ }
}
