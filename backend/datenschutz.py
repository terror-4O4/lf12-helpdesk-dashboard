"""Datenschutz im Ticketbetrieb: personenbezogene Daten und Beleidigungen erkennen.

Grundsatz (Art. 5 DSGVO, Datenminimierung): Was ein Mitarbeiter für die Lösung
nicht braucht, wird nicht weitergegeben. Die Anwendung nutzt das an zwei Stellen:

1. Hinweis im Ticket: Die Nachricht enthält z. B. Telefonnummer, IBAN oder eine
   Beleidigung. Der Support sieht das sofort und übernimmt nichts davon in
   Lösungsweg oder Kundendoku.
2. Kundenübergreifende Lösungsvorschläge: Ein gelöster Fall eines anderen
   Kunden wird nur mit Ursache und Lösungsweg gezeigt, ohne Kundenname, ohne
   Nachrichtentext, und personenbezogene Angaben sind geschwärzt.

Die Erkennung arbeitet mit festen Mustern und läuft ohne KI. Sie ist damit
nachvollziehbar und messbar (scripts/auswertung_datenschutz.py), erkennt aber
nicht jeden Namen. Darum zeigt die Anwendung bei fremden Kunden nie den
Nachrichtentext, sondern nur die ohnehin knappen Felder Ursache und Lösungsweg.
"""

import re

# Art, Muster, Ersatztext. Reihenfolge ist wichtig: IBAN vor Telefonnummer.
_GROSS = r"[A-ZÄÖÜ][a-zäöüß]+"
MUSTER: list[tuple[str, re.Pattern, str]] = [
    ("E-Mail-Adresse", re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b"), "[E-Mail]"),
    ("IBAN", re.compile(r"\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b"), "[IBAN]"),
    ("Zugangsdaten", re.compile(
        r"\b(?:passwort|kennwort|pw|pin|zugangscode)\b\s*(?:ist|lautet|wäre|:|=)\s*\S+", re.I), "[Zugangsdaten entfernt]"),
    ("Steuer-ID", re.compile(
        r"\b(?:steuer-?id|steueridentifikationsnummer|steuernummer|st\.?-?nr\.?)\s*:?\s*\d[\d /]{7,14}\d", re.I), "[Steuer-ID]"),
    ("Geburtsdatum", re.compile(
        r"\b(?:geb(?:oren|\.)?|geburtsdatum)\s*(?:am\s*|:\s*)?\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}", re.I), "[Geburtsdatum]"),
    ("Telefonnummer", re.compile(
        r"(?<![\w.])(?:\+49|0049|0)[ ]?\(?\d{2,5}\)?(?:[ /-]?\d){4,10}(?!\w|\.\d)"), "[Telefon]"),
    ("Anschrift", re.compile(
        _GROSS + r"(?:straße|strasse|str\.|weg|allee|platz|gasse|ring)\s+\d+(?:\s?[a-z]\b)?"), "[Anschrift]"),
    ("Name", re.compile(r"\b(?:Herrn?|Frau|Hr\.|Fr\.)\s+(?:Dr\.\s+)?" + _GROSS + r"(?:-" + _GROSS + r")?"), "[Name]"),
]

# Besondere Kategorien (Art. 9 DSGVO), hier Gesundheitsdaten: nur Hinweis, kein Schwärzen.
# Ein Stichwort sagt nicht, welche Wörter danach dazugehören. Darum zeigt die Anwendung
# Fälle anderer Kunden ohne Nachrichtentext, und vor dem Schließen kommt ein Hinweis.
HINWEIS_MUSTER: list[tuple[str, re.Pattern]] = [
    ("Gesundheitsdaten", re.compile(
        r"\b(?:diagnose\w*|befund\w*|krankschreibung\w*|krankmeldung\w*|arbeitsunfähig\w*|au-bescheinigung\w*|"
        r"patient(?:in|en)?akte\w*|medikation\w*|blutwert\w*|laborwert\w*|therapie\w*)", re.I)),
]

# Name unter einer Grußformel ("Viele Grüße\nAnna Becker"). Nur die Grußformel ignoriert Groß/Klein.
GRUSS = re.compile(
    r"((?i:grüße|gruß|grüßen|mfg|lg|vg|danke)[,.!]*[ \t]*\n[ \t]*)(" + _GROSS + r"(?:[ \t]+" + _GROSS + r")?)")

# Beleidigungen und vulgäre Ausdrücke. Bewusst ohne Kritik wie "unzufrieden", "unfähig"
# oder "inakzeptabel": Beschwerden sind erlaubt und sollen den Support erreichen.
# Wortanfänge: auch Zusammensetzungen zählen ("Scheißdrucker", "Vollidioten")
BELEIDIGUNG_STAEMME = (
    "idiot", "vollidiot", "trottel", "dummkopf", "schwachkopf", "vollpfosten", "penner",
    "arschloch", "wichser", "hurensohn", "missgeburt", "drecksack", "drecksau", "versager",
    "flachpfeife", "scheiß", "scheiss", "kacke", "verpiss", "dämlich", "bescheuert", "vollhonk",
    "spacko", "pisser", "mistkerl", "dreckspack",
)
# Nur als ganzes Wort (sonst Treffer wie "sauber" oder "Pfeifen")
BELEIDIGUNG_WOERTER = ("depp", "deppen", "sau", "schwein", "pfeife", "pfeifen", "lappen", "affe", "affen",
                       "arsch", "fresse", "spast", "honk", "bastard")
_BELEIDIGUNG = re.compile(
    r"\b(?:(?:" + "|".join(map(re.escape, sorted(BELEIDIGUNG_STAEMME, key=len, reverse=True))) + r")\w*"
    r"|(?:" + "|".join(map(re.escape, BELEIDIGUNG_WOERTER)) + r")\b)",
    re.I)


def beleidigungen(text: str) -> list[str]:
    """Gefundene beleidigende oder vulgäre Wörter (ohne Doppelte, in Fundreihenfolge)."""
    funde = []
    for treffer in _BELEIDIGUNG.finditer(text or ""):
        wort = treffer.group(0)
        if wort.casefold() not in (f.casefold() for f in funde):
            funde.append(wort)
    return funde


def finde(text: str, namen: tuple[str, ...] = ()) -> list[dict]:
    """Personenbezogene Angaben im Text: [{"art": ..., "text": ...}]."""
    text = text or ""
    funde = []
    belegt: list[tuple[int, int]] = []

    def frei(start: int, ende: int) -> bool:
        return all(ende <= a or start >= b for a, b in belegt)

    for art, muster, _ in MUSTER:
        for m in muster.finditer(text):
            if frei(*m.span()):
                belegt.append(m.span())
                funde.append({"art": art, "text": m.group(0).strip()})
    for art, muster in HINWEIS_MUSTER:
        for m in muster.finditer(text):
            if frei(*m.span()):
                funde.append({"art": art, "text": m.group(0)})
    for m in GRUSS.finditer(text):
        if frei(*m.span(2)):
            belegt.append(m.span(2))
            funde.append({"art": "Name", "text": m.group(2)})
    for name in namen:
        for m in re.finditer(r"\b" + re.escape(name) + r"\b", text):
            if frei(*m.span()):
                belegt.append(m.span())
                funde.append({"art": "Name", "text": name})
    return funde


def schwaerzen(text: str | None, namen: tuple[str, ...] = (), *, beleidigung: bool = True) -> str | None:
    """Ersetzt personenbezogene Angaben (und Beleidigungen) durch Platzhalter."""
    if not text:
        return text
    for _, muster, ersatz in MUSTER:
        text = muster.sub(ersatz, text)
    text = GRUSS.sub(lambda m: m.group(1) + "[Name]", text)
    for name in namen:
        text = re.sub(r"\b" + re.escape(name) + r"\b", "[Name]", text)
    if beleidigung:
        text = _BELEIDIGUNG.sub("[…]", text)
    return text


def pruefung(ticket: dict) -> dict:
    """Ergebnis für das Ticket: welche Arten personenbezogener Daten, ob beleidigend.

    Die gefundenen Werte selbst werden NICHT gespeichert, nur die Art.
    So entsteht keine zweite Kopie der Daten.
    """
    text = f"{ticket.get('titel') or ''}\n{ticket.get('beschreibung') or ''}"
    arten = list(dict.fromkeys(f["art"] for f in finde(text)))
    return {"personenbezogen": arten, "beleidigend": bool(beleidigungen(text))}


def hinweise(pruef: dict) -> list[str]:
    """Kurze Hinweise für den Support aus pruefung()."""
    texte = []
    if pruef.get("beleidigend"):
        texte.append("Die Nachricht enthält beleidigende Formulierungen. Sachlich bleiben, nichts davon zitieren "
                     "oder in Lösungsweg und Doku übernehmen. Bei Bedarf an die Teamleitung geben.")
    if pruef.get("personenbezogen"):
        texte.append(f"Personenbezogene Daten erkannt ({', '.join(pruef['personenbezogen'])}). "
                     "Nicht in Lösungsweg, Ursache oder Kundendoku übernehmen.")
    return texte


def anonymer_fall(fall: dict, namen: tuple[str, ...] = ()) -> dict:
    """Gelöster Fall eines anderen Kunden: nur Ursache und Lösungsweg, geschwärzt."""
    return {
        "ursache": schwaerzen(fall.get("ursache"), namen),
        "loesungsweg": schwaerzen(fall.get("loesungsweg"), namen),
    }
