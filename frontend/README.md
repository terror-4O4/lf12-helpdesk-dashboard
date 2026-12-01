# Frontend

Dashboard-Oberfläche in reinem HTML, CSS und JavaScript. **Kein Framework, keine CDNs, keine externen Schriften.** So läuft alles ohne Internet, und es gibt nichts zu installieren oder zu bauen.

## Starten

Das Backend liefert das Dashboard gleich mit aus. Backend starten (siehe [`backend/README.md`](../backend/README.md)), dann im Browser:

- **http://127.0.0.1:8000/**: Dashboard
- **http://127.0.0.1:8000/?jetzt=2026-11-19T11:30**: Dashboard mit fester Demo-Uhrzeit (siehe unten)
- **http://127.0.0.1:8000/?jetzt=2026-11-19T11:30&mitarbeiter=marlon**: zusätzlich ist Marlon schon ausgewählt, „Meine Tickets“ ist also in der Demo gleich gefüllt. Erlaubt sind nur die Kürzel aus `MITARBEITER` in `js/config.js` (marlon, jennan, ricardo, linus)

Zum Entwickeln reicht `KI_MOCK=true` in der `.env`, dann ist kein KI-Server nötig. Änderungen an HTML, CSS oder JS sind nach einem Neuladen im Browser sichtbar.

## Ansichten

| Ansicht | Adresse | Inhalt |
|---|---|---|
| Übersicht | `#/uebersicht` | Kennzahlen, Balken „offene Tickets nach Priorität“ (klickbar), Handlungsbedarf (Neu und Antwort erhalten, dringendste zuerst), Karte „✦ KI im Betrieb“, eigene Tickets, persönliche To-dos. Die Übersicht aktualisiert sich alle 30 Sekunden, wenn keine Eingabe aktiv ist. |
| Tickets | `#/tickets` | Alle Tickets mit Kunde, Kategorie, Ticketalter und Wartezeit. Suche, Auswahlfelder (Status, Kunde, Bearbeiter) und Schnellfilter (nicht zugewiesen, SLA überschritten, sehr hoch und hoch, noch nicht bewertet). Ein Klick auf eine Spaltenüberschrift sortiert, ein zweiter dreht die Richtung um. Filter und Sortierung stehen in der Adresse, z. B. `#/tickets?status=neu&kunde=bau&sortierung=kunde` |
| Ticket | `#/ticket/1002` | Nachricht, Bearbeitung, Verlauf, KI-Einschätzung, ähnliche Fälle und automatisch gefundene Abschnitte der Kundendoku |
| Spam / Werbung | `#/spam` | Zeigt offene Spam-Verdachte aus der Ticketbewertung und ihre Begründung. Freigaben des Supports haben Vorrang und können im Ticket aufgehoben werden. |
| Neues Ticket | Knopf oben rechts | Die optionale KI-Bewertung prüft Spam, Kategorie und Priorität in einem Aufruf. Für Supporttickets folgt die Suche nach ähnlichen Fällen. |
| KI-Assistent | Seitenleiste oder „KI zu diesem Ticket fragen“ | Nutzt am offenen Supportticket die Nachricht, passende Kundeninformationen, frühere Lösungen und lokales IT-Wissen. Außerhalb des Tickets beantwortet er allgemeine IT-Fragen. Quellen lassen sich unter der Antwort aufklappen. |

Der Spam-Zähler zählt offene Vorschläge, über die der Support noch entscheiden muss. Regelhinweise erscheinen separat im Ticket. Ein offenes Supportticket lässt sich unter **Nachrichtenaktionen** manuell als Spam markieren und schließen. Über **Alle inkl. geschlossen** kann der Support ein bestätigtes Ticket aufrufen und wieder öffnen.

## Gestaltung

- Neutral, Farbe nur für Status, Priorität, SLA-Ampel und KI-Inhalte
- KI-Vorschläge tragen ein violettes ✦, etwa an einer Modellpriorität oder beim Badge „✦ Spam-Verdacht“. Von Hand gesetzte Prioritäten haben Vorrang. Im Chat zeigt jede Antwort ihre Herkunft, beispielsweise „Prüfschritt vom lokalen Modell“ oder „Aus der Kundendokumentation“.
- Status farbig: Neu blau, Antwort erhalten türkis, In Bearbeitung grün, Warten und Geparkt grau
- Die SLA steht als Text neben der Ampel („noch 42 Min.“, „+50 Min.“), damit sie ohne Hover lesbar ist
- Noch nicht bewertete Tickets zeigen „✦ ausstehend“ statt einer Priorität. „Jetzt bewerten lassen“ zeigt einen Fortschrittsbalken und das Ticket, das gerade bewertet wird
- Ähnliche Fälle im Ticket erscheinen mit Ähnlichkeitsbalken. Der Strich markiert die Schwelle (`RAG_SCHWELLE` in `js/config.js`, nur Anzeige, gleicher Wert wie in der `.env`). Fälle, die die KI für den Vorschlag verwendet hat, tragen „✦ verwendet“
- Hell- und Dunkelmodus folgen der Systemeinstellung

### Karte „✦ KI im Betrieb“

Rechnet live aus den geladenen Tickets, ohne eigene Schnittstelle:

| Zeile | Bedeutung |
|---|---|
| Tickets bewertet | Tickets mit KI-Priorität im Verhältnis zu allen Tickets |
| Priorität übernommen | Anteil der KI-Prioritäten (ohne Spam), die der Support nicht von Hand geändert hat. Geänderte Tickets sind darunter verlinkt |
| Spam erkannt / bestätigt / Fehlalarme | KI-Spamverdacht, davon vom Support bestätigt, davon als „kein Spam“ freigegeben |
| mit ähnlichem Fall | Tickets, für die die Fallsuche einen gelösten Fall verwendet hat |

Das sind Betriebswerte aus dem Dashboard, keine Messung. Die Trefferquoten aus dem Antrag stehen im Testprotokoll.

## SLA-Ampel

Einstellungen in [`js/config.js`](js/config.js).

| Priorität | Reaktionszeit |
|---|---|
| Sehr hoch | 30 Min. |
| Hoch | 2 Std. |
| Mittel | 8 Std. |
| Niedrig | 24 Std. |
| noch nicht bewertet | 2 Std. |

- Ticketalter wird ab Erstellung angezeigt. Die Wartezeit zeigt, wie lange im aktuellen Status schon eine Reaktion des Kunden oder des Supports aussteht.
- Die SLA läuft bei **Neu** und **Antwort erhalten**, gemessen ab dem letzten Statuswechsel
- Grün = weniger als die Hälfte der Zeit verbraucht, gelb = ab der Hälfte, rot = Frist erreicht oder überschritten
- Bei In Bearbeitung, Warten auf Kunde und Geparkt ist sie pausiert (leerer Kreis)
- **Übernehmen** im Ticket weist es dir zu und setzt neue Tickets auf In Bearbeitung, damit stoppt die SLA

**Demo-Uhrzeit:** Die Testdaten haben feste Zeitstempel. Mit echter Uhrzeit wäre bei der Präsentation alles rot. Deshalb lässt sich „jetzt“ festlegen, entweder per Adresse (`?jetzt=2026-11-19T11:30`) oder in `config.js` (`DEMO_JETZT`). Oben rechts steht dann ein gelber Hinweis „Demo-Zeit“.

## Datenschutz und Sicherheit

- Eine **Content-Security-Policy** in `index.html` erlaubt nur Dateien und Anfragen an den eigenen Server. Selbst wenn jemand eine externe Adresse einbaut, blockiert der Browser sie.
- Inhalte aus Tickets werden immer als Text eingefügt, nie als HTML. Eine Mail mit `<script>` richtet im Dashboard nichts an. Deshalb kein `innerHTML` verwenden, sondern die Hilfsfunktion `h()` aus `js/hilfen.js`.
- Die CSP erlaubt keine `style`-Attribute. Breiten von Balken setzt deshalb `stil()` aus `js/hilfen.js` über `element.style`, das bleibt erlaubt.
- Zugangsdaten zeigt das Dashboard nie an, die Kundendoku enthält nur Verweise auf den Passwortmanager.
- Im Browser gespeichert werden nur der gewählte Mitarbeiter und die persönlichen To-dos (`localStorage`), sonst nichts.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst: Seitenleiste, Kopfzeile, Inhaltsbereich |
| `css/style.css` | Gestaltung, Farben, Hell/Dunkel |
| `js/config.js` | Einstellungen (SLA, Texte, Demo-Uhrzeit) |
| `js/api.js` | Alle Aufrufe ans Backend |
| `js/hilfen.js` | Elemente bauen, Zeiten, SLA-Berechnung, Badges, Markdown |
| `js/zustand.js` | Geladene Daten, Mitarbeiter, Meldungen |
| `js/app.js` | Navigation und Kopfzeile |
| `js/ansichten/*.js` | Eine Datei pro Ansicht |

## Tests

Aus dem Repo-Hauptordner mit Node.js 24 ausführen: `node --test tests/test_dashboard.mjs`.

## Noch offen

- Passend/Unpassend-Bewertung der KI-Vorschläge speichern (Messziel 80 %)
- Mitarbeiter und To-dos aus dem Backend statt aus dem Browser
