"""Verbindungsprüfung der Einrichtungsskripte (scripts/pruefe_ki.py)."""

import importlib.util
import unittest
from pathlib import Path

import httpx

PFAD = Path(__file__).resolve().parent.parent / "scripts" / "pruefe_ki.py"
spec = importlib.util.spec_from_file_location("pruefe_ki", PFAD)
pruefe_ki = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pruefe_ki)

KEY = "a" * 64


def einstellungen(**aenderungen) -> dict:
    werte = {
        "llama_url": "http://127.0.0.1:8080",
        "embed_url": "http://127.0.0.1:8081",
        "modell": "gemma-4-26B-A4B-it-Q4_0",
        "key": KEY,
        "mock": False,
        "tailscale": False,
    }
    werte.update(aenderungen)
    return werte


def server(*, key=KEY, erreichbar=True, modelle=("gemma-4-26B-A4B-it-Q4_0",)):
    """Nachgebauter llama-server: /health und /v1/models ohne Key, sonst Bearer-Key."""
    anfragen = []

    def antwort(request: httpx.Request) -> httpx.Response:
        anfragen.append(request)
        if not erreichbar:
            raise httpx.ConnectError("keine Verbindung", request=request)
        pfad = request.url.path
        if pfad == "/health":
            return httpx.Response(200, json={"status": "ok"})
        if pfad == "/v1/models":
            return httpx.Response(200, json={"data": [{"id": m} for m in modelle]})
        if request.headers.get("Authorization") != f"Bearer {key}":
            return httpx.Response(401, json={"error": {"message": "Invalid API Key"}})
        if pfad == "/v1/embeddings":
            return httpx.Response(200, json={"data": [{"index": 0, "embedding": [1.0]}]})
        if pfad == "/v1/chat/completions":
            return httpx.Response(200, json={"choices": [{"message": {"content": "H"}}]})
        return httpx.Response(404)

    return httpx.Client(transport=httpx.MockTransport(antwort)), anfragen


class PruefeKiTest(unittest.TestCase):
    def pruefe(self, werte, client):
        meldungen = []
        ergebnis = pruefe_ki.pruefe(werte, client, ausgabe=meldungen.append)
        return ergebnis, "\n".join(meldungen)

    def test_alles_in_ordnung(self):
        client, anfragen = server()
        ergebnis, text = self.pruefe(einstellungen(), client)
        self.assertEqual(ergebnis, pruefe_ki.OK)
        self.assertIn("Chat-Server angenommen", text)
        self.assertNotIn(KEY, text)  # Key wird nie ausgegeben
        self.assertEqual({a.url.path for a in anfragen},
                         {"/health", "/v1/models", "/v1/embeddings", "/v1/chat/completions"})

    def test_falscher_key(self):
        client, _ = server(key="b" * 64)
        ergebnis, text = self.pruefe(einstellungen(), client)
        self.assertEqual(ergebnis, pruefe_ki.KEY_FALSCH)
        self.assertIn("401", text)
        self.assertNotIn(KEY, text)

    def test_leerer_key(self):
        client, _ = server()
        ergebnis, _ = self.pruefe(einstellungen(key=""), client)
        self.assertEqual(ergebnis, pruefe_ki.KEY_FALSCH)

    def test_key_mit_leerzeichen(self):
        client, _ = server()
        ergebnis, text = self.pruefe(einstellungen(key=KEY + " "), client)
        self.assertEqual(ergebnis, pruefe_ki.KEY_FALSCH)
        self.assertIn("Leerzeichen", text)

    def test_server_nicht_erreichbar(self):
        client, _ = server(erreichbar=False)
        ergebnis, text = self.pruefe(einstellungen(), client)
        self.assertEqual(ergebnis, pruefe_ki.NICHT_ERREICHBAR)
        self.assertIn("nicht erreichbar", text)

    def test_tailscale_hinweis_bei_100er_adresse(self):
        client, _ = server(erreichbar=False)
        werte = einstellungen(llama_url="http://100.120.10.44:8080",
                              embed_url="http://100.120.10.44:8081", tailscale=True)
        ergebnis, text = self.pruefe(werte, client)
        self.assertEqual(ergebnis, pruefe_ki.NICHT_ERREICHBAR)
        self.assertIn("Tailscale", text)

    def test_tailscale_adresse_ohne_schalter(self):
        client, anfragen = server()
        werte = einstellungen(llama_url="http://100.120.10.44:8080")
        ergebnis, text = self.pruefe(werte, client)
        self.assertEqual(ergebnis, pruefe_ki.FEHLER)
        self.assertIn("TAILSCALE_ERLAUBT=1", text)
        self.assertEqual(anfragen, [])  # nichts wird gesendet

    def test_externe_adresse_wird_nie_angefragt(self):
        client, anfragen = server()
        ergebnis, _ = self.pruefe(einstellungen(embed_url="http://8.8.8.8:8081"), client)
        self.assertEqual(ergebnis, pruefe_ki.FEHLER)
        self.assertEqual(anfragen, [])

    def test_unbekanntes_modell(self):
        client, _ = server(modelle=("anderes-modell",))
        ergebnis, text = self.pruefe(einstellungen(), client)
        self.assertEqual(ergebnis, pruefe_ki.FEHLER)
        self.assertIn("anderes-modell", text)

    def test_mock_prueft_nichts(self):
        client, anfragen = server(erreichbar=False)
        ergebnis, _ = self.pruefe(einstellungen(mock=True), client)
        self.assertEqual(ergebnis, pruefe_ki.OK)
        self.assertEqual(anfragen, [])


if __name__ == "__main__":
    unittest.main()
