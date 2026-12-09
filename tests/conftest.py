"""Tests laufen ohne automatische Hintergrundbewertung (sonst ändern sich Tickets nebenbei)."""

import os

os.environ.setdefault("AUTO_BEWERTUNG", "false")
