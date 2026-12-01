"""Tickets ohne IT-Bezug bekommen einen Verweis auf die zuständige Stelle statt einer Fehlerdiagnose."""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import app, gespraech

KAFFEEMASCHINE = ("Rückfrage zu unserer Bestellung? Die Kaffeemaschine die wir bei Ihnen bestellt haben funktioniert "
                  "nicht und wir möchten sie gerne zurückschicken um eine neue funktionierende Maschine zu erhalten.")


class Modell:
    """Ersatz für das lokale Modell: liefert eine feste Klasse und zählt die Aufrufe."""

    def __init__(self, antwort="vertrieb", fehler=None):
        self.antwort, self.fehler, self.aufrufe = antwort, fehler, []

    def __call__(self, nachrichten, **optionen):
        self.aufrufe.append((nachrichten, optionen))
        if self.fehler:
            raise self.fehler
        return self.antwort, 1


class ZustaendigkeitTest(unittest.TestCase):
    def setUp(self):
        gespraech._zustaendigkeiten.clear()

    def test_kein_it_anliegen_mit_fester_klasse(self):
        modell = Modell("vertrieb")
        self.assertEqual(gespraech.zustaendigkeit(KAFFEEMASCHINE, modell), "vertrieb")
        optionen = modell.aufrufe[0][1]
        self.assertIn('"it"', optionen["grammatik"])
        self.assertEqual(optionen["temperatur"], 0)

    def test_it_anliegen_bleibt_bei_der_beratung(self):
        self.assertIsNone(gespraech.zustaendigkeit("Unklare Meldung zum Abschluss", Modell("it")))

    def test_eindeutige_it_begriffe_fragen_das_modell_nicht(self):
        modell = Modell("vertrieb")
        for meldung in ("Drucker druckt nur leere Seiten", "Annahme-PC schaltet sich aus",
                        "Leserechte für die Urlaubsvertretung", "CSV-Datei steht in einer Spalte"):
            with self.subTest(meldung=meldung):
                self.assertIsNone(gespraech.zustaendigkeit(meldung, modell))
        self.assertEqual(modell.aufrufe, [])

    def test_ohne_modell_oder_bei_fehlern_normale_beratung(self):
        self.assertIsNone(gespraech.zustaendigkeit(KAFFEEMASCHINE, None))
        self.assertIsNone(gespraech.zustaendigkeit(KAFFEEMASCHINE, Modell(fehler=HTTPException(502, "aus"))))
        self.assertIsNone(gespraech.zustaendigkeit(KAFFEEMASCHINE, Modell("irgendwas")))

    def test_ergebnis_wird_je_meldung_gemerkt(self):
        modell = Modell("haustechnik")
        gespraech.zustaendigkeit(KAFFEEMASCHINE, modell)
        gespraech.zustaendigkeit(KAFFEEMASCHINE, modell)
        self.assertEqual(len(modell.aufrufe), 1)

    def test_verweistext_kommt_von_der_anwendung(self):
        for stelle in gespraech.ZUSTAENDIGE_STELLEN:
            with self.subTest(stelle=stelle):
                text = gespraech.verweis(stelle)
                self.assertTrue(text.startswith("Kein IT-Anliegen:"))
                self.assertIn("Lösungsweg", text)


class TicketfrageOhneItBezugTest(unittest.TestCase):
    def setUp(self):
        gespraech._zustaendigkeiten.clear()
        pfad = Path(self.enterContext(TemporaryDirectory())) / "tickets.json"
        self.enterContext(patch.object(app, "LAUFZEIT_TICKETS", pfad))
        self.client = self.enterContext(TestClient(app.app))
        self.client.post("/api/testdaten/zuruecksetzen").raise_for_status()
        titel, text = KAFFEEMASCHINE.split("? ", 1)
        self.ticket = self.client.post("/api/tickets", json={"kunde": "autohaus", "titel": titel + "?",
                                                             "beschreibung": text}).json()["id"]

    def frage(self, modell):
        with patch.object(app, "KI_MOCK", False), patch.object(app, "frage_beratungsmodell", modell), \
                patch.object(app, "berate_zum_ticket", return_value=("Diagnose", [], "llama", 3)) as beratung:
            antwort = self.client.post(f"/api/tickets/{self.ticket}/frage",
                                       json={"frage": "Was ist der nächste Schritt?"}).json()
        return antwort, beratung

    def test_verweis_statt_diagnose(self):
        antwort, beratung = self.frage(Modell("vertrieb"))
        self.assertEqual(antwort["modus"], "kein_it_anliegen")
        self.assertIn("Kein IT-Anliegen", antwort["antwort"])
        self.assertIn("Vertrieb", antwort["antwort"])
        beratung.assert_not_called()

    def test_it_anliegen_geht_in_die_beratung(self):
        antwort, beratung = self.frage(Modell("it"))
        self.assertEqual(antwort["modus"], "llama")
        beratung.assert_called_once()

    def test_im_demomodus_unveraendert(self):
        with patch.object(app, "KI_MOCK", True), \
                patch.object(app, "berate_zum_ticket", return_value=("Diagnose", [], "ticket", None)) as beratung:
            antwort = self.client.post(f"/api/tickets/{self.ticket}/frage",
                                       json={"frage": "Was ist der nächste Schritt?"}).json()
        self.assertEqual(antwort["modus"], "ticket")
        beratung.assert_called_once()


if __name__ == "__main__":
    unittest.main()
