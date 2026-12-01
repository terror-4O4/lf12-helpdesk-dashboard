# Backend
Das aktuelle Backend, fortan genannt Haupt-Anwendung soll refactored werden um einen höheren Standard an Modularität und Lesbarkeit zu erreichen:
- Die Haupt-Anwendung soll die Hexagonale Architektur verwenden siehe [Wikipedia Artikel](https://de.wikipedia.org/wiki/Hexagonale_Architektur)
- Um code weiter zu decouplen soll ein Event-System verwendet werden
- Dabei sollen vor allem die Anbindungen an das Ticket-System und die Dokumentationsquellen modular gestaltet werden, um später eine vielzahl von Ticket Systemen und internen Dokumentationsdatenquellen wie Wikis oder Netzlaufwerke mit dokumentationsdateien unterstützen zu können (**Hohe Wichtigkeit**)
- Die interaktionen mit dem Test-Frontend werden über eine Implementation der Interfaces für Ticket Systeme und Dokumentationsquellen bereitgestellt, diese Implementation kommuniziert mit dem Test-Frontend über eine JSON-Rest API

# Test-Frontend
Das Test-Frontend simuliert ein Ticketsystem für die Testumgebung und soll zukünftig aus drei Teilen bestehen, welche vom Test-Frontend Server aus live-updated werden können mithilfe von Server-Sent-Events.
- Um die Live Updates zu bewerkstelligen wird die [Datastar Bibliothek](https://data-star.dev/) eingebunden sowie ihre Python API ``` pip install datastar-py```
- Der Test-Frontend Server für das Test-Frontend ist separat von der Haupt-Anwendung und enthält die bereits genannte Datastar Python API sowie eine Template Engine (Bibliothek nach wahl, nicht selbst implementieren). Sowie die nötigen Abhängigkeiten um eine JSON-Rest Schnittstelle für die Anbindung der Haupt-Anwendung
- Die drei Teile aus denen das Test-Frontend bestehen soll sind
  - Das Dashboard, um das Ticketsystem von der Seite eines internen Mitarbeiters Simuliert (wird von dem aktuellen Frontend übernommen). **WICHTIG:** Das Dashboard sollte über Server-Sent-Events sofort neu erstellte Tickets anzeigen ohne dass der Workflow unterbrochen wird und ohne einen ganzseitigen Refresh verwenden zu müssen
  - Ein Portal, mit dem interaktionen mit dem Ticketsystem von externen Dienstleistern simuliert werden kann, dies ist momentan nur eine seite zum erstellen neuer Tickets.
  - Eine LLM übliche Chatseite, damit interne mitarbeiter direkt Fragen über Tickets und interne Dokumentation stellen können, diese Seite ist vom Workflow angepasst und besitzt Seitenleisten ansicht für Tickets und Interne Dokumentation die für den Prompt relevant sind
- Clientseitige Darstellungslogik sollte zukünftig vermieden werden wenn möglich und dazu sollen die Features der Datastar Bibliothek ausgenutzt werden
- Das Test Backend benötigt anders als die Haupt-Anwendung nicht unbedingt eine Hexagonale Architektur, aber falls manuelle Anpassungen gemacht werden müssen sollte der Code Trotzdem Lesbar sein und ein Event-System zum decouplen von Code verwenden. Wenn für lesbarkeit und manuelle Anpassbarkeit nötig, dann für das Test-Frontend die Model-View-Controller Architektur verwenden

# Abschluss (01.12.2026)

- **Schritt 1 umgesetzt** (#34): Ports `TicketQuelle` und `DokuQuelle`, Adapter für JSON, SQLite und Markdown-Doku, Ereignisbus. KI-Ergebnisse unverändert (T23). SQLite ist seit #35 Standard.
- **Schritte 2 bis 4** (separater Test-Frontend-Server mit Datastar und Live-Updates, Portal, Chatseite) werden **nicht mehr umgesetzt**, sondern als Ausblick in der Projektdoku beschrieben. Grund: Feature-Freeze am 06.12.2026, Schritt 1 belegt bereits die Austauschbarkeit der Anbindungen.
- Aufgabe deshalb von `ready` nach `history` verschoben.

# Rahmenbedingungen (verbindlich)

Freigegeben von Marlon am 01.12.2026. Stichtag für alle Schritte: **06.12.2026**. Was bis dahin nicht gemergt ist, kommt als Ausblick in die Projektdoku. Sicherungsstand vor dem Umbau: Tag `v1.0-demo`.

## Nicht verändern
- Systemprompts in `backend/` (Analyse-Prompt mit dem Hash aus `tests/test_klassifikation.py`, Beratungs- und RAG-Prompts)
- `data/testdaten/` inklusive `tickets.json` und `erwartet.json`
- Fachliche Logik von Ticketanalyse, RAG-Suche (Schwelle, Kundenbonus) und Ticketberatung. Sie wird nur hinter die neuen Schnittstellen verschoben, nicht umgeschrieben
- Kennzeichnung aller KI-Ergebnisse mit ✦
- Sperre, dass `LLAMA_URL` und `EMBED_URL` nur lokal oder im privaten Netz liegen dürfen (`pruefe_lokale_adresse`, `TAILSCALE_ERLAUBT`)
- Die Auswertungsskripte in `scripts/` müssen weiter funktionieren und denselben Modellaufruf wie das Dashboard nutzen

## Alles lokal
- Keine externen Adressen zur Laufzeit, kein CDN
- Datastar wird als Datei im Repo mitgeliefert (z. B. `frontend/vendor/`), Version und Lizenz in der README nennen
- `datastar-py` und die Template-Engine mit fester Version in `requirements.txt`
- Content-Security-Policy bleibt auf den eigenen Server beschränkt. Jede Lockerung (zum Beispiel `unsafe-eval`) muss in der PR-Beschreibung begründet werden
- Der Test-Frontend-Server lauscht standardmäßig nur auf `127.0.0.1`

## Umsetzung in Schritten, je ein eigener Pull Request
1. Ports und Adapter im Backend: Schnittstellen `TicketQuelle` und `DokuQuelle`, bestehendes JSON-System als erster Adapter, Event-System. Verhalten nach außen unverändert (gleiche API, gleiche Antworten).
   - Ergänzung (Ricardo, 01.12.2026): Das Ticketsystem bekommt eine **SQLite-Datenbank** als zweiten Adapter. Umschaltbar per `TICKET_SPEICHER=json|sqlite` in der `.env`, Standard bleibt `json`, bis die Gemma-Messung mit SQLite dasselbe Ergebnis liefert. `sqlite3` aus der Python-Standardbibliothek (keine neue Abhängigkeit), Datenbankdatei in `data/laufzeit/` (nicht im Repo), `data/testdaten/` bleibt JSON und unverändert, Zurücksetzen lädt die Testdaten neu in die Datenbank. Beide Adapter müssen dieselben Antworten der API liefern.
   - Stand: umgesetzt in #34 (gemergt 01.12.2026), Gemma-Messung T23 identisch zu vorher.
2. Separater Test-Frontend-Server mit JSON-REST-Anbindung an die Haupt-Anwendung, Dashboard übernommen, Live-Update neuer Tickets per Server-Sent-Events. Start beider Server mit einem Befehl (`scripts/start-backend.sh` / `.ps1`), `scripts/macpro/install-backend-dienst.sh` entsprechend anpassen.
3. Portal zum Anlegen neuer Tickets.
4. Chatseite mit Seitenleisten für relevante Tickets und Doku.

Jeder Schritt muss für sich lauffähig und vorführbar sein. Schritt 4 ist am ehesten verzichtbar.

## Abnahme je Pull Request
- Alle bestehenden Python- und JS-Tests bleiben grün, neue Funktionen bekommen eigene Tests
- `python scripts/auswertung.py -m gemma-4-26B-A4B-it-Q4_0` liefert dasselbe Ergebnis wie vor dem Umbau (misst Marlon auf dem Mac Pro)
- `python scripts/auswertung_rag.py` liefert auf den Abnahme-Daten weiterhin 12/12
- Ablauf der Live-Demo aus `docs/test-und-demo.md` funktioniert weiter
- PR-Beschreibung erklärt in einfachen Worten, was geändert wurde und wie man es testet
