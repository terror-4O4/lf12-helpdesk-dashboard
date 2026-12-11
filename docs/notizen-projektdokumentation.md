# Notizen für die Projektdokumentation (Word)

Stand 11.12.2026. Diese Liste sagt, was aus dem KI-Ausbau noch in `Projektdokumentation_LF12_Helpdesk.docx` gehört und wo. Die Word-Datei selbst ist unverändert, die Gruppe pflegt sie direkt.

## Screenshots (fertig)

Alle liegen in `docs/bilder/ki-ausbau/`. Aufgenommen am 11.12.2026 mit Gemma auf dem Mac Pro, Demo-Uhrzeit 19.11. 11:30, Theme Kohle dunkel, 1280 × 860 Pixel Fensterbreite. Die Dateien sind 800 Pixel breit, das reicht in Word für eine Breite von etwa 14 cm.

| Datei | Zeigt | Vorschlag für die Bildlegende | Wohin in Word |
|---|---|---|---|
| `01-uebersicht-lagebericht.jpg` | Übersicht mit Lagebericht unter der Leitzahl, Daumen | Abbildung 4 · Übersicht mit Lagebericht in Sätzen | neuer Anhang C, verwiesen aus 4.4 |
| `02-antwortentwurf.jpg` | Ticket #1007, Antwortentwurf mit Checkliste „fehlt: seit wann“ | Abbildung 5 · Antwortentwurf mit Rückfrage zu einer fehlenden Angabe | Anhang C, verwiesen aus 4.4 |
| `03-loesungsweg-aus-stichpunkten.jpg` | Stichpunkte links, KI-Vorschlag rechts, Übernehmen und Verwerfen | Abbildung 6 · Lösungsweg aus Stichpunkten, Version 31.0.15 bleibt erhalten | Anhang C, verwiesen aus 4.2 (Wissensbasis) |
| `04-fremdsprache.jpg` | Ticket #1043 auf Französisch, Abzeichen, Übersetzung, Entwurf auf Französisch mit Kontrollfassung | Abbildung 7 · Französisches Ticket mit Übersetzung und Antwort in der Kundensprache | Anhang C, verwiesen aus 4.4 |
| `05-kurzfassung.jpg` | Ticket #1044, Kurzfassung über der langen Nachricht | Abbildung 8 · Kurzfassung einer Nachricht mit 1.124 Zeichen | Anhang C, verwiesen aus 4.4 |
| `06-ki-qualitaet-rueckmeldungen.jpg` | Seite KI-Qualität mit Messwerten und der Karte „Rückmeldungen aus dem Alltag“ | Abbildung 9 · Messwerte und Rückmeldungen aus dem Alltag | Anhang C, verwiesen aus 5.2 |
| `07-ohne-ki-vorlage.jpg` | KI absichtlich nicht erreichbar: Antwortentwurf ohne KI, Hinweis „KI nicht erreichbar“ | Abbildung 10 · Antwortentwurf ohne erreichbare KI | Anhang C, verwiesen aus 6 (Risiken) |
| `08-ticketansicht-neu-mockup.jpg` | Entwurf der neuen Ticketansicht „Reiter“ mit Umschalter Bisherig und Neu | Abbildung 11 · Entwurf der neuen Ticketansicht mit Phasenleiste und Reitern | 8.3 Ausblick oder Anhang C |

Bildquelle im Stil der vorhandenen Abbildungen: „Bildquelle Projektgruppe 12BE15, lokaler Test am 11. Dezember 2026, Softwarestand v1.2-ki-ausbau.“

## Screenshots, die du selbst machen solltest (optional)

Nur nötig, wenn die Bilder in Word zu unscharf wirken oder die Präsentation Großaufnahmen braucht.

1. **Schärfere Fassung aller Bilder:** Browser im Vollbild (mindestens 1440 Pixel breit) und dieselben Stellen wie oben öffnen. Mac: `Cmd` + `Shift` + `4`, dann Leertaste und das Fenster anklicken.
2. **Großaufnahme Kontrollfassung:** Ticket #1043, „✦ Antwort entwerfen“, dann „Deutsche Kontrollfassung“ aufklappen und nur die rechte Karte aufnehmen (`Cmd` + `Shift` + `4`, Rahmen aufziehen). Gut für die Folie zu Fremdsprachen.
3. **Hell-Theme:** Falls die Word-Datei hell gestaltet ist, ein Bild im Theme „Kohle hell“ wirkt ruhiger. Theme oben rechts über den runden Knopf wählen.

## Texte, die in Word ergänzt werden sollten

| Stelle in Word | Was ergänzen |
|---|---|
| Deckblatt, Berichtsstand | Datum auf 11. Dezember 2026 |
| 2.1, Tabelle 2 | Neue Zeile: Phase „KI-Ausbau“, Stand 10. bis 11.12.2026, Ergebnis „sechs Funktionen mit Schutzprüfung, Stand v1.2-ki-ausbau“ |
| 4 Umsetzung | Neuer Abschnitt 4.4 „KI-Ausbau im Arbeitsalltag“: Grundsatz „die Anwendung zählt, die KI formuliert“, die sechs Funktionen in je einem Satz, Schutzprüfung und Vorlage ohne KI. Vorlage: Abschnitt „Gemeinsame Regeln“ und die Funktionsbeschreibungen in `docs/ki-ausbau.md` |
| 4.2 Wissensbasis | Ein Satz: Lösungswege lassen sich aus Stichpunkten formulieren, ohne dass Angaben ergänzt oder weggelassen werden (Abbildung 6) |
| 5.1, Tabelle 4 | Neue Zeile: „Automatisierte Tests nach dem KI-Ausbau (11.12.)“, 217 Python-Tests und 27 Oberflächentests bestanden |
| 5.2 | Hinweis: Die neuen Funktionen sind an Einzelfällen mit Gemma geprüft, nicht mit einer Messreihe. Antwortzeiten aus `docs/ki-ausbau.md`, Abschnitt „Prüfung“ |
| 6 Datenschutz | Kurz die Tabelle „KI-Ausbau“ aus `docs/datenschutzkonzept.md`: was das Modell bekommt, was gespeichert wird. Wichtig: Antwortentwurf und Kurzfassung nur geschwärzt, Daumen ohne Text und Namen |
| 7 KI-Werkzeuge | Der KI-Ausbau wurde mit Claude Code als Programmierwerkzeug umgesetzt, jeder Schritt mit Plan, Freigabe und Tests. Bitte in eigenen Worten und so, wie ihr es im Team handhabt |
| 8.1 Soll-Ist | Die Messziele bleiben unverändert erreicht. Der KI-Ausbau ist zusätzlicher Nutzen, kein Messziel |
| 8.3 Ausblick | Neue Ticketansicht „Reiter“ als Entwurf vorhanden und umschaltbar (Abbildung 11), Login mit MFA, Störungserkennung, Sprachnachricht zu Ticket, Foto der Fehlermeldung, Demo-Modus, einfachere Installation (Liste in `docs/ki-ausbau.md`, Abschnitt „Ausblick“) |

## Für die Präsentation

Ablauf zum Abhaken: `docs/vorfuehrung-ki-ausbau.md`.
