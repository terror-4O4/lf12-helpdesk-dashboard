# KI-Ausbau: Lagebericht, Antwortentwurf, Lösungsweg, Fremdsprachen, Daumen, Kurzfassung

Stand 11.12.2026. Entwickelt auf dem Branch `experiment/ki-ausbau` vom 10. bis 11.12.2026, aufbauend auf dem Frontend-Stand `v1.1-frontend`, seit 11.12. in `main`. Messung des Gesamtstands: [Messbericht T26](messung-2026-12-11.md).

Der KI-Ausbau ergänzt das Dashboard um sechs Funktionen, die den Support im Alltag entlasten. Alle laufen mit demselben lokalen Modell (Gemma 4 26B-A4B über llama.cpp auf dem Mac Pro) wie Analyse und Fallsuche. Kein Ticket verlässt das lokale Netz.

## Inhalt

1. [Gemeinsame Regeln](#gemeinsame-regeln)
2. [C: Lagebericht in der Übersicht](#c-lagebericht-in-der-übersicht)
3. [A mit E: Antwortentwurf mit Rückfragen zu fehlenden Angaben](#a-mit-e-antwortentwurf-mit-rückfragen-zu-fehlenden-angaben)
4. [B: Lösungsweg aus Stichpunkten](#b-lösungsweg-aus-stichpunkten)
5. [O: Fremdsprachige Tickets](#o-fremdsprachige-tickets)
6. [F: Kurzfassung langer Nachrichten](#f-kurzfassung-langer-nachrichten)
7. [N: Daumen zu KI-Vorschlägen](#n-daumen-zu-ki-vorschlägen)
8. [Ohne KI und im Mock-Modus](#ohne-ki-und-im-mock-modus)
9. [Prüfung](#prüfung)
10. [Bekannte Grenzen](#bekannte-grenzen)
11. [Übungstickets](#übungstickets)
12. [Ausblick](#ausblick)

## Gemeinsame Regeln

Für jede neue Funktion gelten dieselben Regeln. Sie sind die Antwort auf die Frage „Was passiert, wenn die KI Unsinn schreibt oder nicht erreichbar ist?“.

| Regel | Umsetzung |
|---|---|
| **Die Anwendung zählt, die KI formuliert** | Zahlen, Listen und Entscheidungen kommen aus dem Dashboard. Das Modell bekommt fertige Fakten und schreibt nur den Text. |
| **Schutzprüfung nach jeder KI-Antwort** | Jede Antwort wird geprüft, bevor sie erscheint: stimmen alle Zahlen und Codes, fehlt nichts, ist nichts erfunden, sind keine personenbezogenen Daten enthalten. Fällt die Prüfung durch, zeigt das Dashboard eine Vorlage ohne KI. |
| **Festes Antwortformat** | Das Modell antwortet nur im vorgegebenen JSON-Schema. Freitext außerhalb der Felder ist nicht möglich. |
| **Ohne KI geht es weiter** | Jede Funktion hat eine Vorlage ohne KI. Fällt das Modell aus, arbeitet das Dashboard mit Regeln weiter und sagt das kurz dazu. |
| **Mock für Tests** | Mit `KI_MOCK=true` liefert jede Funktion eine feste Beispielantwort, ganz ohne Modell. |
| **Eigener Schalter** | Jede Funktion lässt sich in der `.env` einzeln abschalten (siehe Tabelle unten). |
| **Kennzeichnung** | Das Zeichen ✦ und die dritte Theme-Farbe gibt es nur bei Inhalten, die wirklich vom Modell kommen. Vorlagen ohne KI erscheinen ohne ✦. |
| **Nichts wird gesendet** | Entwürfe sind Vorschläge. Senden, Speichern und Schließen bleiben beim Support. |
| **Messungen unverändert** | Analyse-Prompt v3, die Messskripte `scripts/auswertung_*.py` und die Messverfahren wurden nicht verändert. Jede neue Funktion hat ihren eigenen Prompt in einer eigenen Datei. |

### Schalter in der `.env`

| Schalter | Standard | Funktion |
|---|---|---|
| `KI_LAGEBERICHT` | `true` | C Lagebericht in der Übersicht |
| `KI_ANTWORTENTWURF` | `true` | A Antwortentwurf an den Kunden |
| `KI_FEHLENDE_ANGABEN` | `true` | E Checkliste und Rückfragen im Antwortentwurf |
| `KI_LOESUNGSWEG` | `true` | B Lösungsweg aus Stichpunkten |
| `KI_FREMDSPRACHE` | `true` | O Übersetzung und Antwort in der Kundensprache |
| `KI_DAUMEN` | `true` | N Daumen an KI-Vorschlägen und Auswertung |
| `KI_KURZFASSUNG` | `true` | F Kurzfassung langer Nachrichten |
| `KURZFASSUNG_AB` | `800` | Ab so vielen Zeichen gilt eine Nachricht als lang |

Nach einer Änderung an der `.env` das Backend neu starten. Die Vorlage mit Kommentaren steht in `.env.example`.

## C: Lagebericht in der Übersicht

![Übersicht mit Lagebericht](bilder/ki-ausbau/01-uebersicht-lagebericht.jpg)

**Was:** Unter der Leitzahl in der Übersicht steht die Lage in zwei, drei ganzen Sätzen, zum Beispiel „Es gibt 5 Tickets über der Reaktionszeit. 24 neue Tickets warten auf Bearbeitung.“ Dazu ein Satz zu den eigenen Tickets des angemeldeten Mitarbeiters. Mit „Neu formulieren“ entsteht ein neuer Text, „Stand hh:mm“ zeigt die Uhrzeit.

**Ablauf:**
1. Das Dashboard zählt offene, neue, überfällige Tickets, Kundenantworten, Spamverdachte, Prioritäten und die drei Kunden mit den meisten Tickets.
2. Nur diese Zahlen gehen an das Modell, kein Tickettext.
3. Das Modell formuliert. Die Anwendung prüft, dass **jede Zahl im Text** auch in den Fakten vorkommt. Sonst kommt der Text aus der Vorlage.
4. Der Bericht wird zwischengespeichert und nur beim Öffnen der Übersicht oder mit „Neu formulieren“ neu erstellt.

**Dateien:** `backend/lagebericht.py` (Prompt, Prüfung, Vorlage), `frontend/js/ansichten/uebersicht.js`, Endpunkt `POST /api/lagebericht`.

## A mit E: Antwortentwurf mit Rückfragen zu fehlenden Angaben

![Antwortentwurf mit Checkliste](bilder/ki-ausbau/02-antwortentwurf.jpg)

**Was:** Im Ticket gibt es rechts die Karte „✦ Antwort an den Kunden“. Ein Klick auf „✦ Antwort entwerfen“ erzeugt einen fertigen Antworttext mit Anrede, Mittelteil, Rückfragen und Signatur. Darüber steht die Checkliste der Kategorie: was der Kunde schon genannt hat (✓) und was „fehlt“.

**Ablauf:**
1. **E Fehlende Angaben:** Für jede Kategorie gibt es eine Checkliste in `data/checklisten.json`, zum Beispiel bei Drucker „welcher Drucker“, „Anzeige am Gerät“, „von allen PCs oder einem“. Das Modell prüft nur, ob ein Punkt in der Nachricht genannt ist (genannt oder fehlt). Die Rückfragen stehen fest in der Checkliste, das Modell erfindet keine.
2. **A Antwort:** Anrede, Einleitung der Rückfragen und Signatur setzt die Anwendung. Das Modell schreibt nur den Mittelteil, mit dem Ticket **geschwärzt** als Eingabe.
3. **Schutzprüfung:** Der Mittelteil wird verworfen, wenn er Zeitzusagen macht („bis morgen behoben“), nach Passwörtern oder Zugangsdaten fragt, Platzhalter wie `[Name]` enthält oder personenbezogene Daten. Dann kommt der Text aus der Vorlage.
4. Nichts wird gespeichert oder gesendet. „Kopieren“ legt den Text in die Zwischenablage.

**Dateien:** `backend/antwortentwurf.py`, `backend/rueckfragen.py`, `data/checklisten.json`, Endpunkt `POST /api/tickets/{id}/antwortentwurf`.

## B: Lösungsweg aus Stichpunkten

![Lösungsweg aus Stichpunkten](bilder/ki-ausbau/03-loesungsweg-aus-stichpunkten.jpg)

**Was:** Beim Abschluss tippt der Support Stichpunkte in das Feld „Lösungsweg“, etwa „monitorkabel neu gesteckt, grafiktreiber auf version 31.0.15 aktualisiert“. „✦ Aus Stichpunkten formulieren“ macht daraus nummerierte, einheitliche Schritte. Links stehen die eigenen Stichpunkte, rechts der Vorschlag, dazu „Übernehmen“, „Rückgängig“ und „Verwerfen“.

**Warum:** Der Lösungsweg wird für ähnliche Fälle wiederverwendet, auch bei anderen Kunden. Einheitlich formulierte Schritte machen die Wissensbasis besser.

**Schutzprüfung in beide Richtungen:**
- **Nichts ergänzt:** Jede Zahl, Adresse, jeder Pfad und jedes Kürzel im Vorschlag muss in den Stichpunkten stehen. Der Vorschlag darf nicht deutlich länger werden.
- **Nichts verloren:** Jede genaue Angabe aus den Stichpunkten muss im Vorschlag wieder auftauchen. „.26“ bleibt „.26“ und wird nicht zu einer vollständigen IP-Adresse ergänzt.
- Fällt eine Prüfung durch, formatiert die Anwendung die Stichpunkte nur als Liste, ohne KI.

Gespeichert wird erst mit „Speichern“ im Ticketkopf, danach greift wie bisher die Datenschutzprüfung vor dem Schließen.

**Dateien:** `backend/loesungsweg.py`, Endpunkt `POST /api/loesungsweg/formulieren`.

## O: Fremdsprachige Tickets

![Fremdsprachiges Ticket mit Übersetzung und Antwort auf Französisch](bilder/ki-ausbau/04-fremdsprache.jpg)

**Was:**
- Im Ticketkopf steht ein Abzeichen mit der Sprache, zum Beispiel „Französisch“.
- Unter der Nachricht erscheint „✦ Übersetzung aus dem Französischen“ mit Betreff und Nachricht auf Deutsch. Das Original bleibt darüber stehen.
- Der Antwortentwurf (A) entsteht in der Sprache des Kunden. Die „Deutsche Kontrollfassung“ lässt sich aufklappen, damit der Support prüfen kann, was rausgeht.

**Ablauf:**
1. **Spracherkennung ohne KI:** Die Anwendung zählt typische Wörter (Englisch, Französisch, Deutsch). Erst ab drei Treffern und doppelt so vielen wie deutsche Wörter gilt ein Ticket als fremdsprachig. Bei allen 116 Texten in den Testdaten wurden genau die drei fremdsprachigen Übungstickets erkannt, kein deutsches Ticket falsch.
2. **Übersetzung:** Das Modell übersetzt Betreff und Nachricht. Alle Zahlen und Codes (zum Beispiel „0x80070005“, „Erreur 49“) müssen in Original und Übersetzung gleich sein. Die Übersetzung wird nur im Arbeitsspeicher zwischengespeichert, nicht im Ticket.
3. **Antwort:** Der Entwurf entsteht erst auf Deutsch und wird dann mit den Rückfragen übersetzt. Anrede, Einleitung der Rückfragen und Signatur je Sprache setzt die Anwendung. Geprüft werden Anzahl der Rückfragen, Zahlen und Codes, Länge und personenbezogene Daten.

**Dateien:** `backend/fremdsprache.py`, Endpunkt `POST /api/tickets/{id}/uebersetzung`, Erweiterung des Antwortentwurfs.

## F: Kurzfassung langer Nachrichten

![Kurzfassung einer langen Nachricht](bilder/ki-ausbau/05-kurzfassung.jpg)

**Was:** Bei Nachrichten ab 800 Zeichen steht über der Nachricht der Kasten „✦ Kurzfassung“ mit 2 bis 4 Stichpunkten: Anliegen, was schon versucht wurde, Auswirkung, genaue Angaben. Darunter „Lange Nachricht, 1.124 Zeichen. Im Zweifel gilt die Nachricht unten.“ Die ganze Nachricht bleibt sichtbar.

**Ablauf:**
1. Beim ersten Öffnen des Tickets bekommt das Modell Betreff und Nachricht **geschwärzt**.
2. **Schutzprüfung:** Jede Zahl und jeder Code in der Kurzfassung muss in der Nachricht stehen. Platzhalter, Gedankenstriche und personenbezogene Daten führen zum Verwerfen.
3. Die geprüfte Kurzfassung wird **einmal erzeugt und im Ticket gespeichert** (Feld `kurzfassung` mit Prüfwert der Nachricht). Beim nächsten Öffnen ist sie sofort da, auch wenn die KI gerade nicht erreichbar ist. Ändert sich die Nachricht, entsteht sie neu.
4. Mock-Antworten und Fehlschläge werden nicht gespeichert.

**Dateien:** `backend/kurzfassung.py`, Endpunkt `POST /api/tickets/{id}/kurzfassung`.

## N: Daumen zu KI-Vorschlägen

![Seite KI-Qualität mit Messwerten und Rückmeldungen](bilder/ki-ausbau/06-ki-qualitaet-rueckmeldungen.jpg)

**Was:** An sechs Stellen stehen zwei kleine Daumen (hilfreich, nicht hilfreich): KI-Einschätzung, ähnliche Fälle, Antwortentwurf, Lösungsweg-Vorschlag, Lagebericht und Kurzfassung. Ein Klick markiert, ein zweiter Klick nimmt zurück. Die Seite „KI-Qualität“ zeigt in der Karte „Rückmeldungen aus dem Alltag“ je Funktion, wie oft hoch und runter gedrückt wurde.

**Warum:** Die Messungen zeigen, wie gut die KI auf festen Testdaten ist. Die Daumen zeigen, wie hilfreich sie im Alltag ist.

**Datenschutz:** Gespeichert werden nur Funktion, Daumen, Modus, Datum und Ticketnummer in `data/laufzeit/rueckmeldungen.json` (nicht im Repo). Kein Text, kein Freitext, kein Mitarbeitername. Das Backend lehnt andere Felder ab.

**Dateien:** `backend/rueckmeldung.py`, `frontend/js/daumen.js`, Endpunkte `POST /api/rueckmeldung` und `GET /api/rueckmeldungen`.

## Ohne KI und im Mock-Modus

![Antwortentwurf ohne erreichbare KI](bilder/ki-ausbau/07-ohne-ki-vorlage.jpg)

| Funktion | KI nicht erreichbar | `KI_MOCK=true` |
|---|---|---|
| C Lagebericht | Text aus der Vorlage mit denselben Zahlen, ohne ✦ | Beispieltext, gekennzeichnet „Beispieltext (KI_MOCK)“ |
| A mit E Antwortentwurf | Checkliste nach Stichwörtern, Text aus der Vorlage, Hinweis „Ohne KI erstellt“ | Beispielentwurf mit Rückfragen |
| B Lösungsweg | Stichpunkte als nummerierte Liste | Stichpunkte als nummerierte Liste |
| O Fremdsprache | Hinweis, Entwurf auf Deutsch | Hinweis, Entwurf auf Deutsch |
| F Kurzfassung | Gespeicherte Kurzfassung, sonst nur „Lange Nachricht, … Zeichen“ | Demo-Stichpunkte, nicht gespeichert |
| N Daumen | Funktioniert, braucht keine KI | Funktioniert |

Ist die KI nicht erreichbar, versucht der Antwortentwurf es nur einmal und arbeitet dann ohne KI weiter, statt mehrmals auf den Timeout zu warten. Die technische Ursache steht im Serverprotokoll, im Dashboard nur der kurze Hinweis „KI nicht erreichbar“.

## Prüfung

**Automatische Tests** (Stand 11.12.2026): `python -m pytest` 217 grün, `node tests/test_dashboard.mjs` 27/27 grün. Neu sind die Testdateien `tests/test_lagebericht.py`, `test_antwortentwurf.py`, `test_loesungsweg.py`, `test_fremdsprache.py`, `test_rueckmeldung.py` und `test_kurzfassung.py`. Sie prüfen vor allem die Schutzprüfungen: erfundene Zahlen, verlorene Angaben, Telefonnummern, Platzhalter, Schalter, Mock und KI-Ausfall.

**Prüfung mit Gemma** (Einzelfälle von Hand, keine Messreihe wie bei Analyse und RAG):

| Funktion | Geprüft an | Ergebnis | Dauer |
|---|---|---|---|
| C Lagebericht | 9 Läufe mit verschiedenen Zahlen | alle Zahlen richtig | 2 bis 7 s |
| A mit E Antwortentwurf | 7 Tickets | alle mit KI, Checkliste passend | 3 bis 9 s |
| B Lösungsweg | 6 Varianten | 5 sauber, 1 korrekt in die Liste ohne KI zurückgefallen (IP-Adresse wäre verloren gegangen) | 1,3 bis 2,5 s |
| O Übersetzung | #1041, #1042, #1043 | vollständig, Codes erhalten | 2,5 bis 3,5 s |
| O Antwort in Kundensprache | #1041, #1042, #1043 | gut übersetzt, Rückfragen vollständig | etwa 6 s |
| F Kurzfassung | #1044, #1045 | Prüfung bestanden, Telefonnummer nicht übernommen | 4 bis 5 s, danach etwa 10 ms aus dem Ticket |

**Testphase am 11.12.2026:** Alle Stationen einmal mit Gemma, einmal mit `KI_MOCK=true` und einmal mit absichtlich nicht erreichbarer KI durchgespielt. Dabei behoben:
- Bei KI-Ausfall wartete der Antwortentwurf bis zu dreimal auf den Timeout. Jetzt nur ein Versuch, danach Vorlage (0,25 s statt mehrerer Minuten).
- Die Hinweise enthielten technische Fehlertexte mit Adresse, teils doppelt. Jetzt nur „KI nicht erreichbar“, die Ursache steht im Serverprotokoll.
- Ein doppelter Hinweis „Gespeichert wird erst mit Speichern“ beim Lösungsweg entfernt.

## Bekannte Grenzen

- **Anrede:** Der Antwortentwurf nimmt immer den hinterlegten Ansprechpartner des Kunden, auch wenn jemand anderes geschrieben hat (sichtbar bei #1041 und #1042).
- **Bewertungen in der Kurzfassung:** Das Modell schreibt manchmal Einschätzungen wie „hohe Dringlichkeit“, die der Kunde so nicht sagt. Die Prüfung erkennt nur Zahlen und Codes, keine Wertungen.
- **Holprige Formulierungen** kommen vor, etwa „Baustellen-Druckeranlage“. Der Entwurf ist deshalb ausdrücklich ein Vorschlag.
- **Sprachen:** Erkannt werden nur Englisch und Französisch. Andere Sprachen gelten als Deutsch und werden nicht übersetzt.
- **Keine Messreihe:** Die neuen Funktionen sind an Einzelfällen geprüft, nicht mit einem festen Messdatensatz wie Analyse und Fallsuche.
- **Demo-Uhrzeit:** Mit `?jetzt=...` zeigt das Dashboard eine feste Uhrzeit. Ändert man in der Vorführung einen Status, speichert das Backend die echte Uhrzeit. Das Ticket zeigt danach „Wartezeit 0 Min.“. Das gab es schon vor dem KI-Ausbau.

## Übungstickets

Für die neuen Funktionen gibt es fünf zusätzliche Übungstickets in `data/testdaten/uebungstickets.json`. Sie gehören zu keinem Messdatensatz.

| Ticket | Zweck |
|---|---|
| #1041, #1042 | Englisch, für Übersetzung und Antwort in der Kundensprache |
| #1043 | Französisch, mit Fehlercode „Erreur 49“ |
| #1044 | Lange Nachricht (1.124 Zeichen) mit Fehlercode und Frist, für die Kurzfassung |
| #1045 | Lange Nachricht (990 Zeichen) mit Telefonnummer, für Kurzfassung und Datenschutz |

In eine bestehende Arbeitskopie kommen sie mit `POST /api/testdaten/ergaenzen`.

## Ausblick

Für die Abgabe zurückgestellt, als Ideen festgehalten:

- **Demo-Modus (Q):** geführte Vorführung, Beschreibung folgt.
- **Login mit MFA:** Benutzername, Passwort und sechsstelliger Code aus einer Authenticator-App, ohne Cloud und ohne neue Pakete. Schließt die Lücke „kein Login“ aus dem Datenschutzkonzept.
- **Störungserkennung:** Mehrere Kunden melden in kurzer Zeit ähnliche Probleme, die Anwendung erkennt das über die vorhandenen Embeddings und weist auf eine mögliche gemeinsame Ursache hin.
- **Sprachnachricht zu Ticket:** Spracheingabe, lokal mit whisper.cpp in Text umgewandelt, daraus ein Ticket.
- **Foto der Fehlermeldung:** Bild hochladen, das Modell liest den Fehlercode. Setzt ein Modell mit Bildverständnis auf dem Mac Pro voraus.
- **Einfachere Installation:** weniger Handarbeit bei `.env` und Start.
