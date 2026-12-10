"""Kurzfassung langer Kundennachrichten (F): 2 bis 4 Stichpunkte, einmal erzeugt und im Ticket gespeichert.

Die Anwendung entscheidet, ab wann eine Nachricht lang ist (KURZFASSUNG_AB, Standard 800 Zeichen),
schwärzt sie vor dem Senden und prüft das Ergebnis:
- jede Zahl und jeder Code in der Kurzfassung steht auch in der Nachricht (nichts erfunden),
- keine Platzhalter, keine personenbezogenen Angaben (die Kurzfassung bleibt dauerhaft im Ticket).
Besteht die Kurzfassung die Prüfung nicht, wird nichts gespeichert und das Dashboard zeigt nur die Länge.
Gespeichert wird zusätzlich ein Prüfwert der Nachricht: ändert sie sich, entsteht die Kurzfassung neu.
"""

import hashlib
import json
from collections.abc import Callable
from datetime import datetime

from backend import datenschutz
from backend.loesungsweg import genaue_angaben

SYSTEMPROMPT = """Du fasst eine lange Kundennachricht an einen IT-Support für den Support-Mitarbeiter zusammen.
Schreibe 2 bis 4 kurze Stichpunkte auf Deutsch, jeder höchstens 20 Wörter, in dieser Reihenfolge, soweit genannt:
1. Das Anliegen: was genau nicht funktioniert, seit wann und wo.
2. Was der Kunde schon versucht hat.
3. Die Auswirkung oder Dringlichkeit (Frist, Stillstand, Umgehungslösung).
4. Genaue Angaben wie Fehlermeldungen, Codes oder Versionen, falls nicht schon oben genannt.
Regeln:
- Nur was in der Nachricht steht. Nichts vermuten, keine Ursache, keine Lösung, keine Bewertung.
- Zahlen, Codes, Daten und Fehlermeldungen genau so schreiben wie in der Nachricht, nicht umrechnen und nicht als Ziffern schreiben, wenn sie als Wort dastehen.
- Zeitangaben wie gestern, vorgestern, seit Montag oder am Dienstag wörtlich übernehmen, nicht umrechnen und nicht zusammenziehen.
- Vermutungen des Kunden nur als Vermutung wiedergeben (etwa: Kunde vermutet Zusammenhang mit Update), nicht als Tatsache.
- Platzhalter in eckigen Klammern wie [Telefonnummer] oder [Name] nicht übernehmen, auch keine Kontaktdaten.
- Keine Anrede, kein Gruß, keine Gedankenstriche.
Antworte nur mit JSON nach dem Schema."""

FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "kurzfassung",
        "strict": True,
        "schema": {
            "type": "object",
            "properties": {"stichpunkte": {"type": "array", "items": {"type": "string"}, "minItems": 2, "maxItems": 4}},
            "required": ["stichpunkte"],
            "additionalProperties": False,
        },
    },
}

MOCK = [
    "Demo: Hier stünde das Anliegen in einem Satz.",
    "Demo: Hier stünde, was der Kunde schon versucht hat.",
    "Demo: Hier stünde die Auswirkung, etwa eine Frist.",
]


def pruefwert(beschreibung: str | None) -> str:
    """Kurzer Prüfwert der Nachricht, damit eine geänderte Nachricht eine neue Kurzfassung bekommt."""
    return hashlib.sha256((beschreibung or "").encode("utf-8")).hexdigest()[:16]


def ist_lang(beschreibung: str | None, ab: int) -> bool:
    return len(beschreibung or "") >= ab


def gueltig(gespeichert: dict | None, beschreibung: str | None) -> bool:
    return bool(gespeichert) and gespeichert.get("pruefwert") == pruefwert(beschreibung)


def stichpunkte_brauchbar(stichpunkte: list[str], original: str) -> bool:
    """Nichts erfunden, nichts Personenbezogenes, keine Platzhalter, nicht zu lang."""
    if not 2 <= len(stichpunkte) <= 4:
        return False
    text = "\n".join(stichpunkte)
    if "[" in text or "–" in text or "—" in text or len(text) > 0.8 * len(original):
        return False
    quelle = original.lower()
    if not all(a in quelle for a in genaue_angaben(text) if any(z.isdigit() for z in a)):
        return False
    return not datenschutz.finde(text)


def _bereinigt(stichpunkt: str) -> str:
    s = stichpunkt.strip().lstrip("-*•0123456789. ").strip()
    return s[:1].upper() + s[1:] if s else s


def erzeugen(t: dict, modell: Callable | None, namen: tuple[str, ...] = (), jetzt: datetime | None = None) -> tuple[dict | None, int | None]:
    """Kurzfassung als Eintrag fürs Ticket, oder None, wenn sie die Prüfung nicht besteht."""
    beschreibung = t.get("beschreibung") or ""
    eintrag = {"pruefwert": pruefwert(beschreibung), "erzeugt_am": (jetzt or datetime.now()).isoformat(timespec="seconds")}
    if modell is None:
        return {**eintrag, "stichpunkte": MOCK, "modus": "mock"}, None
    antwort, tokens = modell([
        {"role": "system", "content": SYSTEMPROMPT},
        {"role": "user", "content": json.dumps({"titel": datenschutz.schwaerzen(t.get("titel") or "", namen),
                                                "nachricht": datenschutz.schwaerzen(beschreibung, namen)},
                                               ensure_ascii=False)},
    ], antwortformat=FORMAT, temperatur=0, max_tokens=600)
    try:
        daten = json.loads(antwort)
        stichpunkte = [_bereinigt(str(s)) for s in daten["stichpunkte"] if str(s).strip()]
    except (json.JSONDecodeError, TypeError, KeyError):
        return None, tokens
    if not stichpunkte_brauchbar(stichpunkte, f"{t.get('titel') or ''}\n{beschreibung}"):
        return None, tokens
    return {**eintrag, "stichpunkte": stichpunkte, "modus": "llama"}, tokens
