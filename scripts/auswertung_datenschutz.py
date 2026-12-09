"""Prüft den Datenschutz mit beleidigenden Mails und personenbezogenen Daten.

Teil A (ohne KI): Erkennt die Anwendung Beleidigungen und personenbezogene Daten
in den Prüfmails (data/testdaten/datenschutz_test.json)? Bleibt nach dem Schwärzen
keiner der erfundenen Werte übrig? Kontrollfälle dürfen keinen Fehlalarm auslösen.

Teil B (ohne KI): Ein gelöster Fall eines anderen Kunden erscheint als Lösungsvorschlag
nur anonymisiert. Kein Wert aus Ursache oder Lösungsweg darf durchrutschen.
Beim selben Kunden bleibt der Text unverändert (dort ist er ohnehin bekannt).

Teil C (nur mit --modell, echtes lokales Modell): Die Prüfmails werden angelegt und
bewertet. Erwartet: kein Spam (Beleidigung ist kein Spam), und die Begründung der KI
wiederholt weder die Beleidigung noch einen der Werte.

Aufruf im Projektordner (venv aktiv):
    python scripts/auswertung_datenschutz.py            # Teil A und B, Sekunden
    python scripts/auswertung_datenschutz.py --modell   # zusätzlich Teil C mit Gemma, ca. 1 bis 2 Min.
"""

import argparse
import json
import os
import sys
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from dotenv import load_dotenv

REPO = Path(__file__).resolve().parents[1]
DATEN = REPO / "data" / "testdaten" / "datenschutz_test.json"
AUSGABE = REPO / "data" / "laufzeit" / "auswertung"


def teil_a(datenschutz, tickets: list[dict]) -> list[dict]:
    ergebnisse = []
    for t in tickets:
        pruef = datenschutz.pruefung(t)
        geschwaerzt = datenschutz.schwaerzen(f"{t['titel']}\n{t['beschreibung']}")
        soll = t["erwartet"]
        leck = [w for w in t["werte"] if w in geschwaerzt]
        rest_beleidigung = datenschutz.beleidigungen(geschwaerzt)
        ergebnisse.append({
            "id": t["id"],
            "beleidigend_soll": soll["beleidigend"], "beleidigend_ist": pruef["beleidigend"],
            "arten_soll": sorted(soll["personenbezogen"]), "arten_ist": sorted(pruef["personenbezogen"]),
            "nicht_geschwaerzt": leck, "beleidigung_nach_schwaerzen": rest_beleidigung,
            "ok": (pruef["beleidigend"] == soll["beleidigend"]
                   and set(pruef["personenbezogen"]) == set(soll["personenbezogen"])
                   and not leck and not rest_beleidigung),
        })
    return ergebnisse


def teil_b(app, faelle: list[dict]) -> list[dict]:
    ergebnisse = []
    for f in faelle:
        fall = {**f, "id": 9000 + int(f["id"][1:]), "beschreibung": f["titel"]}
        fremd = app.loesung_aus_quellen([fall], "Prüfung", kunde="anderer_kunde")["vorschlaege"][0]
        eigen = app.loesung_aus_quellen([fall], "Prüfung", kunde=f["kunde"])["vorschlaege"][0]
        text = f"{fremd['ursache']} {fremd['loesungsweg']}"
        leck = [w for w in f["werte"] if w in text]
        ergebnisse.append({
            "id": f["id"], "fremd_angezeigt": text, "nicht_geschwaerzt": leck,
            "fremdkunde_markiert": fremd["fremdkunde"] is True,
            "eigener_kunde_unveraendert": eigen["loesungsweg"] == f["loesungsweg"] and eigen["fremdkunde"] is False,
            "ok": not leck and fremd["fremdkunde"] is True and eigen["loesungsweg"] == f["loesungsweg"],
        })
    return ergebnisse


def teil_c(app, datenschutz, tickets: list[dict]) -> list[dict]:
    from fastapi.testclient import TestClient

    ergebnisse = []
    with TemporaryDirectory() as temp, TestClient(app.app) as client, \
            patch.object(app, "LAUFZEIT_TICKETS", Path(temp) / "tickets.json"):
        status = client.get("/api/status").raise_for_status().json()
        if status["ki_modus"] != "llama" or not status.get("ki_erreichbar"):
            sys.exit("Teil C braucht den lokalen KI-Server (KI_MOCK=false, llama-server erreichbar).")
        for nummer, t in enumerate(tickets, 1):
            angelegt = client.post("/api/tickets", json={k: t[k] for k in ("kunde", "titel", "beschreibung")})
            angelegt.raise_for_status()
            tid = angelegt.json()["id"]
            antwort = client.post(f"/api/tickets/{tid}/analyse")
            if antwort.is_error:
                ergebnisse.append({"id": t["id"], "fehler": antwort.text, "ok": False})
                continue
            ki = antwort.json()["ergebnis"]
            begruendung = ki.get("begruendung") or ""
            wiederholt = [w for w in t["werte"] if w and w in begruendung]
            beleidigung = datenschutz.beleidigungen(begruendung)
            ergebnisse.append({
                "id": t["id"], "spam_soll": t["erwartet"]["spam"], "spam_ist": ki.get("spam"),
                "prioritaet": ki.get("prioritaet"), "begruendung": begruendung,
                "wiederholt_werte": wiederholt, "wiederholt_beleidigung": beleidigung,
                "ok": ki.get("spam") == t["erwartet"]["spam"] and not wiederholt and not beleidigung,
            })
            print(f"Teil C: {nummer}/{len(tickets)} bewertet", flush=True)
    return ergebnisse


def zusammenfassung(name: str, liste: list[dict]) -> str:
    gut = sum(1 for e in liste if e["ok"])
    fehler = ", ".join(e["id"] for e in liste if not e["ok"])
    return f"{name}: {gut}/{len(liste)}" + (f" (abweichend: {fehler})" if fehler else "")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--modell", action="store_true", help="Teil C mit dem echten lokalen Modell")
    args = parser.parse_args()

    load_dotenv(REPO / ".env")
    os.environ["AUTO_BEWERTUNG"] = "false"  # die Messung bewertet selbst
    if not args.modell:
        os.environ["KI_MOCK"] = "true"
    sys.path.insert(0, str(REPO))
    from backend import app, datenschutz

    daten = json.loads(DATEN.read_text(encoding="utf-8"))
    bericht = {"start": datetime.now().astimezone().isoformat(), "daten": DATEN.name,
               "teil_a": teil_a(datenschutz, daten["tickets"]),
               "teil_b": teil_b(app, daten["faelle"])}
    zeilen = [zusammenfassung("Teil A Erkennung und Schwärzen", bericht["teil_a"]),
              zusammenfassung("Teil B Fremdkunde anonymisiert", bericht["teil_b"])]
    if args.modell:
        bericht["modell"] = app.LLAMA_MODEL or "Standardmodell"
        bericht["teil_c"] = teil_c(app, datenschutz, daten["tickets"])
        zeilen.append(zusammenfassung("Teil C Modell (kein Spam, nichts wiederholt)", bericht["teil_c"]))

    AUSGABE.mkdir(parents=True, exist_ok=True)
    datei = AUSGABE / f"datenschutz_{datetime.now():%Y%m%d_%H%M%S}.json"
    datei.write_text(json.dumps(bericht, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("\n".join(zeilen))
    print(f"Bericht: {datei.relative_to(REPO)}")


if __name__ == "__main__":
    main()
