"""Lösungsweg aus Stichpunkten (B): Die KI formuliert nur um, Ergänztes fällt auf die Regeln zurück."""

import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import app, loesungsweg

STICHPUNKTE = "- spooler neu gestartet\n- treiber v5.2 neu installiert\n- testdruck ok, IP 192.168.1.40 fest eingetragen"


def modell_antwortet(daten):
    def modell(nachrichten, antwortformat=None, temperatur=0.3, **_):
        modell.aufrufe.append(nachrichten)
        return (daten if isinstance(daten, str) else json.dumps(daten, ensure_ascii=False), 25)
    modell.aufrufe = []
    return modell


class FormulierenTest(unittest.TestCase):
    def test_regeln_nummerieren_nur(self):
        self.assertEqual(loesungsweg.nach_regeln(STICHPUNKTE),
                         "1. Spooler neu gestartet.\n2. Treiber v5.2 neu installiert.\n"
                         "3. Testdruck ok, IP 192.168.1.40 fest eingetragen.")
        self.assertEqual(loesungsweg.nach_regeln("cache leeren; neu anmelden"), "1. Cache leeren.\n2. Neu anmelden.")

    def test_modell_formuliert_um(self):
        modell = modell_antwortet({"schritte": [
            "1. Den Druckerspooler neu starten.", "Den Treiber v5.2 neu installieren.",
            "Die IP 192.168.1.40 fest eintragen und einen Testdruck machen."]})
        text, tokens, modus = loesungsweg.formulieren(STICHPUNKTE, "Treiber defekt", modell)
        self.assertEqual(modus, "llama")
        self.assertTrue(text.startswith("1. Den Druckerspooler neu starten.\n2. Den Treiber"))
        self.assertIn("Treiber defekt", modell.aufrufe[0][1]["content"])

    def test_ergaenzte_angaben_fallen_auf_regeln(self):
        for schritte in (
            ["Den Spooler neu starten.", "Den Treiber v5.3 installieren."],          # andere Version
            ["Den Spooler neu starten.", "Den DNS-Cache leeren."],                   # neues Kürzel
            ["Den Spooler neu starten.", "Die IP 192.168.1.41 eintragen."],          # andere Adresse
            ["Den Ordner C:\\Temp leeren."],                                        # neuer Pfad
            ["Den Spooler neu starten. " * 30],                                      # viel zu lang
            ["Den Spooler neu starten.", "Den Treiber neu installieren.", "Einen Testdruck machen."],  # IP und Version fehlen
        ):
            with self.subTest(schritte=schritte[-1][:40]):
                _, _, modus = loesungsweg.formulieren(STICHPUNKTE, "", modell_antwortet({"schritte": schritte}))
                self.assertEqual(modus, "regeln")

    def test_kaputte_antwort(self):
        for antwort in ("kein json", '{"schritte": []}', '{"schritte": "Text"}'):
            with self.subTest(antwort=antwort):
                self.assertEqual(loesungsweg.formulieren(STICHPUNKTE, "", modell_antwortet(antwort))[2], "regeln")


class EndpunktTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app.app)

    def post(self, daten, **schalter):
        with patch.multiple(app, **{"KI_MOCK": True, "KI_LOESUNGSWEG": True, **schalter}):
            return self.client.post("/api/loesungsweg/formulieren", json=daten)

    def test_mock_schalter_und_leere_eingabe(self):
        r = self.post({"stichpunkte": STICHPUNKTE}).json()
        self.assertEqual((r["aktiv"], r["modus"]), (True, "mock"))
        self.assertEqual(self.post({"stichpunkte": STICHPUNKTE}, KI_LOESUNGSWEG=False).json(), {"aktiv": False})
        self.assertEqual(self.post({"stichpunkte": "  "}).status_code, 422)

    def test_ki_nicht_erreichbar(self):
        def kaputt(*_, **__):
            raise HTTPException(502, "KI nicht erreichbar")
        with patch.object(app, "frage_llama", kaputt):
            r = self.post({"stichpunkte": STICHPUNKTE}, KI_MOCK=False).json()
        self.assertEqual(r["modus"], "regeln")
        self.assertIn("KI nicht erreichbar", r["hinweis"])


if __name__ == "__main__":
    unittest.main()
