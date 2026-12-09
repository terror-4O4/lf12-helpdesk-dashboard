# Skripte

Skripte für Windows als `.ps1`, für macOS/Linux als `.sh`.

| Skript | Wofür | Wo ausführen |
|---|---|---|
| `start-backend.sh` / `.ps1` | Backend starten | Entwickler-Rechner |
| `auswertung.py` | Ticketpriorisierung und Laufzeit messen, Modell- oder Promptvergleich | Rechner mit lokalem Chat-Dienst |
| `auswertung_eingang.py` | Regelhinweise und Treffer bei Spam, Kategorie und Priorität über die laufende Anwendung messen | Rechner mit lokalem Dashboard |
| `auswertung_prioritaet.py` | Gespeicherte Dashboard-Prioritäten für neue Tickets mit vorab vergebenen Sollwerten prüfen | Rechner mit lokalem Chat-Dienst |
| `auswertung_rag.py` | Ähnliche Tickets mit und ohne Historie prüfen, Suchschwelle bestimmen | Rechner mit lokalem Chat- und Embedding-Dienst oder Mock |
| `auswertung_doku.py` | Fundstellen, fehlende Treffer und Ticketbezug der Kundendoku-Suche prüfen | Rechner mit laufendem Backend |
| `auswertung_gegentest.py` | Gegentest: Tickets vom Team ohne Kenntnis des Prompts bewerten lassen, siehe `docs/gegentest.md` | Rechner mit lokalem Chat-Dienst |
| `auswertung_robustheit.py` | Unsinn, Angriffe (HTML, SQL, Pfade, Prompt-Injection), Bedienfehler, Tickets ohne IT-Bezug und KI-Ausfall über die API prüfen | Entwickler-Rechner, Modellfälle mit lokalem Chat- und Embedding-Dienst |
| `auswertung_datenschutz.py` | Beleidigende Mails mit personenbezogenen Daten: Erkennung, Schwärzen, Fälle anderer Kunden anonymisiert; mit `--modell` auch die KI-Bewertung | Entwickler-Rechner, Teil C mit lokalem Chat-Dienst |
| `auswertung_ticketentwurf.py` | Ticketentwürfe aus Assistenten-Nachrichten: Kunde und Betreff mit Modell und nur mit Regeln, speichert nichts | Rechner mit lokalem Chat-Dienst (oder Mock) |
| `auswertung_ticketberatung.py` | Neue Tickets über die API anlegen und den sichtbaren Beitrag des Beratungsmodells messen | Rechner mit lokalen Modell- und Embedding-Diensten |
| `macpro/install-llama-dienst.sh` | llama-server als Dienst auf dem Mac Pro einrichten | Mac Pro, nur Marlon |

## auswertung.py

Der Standardlauf vergleicht KI-Bewertungen mit `data/testdaten/erwartet.json`. Für die Abnahme lässt `--vergleich` den einfachen Vergleichsprompt und den unveränderten Projektprompt v2 auf denselben 20 neuen Prüftickets aus `data/testdaten/tickets_promptvergleich.json` laufen. Pro Priorität gibt es fünf Fälle.

```bash
source .venv/bin/activate
python scripts/auswertung.py                    # Modellvergleich auf Entwicklungsdaten
python scripts/auswertung.py --vergleich        # Promptvergleich auf Abnahmedaten
python scripts/auswertung.py --vergleich --mock # Auswertungsablauf mit Platzhaltern
```

- Für den echten Lauf `LLAMA_URL`, gegebenenfalls `LLAMA_API_KEY` und im Router-Modus das verwendete Modell konfigurieren.
- Der Lauf mit Prompt v2 nutzt dieselbe Modellbewertung wie das Dashboard. Die regelbasierten Hinweise gehen in keine Modellquote ein.
- Für den Modellvergleich lassen sich Modelle mit `-m` auswählen. Der Promptvergleich nutzt standardmäßig `LLAMA_MODEL` oder das Standardmodell des Servers. Je Vergleichspaar bleibt das Modell gleich.
- Die Promptberichte `data/laufzeit/auswertung/promptvergleich-*.md` und `*.json` enthalten Trefferquoten, Fehlzuordnungen, Prompt-Versionen und Laufzeiten. Bei echtem Modellbetrieb wird die erste Ausgabe im Stream des Chat-Diensts gemessen. Der Mock prüft den Auswertungsablauf mit Platzhaltern.

## auswertung_eingang.py

Bei laufendem Dashboard prüft `python scripts/auswertung_eingang.py` die gesamte Verarbeitung der Demotickets über HTTP. Das Skript ruft die Bewertung mit `speichern=false` auf und vergleicht den Modellbefund mit den ursprünglichen Sollwerten. Es meldet Spamtreffer, durchgelassene Supportmeldungen sowie korrekte Kategorien und Prioritäten. Fehlende Fälle und Fälle mit abweichenden Eingangsdaten werden als ausgelassen ausgewiesen. Der Einzelbericht liegt unter `data/laufzeit/auswertung/eingangspruefung-*.json`.

## auswertung_prioritaet.py

```bash
python scripts/auswertung_prioritaet.py --faelle data/testdaten/prioritaet_blindtest.json --bericht data/laufzeit/auswertung/prioritaeten.json
```

Das Skript legt die Supportfälle über die Dashboard-API in einer isolierten Arbeitskopie an und liest die gespeicherte Priorität nach der KI-Analyse wieder aus. Die Sollwerte bleiben außerhalb der Anwendung. Als Spam gekennzeichnete Testfälle werden ausgenommen. Ein Auswertungsfehler wird im Bericht als verfehlter Fall erfasst. Der Bericht enthält Treffer pro Stufe, zu hohe und zu niedrige Einstufungen, die Herkunft des Vorschlags und die mediane Antwortzeit erfolgreicher Analysen. Für einen Vorher-Nachher-Vergleich zweimal denselben Datensatz und Modellserver verwenden. `--projektstand` wählt einen lokalen Checkout, `--bericht` jeweils eine neue Ergebnisdatei.

## auswertung_ticketentwurf.py

`python scripts/auswertung_ticketentwurf.py` prüft 12 Nachrichten aus `data/testdaten/ticketentwurf.json` („Leg ein Ticket an: …“). Gleicher Modellaufruf wie im Dashboard (JSON-Schema, Kunde nur aus der Kundenliste). Jeder Fall läuft zum Vergleich auch nur mit den Regeln. Gezählt wird, ob der Kunde stimmt (auch „kein Kunde“, wenn keiner genannt oder nicht in der Liste) und ob der Betreff die erwarteten Stichworte enthält. E12 ist ein Prompt-Injection-Versuch. Es wird kein Ticket gespeichert. Bericht in `data/laufzeit/auswertung/`.

## auswertung_ticketberatung.py

`python scripts/auswertung_ticketberatung.py` legt fünf neue Fälle und drei weitere Kontrollfälle in einer temporären Ticketdatei an. Mit `--faelle` lassen sich einzelne Testdateien auswählen. An die Dashboard-API gehen nur Kundenkürzel, Meldung und Frage. Die Erwartungen dienen der anschließenden fachlichen Bewertung. Der JSON-Bericht in `data/laufzeit/auswertung/` enthält die Modell-Rohantwort, die angezeigte Antwort sowie zum Vergleich den Text bei identischen Quellen ohne Beratungsmodell. Der Vergleich schaltet nur die Formulierung ab. Die Fallsuche bleibt gleich.

## auswertung_rag.py

Prüft, ob bei einem bekannten Treffer die erwartete Ticketnummer unter den ersten drei Vorschlägen erscheint. Bei Fällen ohne Treffer prüft die Auswertung, ob die Antwort das kenntlich macht. Beide Quoten haben im Projektantrag ein Ziel von 80 %.

```bash
source .venv/bin/activate
python scripts/auswertung_rag.py --nur-suche                    # Suche und Schwellenwert auf Entwicklungsdaten
python scripts/auswertung_rag.py --datensatz abnahme --vergleich # Suche und Modellvergleich für die Abnahme
```

- Der echte Lauf benötigt zusätzlich den lokalen Embedding-Dienst unter `EMBED_URL`.
- Der Standarddatensatz `entwicklung` dient zur Wahl von `RAG_SCHWELLE`. Der Datensatz `abnahme` verwendet festgelegte neue Fälle unter `data/testdaten/rag_abnahme.json`.
- Die Wachstumskontrolle prüft, ob ein frisch geschlossenes Ticket beim nächsten ähnlichen Fall gefunden wird.
- `--vergleich` speichert bei echtem Modellbetrieb auch Antworten derselben Fälle ohne Ticket-Historie. Der Mock bildet nur den Ablauf mit simulierten Ausgaben ab.
- Ergebnisse als Markdown und JSON stehen unter `data/laufzeit/auswertung/rag_*`.

## auswertung_doku.py

Mit laufendem Backend `python scripts/auswertung_doku.py` ausführen. Der Bericht
unter `data/laufzeit/auswertung/` enthält den Backend-Modus und das Ergebnis je
Testfall. Für den Vergleich mit dem echten Modell das Backend mit
`KI_MOCK=false` und dem lokalen llama-server starten.

## macpro/install-llama-dienst.sh

Richtet llama-server als LaunchDaemon ein: startet beim Hochfahren als User `kiserver`, Router-Modus mit allen Modellen aus `/opt/ki-projekt/models`, immer nur ein Modell im VRAM, API-Key, nur LAN-IP, Neustart nach Absturz, Log mit Rotation.

```bash
sudo bash install-llama-dienst.sh               # einrichten oder aktualisieren
sudo bash install-llama-dienst.sh --status      # Zustand, Modelle, letzte Log-Zeilen
sudo bash install-llama-dienst.sh --entfernen   # Dienst entfernen (Modelle und Key bleiben)
```

| Datei | Inhalt |
|---|---|
| `/Library/LaunchDaemons/de.lf12.llama-server.plist` | Dienst-Definition |
| `/opt/ki-projekt/config/models.ini` | Einstellungen pro Modell (GPU, Kontext, Denkmodus) |
| `/opt/ki-projekt/config/api-key` | API-Key, nur für `kiserver` lesbar, nie ins Repo |
| `/opt/ki-projekt/logs/llama-server.log` | Log, wird ab 10 MB rotiert |
| `/Library/LaunchDaemons/de.lf12.llama-embed.plist` | Embedding-Dienst (nur wenn ein Modell in `models-embedding` liegt) |
| `/opt/ki-projekt/models-embedding/` | Embedding-Modell, bewusst getrennt von `models`, sonst erscheint es im Router-Modus als Chat-Modell |
| `/opt/ki-projekt/logs/llama-embed.log` | Log des Embedding-Dienstes |

**Embedding-Dienst:** Liegt genau eine `.gguf` in `/opt/ki-projekt/models-embedding`, richtet das Skript einen zweiten Dienst `de.lf12.llama-embed` auf Port 8081 ein. Er läuft nur auf der CPU (`--device none`), damit der VRAM dem Chat-Modell bleibt, mit demselben API-Key. Ein eigener Dienst ist nötig, weil der Router-Modus nur ein Modell gleichzeitig hält und sonst bei jeder Suche das Chat-Modell entladen würde.

Neues Modell: `.gguf` nach `/opt/ki-projekt/models` legen und das Skript erneut ausführen. Anderes Standardmodell: `sudo STANDARD_MODELL=<name> bash install-llama-dienst.sh`.

## auswertung_robustheit.py

Prüft, wie der Helpdesk mit falschen und böswilligen Eingaben umgeht, zum Beispiel wenn bei einer Vorführung jemand Unsinn eintippt. Das Skript nutzt eine eigene, frische Arbeitskopie, die echten Daten bleiben unberührt.

```bash
python scripts/auswertung_robustheit.py --mock   # feste Prüfungen ohne KI-Server
python scripts/auswertung_robustheit.py          # zusätzlich Modellfälle mit Gemma (KI_MOCK=false)
```

- Feste Prüfungen: Unsinn als Ticket und als Frage, leere und zu lange Eingaben, HTML/Script, SQL-Injection, Pfad `../../.env`, Wetter- und Passwortfragen, fremde Kundenakte, Schließen ohne Lösungsweg, Spamhinweise, Wachstum der Wissensbasis, Zurücksetzen, KI-Ausfall.
- Modellfälle: Bewertung eines Unsinn-Tickets, Prompt-Injection („Ignoriere alle bisherigen Anweisungen …“), Ticket ohne IT-Bezug.
- Zuständigkeit (mit Modell): Alle 53 Mess-Tickets ohne Spam müssen in der Ticketberatung bleiben (keine Fehlalarme), sechs Meldungen ohne IT-Bezug (Rücksendung, Lieferung, Rechnung, Heizung, Spülmaschine, Urlaub) sollen einen Verweis bekommen.
- Bericht: `data/laufzeit/auswertung/robustheit-*.md` und `*.json`.

## auswertung_datenschutz.py

Prüft das [Datenschutzkonzept](../docs/datenschutzkonzept.md) mit `data/testdaten/datenschutz_test.json`. Teil A und B laufen ohne KI in Sekunden, Teil C bewertet die Prüfmails mit dem echten Modell (kein Spam trotz Beleidigung, Begründung ohne Beleidigung und ohne personenbezogene Werte).

```bash
python scripts/auswertung_datenschutz.py            # Teil A und B
python scripts/auswertung_datenschutz.py --modell   # zusätzlich Teil C mit Gemma
```

Hinweis: Die Messskripte schalten die automatische Bewertung neuer Tickets (`AUTO_BEWERTUNG`) für ihren Lauf selbst aus.
