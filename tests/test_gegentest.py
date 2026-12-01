import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "scripts"))

import auswertung_gegentest as gegentest  # noqa: E402


def fall(**aenderung):
    f = {"id": 5001, "verfasser": "Test", "kunde": "bau", "titel": "Drucker druckt nicht",
         "beschreibung": "Der Drucker im Büro druckt nicht, wir drucken am Gerät im Flur.",
         "erwartet": {"prioritaet": "mittel", "spam": False, "kategorie": "Drucker"}}
    f.update(aenderung)
    return f


class GegentestTest(unittest.TestCase):
    def schreibe(self, faelle):
        datei = Path(tempfile.mkdtemp()) / "gegentest.json"
        datei.write_text(json.dumps(faelle), encoding="utf-8")
        return datei

    def test_vorlage_ist_gueltig(self):
        self.assertEqual(len(gegentest.lade_faelle(REPO / "data/testdaten/gegentest_vorlage.json")), 1)

    def test_formatfehler_werden_gesammelt(self):
        falsch = fall(id=5002, kunde="unbekannt", erwartet={"prioritaet": "hoch", "spam": True, "kategorie": "Drucker"})
        with self.assertRaises(SystemExit) as ende:
            gegentest.lade_faelle(self.schreibe([fall(), falsch]))
        meldung = str(ende.exception.code)
        self.assertIn("unbekannt", meldung)
        self.assertIn("Spam hat immer", meldung)

    def test_bewertung_nutzt_gemeinsamen_modellaufruf(self):
        ki = {"prioritaet": "mittel", "spam": False, "kategorie": "Netzwerk", "begruendung": "Test."}
        with patch.object(gegentest.app, "analysiere_llama", return_value=(ki, 12)) as aufruf:
            ergebnis = gegentest.bewerte(fall())
        aufruf.assert_called_once()
        self.assertEqual(ergebnis["treffer"], {"prioritaet": True, "spam": True, "kategorie": False})
        self.assertIn("Netzwerk", gegentest.bericht_md({"datum": "x", "modell": "m", "prompt_hash": "h"}, [ergebnis]))


if __name__ == "__main__":
    unittest.main()
