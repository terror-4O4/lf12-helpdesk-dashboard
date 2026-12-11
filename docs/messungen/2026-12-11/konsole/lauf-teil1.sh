#!/bin/zsh
# Messlauf 11.12.2026, nacheinander, Ausgabe je Skript in eine Logdatei
cd <Projektordner>
export KI_MOCK=false AUTO_BEWERTUNG=false TAILSCALE_ERLAUBT=1 RAG_SCHWELLE=0.75 PYTHONUNBUFFERED=1
PY=../../../.venv/bin/python
L=<Ordner für die Konsolenausgaben>
echo "Commit $(git rev-parse --short HEAD)  Start $(date '+%F %T')" > $L/uebersicht.txt
lauf() { name=$1; shift; echo "== $name  $(date '+%T')" >> $L/uebersicht.txt; "$@" > $L/$name.log 2>&1; echo "   Ende $(date '+%T') Exit $?" >> $L/uebersicht.txt; }
lauf 1-datenschutz        $PY scripts/auswertung_datenschutz.py --modell
lauf 2-rag-abnahme        $PY scripts/auswertung_rag.py --datensatz abnahme --vergleich
lauf 3-rag-nur-suche      $PY scripts/auswertung_rag.py --nur-suche
lauf 4-ticketberatung     $PY scripts/auswertung_ticketberatung.py
lauf 5-promptvergleich    $PY scripts/auswertung.py --vergleich
lauf 6-doku               $PY scripts/auswertung_doku.py --port 8010
lauf 7-robustheit         $PY scripts/auswertung_robustheit.py
echo "Fertig $(date '+%F %T')" >> $L/uebersicht.txt
