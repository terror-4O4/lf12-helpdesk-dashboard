#!/bin/zsh
cd <Projektordner>
export KI_MOCK=false AUTO_BEWERTUNG=false TAILSCALE_ERLAUBT=1 RAG_SCHWELLE=0.75 PYTHONUNBUFFERED=1
PY=../../../.venv/bin/python
L=<Ordner für die Konsolenausgaben>
echo "Teil 2, Commit $(git rev-parse --short HEAD)  Start $(date '+%F %T')" >> $L/uebersicht.txt
lauf() { name=$1; shift; echo "== $name  $(date '+%T')" >> $L/uebersicht.txt; "$@" > $L/$name.log 2>&1; echo "   Ende $(date '+%T') Exit $?" >> $L/uebersicht.txt; }
lauf 8-referenztickets  $PY scripts/auswertung.py
lauf 9-eingang          $PY scripts/auswertung_eingang.py --port 8010
lauf 10-blindtest       $PY scripts/auswertung_prioritaet.py --faelle data/testdaten/prioritaet_blindtest.json --bericht data/laufzeit/auswertung/prioritaeten-2026-12-11.json
lauf 11-ticketentwurf   $PY scripts/auswertung_ticketentwurf.py
echo "Fertig Teil 2 $(date '+%F %T')" >> $L/uebersicht.txt
