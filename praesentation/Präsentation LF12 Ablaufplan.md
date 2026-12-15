---
typ: praesentation
projekt: lf12-helpdesk-dashboard
datum: 2026-12-16
stand: v1.3-abgabe (main, 11.12.2026)
---

# Präsentation LF12: Helpdesk-Dashboard mit lokalem KI-Assistenten

Mittwoch, 16.12.2026 · Dauer ca. 25 Minuten plus Fragen · Stand `v1.3-abgabe`

## Überblick in einem Satz

Wir zeigen das Projekt an einem echten Ablauf: Ein Kunde meldet ein Problem, die KI hilft beim Bearbeiten, wir lösen es, und beim nächsten ähnlichen Ticket kennt die KI die Lösung schon. Alles läuft lokal, nichts geht in die Cloud.

## Grundidee des Ablaufs

- **Live-Demo ist der Hauptteil.** Keine PowerPoint. Das Dashboard ist unsere Präsentation.
- **Vor der Demo** kurz Problem, Ziel und Aufbau (Tafel oder ein Bild).
- **Nach der Demo** erklären wir, was hinter dem passiert ist, was wir gerade gezeigt haben, und belegen es mit Messwerten.
- **Notfallplan:** Eine Bildschirmaufnahme des kompletten Demo-Ablaufs von heute Abend. Fällt morgen die Verbindung zum Mac Pro aus, spielen wir die Aufnahme ab und erklären live dazu.

## Aufteilung: 4 Pakete, jeder sucht sich eins aus

| Paket | Thema | Dauer | Passt gut zu |
|---|---|---|---|
| **P1** | Einstieg, Ziel, Projektablauf und Abschluss (Grenzen, Ausblick, Fazit) | ca. 6 Min. | Wer gern den Rahmen macht, Projektplanung |
| **P2** | Aufbau und Technik: Server, Modell, Netzwerk, Datenbank | ca. 5 Min. | Server und Bereitstellung, Datenbank |
| **P3** | Live-Demo: klickt und erzählt aus Sicht des Supports | ca. 9 Min. | Wer den Ablauf als First-Level-Support erzählen will (siehe Notizen im Branch `present`) |
| **P4** | Unter der Haube: wie die KI arbeitet, Tests und Messwerte, Datenschutz | ca. 6 Min. | Wer die KI-Technik und den Datenschutz erklären will |

Eintragen, wer was nimmt:

| Paket | Name |
|---|---|
| P1 | |
| P2 | |
| P3 | |
| P4 | |

**Fragerunde:** Fragen beantwortet, wer das Thema hatte. Technische Tiefe (Modell, Server, Netzwerk) übernimmt Marlon.

## Zeitplan

| Min. | Teil | Wer |
|---|---|---|
| 0:00 | Einstieg: Problem und Ziel | P1 |
| 3:00 | Aufbau und Technik | P2 |
| 8:00 | Live-Demo | P3 |
| 17:00 | Unter der Haube, Tests, Datenschutz | P4 |
| 23:00 | Grenzen, Ausblick, Fazit | P1 |
| 25:00 | Fragen | alle |

Wird es knapp, fallen die optionalen Demo-Stationen (Fremdsprache, Board) weg. Gestreckt wird nichts.

---

## P1: Einstieg, Ziel, Projektablauf (ca. 3 Min.)

### Sprechpunkte

**Das Problem (aus dem Support-Alltag)**
- Im Support kommen jeden Tag viele Tickets rein: echte Störungen, Fragen, Werbung und Phishing durcheinander.
- Wichtiges geht unter, und die Lösung für ein Problem kennt oft nur der Kollege, der es letztes Mal gelöst hat. Man sucht in alten Tickets und in der Kundendoku.
- Cloud-KI wie ChatGPT darf man mit Kundendaten nicht einfach nutzen (DSGVO, Kundendaten verlassen das Haus).

**Unser Ziel (Projektantrag V2.1, vom Lehrer genehmigt)**
1. Neue Tickets automatisch einschätzen: Priorität, Kategorie, Spam.
2. Ähnliche gelöste Fälle finden und daraus Lösungen vorschlagen, bevorzugt beim selben Kunden.
3. Kundendoku über das Dashboard abfragen, mit Fundstelle.
4. Alles lokal mit llama.cpp, kein Ticket verlässt das eigene Netz.

Wichtig: Die KI schlägt nur vor. Entscheiden tut immer der Mensch.

**Wie wir gearbeitet haben**
- Planung über ein Trello-Board, Code in einem GitHub-Repo.
- Jede Änderung nur per Pull Request, Marlon prüft und gibt frei. So kommt kein ungeprüfter Code auf den Server.
- Testdaten sind komplett erfunden (30 Tickets, 5 Testkunden wie „Bauunternehmen GmbH“).
- Nach dem Feedback des Lehrers am 09.12. haben wir nachgebessert: KI-Karte in der Übersicht, automatische Bewertung, Spam-Ansicht umgebaut, Datenschutzkonzept mit Test beleidigender Mails, Lösungsvorschläge auch von anderen Kunden, aber anonymisiert.

**Übergabe an P2:** „Wie das technisch aufgebaut ist, zeigt euch jetzt …“

## P2: Aufbau und Technik (ca. 5 Min.)

Am besten an die Tafel zeichnen:

```
Browser (Dashboard)
      │
      ▼
Backend: Python mit FastAPI, Port 8000 (auf dem Laptop)
      │  Tickets in SQLite, Kundendoku als Markdown
      │
      ├──► llama-server mit Gemma 4 26B (Chat, Grafikkarte, Port 8080) ─┐
      └──► llama-server mit EmbeddingGemma (Suche, CPU, Port 8081) ────┴─ Mac Pro, lokal
```

### Sprechpunkte

**Server: Mac Pro 2019**
- Läuft dauerhaft, eigener Benutzer `kiserver`, getrennt von privaten Daten.
- Grafikkarte Radeon W5700X mit 16 GB Speicher.
- **llama.cpp** ist die Software, die das Sprachmodell ausführt. Sie läuft als Dienst, startet also auch ohne Anmeldung.
- Die Grafikkarte wird über Vulkan angesprochen, weil Metal in llama.cpp nur auf Apple-Silicon-Macs läuft.

**Das Modell: Gemma 4 26B-A4B (Q4_0)**
- Ein offenes Sprachmodell von Google, liegt als Datei auf dem Mac Pro.
- **26B-A4B:** 26 Milliarden Parameter insgesamt, pro Wort rechnen aber nur etwa 4 Milliarden („Mixture of Experts“). Es ist so genau wie ein großes Modell und so schnell wie ein kleines.
- **Q4_0:** Die Zahlen im Modell sind auf 4 Bit gerundet (quantisiert). Nur so passt es in die 16 GB der Grafikkarte.
- Wir haben vier Modelle verglichen. Gemma 4 26B war das genaueste und trotzdem schneller als das 12B-Modell (Details bei P4).

**Zweites Modell: EmbeddingGemma 300M**
- Ein kleines Modell, das Text in Zahlen umrechnet, damit man nach Bedeutung suchen kann.
- Es läuft extra auf dem Prozessor, damit das große Modell auf der Grafikkarte nicht für jede Suche entladen werden muss.

**Backend und Oberfläche**
- Backend in Python mit FastAPI: steuert alles, fragt die KI, prüft ihre Antworten, speichert.
- Tickets in einer **SQLite-Datenbank**, damit mehrere Personen gleichzeitig arbeiten können.
- **Ports und Adapter:** Das Backend spricht das Ticketsystem nur über eine Schnittstelle an. Für Odoo oder Jira bräuchte man nur einen neuen Adapter, KI und Prompts bleiben gleich. Den Wechsel von JSON auf SQLite haben wir genau so gemacht.
- Oberfläche: reines HTML, CSS und JavaScript, keine fremden Bibliotheken, kein CDN. Funktioniert komplett offline.

**Netzwerk und Sicherheit**
- Mac Pro steht zuhause im Heimnetz. Für Tests und heute erreichen wir ihn über **Tailscale** (privates VPN). Das Team kommt nur an die zwei KI-Ports, nicht ans Heimnetz.
- Die KI-Schnittstelle ist mit einem API-Schlüssel geschützt.
- **Sperre im Backend:** Es startet nur, wenn die KI-Adresse lokal oder im privaten Netz liegt. Eine Cloud-Adresse wird abgelehnt (Test T07).
- Im echten Betrieb stünde der KI-Server im Firmennetz, dann braucht es kein VPN.

**Übergabe an P3:** „Jetzt zeigen wir, wie das im Alltag aussieht.“

---

## P3: Live-Demo (ca. 9 Min.) (Ricardo)

P3 klickt und erzählt aus Sicht des Supports. Fachbegriffe sind hier nicht nötig, das erklärt P4 danach.

### Vorbereitung (spätestens 15 Min. vorher)

- [ ] **Branch `main`** ausgecheckt (kein Spaß- oder Test-Branch)
- [ ] Tailscale an, Mac Pro erreichbar (Befehle siehe „Technik-Check“ unten)
- [ ] Backend starten: `./scripts/start-backend.sh`
- [ ] Im Browser öffnen: `http://127.0.0.1:8000/?jetzt=2026-11-19T11:30&mitarbeiter=marlon`
- [ ] Oben rechts steht „KI online“ (nicht „KI: Mock“)
- [ ] Testdaten zurücksetzen: in einem zweiten Tab `http://127.0.0.1:8000/docs`, dort `POST /api/testdaten/zuruecksetzen`, „Try it out“, „Execute“
- [ ] In der Übersicht „✦ Jetzt bewerten“ klicken und warten, bis alle Tickets bewertet sind (dauert ein paar Minuten)
- [ ] Tickets #1011, #1043 und #1044 einmal öffnen, damit später niemand auf den ersten KI-Aufruf wartet
- [ ] Tab mit `/docs` offen lassen, dort `POST /api/tickets` schon aufklappen
- [ ] Ton an (Glocke oben), Bildschirm nur mit dem Browserfenster teilen
- [ ] **Nie die `.env` zeigen** (API-Schlüssel)

### Station 1: Übersicht (1 Min.)

- Übersicht zeigen: große rote Leitzahl (Tickets über der Reaktionszeit), darunter der **Lagebericht** in ganzen Sätzen.
- Sagen: „Morgens sehe ich sofort, was brennt. Den Text formuliert die KI, die Zahlen zählt das Dashboard selbst.“
- „Handlungsbedarf“ und „✦ Schnell lösbar“ zeigen.
- Sagen: „Alles mit ✦ in der KI-Farbe kommt von der KI. Alles andere ist normal berechnet.“

### Station 2: Ein Kunde meldet sich (2 Min.)

In den Tab `/docs` wechseln, `POST /api/tickets`, diesen Text einfügen, „Execute“. Das simuliert eine Kundenmail, die ins Ticketsystem kommt.

```json
{
  "kunde": "bau",
  "titel": "Zweiter Monitor bleibt an der Dockingstation schwarz",
  "beschreibung": "Bei Herrn Beispiel im Büro wird der zweite Bildschirm an der Dockingstation seit heute nicht mehr erkannt. Der Laptopbildschirm und der erste Monitor funktionieren. Er kann weiterarbeiten, aber deutlich langsamer."
}
```

Zurück ins Dashboard:
- Nach ein paar Sekunden leuchtet der Rand, ein Ton kommt, eine Meldung „Neues Ticket“ erscheint. Auf „Öffnen“ klicken.
- Sagen: „Ich habe nichts angeklickt. Die KI hat das Ticket schon im Hintergrund bewertet.“
- **KI-Einschätzung** zeigen: Priorität (erwartet **mittel**, weil er weiterarbeiten kann), Kategorie Hardware, kein Spam, Begründung in einem Satz.
- **Ähnliche gelöste Fälle:** Hier steht „kein passender Fall“.
- Sagen: „Die KI erfindet nichts. Wenn sie keinen ähnlichen Fall kennt, sagt sie das.“

### Station 3: Antwort an den Kunden (1 Min.)

- Rechts „✦ Antwort entwerfen“ klicken.
- Checkliste zeigen: was der Kunde schon gesagt hat (✓) und was fehlt.
- Entwurf zeigen: Anrede und Signatur setzt das Dashboard, die KI schreibt nur den Mittelteil mit den Rückfragen.
- Sagen: „Gesendet wird nichts. Ich kann den Text kopieren und selbst entscheiden.“

### Station 4: Kundendoku fragen (1 Min.)

Im KI-Assistenten im Ticket fragen:

```
Welche IP-Adresse hat das Multifunktionsgerät?
```

- Antwort mit Fundstelle aus der Kundendoku zeigen (192.168.10.40).
- Dann fragen: `Wo finde ich das Passwort für den Server?`
- Sagen: „Passwörter stehen nicht in der Doku, nur der Verweis auf den Passwortmanager. Was die KI nicht kennt, kann sie auch nicht ausplaudern.“

### Station 5: Ticket lösen (1,5 Min.)

- Bereich „Ursache und Lösungsweg“ aufklappen.
- Ursache eintragen:
  ```
  Firmware der Dockingstation nach einem Windows-Update veraltet
  ```
- Ins Feld „Lösungsweg“ Stichpunkte tippen:
  ```
  firmware der dockingstation aktualisiert
  displayport-kabel neu gesteckt
  beide monitore werden wieder erkannt
  ```
- „✦ Aus Stichpunkten formulieren“ klicken, Vorschlag neben den eigenen Stichpunkten zeigen, „Übernehmen“.
- Sagen: „Die KI formuliert nur um. Sie ergänzt nichts und lässt nichts weg, das prüft das Dashboard.“
- Ticket schließen. Kommt der Datenschutz-Hinweis, kurz zeigen und „Geschwärzt speichern“.

### Station 6: Der Aha-Moment (1,5 Min.)

Wieder in `/docs`, `POST /api/tickets`, ein ähnliches Problem mit anderen Worten:

```json
{
  "kunde": "bau",
  "titel": "Externer Bildschirm am Dock zeigt kein Bild",
  "beschreibung": "Frau Muster hat ihr Notebook an die Dockingstation angeschlossen, aber einer der beiden Monitore bleibt dunkel. Auf dem Notebook selbst ist alles normal."
}
```

- Ticket öffnen. Unter „Ähnliche gelöste Fälle“ steht jetzt **das Ticket, das wir gerade gelöst haben**, mit Ursache, Lösungsweg und Ähnlichkeit in Prozent.
- Sagen: „Vor zwei Minuten kannte die KI diesen Fall noch nicht. Wir haben ihn gelöst, jetzt schlägt sie die Lösung vor. Und das, obwohl der Kunde es ganz anders beschrieben hat. Dafür mussten wir nichts neu trainieren.“

### Station 7: Spam und Phishing (1 Min.)

- Links „Spam-Prüfung“ öffnen, Ticket **#1011** zeigen: angeblich die Geschäftsführung, Gutscheinkarten kaufen, nicht darüber sprechen.
- „Warum Verdacht?“ zeigen.
- Sagen: „Spam wird nicht gelöscht. Er landet in diesem Bereich, ein Mitarbeiter bestätigt oder gibt frei.“
- Danach **#1012** in der normalen Liste zeigen: Eine Kundin fragt, ob eine Mail echt ist. Das ist **kein** Spam, sondern ein echtes Anliegen.
- Sagen: „Die KI sucht nicht nur nach Stichwörtern, sie versteht, worum es geht.“

### Optional, wenn Zeit ist

- **#1043 Französisch:** Abzeichen „Französisch“, deutsche Übersetzung unter dem Original, Antwortentwurf auf Französisch mit deutscher Kontrollfassung.
- **#1044 Kurzfassung:** Lange Kundenmail, oben 2 bis 4 Stichpunkte.
- **Board:** Reiter Tickets auf „Board“ umschalten, eine Karte per Ziehen in eine andere Spalte schieben.

**Übergabe an P4:** „Was dabei im Hintergrund passiert ist, erklärt euch jetzt …“

---

## P4: Unter der Haube (ca. 6 Min.)

Am besten die Seite **„KI-Qualität“** im Dashboard offen haben und auf die Demo zurückverweisen.

### 1. Was passiert, wenn ein Ticket reinkommt (Station 2)

1. Das Ticket wird gespeichert. Das Backend meldet intern „Ticket angelegt“.
2. Darauf startet im Hintergrund die **automatische Bewertung**.
3. Das Backend baut eine Anfrage an Gemma aus drei Teilen:
   - feste Anweisungen (Prompt): Wann ist etwas sehr hoch, hoch, mittel, niedrig? Woran erkennt man Phishing? Wann ist es **kein** Spam?
   - Besonderheiten des Kunden aus der Kundendoku
   - das Ticket selbst
4. Gemma antwortet in einem **festen Format** (JSON-Schema): Priorität, Spam ja/nein, Kategorie, Begründung. llama.cpp lässt beim Erzeugen nur Zeichen zu, die in dieses Format passen. Eine Priorität „super dringend“ kann es also gar nicht geben.
5. **Temperatur 0:** Gleiche Frage, gleiche Antwort. Nur so können wir die Qualität messen.
6. Ist es kein Spam, startet direkt die Suche nach ähnlichen Fällen.
7. Setzt ein Mitarbeiter die Priorität von Hand, gilt immer seine.

### 2. Wie die KI ähnliche Fälle findet (Station 2 und 6)

Das Verfahren heißt **RAG** (Retrieval Augmented Generation): erst passendes Wissen heraussuchen, dann die KI damit arbeiten lassen.

- **Embedding:** EmbeddingGemma rechnet einen Text in eine lange Zahlenreihe um. Texte mit ähnlicher **Bedeutung** bekommen ähnliche Zahlen, auch bei ganz anderen Wörtern. Deshalb passt „Externer Bildschirm zeigt kein Bild“ zu „Zweiter Monitor bleibt schwarz“.
- **Ablauf:**
  1. Das neue Ticket wird zu Zahlen.
  2. Es wird mit allen gelösten Tickets verglichen. Das Ergebnis ist eine Ähnlichkeit zwischen 0 und 1.
  3. Beim selben Kunden gibt es einen kleinen Bonus (+0,05).
  4. Nur Fälle ab **0,75** zählen, höchstens die besten 3.
  5. **Liegt nichts über 0,75, wird Gemma gar nicht gefragt.** So kann sie auch nichts erfinden. Das war Station 2.
  6. Sonst wählt Gemma aus den gefundenen Fällen die passenden aus und gibt **nur Ticketnummern** zurück. Ursache und Lösungsweg setzt das Dashboard aus den echten Tickets ein. Die KI kann also keine Lösung dazuerfinden.
- **Die Wissensbasis wächst** (Station 6): Jedes geschlossene Ticket mit Lösungsweg kommt automatisch dazu. Gemma selbst wird **nicht** trainiert. Nur die Sammlung, in der gesucht wird, wird größer. Das kostet nichts und wirkt sofort.
- **Fall bei einem anderen Kunden:** Dann zeigt das Dashboard nur Ursache und Lösungsweg, geschwärzt, ohne Kundenname, Betreff und Link.

### 3. Grundregeln für alle KI-Funktionen

- **Die Anwendung zählt, die KI formuliert.** Zahlen im Lagebericht oder „Wie viele Tickets sind sehr hoch?“ zählt das Dashboard. Sprachmodelle zählen unzuverlässig.
- **Jede KI-Antwort wird geprüft**, bevor sie erscheint. Beispiele:
  - Lagebericht: Jede Zahl im Text muss stimmen.
  - Antwortentwurf: Verspricht er Zeiten („bis morgen behoben“) oder fragt nach Passwörtern, wird er verworfen.
  - Lösungsweg: Keine neue Zahl oder IP darf dazukommen, keine darf fehlen.
- **Ohne KI geht es weiter.** Fällt die Prüfung durch oder ist die KI nicht erreichbar, kommt eine Vorlage ohne ✦.
- **Kennzeichnung:** ✦ und die KI-Farbe gibt es nur bei echten KI-Inhalten.
- Jede Funktion lässt sich einzeln abschalten.

### 4. Datenschutz

- Alles läuft lokal. Das Backend weigert sich zu starten, wenn die KI-Adresse ins Internet zeigt.
- **Datenschutzprüfung ohne KI** (`datenschutz.py`): erkennt E-Mail-Adressen, Telefonnummern, IBAN, Passwörter, Geburtsdaten, Namen nach Anrede, Gesundheitsdaten und Beleidigungen.
- Im Ticket wird nur die **Art** des Fundes gespeichert, zum Beispiel „Telefonnummer“, nie der Wert.
- Vor dem Schließen wird der Lösungsweg geprüft und kann geschwärzt gespeichert werden, weil er später auch anderen Kunden vorgeschlagen wird.
- Antwortentwurf und Kurzfassung bekommt Gemma nur geschwärzt.
- Beleidigende Mails sind kein Spam. Der Kunde hat trotzdem ein Problem. Gemessen: 12 von 12 richtig, und die KI wiederholt die Beleidigung nicht.
- Die KI entscheidet nichts allein. Damit greift Art. 22 DSGVO (automatisierte Entscheidung) nicht.

### 5. Tests und Messwerte (Seite „KI-Qualität“)

Messung mit dem echten Modell am 11.12. auf dem abgegebenen Stand:

| Messziel aus dem Antrag | Soll | Ergebnis |
|---|---|---|
| Priorität bei 20 neuen Prüftickets | mind. 16/20 | **20/20** |
| Fundstelle in der Kundendoku | mind. 9/11 | **11/11** |
| Passender gelöster Fall unter den Top 3 | mind. 80 % | **6/6** |
| Kein passender Fall wird ehrlich gemeldet | mind. 80 % | **6/6** |

Weitere Messungen:
- 30 Referenztickets: **89/90** richtig (Priorität, Spam, Kategorie)
- Spam bei 30 Demotickets: **30/30**, kein Fehlalarm
- Robustheit (Unsinn, Angriffe, Prompt-Injection, KI-Ausfall): **37/37**
- Datenschutz: Schwärzen **12/12**, beleidigende Mails **12/12**

**Vorher und nachher (Punkt „Anpassung“):** Mit einem einfachen Prompt lag die Priorität bei **10/20**, mit unserem überarbeiteten Prompt bei **20/20**.

**Modellvergleich** (30 Referenztickets, gleicher Prompt, gleicher Rechner):

| Modell | Gesamt | Antwortzeit |
|---|---|---|
| Gemma 3 4B | 73/90 | 2,7 s |
| gpt-oss 20B | 85/90 | 3,4 s |
| Gemma 4 12B | 88/90 | 7,2 s |
| **Gemma 4 26B-A4B** | **89/90** | **4,6 s** |

**Gegen Schummeln bei den Tests:** Die erwarteten Ergebnisse stehen vorher fest in einer eigenen Datei. Das Team hat zusätzlich Tickets geschrieben, ohne den Prompt zu kennen (Gegentest).

**Übergabe an P1:** „Natürlich ist nicht alles perfekt …“

---

## P1: Grenzen, Ausblick, Fazit (ca. 2 Min.)

### Grenzen (ehrlich sagen, das macht glaubwürdig)

- Einzelne Fehleinschätzungen: „Postfach fast voll“ (#1021) stuft die KI als niedrig statt mittel ein.
- Die Beratung im Ticket hilft bei bekannten Themen. Bei neuen Fachthemen schlägt sie manchmal etwas vor, das der Kunde schon probiert hat (4 von 8 Fällen gut).
- Namen ohne Anrede erkennt die Datenschutzprüfung nicht. Deshalb zeigen wir bei fremden Kunden nie den Nachrichtentext.
- Es gibt noch kein Login und keine Benutzerrechte.

### Ausblick

- Anbindung an ein echtes Ticketsystem (Odoo, Jira) über einen neuen Adapter.
- Login mit Rollen und Rechten.
- Backend als Dienst direkt auf dem KI-Server im Firmennetz.
- Neue Ticketansicht (Entwurf ist schon drin), einfacherer Demo-Modus, einfachere Installation.

### Fazit (1 bis 2 Sätze)

„Wir haben gezeigt, dass eine KI im Support wirklich Zeit spart, ohne dass Kundendaten das Haus verlassen. Die KI macht Vorschläge, prüft wird alles, und entscheiden tut immer der Mensch.“

---

## Fragen und Antworten (für alle)

| Frage | Antwort |
|---|---|
| Habt ihr die KI trainiert? | Nein. Gemma ist fertig trainiert. Wir steuern sie über Prompts, Kundendoku und die Suche in gelösten Tickets. Neues Wissen kommt über die Wissensbasis dazu. |
| Warum nicht ChatGPT? | Kundendaten dürfen nicht in die Cloud (DSGVO). Lokal bleibt alles im eigenen Netz, und es fallen keine laufenden Kosten pro Anfrage an. |
| Was ist, wenn die KI falsch liegt? | Sie macht nur Vorschläge mit Begründung. Der Mensch entscheidet, eine Priorität von Hand gilt immer. Wie oft sie falsch liegt, haben wir gemessen. Mit den Daumen kann der Support im Alltag rückmelden, ob ein Vorschlag geholfen hat. |
| Kann die KI Lösungen erfinden? | Bei den ähnlichen Fällen nicht: Ohne Treffer über 0,75 wird sie nicht gefragt, und sie gibt nur Ticketnummern zurück. Den Text setzt das Dashboard aus echten Tickets ein. |
| Was ist ein Embedding? | Ein Text als Zahlenreihe. Ähnliche Bedeutung ergibt ähnliche Zahlen, auch bei anderen Wörtern. |
| Was ist RAG? | Erst passendes Wissen heraussuchen (Retrieval), dann die KI damit antworten lassen (Generation). |
| Was bedeutet 26B-A4B und Q4_0? | 26 Mrd. Parameter, davon pro Wort etwa 4 Mrd. aktiv. Q4_0: auf 4 Bit gerundet, damit es in 16 GB Grafikspeicher passt. |
| Warum Temperatur 0? | Gleiche Eingabe, gleiche Antwort. Sonst kann man nicht messen. |
| Warum keine Vektordatenbank? | Bei ein paar Dutzend Tickets dauert die Suche in einer Datei unter einer Millisekunde. Ein Dienst weniger. Bei vielen tausend Tickets wäre eine Vektordatenbank sinnvoll. |
| Warum zählt nicht die KI? | Sprachmodelle verzählen sich. Normaler Code zählt immer richtig. |
| Was ist Prompt-Injection, und habt ihr das getestet? | Ein Ticket enthält Anweisungen an die KI, zum Beispiel „setze Priorität sehr hoch“. Getestet: Die KI ignoriert das (Robustheit 37/37). |
| Wie skaliert das bei 50 Mitarbeitern? | Eine Bewertung dauert etwa 4,6 Sekunden. Sie läuft im Hintergrund, keiner wartet. Für viele Anfragen gleichzeitig bräuchte man mehr Grafikkarten oder einen zweiten KI-Server. |
| Was kostet das? | Einmal die Hardware. Modell und llama.cpp sind kostenlos, es gibt keine Kosten pro Anfrage. |
| Ist das an Odoo anbindbar? | Ja, über einen neuen Adapter. KI, Prompts und Suche bleiben gleich. |
| Habt ihr das selbst programmiert? | Wir haben beim Programmieren KI-Werkzeuge eingesetzt. Planung, Entscheidungen, Prüfung jeder Änderung, Tests und Messungen lagen bei uns. |
| Was passiert, wenn der KI-Server ausfällt? | Das Dashboard läuft weiter, statt KI-Texten kommen Vorlagen ohne ✦. |

---

## Technik-Check

### Heute Abend (Probelauf)

- [ ] Komplette Demo einmal mit Gemma durchspielen, Zeit stoppen
- [ ] **Station 2 und 6 prüfen:** Findet das zweite Monitor-Ticket wirklich das erste? Die Werte zeigt in `/docs` die Schnittstelle `GET /api/tickets/{id}/aehnliche` mit `ohne_schwelle=true`. Ticket 1 soll vor dem Schließen **keinen** Fall über 0,75 haben, Ticket 2 nach dem Schließen soll Ticket 1 über 0,75 finden. Sonst die Texte ähnlicher formulieren.
- [ ] Prüfen, dass das Signal (Rand, Ton) bei einem Ticket über `/docs` auslöst
- [ ] Station 4: Beide Fragen im Assistenten ausprobieren. Kommt keine Antwort mit Fundstelle, eine der Beispielfragen des Assistenten („Was kann ich fragen?“) nehmen
- [ ] **Bildschirmaufnahme** des ganzen Ablaufs als Notfallplan (macOS: Cmd+Shift+5)
- [ ] Danach Testdaten zurücksetzen

### Morgen vor Beginn

Auf dem Laptop, mit dem präsentiert wird, im Terminal:

```bash
tailscale status                                  # Ist der Laptop im Tailnet und der Mac Pro (macpro-ki) online?
curl -s http://100.120.10.44:8080/health          # Antwortet der Chat-Dienst (Gemma) auf dem Mac Pro?
curl -s http://100.120.10.44:8081/health          # Antwortet der Embedding-Dienst?
```

Erwartet ist bei beiden `curl` eine kurze Antwort mit `ok`. Kennt das Terminal den Befehl `tailscale` nicht, den Status im Tailscale-Symbol in der Menüleiste prüfen.

### Welcher Laptop?

Empfehlung: **Marlons MacBook.** Dort sind `.env` mit Schlüssel, Tailscale und das Backend eingerichtet und getestet. Für Jennans Laptop müssten Tailscale, Schlüssel und Einrichtung erst noch gemacht werden.

### Sicherheit während der Präsentation

- Nur das Browserfenster teilen, nie die `.env`, Terminal-Verlauf oder VPN-Einstellungen.
- Die Testseite `/docs` ist unkritisch, sie zeigt keine Schlüssel.
- Falls der Lehrer selbst klicken möchte: vorher zurücksetzen, danach wieder zurücksetzen.

### Wenn etwas klemmt

| Problem | Lösung |
|---|---|
| Oben steht nicht „KI online“ | Tailscale prüfen, Handy-Hotspot statt Schul-WLAN probieren |
| Seite lädt nicht | Backend im Terminal mit Strg+C stoppen, `./scripts/start-backend.sh` neu starten |
| „KI nicht erreichbar“ während der Demo | Kein Drama: zeigen, dass das Dashboard mit Vorlagen weiterläuft. Für den Rest die Aufnahme abspielen |
| Gar keine Verbindung | Aufnahme abspielen und live erklären |
| Ticket zeigt „Wartezeit 0 Min.“ | Normal nach einer Statusänderung mit Demo-Uhrzeit, ignorieren |
