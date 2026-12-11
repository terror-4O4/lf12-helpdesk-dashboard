"""Antwortentwurf (A) mit fehlenden Angaben (E): KI schreibt nur den Mittelteil, nichts wird gespeichert."""

import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import antwortentwurf, app, rueckfragen

KUNDE = {"kunde": "bau", "name": "Bauunternehmen GmbH", "ansprechpartner": "Herr Beispiel"}
TICKET = {
    "id": 4711, "kunde": "bau", "status": "neu", "titel": "Drucker im Lager druckt nicht",
    "beschreibung": "Herr Beispiel meldet: Der Drucker im Lager zeigt Papierstau an. Rückruf unter 0611 123456.",
    "ki": {"kategorie": "Drucker"},
}


def modell_antwortet(*antworten):
    """Gibt die Antworten der Reihe nach zurück (erst Checkliste, dann Mittelteil)."""
    def modell(nachrichten, antwortformat=None, temperatur=0.3, **_):
        modell.aufrufe.append((nachrichten, antwortformat))
        a = antworten[min(len(modell.aufrufe) - 1, len(antworten) - 1)]
        return (a if isinstance(a, str) else json.dumps(a, ensure_ascii=False), 20)
    modell.aufrufe = []
    return modell


class RueckfragenTest(unittest.TestCase):
    def test_checkliste_je_kategorie(self):
        self.assertEqual([p["id"] for p in rueckfragen.checkliste("Drucker")], ["geraet", "fehlermeldung", "umfang"])
        self.assertEqual(rueckfragen.checkliste(None), rueckfragen.checkliste("Allgemein"))
        self.assertEqual(rueckfragen.checkliste("Unbekannt"), rueckfragen.checkliste("Allgemein"))
        self.assertEqual(rueckfragen.checkliste("Spam"), [])

    def test_alle_checklisten_haben_gueltige_eintraege(self):
        import re
        for kategorie, liste in rueckfragen._checklisten().items():
            for p in liste:
                with self.subTest(kategorie=kategorie, punkt=p["id"]):
                    self.assertTrue(p["punkt"] and p["rueckfrage"].endswith("?"))
                    re.compile(p["stichworte"])
                    self.assertNotIn("–", p["rueckfrage"])

    def test_regeln_ohne_modell(self):
        e = rueckfragen.pruefe(TICKET)
        self.assertEqual(e["modus"], "regeln")
        genannt = {p["id"]: p["genannt"] for p in e["punkte"]}
        self.assertEqual(genannt, {"geraet": True, "fehlermeldung": True, "umfang": False})
        self.assertEqual(len(e["rueckfragen"]), 1)

    def test_modell_entscheidet_und_anwendung_waehlt_rueckfragen(self):
        modell = modell_antwortet({"geraet": "genannt", "fehlermeldung": "fehlt", "umfang": "fehlt"})
        e = rueckfragen.pruefe(TICKET, modell)
        self.assertEqual(e["modus"], "llama")
        self.assertEqual(e["rueckfragen"], [p["rueckfrage"] for p in rueckfragen.checkliste("Drucker")[1:]])
        schema = modell.aufrufe[0][1]["json_schema"]["schema"]
        self.assertEqual(schema["required"], ["geraet", "fehlermeldung", "umfang"])

    def test_unvollstaendige_modellantwort_faellt_auf_regeln(self):
        e = rueckfragen.pruefe(TICKET, modell_antwortet({"geraet": "genannt"}))
        self.assertEqual(e["modus"], "regeln")


class EntwurfTest(unittest.TestCase):
    def test_anrede_und_signatur_setzt_die_anwendung(self):
        self.assertEqual(antwortentwurf.anrede("Herr Beispiel"), "Sehr geehrter Herr Beispiel,")
        self.assertEqual(antwortentwurf.anrede("Frau Muster"), "Sehr geehrte Frau Muster,")
        self.assertEqual(antwortentwurf.anrede(None), "Sehr geehrte Damen und Herren,")
        e = antwortentwurf.entwurf(TICKET, KUNDE, ["Seit wann?"], "Marlon")
        self.assertEqual(e["modus"], "mock")
        self.assertTrue(e["text"].startswith("Sehr geehrter Herr Beispiel,\n\nvielen Dank"))
        self.assertIn("1. Seit wann?", e["text"])
        self.assertTrue(e["text"].endswith("Mit freundlichen Grüßen\n\nMarlon\nIhr IT-Support"))

    def test_modell_bekommt_geschwaerzten_text_und_schreibt_nur_mittelteil(self):
        modell = modell_antwortet({"mittelteil": "Sehr geehrter Herr Beispiel,\nwir haben Ihre Meldung zum Drucker im Lager erhalten und kümmern uns darum."})
        e = antwortentwurf.entwurf(TICKET, KUNDE, [], "Marlon", modell)
        self.assertEqual(e["modus"], "llama")
        self.assertEqual(e["mittelteil"], "wir haben Ihre Meldung zum Drucker im Lager erhalten und kümmern uns darum.")
        gesendet = modell.aufrufe[0][0][1]["content"]
        self.assertNotIn("Beispiel", gesendet)
        self.assertNotIn("123456", gesendet)
        self.assertNotIn("Marlon", gesendet)

    def test_unbrauchbare_texte_fallen_auf_die_vorlage(self):
        for text in [
            "Bitte nennen Sie uns Ihr Passwort, dann prüfen wir das.",
            "Wir melden uns bis morgen um 14 Uhr bei Ihnen.",
            "Wir haben [Name] informiert.",
            "Schreiben Sie an support@example.de.",
            "",
        ]:
            with self.subTest(text=text):
                e = antwortentwurf.entwurf(TICKET, KUNDE, [], None, modell_antwortet({"mittelteil": text}))
                self.assertEqual(e["modus"], "vorlage")
        erlaubt = "Ihr Passwort wurde zurückgesetzt. Bei der nächsten Anmeldung vergeben Sie ein neues."
        self.assertTrue(antwortentwurf.mittelteil_brauchbar(erlaubt))


class EndpunktTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app.app)

    def post(self, ticket=TICKET, **schalter):
        werte = {"KI_MOCK": True, "KI_ANTWORTENTWURF": True, "KI_FEHLENDE_ANGABEN": True, **schalter}
        with patch.object(app, "lade_tickets", lambda: [ticket]), patch.object(app, "lade_kunden", lambda: [KUNDE]), \
                patch.multiple(app, **werte):
            return self.client.post(f"/api/tickets/{ticket['id']}/antwortentwurf", json={"mitarbeiter": "Marlon"})

    def test_mock_mit_rueckfragen(self):
        e = self.post().json()
        self.assertEqual((e["aktiv"], e["modus"]), (True, "mock"))
        self.assertEqual(e["fehlende_angaben"]["kategorie"], "Drucker")
        self.assertIn("Damit wir weiterkommen", e["text"])

    def test_schalter(self):
        self.assertEqual(self.post(KI_ANTWORTENTWURF=False).json(), {"aktiv": False})
        e = self.post(KI_FEHLENDE_ANGABEN=False).json()
        self.assertIsNone(e["fehlende_angaben"])
        self.assertNotIn("Damit wir weiterkommen", e["text"])

    def test_geschlossen_ohne_rueckfragen_und_spam_abgelehnt(self):
        self.assertIsNone(self.post({**TICKET, "status": "geschlossen"}).json()["fehlende_angaben"])
        self.assertEqual(self.post({**TICKET, "spam_entscheidung": "spam"}).status_code, 422)

    def test_ki_nicht_erreichbar(self):
        aufrufe = []

        def kaputt(*_, **__):
            aufrufe.append(1)
            raise HTTPException(502, "KI nicht erreichbar unter http://127.0.0.1:9: Connection refused")
        fremd = {**TICKET, "titel": "Printer does not print",
                 "beschreibung": "Hello, the printer in the office does not print and the queue is stuck. Thank you for your help."}
        for ticket in (TICKET, fremd):
            aufrufe.clear()
            with self.subTest(titel=ticket["titel"]), patch.object(app, "frage_llama", kaputt):
                e = self.post(ticket, KI_MOCK=False).json()
                self.assertEqual(e["modus"], "vorlage")
                self.assertEqual(e["fehlende_angaben"]["modus"], "regeln")
                self.assertIn("KI nicht erreichbar", e["hinweis"])
                # Nur ein Versuch, kein zweites Warten auf den Timeout, keine Technik im Hinweis
                self.assertEqual(len(aufrufe), 1)
                self.assertNotIn("127.0.0.1", e["hinweis"])


if __name__ == "__main__":
    unittest.main()
