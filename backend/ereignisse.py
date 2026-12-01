"""Einfaches Event-System, damit Teile der Anwendung lose gekoppelt bleiben.

Die Anwendung meldet, was passiert ist (z. B. "ticket_angelegt"), ohne zu
wissen, wer sich dafür interessiert. Interessenten melden sich mit
abonnieren() an. Heute schreibt nur das Protokoll mit; im nächsten Schritt
des Umbaus kann das Test-Frontend darüber neue Tickets live anzeigen.

Ereignisse werden erst gemeldet, wenn die Änderung gespeichert ist.
Ein Fehler bei einem Abonnenten bricht die eigentliche Anfrage nie ab.
"""

import logging
from collections import defaultdict
from collections.abc import Callable
from threading import Lock

# Unterhalb von "uvicorn.error", damit die Meldungen im Terminal des laufenden Backends
# erscheinen (gleiche Formatierung wie die übrigen Servermeldungen), in Tests aber nicht.
protokoll = logging.getLogger("uvicorn.error").getChild("ereignisse")

# Alle Ereignisse, die die Anwendung meldet, mit ihren Daten
TICKET_ANGELEGT = "ticket_angelegt"                    # ticket_id, kunde
TICKET_GEAENDERT = "ticket_geaendert"                  # ticket_id, felder
KI_BEWERTUNG_GESPEICHERT = "ki_bewertung_gespeichert"  # ticket_id, prioritaet, spam, kategorie
LOESUNGSVORSCHLAG_GESPEICHERT = "loesungsvorschlag_gespeichert"  # ticket_id, passender_fall
TESTDATEN_ZURUECKGESETZT = "testdaten_zurueckgesetzt"  # tickets
TESTDATEN_ERGAENZT = "testdaten_ergaenzt"              # ticket_ids

ALLE = (TICKET_ANGELEGT, TICKET_GEAENDERT, KI_BEWERTUNG_GESPEICHERT,
        LOESUNGSVORSCHLAG_GESPEICHERT, TESTDATEN_ZURUECKGESETZT, TESTDATEN_ERGAENZT)


class Ereignisbus:
    def __init__(self):
        self._abonnenten: dict[str, list[Callable[..., None]]] = defaultdict(list)
        self._lock = Lock()

    def abonnieren(self, name: str, funktion: Callable[..., None]) -> None:
        """funktion(name, **daten) wird bei jedem Ereignis dieses Namens aufgerufen. "*" = alle."""
        with self._lock:
            self._abonnenten[name].append(funktion)

    def abbestellen(self, name: str, funktion: Callable[..., None]) -> None:
        with self._lock:
            if funktion in self._abonnenten[name]:
                self._abonnenten[name].remove(funktion)

    def melden(self, name: str, **daten) -> None:
        with self._lock:
            empfaenger = [*self._abonnenten[name], *self._abonnenten["*"]]
        for funktion in empfaenger:
            try:
                funktion(name, **daten)
            except Exception:
                protokoll.exception("Abonnent für %s ist fehlgeschlagen", name)


def protokollieren(name: str, **daten) -> None:
    """Schreibt jedes Ereignis ins Serverprotokoll (sichtbar im Terminal des Backends)."""
    protokoll.info("%s %s", name, daten)
