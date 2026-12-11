# Abgabe: Helpdesk-Dashboard mit lokalem KI-Assistenten

Lernfeld 12, Klasse 12BE15. Abgabe der Dateien am 11.12.2026, Stand `v1.3-abgabe`.

Diese Datei ist der Einstieg für die Bewertung: was das Projekt ist, wie es sich ohne unseren KI-Server starten lässt und wo die Ergebnisse stehen.

## Worum es geht

Ein Dashboard für den IT-Support kleiner Firmen. Es zeigt offene Tickets, Wartezeiten und Handlungsbedarf. Ein lokal betriebenes Sprachmodell (Gemma 4 26B-A4B über llama.cpp) schlägt Prioritäten vor, findet ähnliche gelöste Fälle, entwirft Antworten, übersetzt fremdsprachige Tickets und fasst lange Nachrichten zusammen. Kein Ticket verlässt das eigene Netz. Entscheiden tut immer der Support.

Alle Daten im Projekt sind frei erfunden: keine echten Kunden, Personen oder Zugangsdaten.

## Starten ohne KI-Server (Mock-Modus)

Das Sprachmodell läuft bei uns auf einem eigenen Rechner (Mac Pro) im Heimnetz und ist nur mit Schlüssel über ein privates Netz erreichbar. Damit das Projekt trotzdem auf jedem Rechner läuft, gibt es den Mock-Modus: Die ganze Anwendung funktioniert, an Stelle der KI kommen feste Beispielantworten.

Voraussetzung: Python 3.11 oder neuer. Internet wird nur einmal für die Installation der Python-Pakete gebraucht.

**macOS oder Linux** (Terminal im entpackten Projektordner):

```bash
./scripts/einrichten.sh --modus mock --starten
```

**Windows** (PowerShell im entpackten Projektordner):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\einrichten.ps1 -Modus mock -Starten
```

Wichtig ist der Zusatz `mock`. Ohne ihn erwartet das Skript den Zugang zu unserem KI-Server und fragt nach einem Schlüssel.

Das Skript legt die Python-Umgebung `.venv` an, installiert die Pakete, erzeugt die Konfiguration `.env` mit `KI_MOCK=true` und startet den Server. Danach im Browser öffnen:

**http://127.0.0.1:8000/?jetzt=2026-11-19T11:30&mitarbeiter=marlon**

Die feste Uhrzeit in der Adresse passt zu den Beispieltickets, so stimmen Wartezeiten und Fristen. In einer frischen Kopie sind die Tickets noch nicht bewertet: In der Übersicht auf „✦ Jetzt bewerten“ klicken, dann füllen sich Prioritäten und Kategorien mit Beispielwerten. Beenden mit `Strg` + `C` im Terminal. Ein späterer Start geht nur mit `./scripts/start-backend.sh` (Windows: `start-backend.ps1`).

### Was im Mock-Modus zu sehen ist

| Funktioniert vollständig | Nur mit Beispielantworten |
|---|---|
| Übersicht, Ticketliste, Board, Ticketansicht, Statuswechsel, Fristen (SLA) | KI-Einschätzung zu Priorität, Kategorie und Spam |
| Neues Ticket anlegen, Spam-Ordner, Farbschemata | Lagebericht, Antwortentwurf, Lösungsweg aus Stichpunkten |
| Datenschutz: Erkennen und Schwärzen personenbezogener Daten | Übersetzung, Kurzfassung, Fragen an die KI |
| Vorlagen ohne KI, Checklisten zu fehlenden Angaben | Suche nach ähnlichen Fällen (im Mock ein einfacher Wortvergleich) |

Oben rechts steht dann „KI: Mock“, so ist klar, dass die Antworten Beispiele sind. Wie die echten Antworten von Gemma aussehen, zeigen die Screenshots und der Messbericht.

## Ergebnisse mit dem echten Modell

| Was | Wo |
|---|---|
| Messbericht des abgegebenen Stands (11.12.2026): alle vier Messziele erreicht, Vergleich von vier Modellen, Datenschutz | [docs/messung-2026-12-11.md](docs/messung-2026-12-11.md) |
| Rohberichte und Konsolenausgaben dieser Messung | [docs/messungen/2026-12-11/](docs/messungen/2026-12-11/) |
| Screenshots aller KI-Funktionen mit Gemma | [docs/bilder/ki-ausbau/](docs/bilder/ki-ausbau/) |
| Beschreibung der KI-Funktionen mit Schutzprüfung und Grenzen | [docs/ki-ausbau.md](docs/ki-ausbau.md) |
| Prüfprotokoll mit allen Testläufen seit November | [docs/test-und-demo.md](docs/test-und-demo.md) |

## Wegweiser durch das Projekt

| Ordner oder Datei | Inhalt |
|---|---|
| [README.md](README.md) | Gesamtüberblick, Einrichtung, Arbeitsweise der Gruppe |
| [docs/](docs/README.md) | Projektdokumentation, Datenschutzkonzept, Datenformat, Messungen |
| `backend/` | Server mit FastAPI, KI-Anbindung, Datenschutzprüfung ([Beschreibung](backend/README.md)) |
| `frontend/` | Oberfläche mit HTML, CSS und JavaScript ohne fremde Bibliotheken ([Beschreibung](frontend/README.md)) |
| `data/testdaten/` | Erfundene Kunden, Tickets und Prüffälle für die Messungen |
| `scripts/` | Einrichtung, Start und die Messskripte ([Beschreibung](scripts/README.md)) |
| `tests/` | Automatische Tests für Backend und Oberfläche |

## Automatische Tests (optional)

Im Projektordner nach der Einrichtung:

```bash
AUTO_BEWERTUNG=false .venv/bin/python -m unittest discover -s tests
```

Unter Windows in der PowerShell `$env:AUTO_BEWERTUNG="false"; .venv\Scripts\python -m unittest discover -s tests`. Erwartet: 217 Tests, alle bestanden. Die Tests brauchen kein Sprachmodell. `AUTO_BEWERTUNG=false` schaltet nur für den Testlauf die automatische Bewertung neuer Tickets ab, sonst stören sich die Tests gegenseitig. Die Oberflächentests laufen zusätzlich mit Node.js: `node --test tests/test_dashboard.mjs`.
