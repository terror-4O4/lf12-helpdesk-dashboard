"""Daumen hoch oder runter zu KI-Vorschlägen (N). Ohne Text, ohne Mitarbeitername.

Gespeichert wird je angezeigtem Vorschlag genau ein Eintrag:
Funktion, Wert (+1 oder -1), Modus, Datum und bei Ticketfunktionen die Ticketnummer.
Die Kennung ist eine Zufallszahl des Browsers, damit eine Änderung den Eintrag ersetzt.
Wert 0 nimmt die Rückmeldung zurück. Das Zählen für die Seite KI-Qualität macht die Anwendung.

Speicher: eine eigene JSON-Datei im Laufzeitordner (nicht im Repo), getrennt von den Tickets.
"""

import json
import os
from datetime import date
from pathlib import Path
from threading import Lock

FUNKTIONEN = {
    "bewertung": "KI-Einschätzung",
    "faelle": "Ähnliche gelöste Fälle",
    "antwort": "Antwortentwurf",
    "loesungsweg": "Lösungsweg aus Stichpunkten",
    "lagebericht": "Lagebericht",
    "kurzfassung": "Kurzfassung langer Nachrichten",
}
MODI = ("llama", "mock", "vorlage", "regeln")

_sperre = Lock()


def lade(pfad: Path) -> list[dict]:
    try:
        daten = json.loads(pfad.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return []
    return daten if isinstance(daten, list) else []


def _schreiben(pfad: Path, eintraege: list[dict]) -> None:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    zwischen = pfad.with_suffix(".tmp")
    zwischen.write_text(json.dumps(eintraege, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(zwischen, pfad)


def speichern(pfad: Path, kennung: str, funktion: str, wert: int, modus: str | None = None,
              ticket_id: int | None = None, heute: date | None = None) -> None:
    """Legt an, ersetzt oder entfernt (Wert 0) den Eintrag zu dieser Kennung."""
    with _sperre:
        eintraege = [e for e in lade(pfad) if e.get("kennung") != kennung]
        if wert:
            eintraege.append({
                "kennung": kennung, "funktion": funktion, "wert": 1 if wert > 0 else -1,
                "modus": modus, "ticket_id": ticket_id, "datum": (heute or date.today()).isoformat(),
            })
        _schreiben(pfad, eintraege)


def auswertung(pfad: Path) -> list[dict]:
    """Je Funktion: hoch, runter, gesamt. Reihenfolge wie FUNKTIONEN."""
    zaehler = {f: {"hoch": 0, "runter": 0} for f in FUNKTIONEN}
    for e in lade(pfad):
        if e.get("funktion") in zaehler:
            zaehler[e["funktion"]]["hoch" if e.get("wert") == 1 else "runter"] += 1
    return [{"funktion": f, "name": FUNKTIONEN[f], **z, "gesamt": z["hoch"] + z["runter"]}
            for f, z in zaehler.items()]
