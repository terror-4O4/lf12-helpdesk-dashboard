"""Ports (Schnittstellen) der Haupt-Anwendung nach der hexagonalen Architektur.

Die Anwendung (app.py) kennt nur diese Schnittstellen. Woher Tickets und
Kundendoku kommen, entscheidet ein Adapter in backend/adapter/:

    Dashboard  ->  app.py (Fachlogik, KI)  ->  Port  ->  Adapter  ->  Speicher
                                                          JSON-Datei
                                                          SQLite-Datenbank
                                                          später z. B. Odoo, Jira, Wiki

Ein neuer Speicher braucht nur einen neuen Adapter. Prompts, Ticketanalyse,
Fallsuche und Ticketberatung bleiben dabei unverändert.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path


class DatenFehler(Exception):
    """Eine Datenquelle fehlt oder ist nicht lesbar. Die Anwendung meldet HTTP 500."""

    def __init__(self, pfad: Path, grund: str):
        super().__init__(f"{pfad.name}: {grund}")
        self.pfad = pfad
        self.grund = grund


class TicketQuelle(ABC):
    """Anbindung an das Ticketsystem (Tickets und Kunden).

    Die Anwendung liest immer alle Tickets und schreibt sie nach einer
    Änderung als Ganzes zurück. Bei einigen Dutzend Tickets ist das schnell
    genug und hält die Fachlogik unabhängig vom Speicher. Das Schreiben ist
    atomar: Entweder ist danach der neue Stand gespeichert oder der alte bleibt.
    """

    #: Kurzname für Anzeige und Protokoll, z. B. "json" oder "sqlite"
    art: str = ""

    @abstractmethod
    def hat_arbeitskopie(self) -> bool:
        """True, sobald einmal Tickets gespeichert wurden (auch eine leere Liste)."""

    @abstractmethod
    def lesen(self) -> list[dict]:
        """Alle Tickets der Arbeitskopie in gespeicherter Reihenfolge."""

    @abstractmethod
    def schreiben(self, tickets: list[dict]) -> None:
        """Ersetzt die Arbeitskopie vollständig durch diese Liste."""

    @abstractmethod
    def kunden(self) -> list[dict]:
        """Alle Kunden mit Kürzel (Feld "kunde") und Name."""


@dataclass(frozen=True)
class Dokument:
    """Eine Kundendokumentation als Markdown.

    name ist der Dateiname, der in Fundstellen erscheint (z. B. "bau.md").
    """

    name: str
    markdown: str


class DokuQuelle(ABC):
    """Anbindung an eine Dokumentationsquelle (heute Markdown-Dateien,
    später z. B. ein Wiki oder ein Netzlaufwerk)."""

    #: Kurzname für Anzeige und Protokoll, z. B. "markdown"
    art: str = ""

    @abstractmethod
    def dokument(self, kunde: str) -> Dokument | None:
        """Die Doku zu einem Kundenkürzel oder None, wenn es keine gibt."""
