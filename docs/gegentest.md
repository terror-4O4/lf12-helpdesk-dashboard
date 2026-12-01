# Gegentest: Tickets vom Team

Die Regeln im Analyse-Prompt wurden aus den Fehlern der 30 Testtickets abgeleitet. Ob sie auch bei fremden Tickets funktionieren, zeigt erst ein Gegentest mit Tickets, die jemand **ohne Kenntnis des Prompts** geschrieben hat. Das ist der Nachweis gegen Überanpassung für das Kapitel Tests.

## Regeln

1. **Nicht anschauen:** `backend/app.py` (Prompt), `data/testdaten/tickets.json`, `data/testdaten/erwartet.json`, `docs/test-und-demo.md` und das Testprotokoll.
2. **Erlaubt:** die Kategorie-Tabelle in `docs/datenformat.md` und die Kundendoku in `data/testdaten/doku/`. Die kennt ein Supportmitarbeiter auch.
3. **Erwartung zuerst:** Priorität, Spam und Kategorie trägst du ein, **bevor** irgendeine KI das Ticket gesehen hat. Danach nichts mehr ändern, auch wenn die KI anders entscheidet.
4. **Pro Person 5 Tickets**, zusammen mindestens: je ein Ticket pro Priorität (niedrig, mittel, hoch, sehr_hoch), mindestens 2 Spam, mindestens 1 Ticket, bei dem ein Ausweichweg existiert.
5. Nur die Kunden `bau`, `logistik`, `steuerbuero`, `autohaus`, `praxis`. Alles fiktiv, keine echten Namen, Firmen oder Zugangsdaten.
6. Kein Copy-Paste aus den vorhandenen Testtickets. Eigene Formulierungen, gern so unordentlich wie echte Kundenmails.

## Prioritäten in Kurzform

| Priorität | Bedeutung |
|---|---|
| `sehr_hoch` | Betrieb steht oder viele Nutzer betroffen, kein Ausweichweg |
| `hoch` | Eine Person kann nicht arbeiten oder eine wichtige Funktion fällt aus |
| `mittel` | Eingeschränkt, aber es gibt einen Ausweichweg |
| `niedrig` | Frage, Wunsch, planbarer Auftrag, Spam |

## Ablauf

1. `data/testdaten/gegentest_vorlage.json` nach `data/testdaten/gegentest.json` kopieren und eigene Tickets eintragen. IDs: Ricardo 5001 bis 5099, Jennan 5101 bis 5199, Linus 5201 bis 5299.
2. Format prüfen (ohne KI, geht auch im Mock):
   ```bash
   python scripts/auswertung_gegentest.py --pruefen
   ```
3. Pull Request mit nur dieser Datei. Marlon misst danach auf dem Mac Pro:
   ```bash
   python scripts/auswertung_gegentest.py -m gemma-4-26B-A4B-it-Q4_0
   ```
4. Der Bericht landet in `data/laufzeit/auswertung/gegentest_<Datum>.md`. Abweichungen werden besprochen, aber die Erwartungen werden **nicht** nachträglich angepasst. Strittige Fälle kommen mit Begründung in die Doku.

**Messziel:** wie im Antrag mindestens 80 % je Merkmal. Liegt die Quote deutlich unter den 96,7 % der eigenen Testtickets, ist der Prompt überangepasst. Auch das ist ein Ergebnis für die Doku.
