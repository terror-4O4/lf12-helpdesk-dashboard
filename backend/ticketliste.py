"""Fragen zur Ticketliste („Wie viele Tickets sind sehr hoch?“) beantwortet die Anwendung selbst.

Zählen ist keine Aufgabe für das Sprachmodell: Die Antwort kommt direkt aus dem
Ticketspeicher, ist exakt und braucht keinen KI-Aufruf. Die Filter entsprechen
denen der Ticketliste im Dashboard (Status, Priorität, Kunde, Bearbeiter), damit
die Antwort mit einem Klick als gefilterte Liste geöffnet werden kann.
Die SLA rechnet das Dashboard mit der eingestellten Uhrzeit (Demo-Zeit), deshalb
verweist die Antwort dafür nur auf den passenden Filter.
"""

import re

from backend import ticketfragen

STATUS = {
    "neu": "Neu",
    "in_bearbeitung": "In Bearbeitung",
    "warten_auf_kunde": "Warten auf Kunde",
    "antwort_erhalten": "Antwort erhalten",
    "geparkt": "Geparkt",
    "geschlossen": "Geschlossen",
}
PRIORITAET = {"sehr_hoch": "Sehr hoch", "hoch": "Hoch", "mittel": "Mittel", "niedrig": "Niedrig"}
PRIO_RANG = {"sehr_hoch": 4, "hoch": 3, "mittel": 2, "niedrig": 1}
# Feste Liste wie MITARBEITER in frontend/js/config.js, dazu alle Bearbeiter aus den Tickets
MITARBEITER = ["marlon", "jennan", "ricardo", "linus"]
MAX_AUFGEZAEHLT = 8

_LISTENWORT = re.compile(
    r"\b(?:wie ?viele?|anzahl|welche[snrm]?|zeig\w*|list\w*|nenn\w*|gibt es|haben wir|"
    r"übersicht|insgesamt)\b", re.I)


def ist_listenfrage(frage: str) -> bool:
    """Fragt nach mehreren Tickets (Anzahl oder Aufzählung), nicht nach dem offenen Fall."""
    text = frage.strip()
    if not re.search(r"\btickets\b|\bwie ?viele? tickets?\b|\banzahl (?:der |an )?tickets?\b", text, re.I):
        return False
    if ticketfragen.fragt_nach_historie(text):
        return False  # "ähnliche gelöste Tickets" beantwortet die Fallsuche
    return bool(_LISTENWORT.search(text))


def _ist_spam(t: dict) -> bool:
    # Wie istImSpamfilter in frontend/js/hilfen.js
    return t.get("spam_entscheidung") == "spam" or (
        not t.get("spam_entscheidung") and (t.get("ki") or {}).get("spam") is True)


def _kunde_aus_frage(text: str, kunden: list[dict], im_kontext: str | None) -> str:
    if re.search(r"\b(?:unbekannte[nr]? absender|ohne kunde)", text):
        return "_ohne"
    ohne_umlaute = text.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue")
    for k in kunden:
        name = k.get("name", "").casefold()
        erstes_wort = re.split(r"[\s-]", name)[0] if name else ""
        # Kürzel als ganzes Wort (bau, praxis), erstes Namenswort auch als Wortanfang (Logistik-Firma)
        if re.search(rf"\b{re.escape(k['kunde'].casefold())}\b", ohne_umlaute) or (
                len(erstes_wort) >= 5 and re.search(rf"\b{re.escape(erstes_wort)}", text)):
            return k["kunde"]
    if im_kontext and re.search(r"\b(?:diese[rnms]?|de[rnms]|unsere[rnms]?) kunde", text):
        return im_kontext
    return ""


def filter_aus_frage(frage: str, kunden: list[dict], bearbeiter: set[str],
                     kunde_im_kontext: str | None = None) -> dict:
    """Liest die Filter der Ticketliste aus einer Frage. Werte wie in der Adresse des Dashboards."""
    text = frage.casefold()
    f = {"status": "offen", "prioritaet": "", "kunde": "", "bearbeiter": "", "sla": "", "suche": "", "spam": False}

    if re.search(r"\b(?:spam|werbung)", text):
        f["spam"] = True
    if re.search(r"\bsla\b|überschritten|überfällig|\bfrist", text):
        f["sla"] = "rot"

    if re.search(r"\boffen", text):
        f["status"] = "offen"
    elif re.search(r"\b(?:insgesamt|gesamt\w*|inkl\w*\.? geschlossen\w*|auch (?:die )?geschlossen\w*|einschließlich)\b", text):
        f["status"] = "alle"
    elif re.search(r"\b(?:geschlossen|gelöst|erledigt)", text):
        f["status"] = "geschlossen"
    elif re.search(r"antwort erhalten", text):
        f["status"] = "antwort_erhalten"
    elif re.search(r"in bearbeitung", text):
        f["status"] = "in_bearbeitung"
    elif re.search(r"\bwart(?:et|en|end)", text):
        f["status"] = "warten_auf_kunde"
    elif re.search(r"\bgeparkt", text):
        f["status"] = "geparkt"
    elif re.search(r"\bneue?n?\b", text):
        f["status"] = "neu"

    sehr_hoch = re.search(r"\bsehr[ _](?:hoch|hohe[nrs]?)\b", text)
    ohne_sehr = re.sub(r"\bsehr[ _](?:hoch|hohe[nrs]?)\b", " ", text)
    hoch = re.search(r"\b(?:hoch|hohe[nrs]?)\b", ohne_sehr) and not re.search(r"\bwie hoch\b", ohne_sehr)
    if re.search(r"nicht bewertet|unbewertet|ohne priorität|ausstehend", text):
        f["prioritaet"] = "_ohne"
    elif (sehr_hoch and hoch) or re.search(r"\b(?:dringend\w*|kritisch\w*)", text):
        f["prioritaet"] = "dringend"
    elif sehr_hoch:
        f["prioritaet"] = "sehr_hoch"
    elif hoch:
        f["prioritaet"] = "hoch"
    elif re.search(r"\bmittel", text):
        f["prioritaet"] = "mittel"
    elif re.search(r"\bniedrig", text):
        f["prioritaet"] = "niedrig"

    if re.search(r"nicht zugewiesen|unzugewiesen|ohne bearbeiter|niemand|keinem", text):
        f["bearbeiter"] = "_ohne"
    else:
        for name in sorted(bearbeiter):
            if re.search(rf"\b{re.escape(name.casefold())}\b", text):
                f["bearbeiter"] = name
                break

    f["kunde"] = _kunde_aus_frage(text, kunden, kunde_im_kontext)

    # Stichwort wie die Suche im Dashboard: "Tickets zu VPN", "wegen Outlook"
    thema = re.search(r"\b(?:zu|zum|zur|über|wegen|bezüglich|betreffend|thema)\s+"
                      r"(?:(?:de[mnrs]|die|das|einem|einer|thema)\s+)*([^\s?.,!;:]{2,})", frage, re.I)
    wort = thema.group(1).casefold() if thema else ""
    if wort and wort not in _KEIN_THEMA and not wort.startswith(("ticket", "kunde")):
        f["suche"] = thema.group(1)
    return f


_KEIN_THEMA = {"priorität", "prioritaet", "status", "bearbeiter", "sla", "zeit", "frist", "spam", "werbung",
               "uns", "mir", "dir", "ihm", "ihr", "ihnen", "haben", "sein", "machen", "tun"}


def filtern(tickets: list[dict], f: dict) -> list[dict]:
    """Gleiche Regeln wie filtern() in frontend/js/ansichten/tickets.js (ohne SLA)."""
    ergebnis = []
    for t in tickets:
        offen = t.get("status") != "geschlossen"
        if f["spam"]:
            # Wie spamOffen im Dashboard: offene Verdachte, über die noch niemand entschieden hat
            if not (offen and not t.get("spam_entscheidung") and _ist_spam(t)):
                continue
        else:
            if f["status"] not in ("alle", "geschlossen") and _ist_spam(t):
                continue
            if f["status"] == "offen" and not offen:
                continue
            if f["status"] not in ("offen", "alle") and t.get("status") != f["status"]:
                continue
            p = t.get("prioritaet")
            if f["prioritaet"] == "dringend" and PRIO_RANG.get(p, 0) < 3:
                continue
            if f["prioritaet"] == "_ohne" and p:
                continue
            if f["prioritaet"] in PRIORITAET and p != f["prioritaet"]:
                continue
        if f["kunde"] == "_ohne" and t.get("kunde"):
            continue
        if f["kunde"] not in ("", "_ohne") and t.get("kunde") != f["kunde"]:
            continue
        if f["bearbeiter"] == "_ohne" and t.get("zugewiesen_an"):
            continue
        if f["bearbeiter"] not in ("", "_ohne") and t.get("zugewiesen_an") != f["bearbeiter"]:
            continue
        if f.get("suche") and f["suche"].casefold() not in f"{t.get('titel', '')} {t.get('beschreibung', '')}".casefold():
            continue
        ergebnis.append(t)
    return ergebnis


def _beschreibung(f: dict, kunden: dict[str, str]) -> str:
    teile = [f"zum Stichwort „{f['suche']}“"] if f.get("suche") else []
    if f["spam"]:
        teile.append("im Spam-Verdacht, noch nicht entschieden")
    elif f["status"] not in ("offen", "alle", "geschlossen"):
        teile.append(f"im Status {STATUS[f['status']]}")
    if not f["spam"]:
        if f["prioritaet"] == "dringend":
            teile.append("mit Priorität Sehr hoch oder Hoch")
        elif f["prioritaet"] == "_ohne":
            teile.append("ohne Priorität (noch nicht bewertet)")
        elif f["prioritaet"]:
            teile.append(f"mit Priorität {PRIORITAET[f['prioritaet']]}")
    if f["kunde"] == "_ohne":
        teile.append("von unbekannten Absendern")
    elif f["kunde"]:
        teile.append(f"von {kunden.get(f['kunde'], f['kunde'])}")
    if f["bearbeiter"] == "_ohne":
        teile.append("ohne Bearbeiter")
    elif f["bearbeiter"]:
        teile.append(f"bei {f['bearbeiter'].capitalize()}")
    return (" " + ", ".join(teile)) if teile else ""


def _anzahl(n: int, status: str) -> str:
    wort = {"offen": ("offenes", "offene"), "geschlossen": ("geschlossenes", "geschlossene")}.get(status)
    if n == 0:
        return f"Kein {wort[0]} Ticket" if wort else "Kein Ticket"
    if n == 1:
        return f"1 {wort[0]} Ticket" if wort else "1 Ticket"
    return f"{n} {wort[1]} Tickets" if wort else f"{n} Tickets"


def antwort(frage: str, tickets: list[dict], kunden: list[dict],
            kunde_im_kontext: str | None = None) -> dict:
    """Antwort im Format der Assistent-Schnittstellen, ergänzt um den Filter für die Ticketliste."""
    namen = {k["kunde"]: k.get("name", k["kunde"]) for k in kunden}
    bearbeiter = set(MITARBEITER) | {t["zugewiesen_an"] for t in tickets if t.get("zugewiesen_an")}
    f = filter_aus_frage(frage, kunden, bearbeiter, kunde_im_kontext)
    treffer = sorted(filtern(tickets, f), key=lambda t: (-PRIO_RANG.get(t.get("prioritaet"), 0), t.get("id", 0)))
    status = "offen" if f["spam"] else f["status"]
    zeilen = []
    if f["sla"]:
        zeilen.append("Ob eine SLA überschritten ist, rechnet das Dashboard mit der eingestellten Uhrzeit, "
                      "deshalb zähle ich das hier nicht.")
        zeilen.append("Öffne die Liste unten, dort ist der Filter „SLA überschritten“ schon gesetzt.")
    else:
        zeilen.append(f"**{_anzahl(len(treffer), status)}**{_beschreibung(f, namen)}.")
        for t in treffer[:MAX_AUFGEZAEHLT]:
            kunde = namen.get(t.get("kunde"), "Unbekannter Absender")
            prio = PRIORITAET.get(t.get("prioritaet"), "noch nicht bewertet")
            zeilen.append(f"#{t['id']} {t.get('titel', '')} ({kunde}, {prio})")
        if len(treffer) > MAX_AUFGEZAEHLT:
            zeilen.append(f"… und {len(treffer) - MAX_AUFGEZAEHLT} weitere, siehe Liste.")
    filter_fuer_liste = ({"ansicht": "spam"} if f["spam"] else
                         {k: v for k, v in f.items() if k != "spam" and v and not (k == "status" and v == "offen")})
    return {
        "antwort": "\n".join(f"- {z}" for z in zeilen),
        "quellen": [],
        "modus": "ticketliste",
        "tokens": None,
        "anzahl": len(treffer),
        "filter": filter_fuer_liste,
    }
