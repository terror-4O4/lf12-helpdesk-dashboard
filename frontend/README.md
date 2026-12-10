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
| Übersicht | `#/uebersicht` | Feste Lesereihenfolge: **Was brennt?** Oben die Lage mit einer Leitzahl (Tickets über der SLA), einem Satz mit den wichtigsten Zahlen (alles klickbar) und der Prioritätsverteilung als dünnem Balken; „Jetzt bewerten“ für noch nicht bewertete Tickets. **Was mache ich als Nächstes?** Handlungsbedarf mit drei Spalten (Dringlichkeit, Ticket und Kunde, Priorität). **Wie hilft die KI?** Rechts „✦ Schnell lösbar“: offene Tickets, zu denen die KI schon einen gelösten Fall kennt, darunter die eigenen Tickets. Leere Karten rechts schrumpfen; sind beide leer, geht der Handlungsbedarf über die ganze Breite und die Karten stehen als Leiste darunter. Ist noch kein Mitarbeiter gewählt, fragt die Übersicht oben „Wer bist du?“ (gleiche Wirkung wie die Auswahl in der Kopfzeile). Aktualisiert sich alle 30 Sekunden, wenn keine Eingabe aktiv ist. |
| KI-Qualität | `#/ki` | „✦ KI im Betrieb“ live aus den Tickets und die Messergebnisse mit Gemma (`MESSUNGEN` in `js/config.js`). Statistik für Teamleitung und Präsentation, deshalb nicht in der Übersicht. |
| Frage an die KI | Feld in der Kopfzeile | Wie eine Suche: Frage eintippen, Enter, die Antwort erscheint im Assistenten rechts. Im geöffneten Ticket mit dem Ticket als Kontext. |
| Tickets | `#/tickets` | Alle Tickets mit Kunde, Kategorie, Ticketalter und Wartezeit. Suche, Auswahlfelder (Status, Kunde, Bearbeiter) und Schnellfilter (nicht zugewiesen, SLA überschritten, sehr hoch und hoch, noch nicht bewertet). Ein Klick auf eine Spaltenüberschrift sortiert, ein zweiter dreht die Richtung um. Filter und Sortierung stehen in der Adresse, z. B. `#/tickets?status=neu&kunde=bau&sortierung=kunde`. Rechts über der Liste schaltet **Liste / Board** die Darstellung um (siehe unten) |
| Ticket | `#/ticket/1002` | Nachricht, Bearbeitung, Verlauf, KI-Einschätzung, ähnliche Fälle und automatisch gefundene Abschnitte der Kundendoku |
| Spam / Werbung | `#/spam` | Zeigt offene Spam-Verdachte aus der Ticketbewertung und ihre Begründung. Freigaben des Supports haben Vorrang und können im Ticket aufgehoben werden. |
| Neues Ticket | Knopf oben rechts | Die optionale KI-Bewertung prüft Spam, Kategorie und Priorität in einem Aufruf. Für Supporttickets folgt die Suche nach ähnlichen Fällen. |
| KI-Assistent | Seitenleiste oder „KI zu diesem Ticket fragen“ | Nutzt am offenen Supportticket die Nachricht, passende Kundeninformationen, frühere Lösungen und lokales IT-Wissen. Außerhalb des Tickets beantwortet er allgemeine IT-Fragen. Quellen lassen sich unter der Antwort aufklappen. Beispielfragen nach Thema und „Was kann der Assistent?“ stehen im leeren Chat und jederzeit über **Was kann ich fragen?** oben im Assistenten. Fragen zur Ticketliste („Wie viele Tickets sind sehr hoch?“) zählt das Backend ohne KI, die Antwort hat einen Knopf **In der Ticketliste öffnen** mit den passenden Filtern. **Tickets anlegen:** „Leg ein Ticket an: Bau, Outlook startet nicht“ liefert eine Entwurfskarte (Kunde, Betreff, Beschreibung, alles änderbar). Gespeichert wird erst mit **✦ Ticket anlegen**, danach startet wie beim Dialog die KI-Bewertung. Im geöffneten Ticket wird dessen Kunde vorgeschlagen. |

Der Spam-Zähler zählt offene Vorschläge, über die der Support noch entscheiden muss. Regelhinweise erscheinen separat im Ticket. Ein offenes Supportticket lässt sich unter **Nachrichtenaktionen** manuell als Spam markieren und schließen. Über **Alle inkl. geschlossen** kann der Support ein bestätigtes Ticket aufrufen und wieder öffnen.

## Gestaltung

**Leitstand:** dunkle Konsolenleiste links (Navigation, KI-Assistent, Hinweis „Alle Daten bleiben lokal“ mit Modellname), helle Arbeitsfläche rechts. Im Dunkelmodus wird die Arbeitsfläche dunkelblau, die Leiste bleibt die dunkelste Fläche.

- Neutral, Farbe nur für Status, Priorität, SLA-Ampel und KI-Inhalte
- **SLA-Schiene:** unter der SLA-Angabe zeigt eine dünne Schiene, wie viel der Reaktionszeit verbraucht ist (grün, gelb ab der Hälfte, rot). Überschrittene Fristen bleiben voll. Ab der doppelten Reaktionszeit (`SLA_STARK_AB` in `js/config.js`) wird die Schiene gestreift und der Text fett, damit starke Überschreitungen lauter sind als knappe
- **Lageleiste:** sechs Kennzahlen in einem Lagebild statt einzelner Kacheln, die Prioritätsverteilung bildet den unteren Rand. Bei überschrittener SLA pulsiert ein kleiner Punkt, die einzige Dauerbewegung im Dashboard
- **Schrift:** Instrument Sans (`fonts/instrument-sans.woff2`, SIL Open Font License, Lizenz liegt daneben). Liegt im Projekt, damit Mac und Windows gleich aussehen und nichts aus dem Internet geladen wird. Zahlen sind tabellarisch gesetzt, damit Spalten nicht springen
- KI-Vorschläge tragen ein violettes ✦, etwa an einer Modellpriorität oder beim Badge „✦ Spam-Verdacht“. Von Hand gesetzte Prioritäten haben Vorrang. Im Chat zeigt jede Antwort ihre Herkunft, beispielsweise „Prüfschritt vom lokalen Modell“ oder „Aus der Kundendokumentation“.
- Status farbig: Neu blau, Antwort erhalten türkis, In Bearbeitung grün, Warten und Geparkt grau
- Die SLA steht als Text neben der Ampel („noch 42 Min.“, „+50 Min.“), damit sie ohne Hover lesbar ist
- Noch nicht bewertete Tickets zeigen ein neutrales „ausstehend“ statt einer Priorität (ohne ✦, die KI-Farbe bleibt echten KI-Ergebnissen vorbehalten; „✦ wird bewertet“ während einer laufenden Bewertung bleibt violett). „Jetzt bewerten lassen“ zeigt einen Fortschrittsbalken und das Ticket, das gerade bewertet wird
- Ähnliche Fälle im Ticket erscheinen mit Ähnlichkeitsbalken. Der Strich markiert die Schwelle (`RAG_SCHWELLE` in `js/config.js`, nur Anzeige, gleicher Wert wie in der `.env`). Fälle, die die KI für den Vorschlag verwendet hat, tragen „✦ verwendet“
- **Ticketdetail:** Status, Priorität, Bearbeiter, „Übernehmen“ und „Speichern“ stehen als Aktionsleiste im Ticketkopf, der beim Scrollen oben stehen bleibt (nicht auf Handy und bei niedrigen Fenstern). Ursache und Lösungsweg sind eine eigene aufklappbare Karte in der linken Spalte. In der Einspaltenansicht kommt die KI direkt nach der Nachricht, Verlauf und Kunde stehen am Ende
- Hell- und Dunkelmodus folgen der Systemeinstellung

### Farbschemata (6 Themes)

Drei Paletten, jede hell und dunkel, wählbar über den runden Knopf in der Kopfzeile (Palette plus Hell, Dunkel oder Automatisch). Die Auswahl bleibt im Browser (`lf12.theme`); für Demo und Screenshots geht auch die Adresse `?farbe=aqua&modus=dunkel`.

| Palette | Grundfarbe | Akzent | KI (✦) |
|---|---|---|---|
| Kohle | Kohleschwarz #21232E | Königsblau #105BFF | Mandarinenorange #FE8500 |
| Galaxie | Marshmallowweiß #F0F0F0 | Galaxieviolett #573EFF | Kaugummirosa #FF6AD3 |
| Aqua | Mitternachtsblau #171F44 | Aquajade #74FFED | Babyrosa #FE81D1 |

- Regel: Die dritte Farbe jeder Palette gehört der KI. So bleibt in jedem Theme sichtbar, was ein Vorschlag des Modells ist.
- Werte in `css/themes.css`, Quelle ist das Design System „Helpdesk Leitstand“. `js/theme-start.js` setzt das Theme schon im `<head>` (kein Aufblitzen), `js/theme.js` baut die Auswahl.
- Wechsel per View Transition: das neue Theme breitet sich vom Knopf aus; bei „Bewegung reduzieren“ sofort.
- `tests/test_themes.py` prüft, dass alle 6 Themes dieselben Tokens haben und Text überall mindestens 4,5:1 Kontrast hat.
- Signalfarben (SLA, Priorität) bedeuten in allen Themes dasselbe. In Kohle ist „hoch“ bernsteinfarben, damit es nicht mit der KI-Farbe Mandarine verwechselt wird.

### Bildschirmgrößen

Alle Maße sind in `rem`, die Grundschrift wächst mit der Fensterbreite (ca. 13 px bei 1280 px, 14 px auf dem MacBook Air, 15 px bei Full HD, 16 px ab 2560 px). Übersicht und Ticketliste füllen auf Laptops und größer genau das Fenster; lange Listen scrollen in ihrer Karte, Spaltenköpfe bleiben stehen.

| Breite des Inhalts bzw. Fensters | Aufbau |
|---|---|
| sehr breit (ab ca. 92 rem Inhalt, z. B. Full HD) | Übersicht dreispaltig: Handlungsbedarf, Meine Tickets und To-dos, KI im Betrieb |
| Laptop und MacBook | zweispaltig; wird der Handlungsbedarf schmal, entfällt die Statusspalte und „Antwort erhalten“ steht am Kunden |
| unter 1280 px | der KI-Assistent legt sich über den Inhalt, statt ihn zu verschieben |
| unter 1100 px | Seitenleiste nur mit Symbolen |
| unter 760 px (Tablet hochkant, Handy) | Leiste oben, Inhalt untereinander, Tabellen als Karten |
| Fenster niedriger als 640 px | die Seite scrollt statt winziger Listen |

Gesteuert wird das über Container Queries auf den Inhaltsbereich (`container: inhalt`), damit sich das Raster auch anpasst, wenn der KI-Assistent offen ist.

### Animationen

- Startanimation beim Laden der Seite (gut eine Sekunde): Die Karten steigen gestaffelt aus der Unschärfe auf, die Leitzahl zählt hoch und federt nach (rot mit einem einzelnen Lichtreflex), der Prioritätsbalken füllt sich Segment für Segment, danach fallen die Zeilen nacheinander ein und ihre SLA-Balken laufen voll. Seitenleiste und Kopfzeile stehen sofort, man kann gleich klicken
- Beim Wechsel in eine andere Ansicht nur ein kurzes Einblenden (240 ms), damit es im Alltag nicht stört
- Abgleich im Hintergrund (alle 10 s) ohne Ruckeln: Scrollstände bleiben, nur Änderungen bewegen sich. Neue Tickets gleiten ein und leuchten kurz in der Akzentfarbe auf, erledigte gleiten hinaus, die übrigen rücken weich nach, geänderte Zahlen zählen zum neuen Wert und der Prioritätsbalken verteilt sich um. Dafür tragen Listeneinträge ein `data-key`
- Beim ersten Laden ein Skelett in der Form der Übersicht (in `index.html`), es erscheint erst nach 150 ms, damit bei schnellem Laden nichts aufblitzt
- Scrollbare Listen zeigen, wo es weitergeht: Der Tabellenkopf wirft erst beim Scrollen einen Schatten, unten blendet die Liste aus, solange noch etwas kommt (`js/scrollkanten.js`). Eine Zeile unter der Maus oder mit Fokus bekommt links eine Akzentkante und rechts einen Pfeil
- Übernehmen direkt im Handlungsbedarf: Der Knopf erscheint am Zeilenende beim Überfahren oder mit Fokus. Die Zeile fliegt dann per View Transition zu „Meine Tickets“ (`mitFlug` in `js/bewegung.js`). Browser ohne View Transitions zeichnen einfach neu
- Beim Schließen eines Tickets zeigt die Meldung einen Haken, der sich zeichnet, und sagt, ob der Lösungsweg in die Wissensbasis geht
- Tastatur: `j` und `k` springen zum nächsten oder vorigen Eintrag (Zeilen, Listen rechts, Spamkarten), Enter öffnet. Beim Tippen in Feldern und bei offenem Dialog sind die Tasten frei
- Gesteuert von `js/bewegung.js` mit den Klassen `auftritt` und `auftritt-start` am Inhaltsbereich, die Zeitpunkte stehen in `css/style.css`
- Rückmeldung auf Aktionen: Assistent gleitet herein, Dialog und Meldungen blenden ein, Fortschrittsbalken und „Tickets bewertet“ zählen beim Bewerten live mit, Knöpfe und Filter reagieren auf Klick
- Nur `transform`, `opacity`, kurz `filter` beim Start und Breiten von Balken, damit es auch auf älteren Laptops flüssig bleibt. Bei Tabellen bewegen sich die Zellen, nicht die ganze Zeile
- Mit der Systemeinstellung „Bewegung reduzieren“ sind alle Animationen aus

### Karte „✦ KI im Betrieb“

Rechnet live aus den geladenen Tickets, ohne eigene Schnittstelle:

| Zeile | Bedeutung |
|---|---|
| Tickets bewertet | Tickets mit KI-Priorität im Verhältnis zu allen Tickets |
| Priorität übernommen | Anteil der KI-Prioritäten (ohne Spam), die der Support nicht von Hand geändert hat. Geänderte Tickets sind darunter verlinkt |
| Spam erkannt / bestätigt / Fehlalarme | KI-Spamverdacht, davon vom Support bestätigt, davon als „kein Spam“ freigegeben |
| mit ähnlichem Fall | Tickets, für die die Fallsuche einen gelösten Fall verwendet hat |

Das sind Betriebswerte aus dem Dashboard, keine Messung. Die Trefferquoten aus dem Antrag stehen im Testprotokoll.

## Board (Kanban) im Reiter Tickets

Dieselbe Liste wie die Tabelle, nur als Karten in Spalten nach Status. Suche, Auswahlfelder und Schnellfilter gelten für beide Ansichten.

- **Umschalten:** Knopf **Liste / Board** rechts über der Liste. Die Wahl steht in der Adresse (`#/tickets?ansicht=board`) und wird im Browser gemerkt, ein Klick auf „Tickets“ in der Leiste öffnet also die zuletzt gewählte Ansicht
- **Spalten:** Neu, Antwort erhalten, In Bearbeitung, Warten auf Kunde, Geparkt. Links steht, wo der Support handeln muss, denn dort läuft die SLA. Leere Spalten bleiben stehen, damit das Bild gleich bleibt. Bei „Alle inkl. geschlossen“ kommt „Geschlossen“ dazu, bei einem einzelnen Status gibt es nur diese Spalte
- **Karte:** Nummer, Priorität (bzw. Spam-Verdacht), Betreff, Kunde und Kategorie ✦, SLA mit Schiene, Bearbeiter. Ein Klick öffnet das Ticket
- **Reihenfolge in der Spalte:** wie in der Liste, also standardmäßig die dringendsten zuerst
- **Status per Ziehen** (`js/ansichten/board-ziehen.js`): Karte mit der Maus greifen und in eine andere Spalte ziehen. Ab 6 px Bewegung hebt sich ein Abbild ab und folgt dem Zeiger, leicht gekippt in Zugrichtung. Erlaubte Spalten bleiben hell, die unter dem Zeiger leuchtet auf. Beim Loslassen wird der Status gespeichert, die Karte gleitet an ihren neuen Platz, und die Meldung bietet „Rückgängig“. Escape oder Loslassen außerhalb einer erlaubten Spalte bringt die Karte zurück, ein einfacher Klick öffnet weiter das Ticket
  - Ziele sind In Bearbeitung, Warten auf Kunde und Geparkt. „Neu“ setzt niemand zurück, „Antwort erhalten“ setzt die Antwort des Kunden. Wer ein freies Ticket auf In Bearbeitung zieht, übernimmt es
  - „Geschlossen“ braucht einen Lösungsweg: Dort öffnet sich das Ticket mit vorgewähltem Status und aufgeklapptem Abschlussfeld (`#/ticket/<id>?abschliessen=1`)
  - Nur Maus und Stift. Auf Touch bleibt Wischen Scrollen, der Status geht dort über das Ticket. Während gezogen wird, wartet das Nachladen neuer Tickets
- Wird der Platz knapp, scrollt das Board waagerecht und rastet an den Spalten ein; jede Spalte scrollt für sich, die Karten behalten ihre volle Höhe
- **Hover:** Die Karte hebt sich und kippt leicht zur Maus, ein Lichtkegel folgt der Maus, am Rand läuft ein Licht in der Farbe der Priorität um (sehr hoch rot, hoch orange, mittel blau, niedrig türkis, unbewertet und Spam violett). Die übrigen Karten treten zurück. Nur mit Maus, bei „Bewegung reduzieren“ ohne Kippen und Animation

In der **Tabelle** bekommt der Betreff Vorrang. Je schmaler die Liste, desto mehr Spalten weichen, in dieser Reihenfolge: Ticketalter (unter 96 rem), Kategorie (unter 90 rem), Kunde (unter 82 rem, steht dann unter dem Betreff), Wartezeit (unter 60 rem). SLA, Betreff, Status, Priorität und Bearbeiter bleiben. Bei 1280 und 1440 px Fensterbreite wird so kein Betreff der Demodaten mehr abgeschnitten. Jede Zelle trägt die Klasse `spalte-<name>`, darüber steuert auch die Handy-Ansicht ihre Karten.

## Signal bei neuen Tickets

Alle 10 Sekunden lädt das Dashboard die Tickets (`NEUE_TICKETS_ABFRAGE_MS` in `config.js`). Taucht eine unbekannte Ticketnummer auf, z. B. aus einem zweiten Browser, über die Testseite `/docs` oder ein Skript:

- **Randleuchten** wie bei Siri: ein farbiger Verlauf läuft einmal um den Bildschirm und blendet nach gut 2 Sekunden aus. Im Hintergrund-Tab leuchtet es beim Zurückkommen
- **Meldung** unten mit Nummer und Betreff und dem Link „Öffnen“
- In der Ticketliste erscheint das Ticket sofort: die Karte fliegt ein und pulsiert kurz, die Zeile in der Tabelle leuchtet auf
- **Ton** nach Wahl über die Glocke oben rechts: kein Ton (Standard), Ping, Glocke, Sanft, Aufsteigend. Die Töne erzeugt der Browser selbst (Web Audio), es wird nichts nachgeladen. Browser spielen Töne erst nach der ersten Bedienung der Seite
- **Systemmitteilung:** Mitteilung des Betriebssystems mit dessen Standardton. Fragt einmal nach der Erlaubnis. Die Mitteilung enthält nur die Ticketnummer, keinen Betreff, damit nichts aus dem Ticket in der Mitteilungszentrale landet
- Selbst angelegte Tickets und Tickets im Spamfilter lösen kein Signal aus. „✦ Vorschau“ in der Glocke zeigt den Effekt ohne neues Ticket
- Die Einstellungen gelten nur in diesem Browser (`localStorage`)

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
- Im Browser gespeichert werden nur der gewählte Mitarbeiter, die persönlichen To-dos, die zuletzt gewählte Ticketansicht (Liste oder Board) und die Einstellungen der Glocke (`localStorage`), sonst nichts.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst: Konsolenleiste mit Symbolen, Kopfzeile, Inhaltsbereich |
| `css/style.css` | Gestaltung, Farben, Hell/Dunkel, Bildschirmgrößen, Animationen |
| `fonts/` | Schrift Instrument Sans und ihre Lizenz (OFL) |
| `js/config.js` | Einstellungen (SLA, Texte, Demo-Uhrzeit) |
| `js/api.js` | Alle Aufrufe ans Backend |
| `js/hilfen.js` | Elemente bauen, Zeiten, SLA-Berechnung, Badges, Markdown |
| `js/zustand.js` | Geladene Daten, Mitarbeiter, Meldungen |
| `js/app.js` | Navigation und Kopfzeile |
| `js/bewegung.js` | Startanimation und weicher Abgleich beim Neuzeichnen |
| `js/scrollkanten.js` | Kopfschatten und Ausblenden an scrollbaren Listen |
| `js/tastatur.js` | Blättern mit j und k, Fokus bleibt beim Neuzeichnen erhalten |
| `js/ansichten/board-ziehen.js` | Status im Board per Ziehen ändern, mit Rückgängig |
| `js/signal.js` | Signal bei neuen Tickets: Randleuchten, Töne, Glocke |
| `js/ansichten/*.js` | Eine Datei pro Ansicht |

## Tests

Aus dem Repo-Hauptordner mit Node.js 24 ausführen: `node --test tests/test_dashboard.mjs`.

## Noch offen

- Passend/Unpassend-Bewertung der KI-Vorschläge speichern (Messziel 80 %)
- Mitarbeiter und To-dos aus dem Backend statt aus dem Browser
