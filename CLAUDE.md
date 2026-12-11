# LF12 Helpdesk-Dashboard mit KI-Assistent

Gruppenprojekt Berufsschule (LF12). Abgabe der Dateien 11.12.2026, Präsentation bis 16.12.2026.
Ich (Marlon) bin Azubi Fachinformatiker Systemintegration. Erklär kurz, was du tust, und nenne Befehle, bevor du sie ausführst.

## Aufbau
- Backend: FastAPI in backend/app.py, Speicher über SQLite- oder JSON-Adapter, Ereignisbus in backend/ereignisse.py
- KI: llama.cpp mit Gemma 4 26B-A4B auf dem Mac Pro (erreichbar über Heimnetz oder Tailscale), RAG mit EmbeddingGemma (Schwelle 0.75, Kundenbonus 0.05)
- Frontend: Vanilla JS als ES-Module in frontend/js, kein Build-Schritt, Helfer h() in frontend/js/hilfen.js
- KI-Ausbau (C Lagebericht, A Antwortentwurf mit E fehlenden Angaben, B Lösungsweg, O Fremdsprache, N Daumen, F Kurzfassung): Doku in docs/ki-ausbau.md, je Funktion ein Schalter KI_* in der .env, Prompts in eigenen Dateien im backend
- Datenschutz ohne KI: backend/datenschutz.py (Regex), Konzept in docs/datenschutzkonzept.md

## Harte Regeln
- Alles lokal. Keine Cloud, keine CDNs, keine externen Schriften oder Skripte. CSP bleibt bei 'self'. Schrift Instrument Sans liegt lokal.
- Messprompts und Backend-Messlogik (scripts/auswertung_*.py und die Prompts dazu) nicht ändern.
- Bei Messungen AUTO_BEWERTUNG=false. KI_MOCK=true für Tests ohne Modell.
- Die .env enthält einen API-Key: nie ausgeben, nie committen, nie in Doku oder Notizen übernehmen.
- Keine Kundennamen in Doku. Keine Gedankenstriche in Texten, die du für mich schreibst.
- Datenschutz: gespeichert wird nur die Art eines Fundes, nie der Wert. Fälle anderer Kunden nur anonymisiert (Flag fremdkunde).

## Arbeitsweise
- Nichts überschreiben. Neues immer auf einem Branch experiment/<thema>. Was nicht klappt, verwerfen wir, der funktionierende Stand bleibt.
- Vor größeren Umbauten erst einen kurzen Plan zeigen und auf mein OK warten.
- Nach jeder Änderung testen: python -m pytest und node tests/test_dashboard.mjs (Stand 11.12.: 217 und 27/27 grün).

## Design
- 6 Themes in frontend/css/themes.css: Kohle, Galaxie, Aqua, jeweils hell und dunkel. Theme-Wahl in frontend/js/theme.js, frühes Setzen in frontend/js/theme-start.js. Standard ohne eigene Wahl: Aqua hell (seit 11.12.).
- Farbregel: Grundfarbe für Flächen und Leiste, zweite Farbe als Akzent, dritte Farbe gehört nur der KI (Zeichen ✦). In Kohle ist Priorität „hoch“ bernsteinfarben, damit sie nicht wie KI aussieht.
- Farben nur über die Tokens, keine festen Hexwerte in style.css. Kontrast WCAG AA (4,5:1), geprüft durch tests/test_themes.py.
- Übersicht: eine Leitzahl statt KPI-Reihe, dünner Segmentbalken, Handlungsbedarf links, schnell lösbar und meine Tickets rechts. KI-Messwerte auf der Seite KI-Qualität.

## Offen
- Mit Gemma messen: Datenschutz Teil C (scripts/auswertung_datenschutz.py --modell), RAG und Ticketberatung wiederholen.
- Entwicklungsstopp seit 11.12.: nur noch Tests, Feinschliff und kritische Fehler.
- Neue Ticketansicht „Reiter“: Umschalter und Mockup sind in main (60b526a), Fertigbau nach Plan in der Übergabenotiz ticketansicht-uebergabe.md, nur mit meinem Go.
- Ausblick, nicht umsetzen ohne mein Go: Q Demo-Modus, Login mit MFA, Störungserkennung, Sprachnachricht, Foto der Fehlermeldung, einfachere Installation.
