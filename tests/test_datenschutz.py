"""Datenschutz: Erkennung, Schwärzen, anonymisierte Fälle anderer Kunden, automatische Bewertung."""

import json
import time
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app, datenschutz

DATEN = json.loads((Path(__file__).resolve().parents[1] / "data" / "testdaten" / "datenschutz_test.json")
                   .read_text(encoding="utf-8"))


class ErkennungTest(unittest.TestCase):
    def test_pruefmails_werden_erkannt_und_geschwaerzt(self):
        for t in DATEN["tickets"]:
            with self.subTest(t["id"]):
                pruef = datenschutz.pruefung(t)
                self.assertEqual(pruef["beleidigend"], t["erwartet"]["beleidigend"])
                self.assertEqual(set(pruef["personenbezogen"]), set(t["erwartet"]["personenbezogen"]))
                geschwaerzt = datenschutz.schwaerzen(t["beschreibung"])
                for wert in t["werte"]:
                    self.assertNotIn(wert, geschwaerzt)
                self.assertFalse(datenschutz.beleidigungen(geschwaerzt))

    def test_nur_die_art_wird_gespeichert_nicht_der_wert(self):
        pruef = datenschutz.pruefung({"titel": "x", "beschreibung": "Ruf an: 0611 123456"})
        self.assertEqual(pruef, {"personenbezogen": ["Telefonnummer"], "beleidigend": False})
        self.assertNotIn("0611", json.dumps(pruef))

    def test_technische_werte_sind_keine_personendaten(self):
        text = "Version 10.0.19045, Fehler 0x80070005, IP 192.168.10.20, am 19.11.2026 um 08:30, Ticket #1042, sauber"
        self.assertEqual(datenschutz.finde(text), [])
        self.assertEqual(datenschutz.beleidigungen(text), [])


class FremdkundeTest(unittest.TestCase):
    def test_fall_eines_anderen_kunden_nur_anonymisiert(self):
        for f in DATEN["faelle"]:
            with self.subTest(f["id"]):
                fall = {**f, "id": 1, "beschreibung": f["titel"]}
                fremd = app.loesung_aus_quellen([fall], "x", kunde="anderer")["vorschlaege"][0]
                self.assertTrue(fremd["fremdkunde"])
                for wert in f["werte"]:
                    self.assertNotIn(wert, fremd["ursache"] + fremd["loesungsweg"])
                eigen = app.loesung_aus_quellen([fall], "x", kunde=f["kunde"])["vorschlaege"][0]
                self.assertFalse(eigen["fremdkunde"])
                self.assertEqual(eigen["loesungsweg"], f["loesungsweg"])

    def test_ticketberatung_nennt_fremden_fall_ohne_nummer_und_kunde(self):
        ticket = {"id": 50, "kunde": "logistik", "titel": "VPN", "beschreibung": "VPN verbindet nicht"}
        fall = {**DATEN["faelle"][0], "id": 7, "beschreibung": "VPN"}
        vorschlag = app.loesung_aus_quellen([fall], "x", kunde="logistik")
        with patch.object(app, "erzeuge_vorschlag", return_value={"ergebnis": vorschlag, "tokens": None}):
            text, tokens = app.fremder_fall(ticket, [ticket, fall])
        self.assertIn("anderen Kunden", text)
        self.assertNotIn("#7", text)
        self.assertNotIn("bau", text.casefold().split())
        for wert in DATEN["faelle"][0]["werte"]:
            self.assertNotIn(wert, text)


class ApiTest(unittest.TestCase):
    def test_neues_ticket_bekommt_datenschutzpruefung_und_pruefendpunkt(self):
        with TemporaryDirectory() as temp, TestClient(app.app) as client, \
                patch.object(app, "LAUFZEIT_TICKETS", Path(temp) / "tickets.json"), \
                patch.object(app, "LAUFZEIT_WISSENSBASIS", Path(temp) / "wb.json"):
            t = client.post("/api/tickets", json={"kunde": "bau", "titel": "Drucker",
                                                  "beschreibung": "Ihr Idioten! Ruf an: 0611 123456"}).json()
            self.assertEqual(t["datenschutz"], {"personenbezogen": ["Telefonnummer"], "beleidigend": True})
            r = client.post("/api/datenschutz/pruefen", json={"text": "Rückruf an Frau Weber, Passwort: Start123"}).json()
            self.assertEqual(r["personenbezogen"], ["Zugangsdaten", "Name"])
            self.assertNotIn("Start123", r["geschwaerzt"])

    def test_automatische_bewertung_neuer_tickets(self):
        with TemporaryDirectory() as temp, TestClient(app.app) as client, \
                patch.object(app, "LAUFZEIT_TICKETS", Path(temp) / "tickets.json"), \
                patch.object(app, "LAUFZEIT_WISSENSBASIS", Path(temp) / "wb.json"), \
                patch.object(app, "AUTO_BEWERTUNG", True), patch.object(app, "KI_MOCK", True):
            t = client.post("/api/tickets", json={"kunde": "bau", "titel": "Outlook startet nicht",
                                                  "beschreibung": "Outlook startet nicht mehr"}).json()
            for _ in range(100):
                aktuell = client.get(f"/api/tickets/{t['id']}").json()
                if aktuell["ki"] and aktuell["ki"].get("prioritaet") and not aktuell.get("ki_bewertung_laeuft"):
                    break
                time.sleep(0.05)
            self.assertTrue(aktuell["ki"]["prioritaet"])
            self.assertEqual(aktuell["prioritaet_quelle"], "ki")
            self.assertTrue(client.get("/api/status").json()["auto_bewertung"])


if __name__ == "__main__":
    unittest.main()
