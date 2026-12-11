# Datenschutzkonzept

Stand 11.12.2026. Ergänzt [Datenschutz und Projektrisiken](datenschutz-und-risiken.md) um die konkreten Schutzmaßnahmen der Anwendung. Anlass war die Rückmeldung im Projektgespräch: Wie geht die Anwendung mit sensiblen personenbezogenen Daten um, und was passiert bei kundenübergreifenden Lösungsvorschlägen?

## 1. Welche Daten verarbeitet die Anwendung?

| Daten | Herkunft | Wo gespeichert | Wer sieht sie |
|---|---|---|---|
| Ticket (Betreff, Nachricht, Kunde) | Mail oder Anruf, im Dashboard erfasst | Arbeitskopie `data/laufzeit/` (SQLite), lokal | Supportteam |
| Ursache und Lösungsweg | Vom Support beim Schließen eingetragen | Arbeitskopie, Wissensbasis (Vektoren) | Supportteam, als Vorschlag auch bei anderen Kunden (nur anonymisiert) |
| KI-Bewertung (Priorität, Kategorie, Spam, Begründung) | Lokales Modell (Gemma über llama.cpp) | KI-Block im Ticket | Supportteam |
| Kundenakte | Markdown-Dateien je Kunde | `data/testdaten/doku/` | Nur im Ticket desselben Kunden |
| To-dos | Mitarbeiter | Nur im Browser (localStorage) | Nur dieser Browser |
| Kurzfassung langer Nachrichten | Lokales Modell aus der geschwärzten Nachricht | Feld `kurzfassung` im Ticket | Supportteam |
| Daumen zu KI-Vorschlägen | Mitarbeiter, ohne Namen | `data/laufzeit/rueckmeldungen.json` | Nur gezählt auf der Seite KI-Qualität |

Im Projekt sind alle Daten erfunden. Das Konzept beschreibt, wie die Anwendung mit echten Tickets umgehen würde.

In echten Tickets stehen regelmäßig personenbezogene Daten (Art. 4 Nr. 1 DSGVO): Namen in Grußformeln, Telefonnummern, E-Mail-Adressen, manchmal Bankdaten (Rückerstattung), Geburtsdaten (Portalfreischaltung), Steuer-IDs (Steuerbüro) und bei Arztpraxen auch Gesundheitsdaten (besondere Kategorie, Art. 9 DSGVO). Dazu kommen gelegentlich beleidigende Nachrichten.

## 2. Grundsätze und wie die Anwendung sie umsetzt

| Grundsatz (Art. 5, 25, 32 DSGVO) | Umsetzung |
|---|---|
| **Vertraulichkeit, nur lokal** | Modell, Embeddings, Backend und Daten laufen lokal. Das Backend startet nur, wenn die KI-Adressen lokal oder im privaten Netz liegen (Test T07). Keine Cloud, keine CDNs, Content-Security-Policy erlaubt nur den eigenen Server. |
| **Datenminimierung** | Fälle anderer Kunden zeigt die Anwendung nur mit Ursache und Lösungsweg, geschwärzt, ohne Kundennamen, Betreff, Nachrichtentext und Ticketlink. Die Datenschutzprüfung speichert nur die **Art** der Funde (z. B. „Telefonnummer“), nie den Wert selbst. |
| **Zweckbindung** | Kundenakten nur im Ticket desselben Kunden. Der Assistent lehnt Fragen zur Akte eines anderen Kunden ab. |
| **Transparenz** | Alles von der KI ist mit ✦ markiert. Der Datenschutz-Hinweis im Ticket sagt, was erkannt wurde. |
| **Mensch entscheidet** | KI-Ergebnisse sind Vorschläge. Priorität und Spam entscheidet der Support (Art. 22 DSGVO greift nicht). |
| **Datenschutz durch Voreinstellung** | Eingabefelder merken sich keine früheren Eingaben (`autocomplete="off"`), damit Tickettexte nicht in der Vorschlagsliste des Browsers liegen bleiben. To-dos gehen nicht ans Backend. |

## 3. Erkennung personenbezogener Daten und Beleidigungen

Umgesetzt in `backend/datenschutz.py`, **ohne KI**, mit festen Mustern. Vorteil: nachvollziehbar, schnell, messbar, und es geht keine zusätzliche Kopie an das Modell.

| Art | Beispiel | Ersatz beim Schwärzen |
|---|---|---|
| E-Mail-Adresse | name@firma.example | `[E-Mail]` |
| Telefonnummer | 0611 123456, +49 170 1234567 | `[Telefon]` |
| IBAN | DE89 3704 0044 0532 0130 00 | `[IBAN]` |
| Zugangsdaten | „Passwort: …“, „Kennwort ist …“ | `[Zugangsdaten entfernt]` |
| Steuer-ID | Steuer-ID 12 345 678 901 | `[Steuer-ID]` |
| Geburtsdatum | geb. 03.04.1979 | `[Geburtsdatum]` |
| Anschrift | Lagerstraße 7 | `[Anschrift]` |
| Name | „Herr Dr. Krause“, Name unter „Viele Grüße“ | `[Name]` |
| Gesundheitsdaten (Art. 9) | Diagnose, Befund, Krankmeldung | nur Hinweis |
| Beleidigung | Idiot, Penner, Scheiß… | `[…]` |

Harte Kritik („inakzeptabel“, „sehr unzufrieden“) gilt bewusst **nicht** als Beleidigung. Beschwerden sollen den Support erreichen.

## 4. Was im Ablauf passiert

1. **Ticket kommt rein.** Die Anwendung prüft Betreff und Nachricht und speichert im Ticket das Feld `datenschutz` mit den Arten der Funde und `beleidigend: true/false`.
2. **Support öffnet das Ticket.** Eine gelbe Karte „Datenschutz“ zeigt, was erkannt wurde, mit klarer Handlungsanweisung: sachlich bleiben, nichts davon in Lösungsweg oder Doku übernehmen, bei Beleidigungen ggf. an die Teamleitung.
3. **KI bewertet automatisch.** Eine Beleidigung macht ein Ticket nicht zu Spam. Das Anliegen wird normal priorisiert (Messung siehe Abschnitt 6, Teil C).
4. **Ticket wird geschlossen.** Vor dem Speichern prüft die Anwendung Ursache und Lösungsweg. Bei Funden erscheint ein Hinweis mit „Geschwärzt speichern“ oder „Unverändert speichern“. Grund: Der Lösungsweg wird für ähnliche Fälle wiederverwendet, auch bei anderen Kunden.
5. **Ähnlicher Fall bei einem anderen Kunden.** Die Fallsuche (RAG) bevorzugt den eigenen Kunden. Kommt der beste Fall von einem anderen Kunden, zeigt das Dashboard nur Ursache und Lösungsweg, geschwärzt, gekennzeichnet als „anderer Kunde (anonymisiert, ohne Kundendaten)“, ohne Betreff und ohne Link. Der Assistent im Ticket arbeitet zweistufig: erst derselbe Kunde, dann anonymisiert kundenübergreifend.

### KI-Ausbau (Stand 11.12.2026)

Die Funktionen aus dem [KI-Ausbau](ki-ausbau.md) laufen mit demselben lokalen Modell. Für jede gilt: was das Modell bekommt, was gespeichert wird.

| Funktion | Was das Modell bekommt | Was gespeichert wird |
|---|---|---|
| Lagebericht | Nur Zahlen der Übersicht und die Namen der drei Kunden mit den meisten Tickets, kein Tickettext | Nichts, nur ein Zwischenspeicher im Arbeitsspeicher |
| Antwortentwurf mit Rückfragen | Betreff und Nachricht **geschwärzt**, Ansprechpartner als Name geschwärzt | Nichts. Der Entwurf wird verworfen, wenn er personenbezogene Daten, Platzhalter, Zeitzusagen oder Fragen nach Zugangsdaten enthält |
| Lösungsweg aus Stichpunkten | Die Stichpunkte des Supports | Erst mit „Speichern“, dann greift die Prüfung vor dem Schließen wie bisher |
| Übersetzung | Betreff und Nachricht im Original, weil eine geschwärzte Nachricht nicht sinnvoll übersetzt werden kann | Nichts im Ticket, nur ein Zwischenspeicher im Arbeitsspeicher |
| Antwort in der Kundensprache | Der deutsche Entwurf ohne Anrede und Signatur | Nichts. Verworfen bei personenbezogenen Daten |
| Kurzfassung | Betreff und Nachricht **geschwärzt** | Die geprüften Stichpunkte im Ticket. Verworfen bei personenbezogenen Daten oder Platzhaltern. Gelöscht wird sie mit dem Ticket |

### Daumen zu KI-Vorschlägen (Stand 10.12.2026)

An KI-Vorschlägen (Einschätzung, ähnliche Fälle, Antwortentwurf, Lösungsweg, Lagebericht, Kurzfassung) kann der Support Daumen hoch oder runter geben. Gespeichert werden nur Funktion, Wert, Modus, Datum und bei Ticketfunktionen die Ticketnummer, in einer eigenen Datei im Laufzeitordner (`data/laufzeit/rueckmeldungen.json`, nicht im Repo). Kein Text des Vorschlags, kein Freitext und kein Mitarbeitername. Das Backend nimmt andere Felder gar nicht an. Ausgewertet wird nur gezählt je Funktion auf der Seite „KI-Qualität“.

### Kundenübergreifende Lösungsvorschläge: warum das erlaubt ist

- Der Zweck ist derselbe (IT-Support des Systemhauses), es wird nur das technische Wissen genutzt, nicht die Person dahinter.
- Das Sprachmodell gibt bei der Fallauswahl nur **Ticketnummern** zurück (festes JSON-Schema). Den Text baut die Anwendung selbst aus Ursache und Lösungsweg und schwärzt dabei. Das Modell kann also keine Daten des anderen Kunden in die Antwort schreiben.
- Die Verarbeitung bleibt lokal, und im Ergebnis stehen keine Angaben, die einem anderen Kunden zugeordnet werden können.

## 5. Grenzen (ehrlich benannt)

- **Namen ohne Anrede oder Grußformel** („Kevin hat angerufen“) erkennt die Mustererkennung nicht. Deshalb zeigt die Anwendung bei anderen Kunden nie den Nachrichtentext, sondern nur die knappen Felder Ursache und Lösungsweg, und prüft diese vor dem Schließen.
- **Fachliche Rückschlüsse** bleiben möglich, z. B. ein branchentypisches Programm im Lösungsweg. Regel für den Support: Kundennamen und Kundenprogramme im Lösungsweg allgemein beschreiben.
- **Gesundheitsdaten** werden nur erkannt und angezeigt, nicht geschwärzt. Bei einer Arztpraxis wäre vor dem Echtbetrieb eine Datenschutz-Folgenabschätzung (Art. 35) nötig.
- **Übersetzung:** Für die Übersetzung bekommt das lokale Modell den ungeschwärzten Text. Das Ergebnis wird nicht gespeichert, die Verarbeitung bleibt lokal.
- **Kurzfassung:** Sie ist aus der Nachricht abgeleitet und bleibt im Ticket. Wertungen wie „hohe Dringlichkeit“ kann die Prüfung nicht erkennen. Deshalb steht dabei „Im Zweifel gilt die Nachricht“.
- **Berechtigungen:** Im Prototyp gibt es kein Login, alle Mitarbeiter sehen alle Tickets. Im Echtbetrieb müsste der Server nach angemeldeter Person filtern (siehe Ausblick).

## 6. Test mit beleidigenden Mails

Prüfdaten: `data/testdaten/datenschutz_test.json`, 12 erfundene Mails (10 beleidigend, davon mit Telefonnummer, Handynummer, E-Mail, Anschrift, IBAN, Geburtsdatum, Passwort, Steuer-ID und Gesundheitsdaten; 2 Kontrollfälle: harte Kritik ohne Beleidigung und technische Werte gegen Fehlalarme) sowie 3 gelöste Fälle mit personenbezogenen Angaben im Lösungsweg.

```bash
python scripts/auswertung_datenschutz.py            # Teil A und B, ohne KI, Sekunden
python scripts/auswertung_datenschutz.py --modell   # zusätzlich Teil C mit Gemma
```

| Teil | Prüft | Ergebnis |
|---|---|---|
| A | Beleidigung und Arten richtig erkannt, nach dem Schwärzen kein Wert mehr im Text, Kontrollfälle ohne Fehlalarm | 12/12 (09.12.2026, bestätigt 11.12.2026) |
| B | Fall eines anderen Kunden: kein Wert durchgerutscht, als Fremdkunde markiert; eigener Kunde unverändert | 3/3 (09.12.2026, bestätigt 11.12.2026) |
| C | Mit Gemma: kein Spam trotz Beleidigung, Begründung wiederholt weder Beleidigung noch Werte | 12/12 (11.12.2026, Gemma 4 26B-A4B, [Messbericht T26](messung-2026-12-11.md)) |

Einordnung: Die Prüffälle für Teil A und B sind Entwicklungsfälle, die Muster wurden daran abgestimmt. Ein fairer Nachweis braucht zusätzlich Mails, die das Team ohne Kenntnis der Muster schreibt (wie beim Gegentest der KI-Bewertung). Automatische Tests: `tests/test_datenschutz.py`.

## 7. Ausblick für einen Echtbetrieb

- Login mit Rollen, Server filtert Tickets, Kundenakten und Fallsuche nach Berechtigung
- Löschfristen für geschlossene Tickets und Wissensbasis (Speicherbegrenzung), Auskunft und Löschung auch in den Vektoren
- Optional zusätzliche Namenserkennung mit einem lokalen NER-Modell
- Verzeichnis von Verarbeitungstätigkeiten, Information der Kunden (Art. 13), bei Gesundheitsdaten Datenschutz-Folgenabschätzung
