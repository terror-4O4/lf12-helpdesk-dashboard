"""Prüft, ob die KI-Einstellungen in der .env funktionieren.

Aufruf aus dem Repo-Hauptordner (mit der Python-Umgebung des Projekts):
    python scripts/pruefe_ki.py

Wird von scripts/einrichten.sh und scripts/einrichten.ps1 aufgerufen, kann
aber auch allein laufen, z. B. nach einem Key-Tausch.

Geprüft wird:
  1. Liegen LLAMA_URL und EMBED_URL im lokalen Netz (wie beim Backend-Start)?
  2. Sind Chat-Server und Embedding-Server erreichbar (/health)?
  3. Gibt es das Modell aus LLAMA_MODEL auf dem Server?
  4. Wird der API-Key von beiden Servern angenommen?

Punkt 4 ist wichtig: "KI online" im Dashboard prüft nur /health, und das
beantwortet llama-server auch ohne Key. Ein falscher Key fiel bisher erst bei
"Ähnliche Fälle suchen" auf.

Rückgabewerte: 0 = alles in Ordnung, 1 = Server nicht erreichbar,
2 = API-Key abgelehnt, 3 = sonstiger Fehler in der Konfiguration.
Der Key selbst wird nie ausgegeben.
"""

import ipaddress
import os
import socket
import sys
from pathlib import Path
from urllib.parse import urlparse

import httpx
from dotenv import load_dotenv

REPO = Path(__file__).resolve().parent.parent
TAILSCALE_NETZ = ipaddress.ip_network("100.64.0.0/10")

OK, NICHT_ERREICHBAR, KEY_FALSCH, FEHLER = 0, 1, 2, 3


def lies_einstellungen() -> dict:
    """Liest die Werte wie das Backend: .env, Umgebungsvariablen haben Vorrang."""
    load_dotenv(REPO / ".env")
    return {
        "llama_url": os.getenv("LLAMA_URL", "http://127.0.0.1:8080").strip().rstrip("/"),
        "embed_url": os.getenv("EMBED_URL", "http://127.0.0.1:8081").strip().rstrip("/"),
        "modell": os.getenv("LLAMA_MODEL", "").strip(),
        "key": os.getenv("LLAMA_API_KEY", ""),
        "mock": os.getenv("KI_MOCK", "true").strip().lower() == "true",
        "tailscale": os.getenv("TAILSCALE_ERLAUBT", "0").strip().lower() in ("1", "true", "ja", "yes"),
    }


def adresse_fehler(url: str, tailscale_erlaubt: bool) -> str | None:
    """Gleiche Regel wie pruefe_lokale_adresse im Backend. None = in Ordnung."""
    teile = urlparse(url)
    if teile.scheme not in ("http", "https") or not teile.hostname:
        return f"{url!r} ist keine gültige Adresse."
    try:
        adressen = {info[4][0] for info in socket.getaddrinfo(teile.hostname, None)}
    except socket.gaierror:
        return f"Der Name {teile.hostname!r} lässt sich nicht auflösen."
    for adresse in adressen:
        ip = ipaddress.ip_address(adresse.split("%")[0])
        im_tailnet = ip.version == 4 and ip in TAILSCALE_NETZ
        if im_tailnet and not tailscale_erlaubt:
            return f"{url} ist eine Tailscale-Adresse. Dafür muss TAILSCALE_ERLAUBT=1 in der .env stehen."
        if not (ip.is_loopback or ip.is_private or im_tailnet) or ip.is_link_local:
            return f"{url} liegt nicht im lokalen Netz. Das Backend würde nicht starten."
    return None


def hinweis_netz(url: str) -> str:
    host = urlparse(url).hostname or ""
    try:
        if ipaddress.ip_address(host) in TAILSCALE_NETZ:
            return "Ist Tailscale verbunden und die Freigabe des Mac Pro angenommen?"
    except ValueError:
        pass
    return "Ist der Rechner im selben Netz wie der KI-Server und läuft der Server?"


def pruefe(e: dict, client: httpx.Client, ausgabe=print) -> int:
    if e["mock"]:
        ausgabe("KI_MOCK=true: Das Backend nutzt Beispielantworten, keine KI-Prüfung nötig.")
        return OK

    for url in (e["llama_url"], e["embed_url"]):
        fehler = adresse_fehler(url, e["tailscale"])
        if fehler:
            ausgabe(f"FEHLER: {fehler}")
            return FEHLER

    # 1. Erreichbarkeit (braucht keinen Key)
    for name, url in (("Chat-Server", e["llama_url"]), ("Embedding-Server", e["embed_url"])):
        try:
            r = client.get(f"{url}/health", timeout=5)
            r.raise_for_status()
        except httpx.HTTPError:
            ausgabe(f"FEHLER: {name} unter {url} nicht erreichbar. {hinweis_netz(url)}")
            return NICHT_ERREICHBAR
        ausgabe(f"ok    {name} erreichbar ({url})")

    if not e["key"].strip():
        ausgabe("FEHLER: LLAMA_API_KEY ist leer.")
        return KEY_FALSCH
    if e["key"] != e["key"].strip():
        ausgabe("FEHLER: LLAMA_API_KEY enthält Leerzeichen am Anfang oder Ende.")
        return KEY_FALSCH
    kopf = {"Authorization": f"Bearer {e['key']}"}

    # 2. Modell vorhanden? (/v1/models ist öffentlich)
    if e["modell"]:
        try:
            r = client.get(f"{e['llama_url']}/v1/models", timeout=10)
            r.raise_for_status()
            vorhanden = {m.get("id") for m in r.json().get("data", [])}
        except (httpx.HTTPError, ValueError, AttributeError):
            vorhanden = set()
        if vorhanden and e["modell"] not in vorhanden:
            ausgabe(f"FEHLER: Modell {e['modell']!r} gibt es auf dem Server nicht. "
                    f"Vorhanden: {', '.join(sorted(m for m in vorhanden if m))}")
            return FEHLER

    # 3. API-Key: Embedding-Server (klein, läuft auf der CPU)
    try:
        r = client.post(f"{e['embed_url']}/v1/embeddings", json={"input": ["test"]},
                        headers=kopf, timeout=30)
    except httpx.HTTPError:
        ausgabe(f"FEHLER: Embedding-Server antwortet nicht. {hinweis_netz(e['embed_url'])}")
        return NICHT_ERREICHBAR
    if r.status_code == 401:
        ausgabe("FEHLER: API-Key abgelehnt (401). Key prüfen.")
        return KEY_FALSCH
    if r.status_code != 200:
        ausgabe(f"FEHLER: Embedding-Server meldet {r.status_code}: {r.text[:200]}")
        return FEHLER
    ausgabe("ok    API-Key vom Embedding-Server angenommen")

    # 4. API-Key: Chat-Server, eine kurze Anfrage mit 1 Token
    anfrage = {"messages": [{"role": "user", "content": "Hallo"}], "max_tokens": 1}
    if e["modell"]:
        anfrage["model"] = e["modell"]
    try:
        # Lange Wartezeit: Ist gerade ein anderes Modell geladen, lädt der Server um
        r = client.post(f"{e['llama_url']}/v1/chat/completions", json=anfrage,
                        headers=kopf, timeout=180)
    except httpx.HTTPError:
        ausgabe(f"FEHLER: Chat-Server antwortet nicht. {hinweis_netz(e['llama_url'])}")
        return NICHT_ERREICHBAR
    if r.status_code == 401:
        ausgabe("FEHLER: API-Key vom Chat-Server abgelehnt (401). Key prüfen.")
        return KEY_FALSCH
    if r.status_code != 200:
        ausgabe(f"FEHLER: Chat-Server meldet {r.status_code}: {r.text[:200]}")
        return FEHLER
    ausgabe("ok    API-Key vom Chat-Server angenommen" + (f", Modell {e['modell']}" if e["modell"] else ""))
    return OK


def main() -> int:
    einstellungen = lies_einstellungen()
    # trust_env=False: nie über einen System-Proxy, wie im Backend
    with httpx.Client(trust_env=False) as client:
        return pruefe(einstellungen, client)


if __name__ == "__main__":
    sys.exit(main())
