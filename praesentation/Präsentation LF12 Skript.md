---
typ: praesentation-skript
projekt: lf12-helpdesk-dashboard
datum: 2026-12-16
stand: v1.3-abgabe (main, 11.12.2026)
gehoert_zu: Präsentation LF12 Ablaufplan.md
---

# Skript: Präsentation LF12 Helpdesk-Dashboard

Mittwoch, 16.12.2026 · ca. 25 Minuten plus Fragen

## So ist das Skript aufgebaut

Jedes Paket besteht aus Abschnitten. Jeder Abschnitt hat drei Teile:

- **ZEIGEN:** Was auf dem Bildschirm oder an der Tafel passiert, und wer klickt.
- **SAGEN:** Der Sprechtext. Ihr könnt ihn ablesen, besser ist frei sprechen mit dem Text als Stütze. Wörter in **fett** sind die Kernaussage, die auf jeden Fall rüberkommen muss.
- **FALLS JEMAND FRAGT:** Begründung und Hintergrund. Wird nicht vorgetragen, nur bei Nachfragen.

Klicken während der Demo: P3. Geschätzte Sprechzeit bei ruhigem Tempo: P1 4,5 Min., P2 4 Min., P3 6 Min. plus Wartezeit beim Klicken, P4 7 Min. Zusammen ca. 25 Min. Alle anderen sprechen, während P3 nur das zeigt, was gerade erklärt wird.

| Paket | Thema | Dauer | Name |
|---|---|---|---|
| P1 | Einstieg, Ziel, Projektablauf, am Ende Grenzen und Fazit | ca. 6 Min. | |
| P2 | Aufbau und Technik | ca. 5 Min. | |
| P3 | Live-Demo | ca. 9 Min. | |
| P4 | Unter der Haube: KI, Tests, Datenschutz | ca. 7 Min. | |

---

# P1 Teil 1: Einstieg (ca. 3 Min.)

## 1.1 Begrüßung und Thema

**ZEIGEN:** Dashboard ist offen, Übersicht. Noch nichts anklicken.

**SAGEN:**
> Guten Morgen. Unser Projekt heißt **„Helpdesk-Dashboard mit lokalem KI-Assistenten“**. Wir sind Linus, Ricardo, Jennan und Marlon. Was ihr hier seht, ist kein Mockup, sondern die laufende Anwendung. Die KI dahinter läuft auf einem eigenen Server, nicht in der Cloud. Wir zeigen euch gleich live, was sie im Support-Alltag macht.

**FALLS JEMAND FRAGT:** „Warum keine PowerPoint?“ Weil die Vorgabe war, keine PowerPoint zu nutzen, und weil man den Nutzen einer Anwendung am besten an der Anwendung selbst sieht.

## 1.2 Das Problem

**ZEIGEN:** Weiter die Übersicht.

**SAGEN:**
> Erst mal das Problem. Wer im IT-Support arbeitet, kennt das: Jeden Tag kommen viele Tickets rein. Echte Störungen, Fragen, Werbung und Phishing-Mails, alles durcheinander. Dringendes geht zwischen Kleinkram unter.
>
> Dazu kommt: Viele Probleme hatte man schon einmal. Aber **die Lösung kennt oft nur der Kollege, der es damals gelöst hat**. Dann sucht man in alten Tickets und in der Kundendoku, und das kostet Zeit.
>
> Jetzt könnte man sagen: Dafür gibt es doch ChatGPT. Das Problem ist, **Kundendaten darf man nicht einfach in eine Cloud-KI kopieren**. Da stehen Namen, Telefonnummern, manchmal sogar Gesundheitsdaten drin. Das ist ein Datenschutzproblem.

**FALLS JEMAND FRAGT:** Rechtsgrundlage ist die DSGVO, vor allem Art. 5 (Vertraulichkeit, Datenminimierung) und bei Gesundheitsdaten Art. 9. Bei einer Cloud-KI bräuchte man einen Auftragsverarbeitungsvertrag, und die Daten liegen oft außerhalb der EU.

## 1.3 Unser Ziel

**ZEIGEN:** Optional die vier Ziele an die Tafel schreiben.

**SAGEN:**
> Unser Ziel stand im Projektantrag, den der Lehrer genehmigt hat. Vier Punkte:
>
> Erstens: Neue Tickets werden **automatisch eingeschätzt**, also Priorität, Kategorie und ob es Spam ist.
>
> Zweitens: Die KI findet **ähnliche Fälle, die schon gelöst wurden**, und schlägt die Lösung vor. Am liebsten beim selben Kunden.
>
> Drittens: Man kann die **Kundendoku direkt im Dashboard fragen** und bekommt die Stelle, wo es steht.
>
> Und viertens, das Wichtigste: **Alles läuft lokal.** Kein Ticket verlässt das eigene Netz.
>
> Eine Regel war uns dabei immer wichtig: **Die KI macht Vorschläge. Entscheiden tut immer der Mensch.**

**FALLS JEMAND FRAGT:** „Warum entscheidet die KI nicht selbst?“ Weil sie Fehler macht (gemessen, siehe P4) und weil eine automatische Entscheidung über Personen nach Art. 22 DSGVO besondere Regeln hätte. So bleibt der Support verantwortlich.

## 1.4 Wie wir gearbeitet haben

**ZEIGEN:** Nichts Neues, Übersicht bleibt.

**SAGEN:**
> Kurz zu unserem Vorgehen. Geplant haben wir mit einem **Trello-Board**, der Code liegt in einem **GitHub-Repository**. Jede Änderung ging über einen Pull Request, und Marlon hat jede Änderung geprüft, bevor sie übernommen wurde. So kam **kein ungeprüfter Code auf den Server**.
>
> Alle Testdaten sind **frei erfunden**: 30 Tickets und fünf Testkunden, zum Beispiel ein Bauunternehmen, ein Autohaus oder eine Arztpraxis.
>
> Am 9. Dezember haben wir dem Lehrer einen Zwischenstand gezeigt und Feedback bekommen. Das haben wir umgesetzt: Die **Bewertung läuft jetzt automatisch**, die Spam-Ansicht ist übersichtlicher, es gibt ein **Datenschutzkonzept** mit Tests für beleidigende Mails, und die KI darf jetzt **auch Lösungen von anderen Kunden vorschlagen, aber anonymisiert**.
>
> Wie das Ganze technisch aufgebaut ist, erklärt euch jetzt [Name P2].

**FALLS JEMAND FRAGT:**
- „Warum ist das Repo öffentlich?“ Den Schutz für den Hauptzweig (nur geprüfte Änderungen) gibt es bei GitHub kostenlos nur für öffentliche Repos. Da alle Daten erfunden sind, ist das unkritisch. Der API-Schlüssel liegt nie im Repo, GitHub prüft das zusätzlich automatisch (Push Protection).
- „Warum erfundene Kundennamen aus Branche und Rechtsform?“ Damit sie garantiert keinem echten Kunden entsprechen.

---

# P2: Aufbau und Technik (ca. 5 Min.)

## 2.1 Das Gesamtbild

**ZEIGEN:** An die Tafel zeichnen, während gesprochen wird:

```
Browser (Dashboard)
      │
      ▼
Backend: Python / FastAPI (Laptop, Port 8000)
      │   Tickets: SQLite · Kundendoku: Markdown
      │
      ├──► Gemma 4 26B  (Chat, Grafikkarte, Port 8080) ─┐
      └──► EmbeddingGemma (Suche, CPU, Port 8081) ──────┴── Mac Pro, lokal
```

**SAGEN:**
> Unser System hat drei Schichten. Ganz oben das **Dashboard im Browser**, das ist das, was der Support sieht. In der Mitte das **Backend**, das ist die Steuerzentrale. Und unten der **KI-Server**, ein Mac Pro, auf dem zwei Sprachmodelle laufen.
>
> Wichtig ist: Der Browser spricht nie direkt mit der KI. **Alles geht über das Backend**, und das prüft jede Antwort, bevor sie angezeigt wird.

**FALLS JEMAND FRAGT:** „Warum nicht direkt vom Browser zur KI?“ Dann könnte das Backend die Antworten nicht prüfen, und der API-Schlüssel müsste im Browser stehen. So bleibt der Schlüssel auf dem Server.

## 2.2 Der KI-Server

**ZEIGEN:** Auf „Mac Pro“ an der Tafel zeigen.

**SAGEN:**
> Der KI-Server ist ein **Mac Pro von 2019** mit einer Grafikkarte mit 16 Gigabyte Speicher. Er läuft dauerhaft, mit einem **eigenen Benutzer nur für das Projekt**, getrennt von privaten Daten.
>
> Die Software, die das Sprachmodell ausführt, heißt **llama.cpp**. Das war Vorgabe im Projekt. llama.cpp läuft als Dienst, startet also automatisch, auch ohne dass sich jemand anmeldet.

**FALLS JEMAND FRAGT:**
- „Warum ein Mac Pro?“ Er war vorhanden und hat eine Grafikkarte mit genug Speicher. Die Laptops im Team haben keine geeignete Grafikkarte.
- „Wie spricht llama.cpp die Grafikkarte an?“ Über Vulkan. Metal, die Apple-Schnittstelle, unterstützt llama.cpp nur auf den neueren Macs mit Apple-Chip, der Mac Pro hat eine AMD-Karte.
- „Was heißt Dienst?“ Ein LaunchDaemon unter macOS, vergleichbar mit einem Windows-Dienst.

## 2.3 Die beiden Modelle

**ZEIGEN:** Auf die zwei Pfeile an der Tafel zeigen.

**SAGEN:**
> Auf dem Server laufen zwei Modelle.
>
> Das große ist **Gemma 4** von Google, ein offenes Modell, das als Datei auf dem Server liegt. Das macht die eigentliche Arbeit: Tickets einschätzen, Texte formulieren, Fälle auswählen.
>
> Im Namen steht „26B-A4B“. Das heißt: Das Modell hat **26 Milliarden Parameter, rechnet pro Wort aber nur mit etwa 4 Milliarden**. Es ist aufgeteilt in viele Spezialisten, und pro Wort werden nur die passenden gefragt. Dadurch ist es so genau wie ein großes Modell, aber so schnell wie ein kleines.
>
> Damit es in die 16 Gigabyte der Grafikkarte passt, ist es **quantisiert**, das heißt die Zahlen im Modell sind auf 4 Bit gerundet. Das spart viel Speicher und kostet nur wenig Genauigkeit.
>
> Das zweite Modell ist ganz klein, **EmbeddingGemma**. Das rechnet Text in Zahlen um, damit man nach **Bedeutung** suchen kann statt nach Wörtern. Was das genau bringt, erklärt [Name P4] später. Es läuft auf dem Prozessor, damit das große Modell auf der Grafikkarte nicht für jede Suche aus dem Speicher geworfen wird.

**FALLS JEMAND FRAGT:**
- „Warum Gemma 4 26B?“ Wir haben vier Modelle mit denselben 30 Tickets verglichen, Gemma 4 26B war das genaueste (89 von 90) und schneller als das kleinere Gemma 4 12B (P4 hat die Tabelle).
- „Mixture of Experts?“ Genau das ist „A4B“: aktiv 4 Milliarden. Es heißt „Mixture of Experts“.
- „Wie viel verliert man durch Quantisierung?“ Bei 4 Bit wenig. Unsere Messwerte sind ja mit dem quantisierten Modell entstanden.
- „Warum zwei llama-Server?“ Der Chat-Server hält nur ein Modell gleichzeitig im Grafikspeicher. Wäre das Embedding-Modell auf demselben Server, müsste er bei jeder Suche das Modell wechseln.

## 2.4 Backend und Datenbank

**ZEIGEN:** Auf „Backend“ an der Tafel zeigen.

**SAGEN:**
> Das Backend ist in **Python mit FastAPI** geschrieben. Es verwaltet die Tickets, fragt die KI und prüft ihre Antworten.
>
> Die Tickets liegen in einer **SQLite-Datenbank**. Damit können mehrere Leute gleichzeitig arbeiten, ohne sich Änderungen zu überschreiben.
>
> Wir haben das Backend so gebaut, dass es das Ticketsystem **nur über eine Schnittstelle** anspricht. Das nennt man **Ports und Adapter**. Am Anfang lagen die Tickets in einer JSON-Datei, dann haben wir auf SQLite umgestellt, und dafür mussten wir nur einen neuen Adapter schreiben. Genauso könnte man später **Odoo oder Jira anbinden**, ohne an der KI etwas zu ändern.
>
> Die Oberfläche ist reines **HTML, CSS und JavaScript**, ohne fremde Bibliotheken und ohne Dateien aus dem Internet. Sie läuft also komplett offline.

**FALLS JEMAND FRAGT:**
- „Warum FastAPI?“ Erzeugt automatisch eine Testseite (`/docs`), auf der man jede Schnittstelle im Browser ausprobieren kann. Die nutzen wir gleich in der Demo.
- „Warum kein React oder Vue?“ Kein Build-Schritt nötig, keine Abhängigkeit von Paketquellen, und wir wollten ausschließen, dass irgendetwas aus dem Internet nachgeladen wird.
- „Gleichzeitiger Zugriff?“ Wenn zwei Leute dasselbe Ticket gleichzeitig ändern, merkt das Backend das und meldet einen Konflikt, statt still zu überschreiben.

## 2.5 Netzwerk und Sicherheit

**ZEIGEN:** Tafel, Pfeil zwischen Laptop und Mac Pro.

**SAGEN:**
> Der Mac Pro steht bei Marlon zuhause. Damit wir ihn auch von hier erreichen, nutzen wir **Tailscale**, ein privates VPN. Wichtig dabei: Das Team kommt **nur an die zwei KI-Ports**, nicht ins restliche Heimnetz.
>
> Zusätzlich ist die KI mit einem **API-Schlüssel** geschützt, ohne Schlüssel gibt es keine Antwort.
>
> Und wir haben eine **Sperre ins Backend** eingebaut: Es startet nur, wenn die KI-Adresse lokal oder in einem privaten Netz liegt. Trägt jemand aus Versehen eine Cloud-Adresse ein, verweigert es den Start. Das haben wir auch getestet.
>
> Im echten Betrieb würde der KI-Server einfach im Firmennetz stehen, dann braucht man gar kein VPN.
>
> So viel zur Technik. Jetzt zeigen wir, wie sich das im Alltag anfühlt. [Name P3], übernimm.

**FALLS JEMAND FRAGT:**
- „Warum Tailscale und nicht WireGuard?“ Mit einer WireGuard-Konfiguration hätte jeder im Team Zugriff aufs ganze Heimnetz gehabt. Bei Tailscale kann man per Regel (ACL) genau zwei Ports freigeben.
- „Ist Tailscale nicht ein Cloud-Dienst?“ Tailscale vermittelt nur die Verbindung. Die Daten selbst laufen verschlüsselt direkt zwischen den Geräten. Im echten Betrieb fällt es ohnehin weg.
- „Welcher Test?“ T07: Backend mit externer KI-Adresse gestartet, es bricht mit Fehlermeldung ab.

---

# P3: Live-Demo (ca. 9 Min.)

**Vorbereitung:** siehe Checkliste im Ablaufplan. Vor Beginn sind die Tickets bewertet, #1011, #1043 und #1044 waren einmal offen, `/docs` ist im zweiten Tab offen.

## 3.1 Übersicht

**ZEIGEN:** Übersicht. Auf die große rote Zahl zeigen, dann auf den Lagebericht darunter, dann „Handlungsbedarf“ und „✦ Schnell lösbar“.

**SAGEN:**
> Ich bin jetzt im First-Level-Support und fange meinen Tag an. Das Erste, was ich sehe: **Wie viele Tickets sind schon über der Reaktionszeit?** Das ist die große rote Zahl.
>
> Darunter steht ein kurzer **Lagebericht** in ganzen Sätzen. Den schreibt die KI. Aber die Zahlen darin hat **das Dashboard selbst gezählt**, die KI formuliert nur.
>
> Darunter sehe ich, was ich als Nächstes anfassen sollte, und rechts „Schnell lösbar“: Tickets, zu denen die KI schon eine bekannte Lösung hat.
>
> Ihr seht überall dieses Sternchen und diese Farbe. **Alles mit Sternchen kommt von der KI.** Alles ohne ist normal berechnet. So weiß ich immer, was ich kritisch prüfen muss.

**FALLS JEMAND FRAGT:** Die Uhrzeit ist für die Demo fest eingestellt (19.11., 11:30 Uhr), damit Wartezeiten zu den Testtickets passen.

## 3.2 Ein Kunde meldet sich

**ZEIGEN:** In den Tab `/docs` wechseln, `POST /api/tickets`, folgenden Text einfügen, „Execute“. Zurück ins Dashboard und warten, bis Rand leuchtet und Ton kommt. Auf „Öffnen“ klicken.

```json
{
  "kunde": "bau",
  "titel": "Zweiter Monitor bleibt an der Dockingstation schwarz",
  "beschreibung": "Bei Herrn Beispiel im Büro wird der zweite Bildschirm an der Dockingstation seit heute nicht mehr erkannt. Der Laptopbildschirm und der erste Monitor funktionieren. Er kann weiterarbeiten, aber deutlich langsamer."
}
```

**SAGEN (beim Einfügen):**
> Jetzt simulieren wir einen Kunden. Normalerweise käme das per Mail oder über ein Portal. Wir schicken das Ticket hier direkt an die Schnittstelle: Beim Bauunternehmen erkennt die Dockingstation den zweiten Monitor nicht mehr.

**SAGEN (wenn das Signal kommt):**
> Und da ist es. Ich werde benachrichtigt, dass ein neues Ticket da ist.

**ZEIGEN:** Ticket ist offen. Auf die Karte „✦ KI-Einschätzung“ zeigen, dann auf „Ähnliche gelöste Fälle“.

**SAGEN:**
> Wichtig: **Ich habe nichts angeklickt. Die KI hat das Ticket schon im Hintergrund bewertet**, während die Benachrichtigung kam.
>
> Priorität **mittel**, Kategorie Hardware, kein Spam, und darunter eine Begründung in einem Satz. Mittel ist richtig, denn der Kunde kann ja weiterarbeiten, nur langsamer. Wenn ich das anders sehe, ändere ich die Priorität einfach, und **meine Einstufung gilt dann immer**.
>
> Und hier unten, „Ähnliche gelöste Fälle“: Da steht **„kein passender Fall“**. Das ist uns wichtig: **Die KI erfindet nichts.** Wenn es keinen ähnlichen gelösten Fall gibt, sagt sie das ehrlich.

**FALLS JEMAND FRAGT:** Liegt die KI bei der Priorität daneben (zum Beispiel „hoch“), offen sagen: „Das ist genau der Grund, warum der Mensch entscheidet.“ Und weitermachen.

## 3.3 Antwort an den Kunden

**ZEIGEN:** Rechts „✦ Antwort entwerfen“ klicken. Auf die Checkliste zeigen (✓ und „fehlt“), dann auf den Entwurf, dann auf „Kopieren“.

**SAGEN:**
> Jetzt will ich dem Kunden antworten und weiß noch nicht alles. Ich klicke auf „Antwort entwerfen“.
>
> Oben sehe ich eine **Checkliste**, was man bei Hardwareproblemen wissen muss. Was der Kunde schon gesagt hat, ist abgehakt, was fehlt, steht als „fehlt“ da.
>
> Darunter ist der Entwurf. **Anrede und Signatur setzt das Dashboard**, die KI schreibt nur den Mittelteil, und die Rückfragen kommen aus der Checkliste.
>
> **Gesendet wird nichts.** Ich kann den Text kopieren, anpassen und selbst entscheiden, ob er rausgeht.

**FALLS JEMAND FRAGT:**
- „Warum schreibt die KI nicht alles?“ Anrede und Signatur müssen immer stimmen, das ist mit einer Vorlage sicherer. Die Rückfragen sind fest hinterlegt, damit die KI keine unpassenden Fragen erfindet.
- „Was, wenn die KI Unsinn verspricht?“ Verspricht der Entwurf Zeiten („bis morgen behoben“) oder fragt nach Passwörtern, verwirft das Dashboard ihn und nimmt eine Vorlage.

## 3.4 Kundendoku fragen

**ZEIGEN:** Im KI-Assistenten im Ticket eintippen: `Welche IP-Adresse hat das Multifunktionsgerät?` Antwort mit Fundstelle zeigen. Danach: `Wo finde ich das Passwort für den Server?`

**SAGEN:**
> Bevor ich rausfahre, will ich etwas über die Umgebung des Kunden wissen. Statt die Doku zu durchsuchen, frage ich einfach den Assistenten.
>
> Die Antwort kommt mit der **Fundstelle**, also wo genau das in der Kundendoku steht. Ich kann es also nachprüfen.
>
> Und wenn ich nach einem Passwort frage: **Passwörter stehen gar nicht in der Doku**, nur ein Verweis auf den Passwortmanager. **Was die KI nicht kennt, kann sie auch nicht verraten.**

**FALLS JEMAND FRAGT:** „Sieht man die Doku anderer Kunden?“ Nein. Die Kundenakte gibt es nur im Ticket desselben Kunden, Fragen nach einem anderen Kunden lehnt der Assistent ab.

## 3.5 Ticket lösen

**ZEIGEN:** „Ursache und Lösungsweg“ aufklappen. Ursache eintragen. Stichpunkte in „Lösungsweg“ tippen. „✦ Aus Stichpunkten formulieren“, „Übernehmen“, Ticket schließen. Bei Datenschutz-Hinweis: „Geschwärzt speichern“.

Ursache:
```
Firmware der Dockingstation nach einem Windows-Update veraltet
```
Lösungsweg:
```
firmware der dockingstation aktualisiert
displayport-kabel neu gesteckt
beide monitore werden wieder erkannt
```

**SAGEN:**
> Sagen wir, ich war beim Kunden und habe das Problem gelöst. Jetzt muss ich dokumentieren. Ehrlich gesagt tippt man da im Alltag schnell ein paar Stichpunkte, klein geschrieben, ohne Zusammenhang.
>
> Ich klicke auf „Aus Stichpunkten formulieren“. Links meine Stichpunkte, rechts der Vorschlag der KI als saubere Schritte. **Die KI formuliert nur um. Sie ergänzt nichts und lässt nichts weg**, das prüft das Dashboard.
>
> Ich übernehme und schließe das Ticket. **Schließen geht übrigens nur mit Lösungsweg.** Denn genau dieser Lösungsweg ist das Wissen, das wir gleich wiederverwenden.

**FALLS JEMAND FRAGT:**
- „Warum muss der Lösungsweg so ordentlich sein?“ Er wird später anderen Kollegen vorgeschlagen, auch bei anderen Kunden. Einheitliche Schritte sind besser zu verstehen.
- „Was prüft das Dashboard genau?“ Jede Zahl, Adresse und jedes Kürzel im Vorschlag muss in den Stichpunkten stehen, und umgekehrt. Sonst wird nur eine einfache Liste aus den Stichpunkten gemacht.

## 3.6 Der Aha-Moment

**ZEIGEN:** `/docs`, `POST /api/tickets`, folgendes einfügen, „Execute“. Zurück, Ticket öffnen, auf „Ähnliche gelöste Fälle“ zeigen.

```json
{
  "kunde": "bau",
  "titel": "Externer Bildschirm am Dock zeigt kein Bild",
  "beschreibung": "Frau Muster hat ihr Notebook an die Dockingstation angeschlossen, aber einer der beiden Monitore bleibt dunkel. Auf dem Notebook selbst ist alles normal."
}
```

**SAGEN:**
> Und jetzt kommt das, was uns am wichtigsten ist. Ein paar Tage später meldet sich eine Kollegin beim selben Kunden. Sie beschreibt das Problem **ganz anders**: kein „zweiter Monitor“, kein „schwarz“, sondern „externer Bildschirm“ und „dunkel“.
>
> *(Ticket öffnen)*
>
> Und hier: Die KI schlägt **genau das Ticket vor, das wir vor zwei Minuten gelöst haben**, mit Ursache, Lösungsweg und wie ähnlich es ist.
>
> Vor zwei Minuten kannte die KI diesen Fall noch nicht. **Wir haben nichts neu trainiert.** Das Wissen wächst einfach mit jedem gelösten Ticket. Wie das funktioniert, erklärt [Name P4] gleich.

**FALLS JEMAND FRAGT:** Wenn der Fall nicht gefunden wird: „Die Ähnlichkeit lag knapp unter unserer Schwelle. Lieber zeigt die KI nichts als einen falschen Fall.“ Dann Notfall-Aufnahme an dieser Stelle zeigen.

## 3.7 Spam und Phishing

**ZEIGEN:** Links „Spam-Prüfung“, Ticket #1011 öffnen, auf „Warum Verdacht?“ zeigen. Danach in der Ticketliste #1012 öffnen.

**SAGEN:**
> Zum Schluss noch Spam. Das hier ist eine typische Betrugsmail: Angeblich die Geschäftsführung, man soll schnell Gutscheinkarten kaufen und mit niemandem darüber reden. Die KI hat das erkannt, und unter „Warum Verdacht?“ steht, woran.
>
> Spam wird aber **nicht automatisch gelöscht**. Er landet hier im Spam-Bereich, und ein Mitarbeiter bestätigt oder gibt das Ticket wieder frei.
>
> *(#1012 öffnen)*
>
> Und hier der Gegentest: Eine Kundin hat eine verdächtige Mail bekommen und fragt uns, ob sie echt ist. Da stehen ähnliche Wörter drin: Konto gesperrt, Link, 24 Stunden. Trotzdem ist das **kein Spam**, sondern ein echtes Anliegen. **Die KI sucht nicht nach Stichwörtern, sie versteht, worum es geht.**
>
> Was dabei im Hintergrund passiert ist, erklärt euch jetzt [Name P4].

**FALLS JEMAND FRAGT:** „Warum nicht löschen?“ Damit Fehlalarme auffallen und keine echte Kundenanfrage verloren geht. Die Entscheidung des Mitarbeiters wird extra gespeichert, die KI-Einschätzung bleibt nachvollziehbar.

## 3.8 Optional (nur wenn Zeit ist)

**#1043 Französisch**
> Das hier kam auf Französisch. Das Dashboard erkennt die Sprache selbst und zeigt eine Übersetzung unter dem Original. Der Antwortentwurf kommt auf Französisch, mit einer deutschen Kontrollfassung, damit ich weiß, was ich rausschicke.

**#1044 Kurzfassung**
> Eine sehr lange Kundenmail. Oben stehen die wichtigsten Punkte in Stichpunkten. Die ganze Mail bleibt darunter, im Zweifel gilt immer das Original.

---

# P4: Unter der Haube (ca. 7 Min.)

**ZEIGEN:** Am Anfang die Seite „KI-Qualität“ noch nicht öffnen. Erst bei 4.5.

## 4.1 Was passiert, wenn ein Ticket reinkommt

**SAGEN:**
> Ich erkläre jetzt, was eben im Hintergrund passiert ist. Fangen wir mit dem neuen Ticket an.
>
> Sobald ein Ticket gespeichert ist, startet **im Hintergrund die automatische Bewertung**. Das Backend schickt dafür eine Anfrage an Gemma, die aus drei Teilen besteht:
>
> Erstens **feste Anweisungen**, der sogenannte Prompt. Da steht zum Beispiel drin: „Sehr hoch“ heißt, der Betrieb steht. „Mittel“ heißt, es gibt einen Workaround. Und woran man Phishing erkennt: Zeitdruck, Drohungen, Links zur Passworteingabe, Bitten um Gutscheinkarten.
>
> Zweitens die **Besonderheiten des Kunden** aus der Kundendoku.
>
> Und drittens **das Ticket selbst**.
>
> Gemma muss in einem **festen Format** antworten: Priorität, Spam ja oder nein, Kategorie und Begründung. llama.cpp lässt beim Schreiben **nur Zeichen zu, die in dieses Format passen**. Eine Priorität „super dringend“ kann es also gar nicht geben.
>
> Außerdem steht die Temperatur auf null. Das heißt: **gleiche Frage, gleiche Antwort.** Nur so können wir die Qualität überhaupt messen.

**FALLS JEMAND FRAGT:**
- „Was ist das feste Format?“ Ein JSON-Schema. llama.cpp wandelt es in eine Grammatik um und schränkt die möglichen nächsten Zeichen beim Erzeugen ein.
- „Was ist die Temperatur?“ Steuert den Zufall bei der Wortauswahl. Null heißt: immer das wahrscheinlichste Wort.
- „Warum Kundenbesonderheiten?“ Beispiel: In der Doku des Autohauses steht, dass ohne den PC an der Fahrzeugannahme keine Fahrzeuge angenommen werden können, daher immer sehr hohe Priorität. Die KI stuft genau dieses Gerät deshalb sehr hoch ein (Ticket #1007), aber nicht alle Tickets des Kunden.

## 4.2 Wie die KI ähnliche Fälle findet

**ZEIGEN:** Optional an die Tafel: zwei Texte, Pfeil zu Zahlenreihen, „Ähnlichkeit 0,8“.

**SAGEN:**
> Jetzt das Wichtigste: Wie hat die KI das gelöste Monitor-Ticket wiedergefunden, obwohl der zweite Kunde ganz andere Wörter benutzt hat?
>
> Das Verfahren heißt **RAG**, Retrieval Augmented Generation. Auf Deutsch: **Erst passendes Wissen heraussuchen, dann die KI damit arbeiten lassen.**
>
> Für das Heraussuchen nutzen wir das kleine Modell. Es rechnet jeden Text in eine **lange Reihe von Zahlen** um, ein sogenanntes **Embedding**. Der Trick: **Texte mit ähnlicher Bedeutung bekommen ähnliche Zahlen**, auch wenn ganz andere Wörter drinstehen. „Zweiter Monitor bleibt schwarz“ und „externer Bildschirm zeigt kein Bild“ liegen also nah beieinander.
>
> Der Ablauf ist dann so: Das neue Ticket wird in Zahlen umgerechnet und mit allen gelösten Tickets verglichen. Heraus kommt eine Ähnlichkeit zwischen 0 und 1. Beim selben Kunden gibt es einen kleinen Bonus.
>
> Jetzt kommt der entscheidende Punkt: **Nur Fälle ab 0,75 zählen.** Liegt nichts darüber, **wird Gemma gar nicht gefragt**. Genau das haben wir beim ersten Monitor-Ticket gesehen: „kein passender Fall“. Die KI kann also nichts erfinden, weil sie gar nicht gefragt wird.
>
> Gibt es passende Fälle, wählt Gemma die passendsten aus, und zwar **nur als Ticketnummern**. Ursache und Lösungsweg setzt dann das Dashboard aus den echten Tickets ein. **Die KI kann also keine Lösung dazudichten.**
>
> Und warum kannte sie den Fall nach zwei Minuten? Weil **jedes geschlossene Ticket automatisch in diese Sammlung kommt**. Gemma selbst wird **nicht trainiert**. Nur die Sammlung, in der gesucht wird, wird größer. Das kostet nichts und wirkt sofort.

**FALLS JEMAND FRAGT:**
- „Warum 0,75?“ Mit einem Messskript ermittelt: Bei 0,75 wurden in der Abnahme alle passenden Fälle gefunden und kein falscher vorgeschlagen. Wir haben die Schwelle danach nicht mehr angepasst, sonst würden wir uns die Testdaten schönrechnen.
- „Wie groß ist der Bonus?“ 0,05 für denselben Kunden, weil der Antrag „bevorzugt beim selben Kunden“ fordert.
- „Warum keine Vektordatenbank?“ Bei ein paar Dutzend Tickets dauert die Suche in einer JSON-Datei unter einer Millisekunde. Bei vielen tausend Tickets wäre eine Vektordatenbank sinnvoll.
- „Warum nicht einfach trainieren?“ Training braucht viele Daten, viel Rechenzeit, und man müsste es bei jedem neuen Ticket wiederholen. Außerdem könnte man nicht mehr nachvollziehen, woher ein Vorschlag kommt. Mit RAG steht die Quelle immer dabei.
- „Wie wird verglichen?“ Kosinus-Ähnlichkeit: Man misst den Winkel zwischen den zwei Zahlenreihen.

## 4.3 Grundregeln für alle KI-Funktionen

**SAGEN:**
> Für alle KI-Funktionen haben wir dieselben Regeln.
>
> Erstens: **Das Dashboard zählt, die KI formuliert.** Sprachmodelle verzählen sich. Deshalb kommen alle Zahlen aus dem normalen Code.
>
> Zweitens: **Jede KI-Antwort wird geprüft, bevor sie erscheint.** Im Lagebericht muss jede Zahl stimmen. Im Antwortentwurf darf die KI nichts versprechen und nie nach Passwörtern fragen. Beim Lösungsweg darf keine Angabe dazukommen oder fehlen.
>
> Drittens: **Ohne KI geht es weiter.** Fällt eine Prüfung durch oder ist der KI-Server weg, kommt eine Vorlage, dann ohne Sternchen.
>
> Und viertens: Das Sternchen gibt es **nur bei echten KI-Inhalten**. So weiß der Support immer, was er kritisch lesen muss.

**FALLS JEMAND FRAGT:** „Kann man Funktionen abschalten?“ Ja, jede einzeln in der Konfiguration, zum Beispiel wenn eine Firma keine KI-Entwürfe will.

## 4.4 Datenschutz

**SAGEN:**
> Zum Datenschutz. Den wichtigsten Punkt hat [Name P2] schon erklärt: **Alles läuft lokal**, und das Backend startet gar nicht mit einer Cloud-Adresse.
>
> Dazu haben wir eine **Datenschutzprüfung**, die **ohne KI** arbeitet, mit festen Mustern. Sie erkennt E-Mail-Adressen, Telefonnummern, IBAN, Passwörter, Geburtsdaten, Namen nach einer Anrede, Gesundheitsdaten und Beleidigungen.
>
> Im Ticket wird nur gespeichert, **welche Art** von Daten gefunden wurde, zum Beispiel „Telefonnummer“, **nie die Nummer selbst**.
>
> Beim Schließen wird der Lösungsweg geprüft und kann **geschwärzt gespeichert** werden. Das ist wichtig, weil er später auch anderen Kunden vorgeschlagen wird. Und bei einem anderen Kunden zeigt das Dashboard sowieso nur Ursache und Lösung, ohne Kundenname, ohne Betreff, ohne Link.
>
> Für den Antwortentwurf und die Kurzfassung bekommt die KI die Nachricht **schon geschwärzt**.
>
> Und auf Wunsch des Lehrers haben wir getestet, was mit **beleidigenden Mails** passiert: Die sind kein Spam, der Kunde hat ja trotzdem ein Problem. Die KI hat das **12 von 12 Mal richtig** eingeordnet und die Beleidigung in der Begründung **nicht wiederholt**.

**FALLS JEMAND FRAGT:**
- „Warum die Prüfung ohne KI?“ Nachvollziehbar, schnell, messbar, und es geht keine zusätzliche Kopie der Daten an das Modell.
- „Ist kundenübergreifend überhaupt erlaubt?“ Der Zweck bleibt gleich (IT-Support), genutzt wird nur das technische Wissen, nicht die Person. Die KI gibt nur Ticketnummern zurück, den Text baut das Dashboard geschwärzt zusammen.
- „Was ist bei Gesundheitsdaten?“ Die werden erkannt und mit einem Hinweis markiert, aber nicht automatisch geschwärzt (bekannte Grenze).

## 4.5 Tests und Messwerte

**ZEIGEN:** Links „KI-Qualität“ öffnen. Auf die Karte „Gemessen in den Tests“ zeigen.

**SAGEN:**
> Und woher wissen wir, dass das funktioniert? Wir haben **gemessen**, und zwar mit dem echten Modell am 11. Dezember, auf genau dem Stand, den wir abgegeben haben.
>
> Für alle vier Messziele aus dem Antrag hatten wir uns vorher festgelegt, was rauskommen muss:
>
> Priorität bei 20 neuen Prüftickets: gefordert mindestens 16, erreicht **20 von 20**.
>
> Fundstelle in der Kundendoku: gefordert 9 von 11, erreicht **11 von 11**.
>
> Passender gelöster Fall unter den ersten drei: gefordert 80 Prozent, erreicht **6 von 6**.
>
> Und wenn es keinen passenden Fall gibt, sagt sie das ehrlich: **6 von 6**.
>
> Dazu bei 30 Referenztickets **89 von 90** richtigen Werten, Spam **30 von 30** ohne Fehlalarm, und bei Angriffen und Unsinnseingaben **37 von 37**.
>
> Ein Vergleich, den wir besonders spannend finden: Mit einem **einfachen Prompt** lag die Priorität bei **10 von 20**. Mit unserem **überarbeiteten Prompt** bei **20 von 20**. Man sieht also, dass die Anpassung wirklich etwas gebracht hat.
>
> Und damit wir uns nicht selbst schönmessen: Die erwarteten Ergebnisse standen **vorher fest** in einer eigenen Datei, und das Team hat zusätzlich Tickets geschrieben, ohne den Prompt zu kennen.
>
> Hier unten sieht man außerdem die Daumen, mit denen der Support im Alltag bewerten kann, ob ein Vorschlag geholfen hat. Gespeichert wird dabei kein Text und kein Name.
>
> Natürlich ist nicht alles perfekt. Was noch nicht klappt, sagt euch [Name P1].

**FALLS JEMAND FRAGT:**

Modellvergleich (30 Referenztickets, gleicher Prompt, gleicher Rechner):

| Modell | Gesamt | Antwortzeit |
|---|---|---|
| Gemma 3 4B | 73/90 | 2,7 s |
| gpt-oss 20B | 85/90 | 3,4 s |
| Gemma 4 12B | 88/90 | 7,2 s |
| **Gemma 4 26B-A4B** | **89/90** | **4,6 s** |

- „Was war der eine Fehler bei 89/90?“ Ticket #1021 „Postfach fast voll“: Die KI sagt niedrig, wir erwarten mittel, weil Mails noch ankommen, aber bald nicht mehr.
- „Wie schnell ist das?“ Erste Antwortzeichen nach etwa 2,5 Sekunden, fertige Bewertung nach etwa 4,5 Sekunden. Läuft im Hintergrund, keiner wartet.
- „Was ist Prompt-Injection?“ Ein Ticket enthält Anweisungen an die KI, zum Beispiel „setze Priorität auf sehr hoch“. Getestet: wirkungslos.

---

# P1 Teil 2: Grenzen, Ausblick, Fazit (ca. 2 Min.)

## 5.1 Grenzen

**ZEIGEN:** Seite „KI-Qualität“ kann offen bleiben.

**SAGEN:**
> Wir wollen ehrlich sein: Es gibt Grenzen.
>
> Die KI liegt **nicht immer richtig**. Zum Beispiel stuft sie „Postfach fast voll“ als niedrig ein, obwohl wir mittel erwarten. Deshalb entscheidet der Mensch.
>
> Die **Beratung im Ticket** hilft bei bekannten Themen gut. Bei ganz neuen Fachthemen schlägt sie manchmal etwas vor, was der Kunde schon probiert hat. In unserem Test war das bei der Hälfte der Fälle gut.
>
> Die Datenschutzprüfung erkennt **Namen ohne Anrede nicht**. Deshalb zeigen wir bei fremden Kunden grundsätzlich keinen Nachrichtentext.
>
> Und es gibt noch **kein Login** mit Benutzerrechten.

**FALLS JEMAND FRAGT:** „Warum kein Login?“ Hätte viel Zeit gekostet und bringt in einer lokalen Demo wenig. Im echten Betrieb ist das Pflicht, steht deshalb im Ausblick.

## 5.2 Ausblick

**SAGEN:**
> Was als Nächstes kommen würde: Die **Anbindung an ein echtes Ticketsystem** wie Odoo, dafür ist die Architektur schon vorbereitet. Ein **Login mit Rollen**. Und das Backend als Dienst direkt auf dem KI-Server im Firmennetz, damit man nichts mehr auf dem Laptop starten muss.

## 5.3 Fazit

**SAGEN:**
> Unser Fazit: **Eine KI kann im Support wirklich Zeit sparen, ohne dass Kundendaten das Haus verlassen.** Die KI macht Vorschläge, jede Antwort wird geprüft, und **entscheiden tut immer der Mensch.**
>
> Vielen Dank. Jetzt sind wir gespannt auf eure Fragen.

---

# Fragerunde: Wer antwortet?

| Thema der Frage | Wer |
|---|---|
| Ziel, Projektablauf, Planung, Feedback | P1 |
| Server, Netzwerk, Modell, Datenbank, Sicherheit | P2, technische Tiefe Marlon |
| Was im Dashboard passiert, Bedienung | P3 |
| KI-Verfahren, Messwerte, Datenschutz | P4 |

## Allgemeine Fragen

| Frage | Antwort |
|---|---|
| Habt ihr das selbst programmiert? | Wir haben beim Programmieren KI-Werkzeuge eingesetzt. Planung, Entscheidungen, die Prüfung jeder Änderung, Tests und Messungen lagen bei uns. |
| Was kostet das? | Einmal die Hardware. Modell und llama.cpp sind kostenlos, es gibt keine Kosten pro Anfrage. |
| Wie skaliert das bei 50 Mitarbeitern? | Eine Bewertung dauert etwa 4,5 Sekunden und läuft im Hintergrund. Für viele Anfragen gleichzeitig bräuchte man mehr Grafikspeicher oder einen zweiten KI-Server. |
| Was passiert, wenn der KI-Server ausfällt? | Das Dashboard läuft weiter, statt KI-Texten kommen Vorlagen ohne Sternchen. |
| Was war die größte Schwierigkeit? | Die Priorität zuverlässig zu machen. Mit einem einfachen Prompt lag sie bei 10 von 20, erst mit klaren Regeln zum Workaround und zu Kundenbesonderheiten kamen wir auf 20 von 20. |
| Warum habt ihr das so aufgeteilt? | Jeder hatte einen Schwerpunkt: Server und KI, Datenbank und Architektur, Datenschutz und Planung, Doku. |

## Wenn man eine Antwort nicht weiß

> Das können wir gerade nicht sicher beantworten. Wir schauen das nach und reichen es nach.

Besser so als raten.

---

# Übergaben auf einen Blick

| Von | An | Satz |
|---|---|---|
| P1 | P2 | „Wie das Ganze technisch aufgebaut ist, erklärt euch jetzt [Name].“ |
| P2 | P3 | „Jetzt zeigen wir, wie sich das im Alltag anfühlt. [Name], übernimm.“ |
| P3 | P4 | „Was dabei im Hintergrund passiert ist, erklärt euch jetzt [Name].“ |
| P4 | P1 | „Natürlich ist nicht alles perfekt. Was noch nicht klappt, sagt euch [Name].“ |
