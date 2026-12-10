"""Lagebericht: Die Anwendung zählt, das Modell formuliert nur. Falsche Zahlen fallen auf die Vorlage zurück."""

import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import app, lagebericht

FAKTEN = {
    "offen": 12, "neu": 4, "mit_kundenantwort": 2, "ueber_sla": 3, "loesbar": 5,
    "spamverdacht": 1, "unbewertet": 0,
    "prioritaet": {"sehr_hoch": 1, "hoch": 3, "mittel": 6, "niedrig": 2},
    "kunden": [{"name": "Bauunternehmen GmbH", "offen": 6}],
    "kategorien": [{"name": "Netzwerk", "offen": 4}],
    "meine": {"offen": 2, "ueber_sla": 1, "mit_kundenantwort": 0},
}


def modell_antwortet(daten):
    def modell(nachrichten, antwortformat=None, temperatur=0.3, **_):
        modell.aufrufe.append(nachrichten)
        return (daten if isinstance(daten, str) else json.dumps(daten, ensure_ascii=False), 30)
    modell.aufrufe = []
    return modell


class BerichtTest(unittest.TestCase):
    def test_bereinigen_nimmt_nur_zahlen_und_bekannte_felder(self):
        f = lagebericht.bereinige({"offen": "12", "neu": True, "ueber_sla": 3, "fremd": 9,
                                   "kunden": [{"name": "Bau", "offen": 2}, "Unsinn"], "meine": "x"})
        self.assertEqual((f["offen"], f["neu"], f["ueber_sla"]), (0, 0, 3))
        self.assertNotIn("fremd", f)
        self.assertEqual(f["kunden"], [{"name": "Bau", "offen": 2}])
        self.assertIsNone(f["meine"])

    def test_modell_mit_richtigen_zahlen(self):
        f = lagebericht.bereinige(FAKTEN)
        modell = modell_antwortet({"gesamt": "3 Tickets sind über der Reaktionszeit, dazu 4 neue.",
                                   "meine": "Du hast 2 offene Tickets, 1 davon über der Reaktionszeit."})
        text, tokens, modus = lagebericht.bericht(f, modell)
        self.assertEqual(modus, "llama")
        self.assertIn("3 Tickets", text["gesamt"])
        self.assertEqual(tokens, 30)
        # Das Modell bekommt nur die Zahlen, keine Tickettexte
        self.assertEqual(json.loads(modell.aufrufe[0][1]["content"]), f)

    def test_erfundene_zahl_fuehrt_zur_vorlage(self):
        f = lagebericht.bereinige(FAKTEN)
        modell = modell_antwortet({"gesamt": "7 Tickets sind über der Reaktionszeit.", "meine": ""})
        text, _, modus = lagebericht.bericht(f, modell)
        self.assertEqual(modus, "vorlage")
        self.assertEqual(text, lagebericht.nach_vorlage(f))

    def test_ticketnummer_und_kaputtes_json_fuehren_zur_vorlage(self):
        f = lagebericht.bereinige(FAKTEN)
        for antwort in ['{"gesamt": "Ticket #1012 ist über der SLA.", "meine": ""}', "kein json", "[]"]:
            with self.subTest(antwort=antwort):
                self.assertEqual(lagebericht.bericht(f, modell_antwortet(antwort))[2], "vorlage")

    def test_ohne_mitarbeiter_bleibt_meine_leer(self):
        f = lagebericht.bereinige({**FAKTEN, "meine": None})
        modell = modell_antwortet({"gesamt": "3 Tickets über der Reaktionszeit.", "meine": "Du hast 2 Tickets."})
        text, _, modus = lagebericht.bericht(f, modell)
        self.assertEqual((modus, text["meine"]), ("llama", ""))

    def test_vorlage_nennt_nur_gezaehlte_zahlen(self):
        for fakten in (FAKTEN, {**FAKTEN, "ueber_sla": 0, "neu": 1, "mit_kundenantwort": 0},
                       {"offen": 0, "meine": {"offen": 0}}):
            f = lagebericht.bereinige(fakten)
            text = lagebericht.nach_vorlage(f)
            with self.subTest(text=text):
                self.assertTrue(lagebericht.zahlen_stimmen(f"{text['gesamt']} {text['meine']}", f))
        self.assertEqual(lagebericht.nach_vorlage(lagebericht.bereinige({"offen": 0}))["gesamt"],
                         "Gerade ist kein Ticket offen.")


class EndpunktTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app.app)
        app._lageberichte.clear()

    def test_mock_liefert_vorlage_und_speichert_zwischen(self):
        with patch.object(app, "KI_MOCK", True), patch.object(app, "KI_LAGEBERICHT", True):
            erst = self.client.post("/api/lagebericht", json=FAKTEN).json()
            zweit = self.client.post("/api/lagebericht", json=FAKTEN).json()
            neu = self.client.post("/api/lagebericht", json={**FAKTEN, "neu_formulieren": True}).json()
        self.assertEqual((erst["aktiv"], erst["modus"], erst["zwischengespeichert"]), (True, "mock", False))
        self.assertTrue(zweit["zwischengespeichert"])
        self.assertFalse(neu["zwischengespeichert"])

    def test_schalter_aus(self):
        with patch.object(app, "KI_LAGEBERICHT", False), patch.object(app, "KI_MOCK", True):
            self.assertEqual(self.client.post("/api/lagebericht", json=FAKTEN).json(), {"aktiv": False})
            self.assertFalse(self.client.get("/api/status").json()["funktionen"]["lagebericht"])

    def test_ki_nicht_erreichbar_ergibt_vorlage_ohne_zwischenspeicher(self):
        def kaputt(*_, **__):
            raise HTTPException(502, "KI nicht erreichbar")
        with patch.object(app, "KI_MOCK", False), patch.object(app, "frage_llama", kaputt):
            antwort = self.client.post("/api/lagebericht", json=FAKTEN).json()
        self.assertEqual(antwort["modus"], "vorlage")
        self.assertIn("KI nicht erreichbar", antwort["hinweis"])
        self.assertEqual(app._lageberichte, {})


if __name__ == "__main__":
    unittest.main()
