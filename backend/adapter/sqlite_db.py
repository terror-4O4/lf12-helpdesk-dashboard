"""Ticket-Adapter für eine SQLite-Datenbank (TICKET_SPEICHER=sqlite).

Datenbank: data/laufzeit/tickets.sqlite (nicht im Repo). Kunden kommen wie
beim JSON-Adapter aus data/testdaten/kunden.json, weil sich die Stammdaten
in der Demo nicht ändern.

Tabelle tickets:
    id        Ticketnummer (Primärschlüssel)
    position  Reihenfolge wie in der Ticketliste
    kunde     Kundenkürzel, für Abfragen per SQL
    status    Ticketstatus, für Abfragen per SQL
    daten     Das vollständige Ticket als JSON (gleiche Felder wie in docs/datenformat.md)

Ein Ticket hat verschachtelte Felder (KI-Block, Statushistorie). Deshalb
liegt es vollständig als JSON in "daten". kunde und status stehen zusätzlich
in eigenen Spalten, damit man die Datenbank auch direkt abfragen kann, z. B.:

    sqlite3 data/laufzeit/tickets.sqlite "SELECT status, count(*) FROM tickets GROUP BY status"

SQLite ist in Python eingebaut (Modul sqlite3), es wird nichts installiert.
"""

import json
import sqlite3
from contextlib import closing
from pathlib import Path

from backend.adapter import lies_json
from backend.ports import DatenFehler, TicketQuelle

SCHEMA = """
CREATE TABLE IF NOT EXISTS tickets (
    id       INTEGER PRIMARY KEY,
    position INTEGER NOT NULL,
    kunde    TEXT,
    status   TEXT NOT NULL,
    daten    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tickets_kunde_status ON tickets (kunde, status);
CREATE TABLE IF NOT EXISTS meta (
    schluessel TEXT PRIMARY KEY,
    wert       TEXT NOT NULL
);
"""


class SqliteTicketQuelle(TicketQuelle):
    art = "sqlite"

    def __init__(self, datei: Path, kunden_datei: Path):
        self.datei = datei
        self.kunden_datei = kunden_datei

    def _verbinden(self) -> sqlite3.Connection:
        self.datei.parent.mkdir(parents=True, exist_ok=True)
        # timeout: wartet bis zu 10 s, falls gerade ein anderer Vorgang schreibt
        verbindung = sqlite3.connect(self.datei, timeout=10, isolation_level=None)
        try:
            # WAL: Lesen ist möglich, während geschrieben wird
            verbindung.execute("PRAGMA journal_mode=WAL")
            verbindung.executescript(SCHEMA)
        except sqlite3.DatabaseError as fehler:
            verbindung.close()
            raise DatenFehler(self.datei, f"ist keine gültige SQLite-Datenbank: {fehler}") from None
        return verbindung

    def hat_arbeitskopie(self) -> bool:
        if not self.datei.exists():
            return False
        with closing(self._verbinden()) as db:
            return db.execute("SELECT 1 FROM meta WHERE schluessel = 'arbeitskopie'").fetchone() is not None

    def lesen(self) -> list[dict]:
        with closing(self._verbinden()) as db:
            zeilen = db.execute("SELECT daten FROM tickets ORDER BY position").fetchall()
        try:
            return [json.loads(daten) for (daten,) in zeilen]
        except json.JSONDecodeError as fehler:
            raise DatenFehler(self.datei, f"enthält ein ungültiges Ticket: {fehler}") from None

    def schreiben(self, tickets: list[dict]) -> None:
        zeilen = [(t["id"], position, t.get("kunde"), t["status"], json.dumps(t, ensure_ascii=False))
                  for position, t in enumerate(tickets)]
        with closing(self._verbinden()) as db:
            # Eine Transaktion: Entweder wird alles gespeichert oder nichts (wie schreibe_atomar beim JSON-Adapter).
            # IMMEDIATE sperrt sofort zum Schreiben, ein zweiter Schreiber wartet (timeout).
            db.execute("BEGIN IMMEDIATE")
            try:
                db.execute("DELETE FROM tickets")
                db.executemany("INSERT INTO tickets (id, position, kunde, status, daten) VALUES (?, ?, ?, ?, ?)",
                               zeilen)
                db.execute("INSERT OR REPLACE INTO meta (schluessel, wert) VALUES ('arbeitskopie', '1')")
                db.execute("COMMIT")
            except BaseException:
                db.execute("ROLLBACK")
                raise

    def kunden(self) -> list[dict]:
        return lies_json(self.kunden_datei)
