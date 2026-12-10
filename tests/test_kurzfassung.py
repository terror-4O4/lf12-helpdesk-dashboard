"""Kurzfassung langer Nachrichten (F): Schutzprüfungen, einmal erzeugen und speichern."""

import json
import unittest
from contextlib import contextmanager
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import app, kurzfassung

LANG = ("Seit Montag können wir an drei Arbeitsplätzen nicht drucken. Die Meldung lautet Fehler 0x0000011b. "
        "Wir haben neu gestartet. Bis zum 15.12. müssen Abschlüsse raus. Rückruf unter 0611 123456. ") * 6
TICKET = {"id": 1044, "kunde": "steuerbuero", "titel": "Drucken geht nicht", "beschreibung": LANG}
KUNDE = {"kunde": "steuerbuero", "ansprechpartner": "Frau Beispiel"}


def modell_antwortet(stichpunkte, gesehen=None):
    def modell(nachrichten, antwortformat=None, temperatur=0, **_):
        if gesehen is not None:
            gesehen.append(nachrichten[-1]["content"])
        return json.dumps({"stichpunkte": stichpunkte}, ensure_ascii=False), 42
    return modell


GUT = ["An drei Arbeitsplätzen kein Druck seit Montag, Fehler 0x0000011b.",
       "Neustart hat nicht geholfen.", "Frist 15.12. für Abschlüsse."]


class PruefungTest(unittest.TestCase):
    def test_gute_kurzfassung(self):
        self.assertTrue(kurzfassung.stichpunkte_brauchbar(GUT, LANG))

    def test_abgelehnt(self):
        faelle = {
            "erfundene Zahl": [*GUT[:2], "Frist 20.12. für Abschlüsse."],
            "Telefonnummer": [*GUT[:2], "Rückruf unter 0611 123456."],
            "Platzhalter": [*GUT[:2], "Rückruf unter [Telefonnummer]."],
            "zu wenig": GUT[:1],
            "Gedankenstrich": [*GUT[:2], "Frist 15.12. – dringend."],
        }
        for name, punkte in faelle.items():
            with self.subTest(name):
                self.assertFalse(kurzfassung.stichpunkte_brauchbar(punkte, LANG))

    def test_pruefwert_und_gueltigkeit(self):
        eintrag = {"pruefwert": kurzfassung.pruefwert(LANG)}
        self.assertTrue(kurzfassung.gueltig(eintrag, LANG))
        self.assertFalse(kurzfassung.gueltig(eintrag, LANG + " Nachtrag"))
        self.assertFalse(kurzfassung.gueltig(None, LANG))

    def test_modell_bekommt_geschwaerzten_text(self):
        gesehen = []
        eintrag, _ = kurzfassung.erzeugen(TICKET, modell_antwortet(GUT, gesehen), ("Frau Beispiel",))
        self.assertEqual(eintrag["modus"], "llama")
        self.assertNotIn("0611 123456", gesehen[0])
        self.assertEqual(eintrag["stichpunkte"], GUT)


class EndpunktTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app.app)
        self.liste = [dict(TICKET)]

    @contextmanager
    def umgebung(self, modell, **schalter):
        @contextmanager
        def aktualisierung():
            yield self.liste
        werte = {"KI_KURZFASSUNG": True, "KI_MOCK": False, "KURZFASSUNG_AB": 800, **schalter}
        with patch.multiple(app, **werte), patch.object(app, "lade_tickets", lambda: self.liste), \
                patch.object(app, "lade_kunden", lambda: [KUNDE]), \
                patch.object(app, "ticket_aktualisierung", aktualisierung), \
                patch.object(app, "frage_llama", modell):
            yield

    def post(self):
        return self.client.post("/api/tickets/1044/kurzfassung").json()

    def test_einmal_erzeugen_dann_gespeichert(self):
        aufrufe = []
        with self.umgebung(modell_antwortet(GUT, aufrufe)):
            erst = self.post()
            zweit = self.post()
        self.assertEqual(erst["modus"], "llama")
        self.assertTrue(erst["gespeichert"])
        self.assertEqual(zweit["stichpunkte"], GUT)
        self.assertEqual(len(aufrufe), 1)
        self.assertEqual(self.liste[0]["kurzfassung"]["pruefwert"], kurzfassung.pruefwert(LANG))
        self.assertEqual(set(self.liste[0]["kurzfassung"]), {"pruefwert", "erzeugt_am", "stichpunkte", "modus"})

    def test_kurze_nachricht_ohne_modell(self):
        self.liste[0]["beschreibung"] = "Drucker druckt nicht."
        with self.umgebung(modell_antwortet(GUT)) as _:
            self.assertEqual(self.post(), {"aktiv": True, "lang": False, "zeichen": 21})

    def test_fehlschlag_wird_nicht_gespeichert(self):
        def kaputt(*_, **__):
            raise HTTPException(503, "nicht erreichbar")
        for modell in (modell_antwortet(["Frist 20.12.", "Neustart"]), kaputt):
            with self.subTest(modell=modell), self.umgebung(modell):
                antwort = self.post()
                self.assertEqual(antwort["modus"], "vorlage")
                self.assertIn("hinweis", antwort)
                self.assertNotIn("kurzfassung", self.liste[0])

    def test_mock_und_schalter(self):
        with self.umgebung(modell_antwortet(GUT), KI_MOCK=True):
            antwort = self.post()
        self.assertEqual(antwort["modus"], "mock")
        self.assertFalse(antwort["gespeichert"])
        self.assertNotIn("kurzfassung", self.liste[0])
        with self.umgebung(modell_antwortet(GUT), KI_KURZFASSUNG=False):
            self.assertEqual(self.post(), {"aktiv": False})


if __name__ == "__main__":
    unittest.main()
