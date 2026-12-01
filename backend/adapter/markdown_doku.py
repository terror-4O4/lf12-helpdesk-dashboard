"""Doku-Adapter für Markdown-Dateien: data/testdaten/doku/<kunde>.md"""

import re
from pathlib import Path

from backend.ports import Dokument, DokuQuelle

# Nur einfache Kürzel als Dateinamen (z. B. "bau"), nie Pfade wie "../../.env"
_KUERZEL = re.compile(r"^[a-z0-9_-]+$")


class MarkdownDokuQuelle(DokuQuelle):
    art = "markdown"

    def __init__(self, ordner: Path):
        self.ordner = ordner

    def dokument(self, kunde: str) -> Dokument | None:
        if not kunde or not _KUERZEL.match(kunde):
            return None
        pfad = self.ordner / f"{kunde}.md"
        try:
            return Dokument(pfad.name, pfad.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return None
