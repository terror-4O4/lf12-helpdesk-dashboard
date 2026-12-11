// Einstellungen des Dashboards an einer Stelle.
// Wer hier etwas ändert, sollte es auch in frontend/README.md nachziehen.

// --- SLA ------------------------------------------------------------------
// Reaktionszeit in Minuten je Priorität. Die SLA läuft, solange ein Ticket
// auf eine Reaktion von uns wartet (Status in SLA_LAEUFT_BEI). Gemessen wird
// ab dem letzten Statuswechsel.
export const SLA_MINUTEN = {
  sehr_hoch: 30,
  hoch: 120,
  mittel: 480,
  niedrig: 1440,
  unbewertet: 120, // noch keine Priorität: lieber zu früh als zu spät schauen
};
export const SLA_LAEUFT_BEI = ["neu", "antwort_erhalten"];
// Ab diesem Anteil der Zeit wird die Ampel gelb (0.5 = Hälfte verbraucht)
export const SLA_GELB_AB = 0.5;
// Ab diesem Anteil gilt eine Überschreitung als stark (2 = doppelte Reaktionszeit).
// Nur starke Überschreitungen werden gestreift und fett, damit nicht jede rote Zeile gleich laut ist.
export const SLA_STARK_AB = 2;

// Feste "Jetzt"-Zeit für Demos, z. B. "2026-11-19T11:30:00".
// null = echte Uhrzeit. Alternativ per Adresse: /?jetzt=2026-11-19T11:30
// Hintergrund: Die Testdaten haben feste Zeitstempel und wären sonst alle rot.
export const DEMO_JETZT = null;

// --- Anzeige-Texte --------------------------------------------------------
export const STATUS = {
  neu: "Neu",
  in_bearbeitung: "In Bearbeitung",
  warten_auf_kunde: "Warten auf Kunde",
  antwort_erhalten: "Antwort erhalten",
  geparkt: "Geparkt",
  geschlossen: "Geschlossen",
};

export const PRIORITAET = {
  sehr_hoch: "Sehr hoch",
  hoch: "Hoch",
  mittel: "Mittel",
  niedrig: "Niedrig",
};

// Für die Sortierung: höher = wichtiger
export const PRIO_RANG = { sehr_hoch: 4, hoch: 3, mittel: 2, niedrig: 1 };

// --- Mitarbeiter ----------------------------------------------------------
// Feste Liste für Auswahl oben rechts, Bearbeiter-Feld und Filter (Kürzel klein,
// angezeigt mit großem Anfangsbuchstaben). Kein Login, siehe README.
export const MITARBEITER = ["marlon", "jennan", "ricardo", "linus"];

// Schwelle der Fallsuche (wie RAG_SCHWELLE in der .env), nur für die Anzeige der Balken
export const RAG_SCHWELLE = 0.75;

// --- Sonstiges ------------------------------------------------------------
// Wie oft der KI-Status oben rechts aktualisiert wird
export const STATUS_ABFRAGE_MS = 30000;
// Wie oft nach neuen Tickets geschaut wird (Randleuchten und Ton, siehe signal.js)
export const NEUE_TICKETS_ABFRAGE_MS = 10000;
// Maximale Länge einer Frage an /api/ki/frage (Grenze im Backend)
export const MAX_FRAGE = 2000;

// Messergebnisse aus den Tests mit dem echten Modell (Gemma 4 26B-A4B, lokal), für die Seite KI-Qualität.
// Quelle: docs/messung-2026-12-11.md (T26) und docs/test-und-demo.md. Bei neuen Messungen hier nachtragen.
export const MESSUNGEN = {
  stand: "Gemma 4 26B-A4B, gemessen am 11.12.2026 (T26, Stand der Abgabe)",
  werte: [
    { name: "Priorität, Kategorie und Spam richtig (30 Referenztickets)", richtig: 89, von: 90 },
    { name: "Priorität und Kategorie bei neuen Prüftickets", richtig: 59, von: 60 },
    { name: "Spam und Phishing erkannt", richtig: 30, von: 30 },
    { name: "Passender gelöster Fall gefunden (RAG, Abnahme)", richtig: 12, von: 12 },
    { name: "Fundstelle in der Kundenakte", richtig: 11, von: 11 },
    { name: "Robustheit: Unsinn, Angriffe, Prompt-Injection", richtig: 37, von: 37 },
    { name: "Datenschutz: KI wiederholt keine Beleidigung und keine Daten", richtig: 12, von: 12 },
  ],
};
