"""Gegentest gegen Überanpassung: misst die Ticketbewertung an Tickets, die das Team
ohne Kenntnis des Analyse-Prompts geschrieben hat.

Nutzt denselben Modellaufruf wie Dashboard und auswertung.py (app.analysiere_llama).
Aufruf aus dem Repo-Hauptordner:
    python scripts/auswertung_gegentest.py --pruefen     nur die Datei prüfen, keine KI
    python scripts/auswertung_gegentest.py               Messung mit dem Modell aus der .env
    python scripts/auswertung_gegentest.py -m gemma-4-26B-A4B-it-Q4_0
"""

import argparse
import hashlib
import json
import sys
import time
from collections import Counter
from datetime import datetime
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO))

from fastapi import HTTPException  # noqa: E402

import backend.app as app  # noqa: E402  (liest .env, prüft "nur lokale KI-Adresse")

FELDER = ("prioritaet", "spam", "kategorie")
STANDARD_DATEI = REPO / "data" / "testdaten" / "gegentest.json"
BERICHTE = REPO / "data" / "laufzeit" / "auswertung"


def lade_faelle(pfad: Path) -> list[dict]:
    """Liest die Tickets des Teams und meldet alle Formatfehler auf einmal."""
    faelle = json.loads(pfad.read_text(encoding="utf-8"))
    kunden = {k["kunde"] for k in app.lade_kunden()}
    fehler, ids = [], Counter(f.get("id") for f in faelle)
    for nr, f in enumerate(faelle, 1):
        wo = f"Eintrag {nr} (id {f.get('id')})"
        for feld in ("id", "kunde", "titel", "beschreibung", "verfasser", "erwartet"):
            if not f.get(feld) and f.get(feld) is not False:
                fehler.append(f"{wo}: Feld '{feld}' fehlt oder ist leer")
        if ids[f.get("id")] > 1:
            fehler.append(f"{wo}: id doppelt")
        if f.get("kunde") and f["kunde"] not in kunden:
            fehler.append(f"{wo}: Kunde '{f['kunde']}' unbekannt (erlaubt: {', '.join(sorted(kunden))})")
        soll = f.get("erwartet") or {}
        if soll.get("prioritaet") not in app.PRIORITAETEN:
            fehler.append(f"{wo}: erwartet.prioritaet muss eins von {app.PRIORITAETEN} sein")
        if type(soll.get("spam")) is not bool:
            fehler.append(f"{wo}: erwartet.spam muss true oder false sein")
        if soll.get("kategorie") not in app.KATEGORIEN:
            fehler.append(f"{wo}: erwartet.kategorie muss eins von {app.KATEGORIEN} sein")
        if soll.get("spam") is True and (soll.get("prioritaet"), soll.get("kategorie")) != ("niedrig", "Spam"):
            fehler.append(f"{wo}: Spam hat immer Priorität niedrig und Kategorie Spam")
    if fehler:
        sys.exit(f"Fehler in {pfad.name}:\n  " + "\n  ".join(fehler))
    return faelle


def bewerte(fall: dict) -> dict:
    start = time.perf_counter()
    try:
        ist, tokens = app.analysiere_llama(fall)
        fehler = None
    except HTTPException as e:
        ist, tokens, fehler = None, None, str(e.detail)
    soll = fall["erwartet"]
    return {"id": fall["id"], "verfasser": fall["verfasser"], "kunde": fall["kunde"], "titel": fall["titel"],
            "erwartet": {f: soll[f] for f in FELDER}, "ki": ist,
            "treffer": {f: ist is not None and ist[f] == soll[f] for f in FELDER},
            "dauer_s": round(time.perf_counter() - start, 3), "tokens": tokens, "fehler": fehler}


def bericht_md(kopf: dict, ergebnisse: list[dict]) -> str:
    n = len(ergebnisse)
    zeilen = [f"# Gegentest {kopf['datum']}", "",
              f"- Modell: {kopf['modell']}", f"- Prompt-Hash: {kopf['prompt_hash']}",
              f"- Tickets: {n} von {', '.join(sorted({e['verfasser'] for e in ergebnisse}))}", "",
              "| Merkmal | Treffer | Quote |", "|---|---|---|"]
    for f in FELDER:
        t = sum(e["treffer"][f] for e in ergebnisse)
        zeilen.append(f"| {f} | {t}/{n} | {t / n:.1%} |")
    gesamt = sum(sum(e["treffer"].values()) for e in ergebnisse)
    komplett = sum(all(e["treffer"].values()) for e in ergebnisse)
    zeilen += [f"| **Gesamt** | **{gesamt}/{3 * n}** | **{gesamt / (3 * n):.1%}** |",
               f"| Komplett richtig | {komplett}/{n} | {komplett / n:.1%} |", "",
               "## Abweichungen", "", "| Ticket | Verfasser | Erwartet | KI | Begründung der KI |", "|---|---|---|---|---|"]
    for e in ergebnisse:
        if all(e["treffer"].values()):
            continue
        ki = e["ki"] or {}
        soll = ", ".join(str(e["erwartet"][f]) for f in FELDER)
        ist = ", ".join(str(ki.get(f)) for f in FELDER) if ki else f"Fehler: {e['fehler']}"
        zeilen.append(f"| #{e['id']} {e['titel']} | {e['verfasser']} | {soll} | {ist} | {ki.get('begruendung', '')} |")
    return "\n".join(zeilen) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--datei", type=Path, default=STANDARD_DATEI, help="Tickets des Teams")
    parser.add_argument("-m", "--modell", help="Modell im Router-Modus (Standard: LLAMA_MODEL aus der .env)")
    parser.add_argument("--pruefen", action="store_true", help="Nur das Dateiformat prüfen, keine KI")
    args = parser.parse_args()

    faelle = lade_faelle(args.datei.resolve())
    print(f"{len(faelle)} Tickets eingelesen, Format in Ordnung.")
    if args.pruefen:
        return
    if app.KI_MOCK:
        parser.error("Für die Messung KI_MOCK=false setzen und den llama-server erreichbar machen.")
    if args.modell:
        app.LLAMA_MODEL = args.modell

    jetzt = datetime.now()
    kopf = {"datum": jetzt.strftime("%Y-%m-%d %H:%M"), "modell": app.LLAMA_MODEL or "(Server-Standard)",
            "prompt_hash": hashlib.sha256(app.SYSTEMPROMPT_ANALYSE.encode()).hexdigest()[:12],
            "datei": str(args.datei)}
    ergebnisse = []
    for i, fall in enumerate(faelle, 1):
        e = bewerte(fall)
        ergebnisse.append(e)
        zeichen = "ok" if all(e["treffer"].values()) else "ABWEICHUNG"
        print(f"  [{i:2}/{len(faelle)}] #{e['id']} {zeichen} ({e['dauer_s']} s)")

    BERICHTE.mkdir(parents=True, exist_ok=True)
    ziel = BERICHTE / f"gegentest_{jetzt:%Y-%m-%d_%H%M%S}"
    ziel.with_suffix(".json").write_text(json.dumps({**kopf, "ergebnisse": ergebnisse}, ensure_ascii=False, indent=2),
                                         encoding="utf-8")
    md = bericht_md(kopf, ergebnisse)
    ziel.with_suffix(".md").write_text(md, encoding="utf-8")
    print("\n" + md)
    print(f"Bericht: {ziel.relative_to(REPO)}.md und .json")


if __name__ == "__main__":
    main()
