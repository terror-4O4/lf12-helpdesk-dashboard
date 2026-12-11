# Projektdokumentation LF12 Helpdesk

Das Projekt untersucht, wie ein lokal betriebenes Sprachmodell die Arbeit im IT-Support unterstützen kann. Die Fassung V2.1 umfasst Ticketübersicht, Priorisierung, Lösungsvorschläge aus gelösten Fällen und die Suche in der Kundendokumentation. Die Abgabe ist für den **11. Dezember 2026** vorgesehen. Die Präsentation folgt spätestens am **16. Dezember 2026**.

## Umsetzung

- **Ticketübersicht.** Das Dashboard zeigt Status, Ticketalter und Wartezeit. Neue Tickets und Kundenantworten werden als Handlungsbedarf hervorgehoben. Die Anzeige leitet die Wartezeit und die prioritätsabhängige SLA aus der Statushistorie ab.
- **Spam-Prüfung.** Das lokale Modell bewertet eingehende Tickets. Die Warteschlange zeigt offene Verdachtsfälle. Der Support kann die Entscheidung bestätigen oder korrigieren. Wortmuster erscheinen als zusätzliche Regelhinweise.
- **Priorisierung.** Dasselbe Modell liefert Kategorie, Priorität und Begründung im Dashboard und in der Auswertung. Die manuell gespeicherte Priorität hat im Arbeitsablauf Vorrang.
- **Ähnliche Fälle.** Gelöste Tickets mit dokumentiertem Lösungsweg bilden eine Wissensbasis. Die semantische Suche priorisiert ähnliche Fälle, bevorzugt beim selben Kunden. Das Sprachmodell wählt daraus bis zu drei passende Tickets. Das Dashboard zeigt deren dokumentierte Ursachen und Lösungswege mit verlinkten Ticketnummern. Bei leerer Auswahl meldet die Anwendung, dass kein passender Fall vorliegt.
- **Kundendokumentation.** Das Dashboard sucht zum Ticket und im Assistenten in der jeweiligen Kundenakte. Die API liefert Textauszüge, Fundstellen und hinterlegte Portal-Links. Bei einer Anfrage nach Zugangsdaten zeigt die Anwendung die hinterlegten Passwortmanager-Verweise.
- **Automatische Bewertung.** Neue Tickets bewertet das lokale Modell im Hintergrund (Spam, Priorität, Kategorie, danach ähnliche Fälle). Der Knopf „Jetzt bewerten“ bleibt für den Altbestand und für eine Neubewertung. Für Messläufe ist die Automatik aus (`AUTO_BEWERTUNG=false`).
- **Datenschutz.** Die Anwendung erkennt personenbezogene Daten und Beleidigungen ohne KI, zeigt einen Hinweis im Ticket, prüft den Lösungsweg vor dem Schließen und zeigt Fälle anderer Kunden nur anonymisiert. Siehe [Datenschutzkonzept](datenschutzkonzept.md).
- **KI-Ausbau.** Sechs weitere Funktionen nach dem Grundsatz „die Anwendung zählt, die KI formuliert“: Lagebericht in der Übersicht, Antwortentwurf mit Rückfragen zu fehlenden Angaben, Lösungsweg aus Stichpunkten, Übersetzung und Antwort in der Kundensprache, Kurzfassung langer Nachrichten und Daumen zu KI-Vorschlägen. Jede KI-Antwort durchläuft eine Schutzprüfung, jede Funktion hat einen eigenen Schalter und eine Vorlage ohne KI. Siehe [KI-Ausbau](ki-ausbau.md).
- **Neue Ticketansicht (Entwurf).** Im Ticket schaltet „Ansicht: Bisherig | Neu“ auf einen Entwurf der Reiter-Ansicht um: Phasenleiste für den Status, Reiter für Beschreibung, Antwort, Lösung und KI-Hilfe, rechts der Verlauf. Die Wahl merkt sich der Browser. Der Entwurf zeigt feste Beispieldaten (#1007) und speichert nichts. Fertiggebaut wird er nach der Abgabe.
- **Ticketberatung.** Schon die Beschreibung einer Störung reicht aus. Der Assistent führt passende Angaben aus der Kundenakte, gelösten Fällen desselben Kunden und lokalem IT-Wissen zusammen. Frühere Ursachen werden als Vergleich kenntlich gemacht. Der Support kann Prüfergebnisse im selben Ticket zurückmelden und die Quellen bei Bedarf öffnen.

## Betrieb und Daten

Im Browser läuft die selbst programmierte Oberfläche mit HTML, CSS und JavaScript. FastAPI liefert Daten und statische Dateien aus. Zwei lokal betriebene llama.cpp-Dienste übernehmen Chat und Embeddings. Das Datenverzeichnis simuliert ein Ticketsystem mit einer JSON-Liste und fiktiven Kundendokumenten im Unterordner `doku/`. Die Anwendung bearbeitet eine Arbeitskopie. Ein einzelner Uvicorn-Worker synchronisiert das Lesen und Schreiben der Ticketdaten. Die Modellberechnung erfolgt zwischen diesen Zugriffen.

Die Entwicklungsdaten sind vollständig fiktiv. Dokumente führen Zugangsdaten nur als Passwortmanager-Verweise. Lokale Konfiguration und API-Schlüssel bleiben in der ignorierten `.env`. Zugriff von Gruppenrechnern ist im vorgesehenen Betrieb auf den abgestimmten Tailscale-Zugang begrenzt. Für Bereitstellung und Review gelten die [Regeln zur Mitarbeit](../CONTRIBUTING.md).

## Projektablauf

Auf den Aufbau der lokalen Dienste und der Ausgangsdaten folgten Ticketübersicht, KI-Priorisierung und die Suche über gelöste Fälle. Die Erweiterung verbindet die Kundendokumentation mit dem Dashboard, schützt parallele Ticketänderungen und ergänzt prüfbare Vergleiche. Die protokollierten Modellläufe auf dem Mac Pro zeigen, dass die vorgesehene Konfiguration alle vier Messziele erreicht. Die abschließende Messung des abgegebenen Stands steht im [Messbericht T26](messung-2026-12-11.md).

## Nachweise

- [Prüf- und Demoablauf](test-und-demo.md)
- [Messbericht T26: Gemma-Messung vor der Abgabe (11.12.2026)](messung-2026-12-11.md)
- [KI-Ausbau mit Screenshots, Prüfung und Grenzen](ki-ausbau.md)
- [Vorführung des KI-Ausbaus zum Abhaken](vorfuehrung-ki-ausbau.md)
- [Notizen und Screenshots für die Word-Projektdokumentation](notizen-projektdokumentation.md)
- [Gegentest mit Tickets vom Team](gegentest.md)
- [Datenschutzkonzept mit Test beleidigender Mails](datenschutzkonzept.md)
- [Datenschutz und Projektrisiken](datenschutz-und-risiken.md)
- [Datenformat und Testdaten](datenformat.md)
- [Start und lokale Dienste](../backend/README.md)
- [Auswertungsskripte](../scripts/README.md)
