"""Ticket-Adapter für JSON-Dateien (bisheriges Verhalten, Standard).

Arbeitskopie: data/laufzeit/tickets.json, Kunden: data/testdaten/kunden.json
"""

import json
from pathlib import Path

from backend.adapter import lies_json
from backend.ports import TicketQuelle
from backend.speicher import schreibe_atomar


class JsonTicketQuelle(TicketQuelle):
    art = "json"

    def __init__(self, datei: Path, kunden_datei: Path):
        self.datei = datei
        self.kunden_datei = kunden_datei

    def hat_arbeitskopie(self) -> bool:
        return self.datei.exists()

    def lesen(self) -> list[dict]:
        return lies_json(self.datei)

    def schreiben(self, tickets: list[dict]) -> None:
        # Erst in eine temporäre Datei schreiben, dann austauschen: nie halb gespeichert
        schreibe_atomar(self.datei, json.dumps(tickets, ensure_ascii=False, indent=2) + "\n")

    def kunden(self) -> list[dict]:
        return lies_json(self.kunden_datei)
