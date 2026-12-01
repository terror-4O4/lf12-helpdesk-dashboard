"""Fragen zur Ticketliste zählt die Anwendung selbst, ohne Sprachmodell."""

import unittest
from contextlib import ExitStack
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app, ticketliste

KUNDEN = [
    {"kunde": "logistik", "name": "Logistik-Firma AG"},
    {"kunde": "steuerbuero", "name": "Steuerberatung PartG mbB"},
    {"kunde": "bau", "name": "Bauunternehmen GmbH"},
]


def t(nr, status="neu", prioritaet=None, kunde="logistik", zugewiesen_an=None, titel="Drucker", **mehr):
    return {"id": nr, "status": status, "prioritaet": prioritaet, "kunde": kunde,
            "zugewiesen_an": zugewiesen_an, "titel": titel, "beschreibung": "", **mehr}


TICKETS = [
    t(1, prioritaet="sehr_hoch", titel="Lagerdrucker druckt nicht"),
    t(2, prioritaet="hoch", kunde="bau", zugewiesen_an="marlon", titel="VPN auf dem Notebook"),
    t(3, status="in_bearbeitung", prioritaet="mittel", zugewiesen_an="jennan"),
    t(4, status="geschlossen", prioritaet="sehr_hoch"),
    t(5, kunde="steuerbuero"),
    t(6, prioritaet="niedrig", kunde=None, ki={"spam": True}, titel="Nur heute: Toner"),
    t(7, status="warten_auf_kunde", prioritaet="sehr_hoch", spam_entscheidung="kein_spam", ki={"spam": True}),
]


def antwort(frage, kontext=None):
    return ticketliste.antwort(frage, TICKETS, KUNDEN, kontext)


class ErkennungTest(unittest.TestCase):
    def test_fragen_nach_mehreren_tickets(self):
        for frage in ["Wie viele Tickets sind aktuell mit der Priorität Sehr hoch eingestuft?",
                      "Welche Tickets sind nicht zugewiesen?", "Gibt es Tickets zu VPN?",
                      "Zeig mir die dringenden Tickets", "Anzahl der Tickets von Marlon",
                      "Wie viele offene Tickets hat dieser Kunde?"]:
            with self.subTest(frage=frage):
                self.assertTrue(ticketliste.ist_listenfrage(frage))

    def test_andere_fragen_bleiben_beim_bisherigen_ablauf(self):
        # Fallsuche, Messwerte und Fragen zum offenen Ticket ändern sich nicht
        for frage in ["Gibt es ähnliche gelöste Tickets?", "Gibt es einen ähnlichen gelösten Fall?",
                      "Wie viele GB sind auf dem Postfach frei?", "Was ist der nächste Schritt?",
                      "Wie hoch ist die Auslastung?", "Was steht in den Tickets?",
                      "Wie ändere ich die Priorität dieses Tickets?"]:
            with self.subTest(frage=frage):
                self.assertFalse(ticketliste.ist_listenfrage(frage))


class AntwortTest(unittest.TestCase):
    def test_zaehlt_offene_tickets_ohne_spam(self):
        r = antwort("Wie viele Tickets sind aktuell mit der Priorität Sehr hoch eingestuft?")
        # #4 ist geschlossen; #7 zählt, weil der Support den Spamverdacht verworfen hat
        self.assertEqual((r["anzahl"], r["modus"], r["filter"]), (2, "ticketliste", {"prioritaet": "sehr_hoch"}))
        self.assertIn("**2 offene Tickets** mit Priorität Sehr hoch.", r["antwort"])
        self.assertIn("#1 Lagerdrucker druckt nicht (Logistik-Firma AG, Sehr hoch)", r["antwort"])
        self.assertIsNone(r["tokens"])

    def test_dringend_heisst_sehr_hoch_und_hoch(self):
        for frage in ["Welche Tickets sind sehr hoch und hoch?", "Zeig mir die dringenden Tickets"]:
            with self.subTest(frage=frage):
                self.assertEqual(antwort(frage)["filter"], {"prioritaet": "dringend"})
                self.assertEqual(antwort(frage)["anzahl"], 3)
        self.assertEqual(antwort("Welche Tickets haben hohe Priorität?")["filter"], {"prioritaet": "hoch"})

    def test_kunde_bearbeiter_status_und_stichwort(self):
        self.assertEqual(antwort("Welche offenen Tickets hat die Logistik-Firma?")["filter"], {"kunde": "logistik"})
        self.assertEqual(antwort("Tickets vom Steuerbüro anzeigen")["filter"], {"kunde": "steuerbuero"})
        self.assertEqual(antwort("Wie viele Tickets hat Marlon?")["filter"], {"bearbeiter": "marlon"})
        self.assertEqual(antwort("Welche Tickets sind nicht zugewiesen?")["anzahl"], 3)
        self.assertEqual(antwort("Wie viele Tickets warten auf den Kunden?")["filter"],
                         {"status": "warten_auf_kunde"})
        geschlossen = antwort("Wie viele Tickets sind geschlossen?")
        self.assertEqual((geschlossen["anzahl"], geschlossen["filter"]), (1, {"status": "geschlossen"}))
        self.assertIn("**1 geschlossenes Ticket**.", geschlossen["antwort"])
        # "insgesamt" wie "Alle inkl. geschlossen" im Dashboard, dort zählt auch Spam mit
        self.assertEqual(antwort("Wie viele Tickets gibt es insgesamt?")["anzahl"], 7)
        vpn = antwort("Gibt es Tickets zu VPN?")
        self.assertEqual((vpn["anzahl"], vpn["filter"]), (1, {"suche": "VPN"}))

    def test_kunde_aus_dem_offenen_ticket(self):
        r = antwort("Wie viele offene Tickets hat dieser Kunde?", kontext="bau")
        self.assertEqual((r["anzahl"], r["filter"]), (1, {"kunde": "bau"}))

    def test_spam_und_sla_verweisen_auf_die_passende_ansicht(self):
        spam = antwort("Wie viele Spam-Tickets gibt es?")
        self.assertEqual((spam["anzahl"], spam["filter"]), (1, {"ansicht": "spam"}))
        sla = antwort("Welche Tickets haben die SLA überschritten?")
        self.assertEqual(sla["filter"], {"sla": "rot"})
        self.assertIn("rechnet das Dashboard", sla["antwort"])
        self.assertNotIn("**", sla["antwort"])

    def test_lange_listen_werden_gekuerzt(self):
        viele = [t(100 + i, prioritaet="hoch") for i in range(11)]
        r = ticketliste.antwort("Welche Tickets haben hohe Priorität?", viele, KUNDEN)
        self.assertEqual(r["antwort"].count("\n- #"), ticketliste.MAX_AUFGEZAEHLT)
        self.assertIn("… und 3 weitere, siehe Liste.", r["antwort"])


class SchnittstelleTest(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.client = stack.enter_context(TestClient(app.app))
        stack.enter_context(patch.object(app, "lade_tickets", return_value=TICKETS))
        stack.enter_context(patch.object(app, "lade_kunden", return_value=KUNDEN))
        # Kein Modellaufruf für Fragen zur Ticketliste, auch nicht im Echtbetrieb
        stack.enter_context(patch.object(app, "KI_MOCK", False))
        self.modell = stack.enter_context(patch.object(app, "frage_llama", side_effect=AssertionError("kein Modell")))

    def test_allgemeine_frage_zur_ticketliste(self):
        r = self.client.post("/api/ki/frage", json={"frage": "Wie viele Tickets haben Priorität sehr hoch?"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual((r.json()["modus"], r.json()["anzahl"]), ("ticketliste", 2))
        self.modell.assert_not_called()

    def test_frage_im_ticket_nutzt_dessen_kunden(self):
        r = self.client.post("/api/tickets/2/frage", json={"frage": "Wie viele offene Tickets hat dieser Kunde?"})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual((r.json()["modus"], r.json()["filter"]), ("ticketliste", {"kunde": "bau"}))
        self.modell.assert_not_called()


if __name__ == "__main__":
    unittest.main()
