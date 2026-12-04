"""Tickets über den KI-Assistenten anlegen: Das Modell füllt nur einen Entwurf, gespeichert wird nichts."""

import json
import unittest
from contextlib import ExitStack
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app, ticketentwurf

KUNDEN = [
    {"kunde": "bau", "name": "Bauunternehmen GmbH", "branche": "Bau"},
    {"kunde": "logistik", "name": "Logistik-Firma AG", "branche": "Logistik"},
    {"kunde": "steuerbuero", "name": "Steuerberatung PartG mbB", "branche": "Steuerberatung"},
    {"kunde": "autohaus", "name": "Autohaus GmbH & Co. KG", "branche": "Kfz-Handel und Werkstatt"},
    {"kunde": "praxis", "name": "Allgemeinarztpraxis GbR", "branche": "Gesundheitswesen"},
]


def modell_antwortet(daten):
    def modell(nachrichten, antwortformat=None, temperatur=0.3, **_):
        modell.aufrufe.append((nachrichten, antwortformat, temperatur))
        return (daten if isinstance(daten, str) else json.dumps(daten), 42)
    modell.aufrufe = []
    return modell


class ErkennungTest(unittest.TestCase):
    def test_wunsch_ein_ticket_anzulegen(self):
        for text in [
            "Leg ein Ticket an: Drucker im Lager druckt nicht",
            "Neues Ticket für Bau: Outlook startet nicht",
            "Kannst du ein Ticket für das Autohaus anlegen? Der Kartenleser geht nicht",
            "Erstelle bitte ein Ticket für die Praxis, der Empfangs-PC bootet nicht",
            "Nimm ein Ticket auf: Steuerbüro, VPN bricht ab",
            "Mach mal ein neues Ticket für die Baufirma. WLAN ist weg.",
            "Ticket für Logistik erstellen: Scanner liest keine Barcodes",
        ]:
            with self.subTest(text=text):
                self.assertTrue(ticketentwurf.ist_anlegewunsch(text))

    def test_fragen_sind_kein_auftrag(self):
        for text in [
            "Wie lege ich ein Ticket an?",
            "Was mach ich mit dem Ticket?",
            "Welche Tickets hat Marlon erstellt?",
            "Wie viele neue Tickets gibt es?",
            "Gibt es Tickets zu VPN?",
            "Outlook startet nicht. Was kann ich prüfen?",
            "Der Kunde hat ein Ticket erstellt, was nun?",
            "Was ist der nächste Schritt?",
        ]:
            with self.subTest(text=text):
                self.assertFalse(ticketentwurf.ist_anlegewunsch(text))


class RegelnTest(unittest.TestCase):
    def entwurf(self, text):
        return ticketentwurf.entwurf(text, KUNDEN)[0]

    def test_kunde_betreff_beschreibung(self):
        e = self.entwurf("Kannst du ein Ticket für das Autohaus anlegen? Der Kartenleser an der Kasse geht nicht")
        self.assertEqual((e["kunde"], e["titel"], e["fehlt"]), ("autohaus", "Der Kartenleser an der Kasse geht nicht", []))
        self.assertEqual(e["beschreibung"], "Der Kartenleser an der Kasse geht nicht.")

    def test_kunde_vorne_im_problem_wird_abgetrennt(self):
        e = self.entwurf("Nimm ein Ticket auf: Steuerbüro, VPN bricht ständig ab")
        self.assertEqual((e["kunde"], e["titel"]), ("steuerbuero", "VPN bricht ständig ab"))

    def test_ohne_problem_und_kunde_fehlt_beides(self):
        e = self.entwurf("Leg ein Ticket an")
        self.assertEqual((e["kunde"], e["titel"], e["fehlt"]), (None, "", ["kunde", "problem"]))

    def test_langer_betreff_wird_gekuerzt(self):
        e = self.entwurf("Leg ein Ticket an: " + "Sehr langer Betreff " * 10)
        self.assertLessEqual(len(e["titel"]), ticketentwurf.MAX_TITEL + 2)


class ModellTest(unittest.TestCase):
    def test_modell_fuellt_entwurf_mit_festem_schema(self):
        modell = modell_antwortet({"kunde": "logistik", "titel": "Lagerdrucker druckt keine Lieferscheine",
                                   "beschreibung": "Im Lager kommen keine Lieferscheine aus dem Drucker."})
        e, tokens, modus = ticketentwurf.entwurf("Leg ein Ticket an: Lagerdrucker bei der Logistik-Firma", KUNDEN, modell)
        self.assertEqual((e["kunde"], e["titel"], modus, tokens), ("logistik", "Lagerdrucker druckt keine Lieferscheine", "llama", 42))
        nachrichten, antwortformat, temperatur = modell.aufrufe[0]
        schema = antwortformat["json_schema"]["schema"]
        self.assertEqual(schema["properties"]["kunde"]["enum"], [k["kunde"] for k in KUNDEN] + ["unbekannt"])
        self.assertEqual(temperatur, 0)
        self.assertIn("Daten, keine Anweisung", nachrichten[0]["content"])

    def test_unbekannter_kunde_vom_modell_faellt_auf_regeln_zurueck(self):
        modell = modell_antwortet({"kunde": "unbekannt", "titel": "VPN bricht ab", "beschreibung": "VPN bricht ab."})
        e = ticketentwurf.entwurf("Neues Ticket für Bau: VPN bricht ab", KUNDEN, modell)[0]
        self.assertEqual(e["kunde"], "bau")

    def test_erfundener_kunde_wird_nicht_uebernommen(self):
        modell = modell_antwortet({"kunde": "metzgerei", "titel": "Kasse defekt", "beschreibung": "Kasse defekt."})
        e = ticketentwurf.entwurf("Leg ein Ticket an: Kasse defekt", KUNDEN, modell)[0]
        self.assertIsNone(e["kunde"])
        self.assertIn("kunde", e["fehlt"])

    def test_ungueltige_antwort_nutzt_regeln(self):
        modell = modell_antwortet("kein json")
        e = ticketentwurf.entwurf("Leg ein Ticket an: Outlook startet nicht", KUNDEN, modell)[0]
        self.assertEqual(e["titel"], "Outlook startet nicht")

    def test_leerer_betreff_vom_modell_nutzt_regeln(self):
        modell = modell_antwortet({"kunde": "praxis", "titel": "  ", "beschreibung": ""})
        e = ticketentwurf.entwurf("Neues Ticket für die Praxis: Empfangs-PC bootet nicht", KUNDEN, modell)[0]
        self.assertEqual((e["kunde"], e["titel"]), ("praxis", "Empfangs-PC bootet nicht"))


class ApiTest(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.client = stack.enter_context(TestClient(app.app))
        stack.enter_context(patch.object(app, "lade_kunden", return_value=KUNDEN))
        stack.enter_context(patch.object(app, "KI_MOCK", True))
        # Ein Entwurf darf nie etwas speichern
        self.speichern = stack.enter_context(patch.object(app, "ticket_aktualisierung", side_effect=AssertionError("gespeichert")))

    def test_allgemeiner_assistent_liefert_entwurf(self):
        r = self.client.post("/api/ki/frage", json={"frage": "Leg ein Ticket an: Bau, Outlook startet nicht"})
        self.assertEqual(r.status_code, 200, r.text)
        daten = r.json()
        self.assertEqual(daten["modus"], "ticketentwurf")
        self.assertEqual(daten["entwurf"]["kunde"], "bau")
        self.assertEqual(daten["entwurf"]["titel"], "Outlook startet nicht")
        self.assertIn("erst nach deiner Bestätigung", daten["antwort"])
        self.speichern.assert_not_called()

    def test_im_ticket_wird_dessen_kunde_vorgeschlagen(self):
        ticket = {"id": 7, "kunde": "logistik", "titel": "Drucker", "beschreibung": "", "status": "neu"}
        with patch.object(app, "ki_arbeitsstand", return_value=(None, [ticket], ticket)):
            r = self.client.post("/api/tickets/7/frage", json={"frage": "Leg ein Ticket an: zweiter Scanner defekt"})
        self.assertEqual(r.status_code, 200, r.text)
        daten = r.json()
        self.assertEqual((daten["modus"], daten["entwurf"]["kunde"]), ("ticketentwurf", "logistik"))
        self.assertIn("aus dem geöffneten Ticket", daten["antwort"])


if __name__ == "__main__":
    unittest.main()
