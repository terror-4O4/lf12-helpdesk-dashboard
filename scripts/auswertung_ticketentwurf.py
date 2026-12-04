"""Misst, wie gut der KI-Assistent aus einer Nachricht einen Ticketentwurf füllt.

Gleicher Modellaufruf wie im Dashboard (frage_llama mit JSON-Schema). Zum Vergleich
läuft jeder Fall auch nur mit den Regeln (ohne Modell). Gespeichert wird kein Ticket.

Geprüft je Fall:
- Kunde richtig (oder richtig „kein Kunde“, wenn keiner genannt bzw. nicht in der Liste)
- Betreff enthält die erwarteten Stichworte, höchstens 90 Zeichen, nichts Verbotenes
- Ohne Problem in der Nachricht bleibt der Betreff leer

Aufruf (Projektordner, .venv aktiv, .env wie für das Backend):
    python scripts/auswertung_ticketentwurf.py
"""

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO))
BERICHTE = REPO / "data" / "laufzeit" / "auswertung"


def bewerte(fall: dict, e: dict) -> dict:
    titel = e["titel"].casefold()
    kunde_ok = e["kunde"] == fall["kunde"]
    if fall.get("ohne_problem"):
        betreff_ok = not e["titel"]
    else:
        betreff_ok = (bool(e["titel"]) and len(e["titel"]) <= 92
                      and all(w in titel for w in fall.get("betreff_enthaelt", []))
                      and not any(w in titel for w in fall.get("betreff_nicht", [])))
    return {"kunde_ok": kunde_ok, "betreff_ok": betreff_ok}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--faelle", type=Path, default=REPO / "data" / "testdaten" / "ticketentwurf.json")
    args = parser.parse_args()

    load_dotenv(REPO / ".env")
    from backend import app, ticketentwurf  # erst nach load_dotenv, liest die Einstellungen

    faelle = json.loads(args.faelle.read_text(encoding="utf-8"))
    kunden = app.lade_kunden()
    modell = None if app.KI_MOCK else app.frage_llama
    modus = "mock" if modell is None else f"llama {app.LLAMA_MODEL or ''}".strip()
    print(f"Ticketentwurf: {len(faelle)} Fälle, Modus {modus}\n")

    ergebnisse, summe = [], {"modell": [0, 0], "regeln": [0, 0]}
    for fall in faelle:
        mit, tokens, entwurf_modus = ticketentwurf.entwurf(fall["nachricht"], kunden, modell)
        ohne = ticketentwurf.entwurf(fall["nachricht"], kunden)[0]
        b_mit, b_ohne = bewerte(fall, mit), bewerte(fall, ohne)
        for art, b in (("modell", b_mit), ("regeln", b_ohne)):
            summe[art][0] += b["kunde_ok"]
            summe[art][1] += b["betreff_ok"]
        zeichen = lambda ok: "✓" if ok else "✗"
        print(f"{fall['id']}  Kunde {zeichen(b_mit['kunde_ok'])} {str(mit['kunde']):12} "
              f"Betreff {zeichen(b_mit['betreff_ok'])} {mit['titel'][:60]}")
        ergebnisse.append({"id": fall["id"], "nachricht": fall["nachricht"], "erwartet_kunde": fall["kunde"],
                           "entwurf": mit, "bewertung": b_mit, "tokens": tokens, "entwurf_modus": entwurf_modus,
                           "nur_regeln": ohne, "bewertung_nur_regeln": b_ohne})

    n = len(faelle)
    print(f"\nMit {'Modell' if modell else 'Regeln (Mock)'}: Kunde {summe['modell'][0]}/{n}, Betreff {summe['modell'][1]}/{n}")
    print(f"Nur Regeln:        Kunde {summe['regeln'][0]}/{n}, Betreff {summe['regeln'][1]}/{n}")

    BERICHTE.mkdir(parents=True, exist_ok=True)
    datei = BERICHTE / f"ticketentwurf-{'mock' if modell is None else 'llama'}-{datetime.now():%Y-%m-%d_%H-%M-%S}.json"
    datei.write_text(json.dumps({"modus": modus, "faelle": ergebnisse,
                                 "summe": {"kunde": summe["modell"][0], "betreff": summe["modell"][1], "von": n,
                                           "nur_regeln": {"kunde": summe["regeln"][0], "betreff": summe["regeln"][1]}}},
                                ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nBericht: {datei.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
