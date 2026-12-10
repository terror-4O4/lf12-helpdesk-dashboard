"""Fremdsprachige Tickets (O): Erkennung ohne KI, Übersetzung und Antwort mit Prüfung."""

import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import app, fremdsprache

KUNDE = {"kunde": "logistik", "name": "Logistik-Firma AG", "ansprechpartner": "Frau Muster"}
TICKET_EN = {
    "id": 1041, "kunde": "logistik", "status": "neu", "titel": "Scanner app closes right after login",
    "beschreibung": "Hello, since this morning the scanner app on two of our handheld devices closes right after login. "
                    "The error message says \"Sync failed (code 0x80070005)\". Our night shift starts at 10 pm.",
    "ki": {"kategorie": "Software"},
}


def modell_antwortet(*antworten):
    def modell(nachrichten, antwortformat=None, temperatur=0.3, **_):
        modell.aufrufe.append((nachrichten, antwortformat))
        a = antworten[min(len(modell.aufrufe) - 1, len(antworten) - 1)]
        return (a if isinstance(a, str) else json.dumps(a, ensure_ascii=False), 30)
    modell.aufrufe = []
    return modell


class ErkennungTest(unittest.TestCase):
    def test_sprachen(self):
        self.assertEqual(fremdsprache.erkenne_sprache(TICKET_EN["beschreibung"]), "en")
        self.assertEqual(fremdsprache.erkenne_sprache(
            "Bonjour, depuis hier l'imprimante n'imprime plus. Les documents restent dans la file. Merci de votre aide."), "fr")
        self.assertEqual(fremdsprache.erkenne_sprache(
            "Seit heute früh startet Outlook nicht mehr. Wir haben den PC neu gestartet."), "de")
        # Englische Fachwörter im deutschen Text machen kein englisches Ticket
        self.assertEqual(fremdsprache.erkenne_sprache(
            "Das Update für Teams ist nicht durch, der Sync bricht mit dem Error ab und wir können nicht arbeiten."), "de")
        self.assertEqual(fremdsprache.erkenne_sprache(""), "de")


class UebersetzungTest(unittest.TestCase):
    def test_gute_uebersetzung(self):
        modell = modell_antwortet({"titel": "Scanner-App schließt sich direkt nach der Anmeldung",
                                   "beschreibung": "Hallo, seit heute Morgen schließt sich die Scanner-App auf zwei Handgeräten direkt nach der Anmeldung. "
                                                   "Die Fehlermeldung lautet \"Sync failed (code 0x80070005)\". Unsere Nachtschicht beginnt um 10 pm."})
        ergebnis, _ = fremdsprache.uebersetzen(TICKET_EN, "en", modell)
        self.assertIn("0x80070005", ergebnis["beschreibung"])

    def test_veraenderte_zahl_oder_luecke_wird_abgelehnt(self):
        for beschreibung in (
            "Die Fehlermeldung lautet \"Sync failed (code 0x80070005)\". Unsere Nachtschicht beginnt um 22 Uhr.",
            "Die Scanner-App schließt sich. Bitte helfen.",
        ):
            with self.subTest(beschreibung=beschreibung[:30]):
                modell = modell_antwortet({"titel": "Scanner-App", "beschreibung": beschreibung})
                self.assertIsNone(fremdsprache.uebersetzen(TICKET_EN, "en", modell)[0])


class AntwortTest(unittest.TestCase):
    def test_anrede_und_signatur_je_sprache(self):
        self.assertEqual(fremdsprache.anrede("en", "Frau Muster"), "Dear Ms Muster,")
        self.assertEqual(fremdsprache.anrede("fr", "Herr Beispiel"), "Monsieur Beispiel,")
        self.assertEqual(fremdsprache.anrede("en", None), "Dear Sir or Madam,")
        text = fremdsprache.zusammensetzen("en", None, "Thank you.", ["Since when?"], "Marlon")
        self.assertTrue(text.endswith("1. Since when?\n\nKind regards\n\nMarlon\nYour IT Support"))

    def test_anzahl_der_rueckfragen_muss_stimmen(self):
        gut = modell_antwortet({"mittelteil": "Thank you for your message.", "rueckfragen": ["A?", "B?"]})
        self.assertIsNotNone(fremdsprache.antwort_uebersetzen("Danke.", ["A?", "B?"], "en", gut)[0])
        schlecht = modell_antwortet({"mittelteil": "Thank you for your message.", "rueckfragen": ["A?"]})
        self.assertIsNone(fremdsprache.antwort_uebersetzen("Danke.", ["A?", "B?"], "en", schlecht)[0])
        self.assertEqual(gut.aufrufe[0][1]["json_schema"]["schema"]["properties"]["rueckfragen"]["minItems"], 2)


class EndpunktTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app.app)
        app._uebersetzungen.clear()

    def patches(self, ticket=TICKET_EN, **schalter):
        werte = {"KI_MOCK": False, "KI_FREMDSPRACHE": True, "KI_ANTWORTENTWURF": True, "KI_FEHLENDE_ANGABEN": False, **schalter}
        return (patch.object(app, "lade_tickets", lambda: [ticket]), patch.object(app, "lade_kunden", lambda: [KUNDE]),
                patch.multiple(app, **werte))

    def test_deutsch_ohne_ki_und_schalter_aus(self):
        de = {**TICKET_EN, "titel": "Outlook startet nicht", "beschreibung": "Seit heute früh startet Outlook nicht mehr, wir haben den PC neu gestartet."}
        a, b, c = self.patches(de)
        with a, b, c, patch.object(app, "frage_llama", modell_antwortet("sollte nicht kommen")) as modell:
            self.assertEqual(self.client.post("/api/tickets/1041/uebersetzung").json()["sprache"], "de")
            self.assertEqual(modell.aufrufe, [])
        a, b, c = self.patches(KI_FREMDSPRACHE=False)
        with a, b, c:
            self.assertEqual(self.client.post("/api/tickets/1041/uebersetzung").json(), {"aktiv": False})

    def test_uebersetzung_wird_zwischengespeichert(self):
        modell = modell_antwortet({"titel": "Scanner-App schließt sich",
                                   "beschreibung": "Seit heute Morgen schließt sich die Scanner-App auf zwei Handgeräten direkt nach der Anmeldung. "
                                                   "Fehlermeldung: \"Sync failed (code 0x80070005)\". Die Nachtschicht beginnt um 10 pm."})
        a, b, c = self.patches()
        with a, b, c, patch.object(app, "frage_llama", modell):
            erst = self.client.post("/api/tickets/1041/uebersetzung").json()
            zweit = self.client.post("/api/tickets/1041/uebersetzung").json()
        self.assertEqual((erst["modus"], erst["sprache_name"]), ("llama", "Englisch"))
        self.assertEqual(erst, zweit)
        self.assertEqual(len(modell.aufrufe), 1)

    def test_antwort_in_kundensprache_mit_kontrollfassung(self):
        modell = modell_antwortet(
            {"mittelteil": "vielen Dank für Ihre Nachricht zur Scanner-App. Wir sehen uns das an."},
            {"mittelteil": "thank you for your message about the scanner app. We are looking into it.", "rueckfragen": []})
        a, b, c = self.patches()
        with a, b, c, patch.object(app, "frage_llama", modell):
            e = self.client.post("/api/tickets/1041/antwortentwurf", json={"mitarbeiter": "Marlon"}).json()
        self.assertEqual(e["sprache"], "en")
        self.assertTrue(e["text"].startswith("Dear Ms Muster,\n\nThank you"))
        self.assertTrue(e["kontrolle"].startswith("Sehr geehrte Frau Muster,\n\nvielen Dank"))

    def test_antwort_ohne_uebersetzung_bleibt_deutsch(self):
        def kaputt(*_, **__):
            raise HTTPException(502, "KI nicht erreichbar")
        a, b, c = self.patches()
        with a, b, c, patch.object(app, "frage_llama", kaputt):
            e = self.client.post("/api/tickets/1041/antwortentwurf", json={}).json()
        self.assertTrue(e["text"].startswith("Sehr geehrte Frau Muster,"))
        self.assertNotIn("kontrolle", e)
        self.assertIn("Kundensprache nicht möglich", e["hinweis"])


if __name__ == "__main__":
    unittest.main()
