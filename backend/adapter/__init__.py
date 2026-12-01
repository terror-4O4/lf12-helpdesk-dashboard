"""Adapter für die Ports aus backend/ports.py.

- json_dateien.JsonTicketQuelle: Arbeitskopie als JSON-Datei (bisheriges Verhalten, Standard)
- sqlite_db.SqliteTicketQuelle: Arbeitskopie in einer SQLite-Datenbank (TICKET_SPEICHER=sqlite)
- markdown_doku.MarkdownDokuQuelle: Kundendoku als Markdown-Dateien
"""

import json
from pathlib import Path

from backend.ports import DatenFehler


def lies_json(pfad: Path) -> list:
    """Liest eine JSON-Datei. Fehlt sie oder ist sie ungültig, gibt es einen DatenFehler."""
    try:
        return json.loads(pfad.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise DatenFehler(pfad, "fehlt") from None
    except json.JSONDecodeError as fehler:
        raise DatenFehler(pfad, f"ist kein gültiges JSON: {fehler}") from None
