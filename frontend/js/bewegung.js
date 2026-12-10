// Bewegung im Dashboard, ohne Bibliothek (CSS und Web Animations):
//
// 1. Auftritt: Beim Laden der Seite steigen die Karten gestaffelt auf, die Leitzahl zählt
//    hoch, Balken und Zeilen folgen. Beim Wechsel der Ansicht nur ein kurzes Einblenden.
//    Die Zeitpunkte stehen in style.css, hier werden nur Reihenfolge und Zahlen gesetzt.
// 2. Abgleich: Die Übersicht wird alle 10 s neu gezeichnet. Damit das nicht ruckelt, merkt
//    sich merkeZustand() vorher Scrollstände, Zahlen, Balken und Listeneinträge. uebergang()
//    stellt danach alles wieder her und spielt nur die Änderungen ab: Neues gleitet ein,
//    Erledigtes gleitet hinaus, der Rest rückt weich nach, Zahlen zählen zum neuen Wert.
//
// Listeneinträge brauchen dafür ein data-key (z. B. "t1017" für eine Tabellenzeile).
// Bei "Bewegung reduzieren" bleibt nur das Wiederherstellen der Scrollstände.

import { zustand } from "./zustand.js";

export const wenigBewegung = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)") ?? { matches: true };

const AUSKLANG = "cubic-bezier(0.16, 1, 0.3, 1)";
const ZAHLEN = ".lage-zahl, .karte-zahl, .chip-zahl, .ki-zahlen strong";
// Klassen, die nur während einer Animation gesetzt sind, zählen nicht zum Wiedererkennen
const FLUECHTIG = new Set(["rein", "geht", "gezaehlt", "zahl-tick", "ist-neu", "ist-gescrollt", "hat-mehr", "fliegt", "gelandet", "zieht-weg"]);

// --- 1. Auftritt ---------------------------------------------------------------------

// Reihenfolge für die Startanimation: Karten bekommen --k, Einträge einer Liste --i
export function staffeln(ziel) {
  const karten = ziel.querySelectorAll(
    ":scope > :not(.raster-uebersicht), .raster-uebersicht > .karte, .bereich-rechts > .karte");
  karten.forEach((el, k) => el.style.setProperty("--k", String(k)));
  for (const liste of ziel.querySelectorAll("tbody, .liste-kurz, .board-karten, .spam-liste")) {
    [...liste.children].forEach((el, i) => el.style.setProperty("--i", String(Math.min(i, 14))));
  }
}

// Kennzahlen zählen beim Öffnen hoch. Die Leitzahl federt am Ende kurz nach.
export function zaehleHoch(ziel, { dauer = 450, verzoegerung = 0 } = {}) {
  if (wenigBewegung.matches) return;
  for (const el of ziel.querySelectorAll(".lage-zahl, .ki-zahlen strong")) {
    const ende = Number(el.textContent);
    if (!Number.isFinite(ende) || ende <= 0) continue;
    zaehle(el, 0, ende, dauer, verzoegerung, () => {
      if (el.classList.contains("lage-zahl")) nachfedern(el, "gezaehlt");
    });
  }
}

function zaehle(el, von, bis, dauer, verzoegerung = 0, fertig = null) {
  const start = performance.now() + verzoegerung;
  el.textContent = String(von);
  const schritt = (zeit) => {
    if (!el.isConnected) return;
    const t = Math.min(1, Math.max(0, (zeit - start) / dauer));
    const weg = t === 1 ? 1 : 1 - 2 ** (-10 * t); // schnell los, sanft ankommen
    const wert = Math.round(von + (bis - von) * weg);
    el.textContent = String(wert);
    // Fertig, sobald die Zahl sichtbar angekommen ist, nicht erst am Ende der Kurve
    if (wert === bis) fertig?.();
    else requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

// Klasse für eine CSS-Animation setzen und nach der letzten Animation wieder entfernen
function nachfedern(el, klasse) {
  el.classList.remove(klasse);
  void el.offsetWidth; // Animation neu starten, falls die Klasse noch da war
  el.classList.add(klasse);
  const ende = () => {
    if (el.getAnimations({ subtree: true }).some((a) => a.playState === "running")) return;
    el.classList.remove(klasse);
    el.removeEventListener("animationend", ende);
  };
  el.addEventListener("animationend", ende);
}

// --- 2. Abgleich ---------------------------------------------------------------------

// Jedes Element bekommt einen Schlüssel aus Tag, Klassen und Reihenfolge,
// damit es nach dem Neuzeichnen wiedergefunden wird
function stellen(wurzel) {
  const liste = [];
  const zaehler = new Map();
  for (const el of wurzel.querySelectorAll("*")) {
    const klassen = [...el.classList].filter((k) => !FLUECHTIG.has(k)).join(".");
    const art = `${el.tagName}.${klassen}`;
    const nr = zaehler.get(art) ?? 0;
    zaehler.set(art, nr + 1);
    liste.push([`${art}#${nr}`, el]);
  }
  return liste;
}

// Lage eines Listeneintrags relativ zu seiner Liste: so zählt nur, was sich in der Liste
// bewegt, nicht wenn die ganze Karte rutscht (z. B. wenn "Wer bist du?" verschwindet)
function lageInListe(el) {
  const r = el.getBoundingClientRect();
  const p = el.parentElement.getBoundingClientRect();
  return { x: r.left - p.left, y: r.top - p.top, bx: r.left, by: r.top, heim: heimVon(el) };
}

// Zu welcher Liste ein Eintrag gehört (z. B. Board-Spalte "In Bearbeitung"). Wechselt er die
// Liste, zählt beim Gleiten die Lage auf dem Bildschirm statt der Lage in der Liste.
const heimVon = (el) => el.parentElement.parentElement?.className ?? "";

const nachbar = (el, richtung) => el[richtung]?.dataset?.key ?? null;

export function merkeZustand(ziel) {
  const alle = stellen(ziel);
  const schluesselVon = new Map(alle.map(([s, el]) => [el, s]));

  const scroll = alle.filter(([, el]) => el.scrollTop || el.scrollLeft)
    .map(([s, el]) => ({ s, oben: el.scrollTop, links: el.scrollLeft }));
  const zahlen = new Map(alle.filter(([, el]) => el.matches(ZAHLEN)).map(([s, el]) => [s, el.textContent]));
  const stapel = new Map([...ziel.querySelectorAll(".stapel-teil")]
    .map((el) => [[...el.classList].find((k) => k.startsWith("stapel-") && k !== "stapel-teil"), el.style.flexGrow]));

  const eintraege = new Map();
  for (const el of ziel.querySelectorAll("[data-key]:not(.geht)")) {
    eintraege.set(el.dataset.key, {
      el, ...lageInListe(el), liste: el.parentElement.tagName,
      vor: nachbar(el, "previousElementSibling"), nach: nachbar(el, "nextElementSibling"),
      balken: [...el.querySelectorAll(".schiene-wert")].map((b) => b.style.width),
    });
  }

  // Dauer-Animationen (z. B. "Bewertung läuft") sollen nicht alle 10 s neu anfangen
  const endlos = new Map();
  for (const a of ziel.getAnimations?.({ subtree: true }) ?? []) {
    const s = schluesselVon.get(a.effect?.target);
    if (s && a.animationName && a.effect.getTiming().iterations === Infinity) {
      endlos.set(`${s}|${a.effect.pseudoElement ?? ""}|${a.animationName}`, a.currentTime);
    }
  }

  return { seite: ziel.scrollTop, scroll, zahlen, stapel, eintraege, endlos };
}

export function uebergang(ziel, vorher) {
  const alle = stellen(ziel);
  const nachSchluessel = new Map(alle);

  ziel.scrollTop = vorher.seite;
  for (const { s, oben, links } of vorher.scroll) {
    const el = nachSchluessel.get(s);
    if (el) { el.scrollTop = oben; el.scrollLeft = links; }
  }
  if (wenigBewegung.matches) return;

  const schluesselVon = new Map(alle.map(([s, el]) => [el, s]));
  for (const a of ziel.getAnimations?.({ subtree: true }) ?? []) {
    const s = schluesselVon.get(a.effect?.target);
    const zeit = s && vorher.endlos.get(`${s}|${a.effect.pseudoElement ?? ""}|${a.animationName}`);
    if (zeit != null) a.currentTime = zeit;
  }

  zahlenAbgleichen(alle, vorher.zahlen);
  stapelAbgleichen(ziel, vorher.stapel);
  return eintraegeAbgleichen(ziel, vorher.eintraege);
}

function zahlenAbgleichen(alle, alteZahlen) {
  for (const [s, el] of alle) {
    if (!alteZahlen.has(s) || !el.matches(ZAHLEN)) continue;
    const alt = Number(alteZahlen.get(s));
    const neu = Number(el.textContent);
    if (!Number.isFinite(alt) || !Number.isFinite(neu) || alt === neu) continue;
    zaehle(el, alt, neu, 600);
    nachfedern(el, "zahl-tick");
  }
}

function stapelAbgleichen(ziel, alterStapel) {
  for (const el of ziel.querySelectorAll(".stapel-teil")) {
    const art = [...el.classList].find((k) => k.startsWith("stapel-") && k !== "stapel-teil");
    const alt = alterStapel.get(art) ?? "0";
    if (alt !== el.style.flexGrow) {
      el.animate([{ flexGrow: alt }, { flexGrow: el.style.flexGrow }], { duration: 700, easing: AUSKLANG });
    }
  }
}

// Bei einer Tabellenzeile bewegen sich alle Zellen gemeinsam. Zellen verhalten sich
// bei transform und opacity in allen Browsern gleich, ganze Zeilen nicht unbedingt.
function bewege(el, schritte, optionen) {
  const teile = el.tagName === "TR" ? [...el.children] : [el];
  return teile.map((teil) => teil.animate(schritte, optionen));
}

function eintraegeAbgleichen(ziel, alt) {
  const jetzt = new Map([...ziel.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, el]));

  // Weggefallene Einträge kurz an ihrem alten Platz wieder einsetzen, damit sie hinausgleiten
  // können. Von hinten nach vorn, so findet auch ein Block aus mehreren seinen Platz.
  const gehen = [];
  for (const [key, a] of [...alt].reverse()) {
    if (jetzt.has(key) || a.el.classList.contains("fliegt")) continue; // Fliegendes macht die View Transition
    const danach = a.nach && jetzt.get(a.nach);
    const davor = a.vor && jetzt.get(a.vor);
    const anker = danach ?? davor;
    if (!anker || anker.parentElement.tagName !== a.liste) continue;
    a.el.classList.remove("rein", "ist-neu");
    a.el.classList.add("geht");
    a.el.inert = true;
    a.el.setAttribute("aria-hidden", "true");
    if (danach) danach.before(a.el); else davor.after(a.el);
    jetzt.set(key, a.el);
    gehen.push(a.el);
  }

  // Gebliebene Einträge gleiten von ihrem alten Platz zum neuen, neue blenden ein
  let neuNr = 0;
  for (const [key, el] of jetzt) {
    if (el.classList.contains("geht")) continue;
    const a = alt.get(key);
    if (!a) {
      if (el.classList.contains("fliegt")) nachfedern(el, "rein"); // landet per View Transition, nur kurz aufleuchten
      else einblenden(el, Math.min(neuNr++, 8) * 40);
      continue;
    }
    const jetztLage = lageInListe(el);
    const umgezogen = a.heim !== jetztLage.heim;
    const dx = umgezogen ? a.bx - jetztLage.bx : a.x - jetztLage.x;
    const dy = umgezogen ? a.by - jetztLage.by : a.y - jetztLage.y;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      bewege(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: umgezogen ? 460 : 520, easing: AUSKLANG });
    }
    // SLA-Balken einer Zeile laufen zum neuen Stand
    el.querySelectorAll(".schiene-wert").forEach((b, i) => {
      const breite = a.balken[i];
      if (breite && breite !== b.style.width) {
        b.animate([{ width: breite }, { width: b.style.width }], { duration: 700, easing: AUSKLANG });
      }
    });
  }

  // Promise, damit app.js danach die Scrollkanten neu prüfen kann
  return gehen.length ? hinausgleiten(gehen) : null;
}

function einblenden(el, verzoegerung) {
  if (!el.classList.contains("ist-neu")) nachfedern(el, "rein");
  bewege(el, [{ opacity: 0, transform: "translateY(-0.5rem)" }, { opacity: 1, transform: "none" }],
    { duration: 480, delay: verzoegerung, easing: AUSKLANG, fill: "backwards" });
}

async function hinausgleiten(gehen) {
  await Promise.all(gehen.flatMap((el) => bewege(el,
    [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(1.25rem)" }],
    { duration: 260, easing: "ease-in", fill: "forwards" }).map((a) => a.finished.catch(() => {}))));

  // Danach rücken die Nachbarn weich auf
  const listen = new Set(gehen.map((el) => el.parentElement).filter(Boolean));
  const nachbarn = [...listen].flatMap((l) => [...l.querySelectorAll(":scope > [data-key]:not(.geht)")]);
  const vorher = new Map(nachbarn.map((el) => [el, lageInListe(el)]));
  gehen.forEach((el) => el.remove());
  for (const el of nachbarn) {
    if (!el.isConnected) continue;
    const a = vorher.get(el);
    const { x, y } = lageInListe(el);
    if (Math.abs(a.x - x) > 1 || Math.abs(a.y - y) > 1) {
      bewege(el, [{ transform: `translate(${a.x - x}px, ${a.y - y}px)` }, { transform: "none" }],
        { duration: 420, easing: AUSKLANG });
    }
  }
}

// --- 3. Flug von einer Liste in eine andere ------------------------------------------
// Beim Übernehmen fliegt die Zeile aus dem Handlungsbedarf zu "Meine Tickets". Das macht die
// View Transition des Browsers: Quelle und Ziel tragen denselben view-transition-name, der
// Browser bewegt das Bild der Zeile über alle Kartengrenzen hinweg an den neuen Platz.
// Ohne View Transitions oder bei "Bewegung reduzieren" wird einfach neu gezeichnet.
export const flugName = (id) => `flug-${id}`;

export async function mitFlug(id, quelle, aktualisieren) {
  if (!document.startViewTransition || wenigBewegung.matches || !quelle?.isConnected) {
    await aktualisieren();
    return;
  }
  quelle.classList.add("fliegt");
  quelle.style.setProperty("view-transition-name", flugName(id));
  quelle.style.setProperty("view-transition-class", "flug");
  zustand.flug = id;
  try {
    await document.startViewTransition(() => aktualisieren()).finished;
  } catch {
    // abgebrochen (z. B. Ansicht gewechselt): der neue Stand ist trotzdem gezeichnet
  } finally {
    zustand.flug = null;
    for (const el of document.querySelectorAll(".fliegt")) {
      el.classList.remove("fliegt");
      el.style.removeProperty("view-transition-name");
      el.style.removeProperty("view-transition-class");
    }
  }
}
