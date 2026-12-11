# Vorführung KI-Ausbau: Anleitung zum Abhaken

Ausführliche Beschreibung der Funktionen mit Screenshots: [KI-Ausbau](ki-ausbau.md).

Stand 11.12.2026, alles in `main` auf GitHub. Beschriftungen in Anführungszeichen stehen genau so im Dashboard.

## Vorbereitung (5 Minuten vorher)

- [ ] Tailscale einschalten, sonst ist der Mac Pro nicht erreichbar
- [ ] Backend starten (`scripts/start-backend.sh`, Port 8000) und http://localhost:8000/?jetzt=2026-11-19T11:30&mitarbeiter=marlon öffnen. Läuft es auf einem anderen Port, diesen nehmen.
- [ ] Oben rechts steht „KI online“. Wenn nicht: Mac Pro nicht erreichbar.
- [ ] Tickets #1007, #1043 und #1044 einmal kurz öffnen, damit beim Vorführen niemand auf den ersten KI-Aufruf wartet
- [ ] Nie die `.env` zeigen (API-Key). Für die Schalter `.env.example` nehmen.

## Einstieg (1 Satz)

„Wir haben sechs KI-Funktionen ergänzt. Alles läuft lokal auf dem Mac Pro, die Anwendung prüft jede KI-Antwort, und ohne KI gibt es immer eine Vorlage.“

## Station 1: Übersicht, Lagebericht (C)

- [ ] Ganz oben in der Übersicht steht der Lagebericht in ganzen Sätzen, mit „Stand hh:mm“ und „Neu formulieren“.
- [ ] Sagen: Die Zahlen zählt das Dashboard, Gemma formuliert nur. Die Anwendung prüft, dass jede Zahl im Text stimmt. Ohne KI kommt ein Text aus der Vorlage, dann ohne ✦.
- [ ] Hinweis: ✦ und die KI-Farbe gibt es nur bei KI-Inhalten.

## Station 2: Ticket #1007, Einschätzung und Antwortentwurf (A mit E)

- [ ] Im Kopf der Karte „✦ KI-Einschätzung“ stehen die zwei Daumen (kommt bei Station 6 noch einmal).
- [ ] Rechts in der Karte „✦ Antwort an den Kunden“ auf „✦ Antwort entwerfen“ klicken.
- [ ] Zeigen: Checkliste nach Kategorie (✓ genannt, „fehlt“), dann der Entwurf. Anrede, Rückfragen und Signatur setzt die Anwendung, die KI schreibt nur den Mittelteil.
- [ ] Zeigen: „Kopieren“ und „✦ Neu entwerfen“.
- [ ] Sagen: Es wird nichts gesendet und nichts gespeichert. Gemma bekommt die Nachricht geschwärzt. Verspricht der Entwurf Zeiten oder fragt nach Passwörtern, verwirft die Anwendung ihn und nimmt die Vorlage.

## Station 3: Lösungsweg aus Stichpunkten (B)

- [ ] Im selben Ticket den Bereich „Ursache und Lösungsweg“ aufklappen.
- [ ] Ins Feld „Lösungsweg“ zwei, drei Stichpunkte tippen, zum Beispiel:
  ```
  monitorkabel neu gesteckt
  grafiktreiber aktualisiert
  ```
- [ ] Auf „✦ Aus Stichpunkten formulieren“ klicken.
- [ ] Zeigen: „Deine Stichpunkte“ neben dem „✦ Vorschlag“, dazu „Übernehmen“, „Rückgängig“ und „Verwerfen“.
- [ ] Sagen: Die KI formuliert nur um und ergänzt nichts. Kommt eine neue Zahl, IP-Adresse oder Version dazu oder fällt eine weg, zeigt die Anwendung nur eine sauber formatierte Liste.
- [ ] Am Ende „Verwerfen“ und nicht speichern.

## Station 4: Ticket #1043, fremdsprachiges Ticket (O)

- [ ] Abzeichen „Französisch“ im Ticketkopf. Die Sprache erkennt die Anwendung selbst, ohne KI.
- [ ] Kasten „✦ Übersetzung aus dem Französischen“ unter der Nachricht, das Original bleibt darüber.
- [ ] „Erreur 49“ ist in der Übersetzung genau erhalten. Die Anwendung prüft Zahlen und Codes.
- [ ] „✦ Antwort entwerfen“ klicken, Hinweis „Entwurf auf Französisch“ zeigen, dann „Deutsche Kontrollfassung“ aufklappen.
- [ ] Sagen: Der Support kann prüfen, was rausgeht, auch ohne Französisch zu können.
- [ ] Optional: #1041 ist das Gleiche auf Englisch.

## Station 5: Ticket #1044, Kurzfassung (F)

- [ ] Kasten „✦ Kurzfassung“ über der Nachricht mit 2 bis 4 Stichpunkten, darunter „Lange Nachricht, 1.124 Zeichen“. Die ganze Nachricht steht weiter darunter.
- [ ] Sagen: Die Kurzfassung gibt es ab 800 Zeichen. Sie wird nur einmal erzeugt und im Ticket gespeichert, beim nächsten Öffnen ist sie sofort da.
- [ ] Datenschutz-Beispiel: Ticket #1045 öffnen. In der Nachricht steht eine Telefonnummer, in der Kurzfassung nicht, weil Gemma den Text geschwärzt bekommt.

## Station 6: Daumen und Seite KI-Qualität (N)

- [ ] In einem Ticket einen Daumen anklicken: Er wird farbig markiert, ein zweiter Klick nimmt ihn zurück.
- [ ] Links in der Leiste „KI-Qualität“ öffnen.
- [ ] Karte „Rückmeldungen aus dem Alltag“ mit hoch und runter je Funktion zeigen.
- [ ] Sagen: Gespeichert werden nur Funktion, Daumen, Modus und Ticketnummer. Kein Text und kein Name. Das steht auch im Datenschutzkonzept.
- [ ] Die Einträge, die schon da stehen, sind Testklicks.
- [ ] Daneben die Karte „Gemessen in den Tests“ zeigen: Werte der Messung T26 vom 11.12., alle Messziele erreicht, Datenschutz 12/12. Details im [Messbericht](messung-2026-12-11.md).

## Optional: Entwurf der neuen Ticketansicht

- [ ] In einem Ticket oben rechts bei „Ansicht“ auf „Neu“ klicken.
- [ ] Zeigen: Phasenleiste für den Status, Reiter, Verlauf rechts.
- [ ] Sagen: Das ist ein Entwurf mit festen Beispieldaten (immer #1007), er speichert nichts. Fertiggebaut wird er nach der Abgabe.
- [ ] **Danach unbedingt oben auf „Bisherig“ klicken.** Der Browser merkt sich die Wahl, sonst öffnet jedes Ticket wieder den Entwurf.

## Abschluss (für Fragen)

- Jede Funktion lässt sich einzeln in der `.env` abschalten (zeigen mit `.env.example`).
- Alles liegt in `main` auf GitHub. Der Abgabestand ist mit Gemma gemessen (Messbericht T26): alle vier Messziele erreicht, gleiche Werte wie vor dem KI-Ausbau.
- Offen sind noch Q (Demo-Modus) und eine einfachere Installation.
- Bekannte Schwächen, falls jemand fragt:
  - Die Anrede im Entwurf nimmt immer den hinterlegten Ansprechpartner, auch wenn jemand anderes geschrieben hat (#1042).
  - Die Kurzfassung schreibt manchmal Bewertungen wie „hohe Dringlichkeit“, die der Kunde so nicht sagt.

## Falls etwas klemmt

- **Eine Seite lädt nicht:** Backend im Terminal mit Strg+C stoppen und `scripts/start-backend.sh` neu starten.
- **Status nicht ändern, wenn es nicht sein muss:** Mit der Demo-Uhrzeit speichert das Backend bei einer Statusänderung die echte Uhrzeit, danach zeigt das Ticket „Wartezeit 0 Min.“. Zum Zeigen lieber nur ansehen und entwerfen, nicht speichern.
- **„KI nicht erreichbar“ erscheint:** Gute Demo, denn dann sieht man, dass die Anwendung auf Vorlagen zurückfällt und trotzdem funktioniert.
