"""Ports und Adapter (Umbau Schritt 1): JSON und SQLite verhalten sich gleich,
die Kundendoku kommt über eine DokuQuelle, Ereignisse werden nach dem Speichern gemeldet."""

import os
import sqlite3
import subprocess
import sys
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import app, ereignisse
from backend.adapter.json_dateien import JsonTicketQuelle
from backend.adapter.markdown_doku import MarkdownDokuQuelle
from backend.adapter.sqlite_db import SqliteTicketQuelle
from backend.ports import DatenFehler, DokuQuelle, TicketQuelle

REPO = Path(__file__).resolve().parent.parent
KUNDEN = REPO / "data" / "testdaten" / "kunden.json"

BEISPIEL = [
    {"id": 1002, "kunde": "bau", "titel": "Drucker", "beschreibung": "Papierstau", "status": "neu",
     "ki": {"prioritaet": "mittel", "ursachen": [{"ursache": "Rolle", "tickets": [1001]}]},
     "statushistorie": [{"status": "neu", "seit": "2026-11-19T08:00:00"}]},
    {"id": 1001, "kunde": None, "titel": "Größe ändern", "beschreibung": "Umlaute: äöüß ✦", "status": "geschlossen",
     "ki": None, "loesungsweg": "Neu gestartet"},
]


class TicketQuelleVertrag:
    """Gleiche Prüfungen für jeden Ticket-Adapter (Vertragstest)."""

    def neue_quelle(self, ordner: Path, kunden: Path = KUNDEN) -> TicketQuelle:
        raise NotImplementedError

    def setUp(self):
        self.ordner = Path(self.enterContext(TemporaryDirectory()))
        self.quelle = self.neue_quelle(self.ordner)

    def test_ist_ein_ticketport(self):
        self.assertIsInstance(self.quelle, TicketQuelle)

    def test_ohne_arbeitskopie(self):
        self.assertFalse(self.quelle.hat_arbeitskopie())

    def test_leere_liste_ist_eine_arbeitskopie(self):
        self.quelle.schreiben([])
        self.assertTrue(self.quelle.hat_arbeitskopie())
        self.assertEqual(self.quelle.lesen(), [])

    def test_speichert_reihenfolge_und_alle_felder(self):
        self.quelle.schreiben(BEISPIEL)
        self.assertEqual(self.quelle.lesen(), BEISPIEL)
        # Auch eine neue Instanz (z. B. nach Neustart) sieht denselben Stand
        self.assertEqual(self.neue_quelle(self.ordner).lesen(), BEISPIEL)

    def test_ueberschreibt_vollstaendig(self):
        self.quelle.schreiben(BEISPIEL)
        self.quelle.schreiben(BEISPIEL[1:])
        self.assertEqual(self.quelle.lesen(), BEISPIEL[1:])

    def test_kunden(self):
        self.assertIn("bau", {k["kunde"] for k in self.quelle.kunden()})

    def test_fehlende_kunden_sind_ein_datenfehler(self):
        quelle = self.neue_quelle(self.ordner, self.ordner / "fehlt.json")
        with self.assertRaises(DatenFehler) as fehler:
            quelle.kunden()
        self.assertEqual(fehler.exception.grund, "fehlt")


class JsonTicketQuelleTest(TicketQuelleVertrag, unittest.TestCase):
    def neue_quelle(self, ordner, kunden=KUNDEN):
        return JsonTicketQuelle(ordner / "tickets.json", kunden)

    def test_ungueltiges_json_ist_ein_datenfehler(self):
        (self.ordner / "tickets.json").write_text("{kaputt", encoding="utf-8")
        with self.assertRaises(DatenFehler):
            self.quelle.lesen()


class SqliteTicketQuelleTest(TicketQuelleVertrag, unittest.TestCase):
    def neue_quelle(self, ordner, kunden=KUNDEN):
        return SqliteTicketQuelle(ordner / "tickets.sqlite", kunden)

    def test_spalten_fuer_abfragen_per_sql(self):
        self.quelle.schreiben(BEISPIEL)
        with sqlite3.connect(self.ordner / "tickets.sqlite") as db:
            zeilen = db.execute("SELECT id, kunde, status FROM tickets ORDER BY position").fetchall()
        self.assertEqual(zeilen, [(1002, "bau", "neu"), (1001, None, "geschlossen")])

    def test_fehler_beim_schreiben_laesst_alten_stand_stehen(self):
        self.quelle.schreiben(BEISPIEL)
        doppelt = [BEISPIEL[0], {**BEISPIEL[1], "id": 1002}]  # gleiche Ticketnummer zweimal
        with self.assertRaises(sqlite3.IntegrityError):
            self.quelle.schreiben(doppelt)
        self.assertEqual(self.quelle.lesen(), BEISPIEL)

    def test_gleichzeitiges_schreiben_bleibt_konsistent(self):
        varianten = [[{**BEISPIEL[0], "titel": f"Stand {n}"}] for n in range(20)]

        def schreibe(liste):
            self.neue_quelle(self.ordner).schreiben(liste)

        with ThreadPoolExecutor(8) as pool:
            list(pool.map(schreibe, varianten))
        self.assertIn(self.quelle.lesen(), varianten)

    def test_keine_datenbank_ist_ein_datenfehler(self):
        (self.ordner / "tickets.sqlite").write_text("keine Datenbank" * 100, encoding="utf-8")
        with self.assertRaises(DatenFehler):
            self.quelle.lesen()


class MarkdownDokuQuelleTest(unittest.TestCase):
    def setUp(self):
        self.quelle = MarkdownDokuQuelle(REPO / "data" / "testdaten" / "doku")

    def test_ist_ein_dokuport(self):
        self.assertIsInstance(self.quelle, DokuQuelle)

    def test_liefert_markdown_und_dateiname(self):
        dokument = self.quelle.dokument("bau")
        self.assertEqual(dokument.name, "bau.md")
        self.assertIn("## ", dokument.markdown)

    def test_unbekannt_oder_pfad_ergibt_keine_doku(self):
        for kunde in ("gibtsnicht", "", "../../.env", "bau/../praxis", "BAU"):
            with self.subTest(kunde=kunde):
                self.assertIsNone(self.quelle.dokument(kunde))


class EreignisbusTest(unittest.TestCase):
    def test_melden_an_abonnenten_und_alle(self):
        bus, erhalten = ereignisse.Ereignisbus(), []
        bus.abonnieren("ticket_angelegt", lambda name, **d: erhalten.append(("einzeln", name, d)))
        bus.abonnieren("*", lambda name, **d: erhalten.append(("alle", name, d)))
        bus.melden("ticket_angelegt", ticket_id=1)
        bus.melden("anderes")
        self.assertEqual(erhalten, [("einzeln", "ticket_angelegt", {"ticket_id": 1}),
                                    ("alle", "ticket_angelegt", {"ticket_id": 1}),
                                    ("alle", "anderes", {})])

    def test_fehler_eines_abonnenten_stoert_nicht(self):
        bus, erhalten = ereignisse.Ereignisbus(), []

        def kaputt(name, **daten):
            raise RuntimeError("Abonnent defekt")

        bus.abonnieren("x", kaputt)
        bus.abonnieren("x", lambda name, **d: erhalten.append(name))
        with self.assertLogs(ereignisse.protokoll, "ERROR"):
            bus.melden("x")
        self.assertEqual(erhalten, ["x"])

    def test_abbestellen(self):
        bus, erhalten = ereignisse.Ereignisbus(), []

        def merken(name, **daten):
            erhalten.append(name)

        bus.abonnieren("x", merken)
        bus.abbestellen("x", merken)
        bus.melden("x")
        self.assertEqual(erhalten, [])


def api_ablauf(client: TestClient) -> list:
    """Typischer Ablauf im Dashboard, Antworten ohne Zeitangaben."""
    ablauf = [client.post("/api/testdaten/zuruecksetzen"), client.get("/api/tickets")]
    ablauf.append(client.post("/api/tickets", json={"kunde": "bau", "titel": "Monitor flackert",
                                                     "beschreibung": "Seit heute."}))
    adr = f"/api/tickets/{ablauf[-1].json()['id']}"
    ablauf += [
        client.patch(adr, json={"prioritaet": "hoch", "zugewiesen_an": "linus"}),
        client.patch(adr, json={"status": "geschlossen"}),
        client.patch(adr, json={"status": "geschlossen", "loesungsweg": "Kabel getauscht"}),
        client.post(adr + "/analyse"),
        client.get("/api/tickets?kunde=bau"),
        client.get("/api/kunden/bau/doku"),
        client.get("/api/tickets/1001/doku"),
        client.post("/api/testdaten/ergaenzen"),
        client.get("/api/tickets"),
    ]

    def ohne_zeit(x):
        if isinstance(x, dict):
            return {k: ohne_zeit(v) for k, v in x.items() if k not in {"dauer_ms"}}
        if isinstance(x, list):
            return [ohne_zeit(v) for v in x]
        return x

    return [(r.status_code, ohne_zeit(r.json())) for r in ablauf]


class AppMitAdapterTest(unittest.TestCase):
    def setUp(self):
        self.ordner = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.object(app, "LAUFZEIT_TICKETS", self.ordner / "tickets.json"))
        self.enterContext(patch.object(app, "KI_MOCK", True))
        self.enterContext(patch.object(app, "jetzt", lambda: "2026-12-01T12:00:00"))
        self.client = self.enterContext(TestClient(app.app))

    def test_json_und_sqlite_liefern_dieselben_antworten(self):
        with patch.object(app, "TICKET_SPEICHER", "json"):
            mit_json = api_ablauf(self.client)
        with patch.object(app, "TICKET_SPEICHER", "sqlite"):
            mit_sqlite = api_ablauf(self.client)
        self.assertEqual(mit_json, mit_sqlite)
        self.assertEqual(mit_json[5][0], 200)  # Schließen mit Lösungsweg hat funktioniert
        self.assertTrue((self.ordner / "tickets.json").exists())
        self.assertTrue((self.ordner / "tickets.sqlite").exists())

    def test_sqlite_legt_keine_json_datei_an(self):
        with patch.object(app, "TICKET_SPEICHER", "sqlite"):
            self.client.get("/api/tickets").raise_for_status()
            self.assertIsInstance(app.ticket_quelle(), SqliteTicketQuelle)
        self.assertFalse((self.ordner / "tickets.json").exists())

    def test_ereignisse_erst_nach_dem_speichern(self):
        erhalten = []

        def merken(name, **daten):
            erhalten.append((name, daten))

        app.ereignisbus.abonnieren("*", merken)
        self.addCleanup(app.ereignisbus.abbestellen, "*", merken)
        self.client.post("/api/testdaten/zuruecksetzen")
        neu = self.client.post("/api/tickets", json={"kunde": "bau", "titel": "a", "beschreibung": "b"}).json()
        abgelehnt = self.client.patch(f"/api/tickets/{neu['id']}", json={"status": "geschlossen"})
        self.client.patch(f"/api/tickets/{neu['id']}", json={"zugewiesen_an": "linus"})
        self.client.post(f"/api/tickets/{neu['id']}/analyse")
        self.client.post(f"/api/tickets/{neu['id']}/analyse?speichern=false")

        self.assertEqual(abgelehnt.status_code, 422)
        self.assertEqual([name for name, _ in erhalten], [
            ereignisse.TESTDATEN_ZURUECKGESETZT, ereignisse.TICKET_ANGELEGT,
            ereignisse.TICKET_GEAENDERT, ereignisse.KI_BEWERTUNG_GESPEICHERT,
        ])
        self.assertEqual(erhalten[1][1], {"ticket_id": neu["id"], "kunde": "bau"})
        self.assertEqual(erhalten[2][1], {"ticket_id": neu["id"], "felder": ["zugewiesen_an"]})

    def test_betreff_aus_leerzeichen_wird_abgelehnt(self):
        for titel in ("   ", "\t\n"):
            with self.subTest(titel=titel):
                antwort = self.client.post("/api/tickets", json={"kunde": "bau", "titel": titel, "beschreibung": "x"})
                self.assertEqual(antwort.status_code, 422)
        antwort = self.client.post("/api/tickets", json={"kunde": "bau", "titel": "  Drucker  ", "beschreibung": " x "})
        self.assertEqual((antwort.json()["titel"], antwort.json()["beschreibung"]), ("Drucker", "x"))

    def test_standardspeicher_ist_sqlite(self):
        umgebung = {k: v for k, v in os.environ.items() if k != "TICKET_SPEICHER"}
        lauf = subprocess.run([sys.executable, "-c", "from backend import app; print(app.TICKET_SPEICHER)"],
                              cwd=REPO, env={**umgebung, "TICKET_SPEICHER": ""}, capture_output=True, text=True,
                              timeout=60)
        self.assertIn(lauf.stdout.strip(), {"sqlite"}, lauf.stderr)

    def test_fehlende_kundendatei_meldet_500(self):
        with patch.object(app, "DATEN", self.ordner):
            antwort = self.client.get("/api/kunden")
        self.assertEqual(antwort.status_code, 500)
        self.assertIn("kunden.json fehlt", antwort.json()["detail"])

    def test_unbekannter_speicher_bricht_den_start_ab(self):
        umgebung = {**os.environ, "TICKET_SPEICHER": "excel"}
        lauf = subprocess.run([sys.executable, "-c", "import backend.app"], cwd=REPO, env=umgebung,
                              capture_output=True, text=True, timeout=60)
        self.assertNotEqual(lauf.returncode, 0)
        self.assertIn("TICKET_SPEICHER", lauf.stderr)


if __name__ == "__main__":
    unittest.main()
