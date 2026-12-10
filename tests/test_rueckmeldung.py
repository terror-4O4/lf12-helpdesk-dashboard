"""Daumen zu KI-Vorschlägen (N): nur Funktion, Wert, Modus, Datum, Ticketnummer. Kein Text, kein Name."""

import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app, rueckmeldung

KENNUNG = "3f2a9c1e-7b4d-4e8a-9f00-123456789abc"


class SpeicherTest(unittest.TestCase):
    def setUp(self):
        self.ordner = tempfile.TemporaryDirectory()
        self.pfad = Path(self.ordner.name) / "rueckmeldungen.json"

    def tearDown(self):
        self.ordner.cleanup()

    def test_aendern_ersetzt_und_null_nimmt_zurueck(self):
        rueckmeldung.speichern(self.pfad, KENNUNG, "antwort", 1, "llama", 1002, date(2026, 12, 10))
        rueckmeldung.speichern(self.pfad, KENNUNG, "antwort", -1, "llama", 1002, date(2026, 12, 10))
        self.assertEqual(rueckmeldung.lade(self.pfad), [{
            "kennung": KENNUNG, "funktion": "antwort", "wert": -1, "modus": "llama",
            "ticket_id": 1002, "datum": "2026-12-10"}])
        rueckmeldung.speichern(self.pfad, KENNUNG, "antwort", 0)
        self.assertEqual(rueckmeldung.lade(self.pfad), [])

    def test_auswertung_zaehlt_je_funktion(self):
        for i, (funktion, wert) in enumerate([("lagebericht", 1), ("lagebericht", 1), ("lagebericht", -1), ("bewertung", -1)]):
            rueckmeldung.speichern(self.pfad, f"kennung-{i:04d}", funktion, wert)
        werte = {f["funktion"]: (f["hoch"], f["runter"], f["gesamt"]) for f in rueckmeldung.auswertung(self.pfad)}
        self.assertEqual(werte["lagebericht"], (2, 1, 3))
        self.assertEqual(werte["bewertung"], (0, 1, 1))
        self.assertEqual(werte["antwort"], (0, 0, 0))
        self.assertEqual(list(werte), list(rueckmeldung.FUNKTIONEN))


class EndpunktTest(unittest.TestCase):
    def setUp(self):
        self.ordner = tempfile.TemporaryDirectory()
        self.pfad = Path(self.ordner.name) / "rueckmeldungen.json"
        self.client = TestClient(app.app)

    def tearDown(self):
        self.ordner.cleanup()

    def post(self, daten, **schalter):
        with patch.multiple(app, **{"LAUFZEIT_RUECKMELDUNGEN": self.pfad, "KI_DAUMEN": True, **schalter}):
            return self.client.post("/api/rueckmeldung", json=daten)

    def test_speichert_nur_erlaubte_felder(self):
        gut = {"kennung": KENNUNG, "funktion": "faelle", "wert": 1, "modus": "llama", "ticket_id": 1007}
        self.assertEqual(self.post(gut).status_code, 200)
        eintrag = rueckmeldung.lade(self.pfad)[0]
        self.assertEqual(set(eintrag), {"kennung", "funktion", "wert", "modus", "ticket_id", "datum"})
        # Text, Name oder unbekannte Funktion werden abgelehnt
        for falsch in ({**gut, "text": "Der Vorschlag war gut"}, {**gut, "mitarbeiter": "marlon"},
                       {**gut, "funktion": "sonstwas"}, {**gut, "wert": 5}, {**gut, "kennung": "Marlon Galonska"}):
            with self.subTest(falsch=falsch):
                self.assertEqual(self.post(falsch).status_code, 422)
        self.assertEqual(len(rueckmeldung.lade(self.pfad)), 1)

    def test_schalter_aus(self):
        daten = {"kennung": KENNUNG, "funktion": "faelle", "wert": 1}
        self.assertEqual(self.post(daten, KI_DAUMEN=False).json(), {"aktiv": False})
        self.assertFalse(self.pfad.exists())
        with patch.object(app, "KI_DAUMEN", False):
            self.assertEqual(self.client.get("/api/rueckmeldungen").json(), {"aktiv": False})


if __name__ == "__main__":
    unittest.main()
