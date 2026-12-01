#!/usr/bin/env bash
# Richtet das Projekt auf einem neuen Rechner ein (macOS/Linux).
# Aufruf aus dem Repo-Hauptordner:
#
#   ./scripts/einrichten.sh                 Tailscale-Zugang zum Mac Pro (Standard)
#   ./scripts/einrichten.sh --modus lan     Im selben Netz wie der Mac Pro
#   ./scripts/einrichten.sh --modus mock    Ohne KI-Server, nur Beispielantworten
#   ./scripts/einrichten.sh --neuer-key     Nur den API-Key tauschen
#   ./scripts/einrichten.sh --starten       Danach gleich das Backend starten
#
# Was passiert:
#   1. Python 3.11 oder neuer suchen
#   2. Python-Umgebung .venv anlegen und Pakete installieren
#   3. .env aus .env.example anlegen und die Werte für den Modus eintragen
#   4. API-Key einmal verdeckt abfragen und gegen beide KI-Server prüfen
#
# Mehrfach ausführbar: Eine vorhandene .env bleibt erhalten. Die Werte für den
# Modus werden nur bei einer neuen .env oder mit --modus eingetragen.
# Der API-Key steht nur in der .env (nie im Repo) und wird nie angezeigt.
set -euo pipefail

cd "$(dirname "$0")/.."

# --- Feste Werte des Projekts ---------------------------------------------------
# Per Umgebungsvariable änderbar, z. B. wenn sich eine Adresse ändert
MACPRO_TAILSCALE="${MACPRO_TAILSCALE:-100.120.10.44}"
MACPRO_LAN="${MACPRO_LAN:-192.168.2.160}"
MODELL="${MODELL:-gemma-4-26B-A4B-it-Q4_0}"

# --- Optionen -------------------------------------------------------------------
modus=""
neuer_key=false
starten=false

hilfe() {
  sed -n '2,19p' "$0" | sed 's/^# \{0,1\}//'
}

while [ $# -gt 0 ]; do
  case "$1" in
    --modus)
      [ $# -ge 2 ] || { echo "Fehlt: Wert für --modus (tailscale, lan oder mock)"; exit 1; }
      modus="$2"; shift 2 ;;
    --modus=*) modus="${1#--modus=}"; shift ;;
    --neuer-key) neuer_key=true; shift ;;
    --starten) starten=true; shift ;;
    -h|--help) hilfe; exit 0 ;;
    *) echo "Unbekannte Option: $1"; echo; hilfe; exit 1 ;;
  esac
done

case "$modus" in
  ""|tailscale|lan|mock) ;;
  *) echo "Unbekannter Modus: $modus (erlaubt: tailscale, lan, mock)"; exit 1 ;;
esac

schritt() { printf '\n==> %s\n' "$1"; }

# --- 1. Python ------------------------------------------------------------------
schritt "Python suchen (3.11 oder neuer)"

python_ok() {
  "$1" -c 'import sys; sys.exit(sys.version_info < (3, 11))' >/dev/null 2>&1
}

python_befehl=""
for kandidat in python3.14 python3.13 python3.12 python3.11 python3 python; do
  if command -v "$kandidat" >/dev/null 2>&1 && python_ok "$kandidat"; then
    python_befehl="$kandidat"
    break
  fi
done

if [ -z "$python_befehl" ]; then
  echo "Kein Python 3.11 oder neuer gefunden."
  echo "  macOS:    brew install python@3.13 (Apple-Python 3.9 ist zu alt)"
  echo "  openSUSE: sudo zypper in python313 (bzw. python311 auf Leap 15)"
  echo "  Ubuntu:   sudo apt install python3 python3-venv"
  exit 1
fi
echo "Gefunden: $python_befehl ($("$python_befehl" --version 2>&1))"

# --- 2. Python-Umgebung -----------------------------------------------------------
schritt "Python-Umgebung .venv"

if [ -x .venv/bin/python ] && python_ok .venv/bin/python; then
  echo "Vorhanden, wird weiterverwendet."
else
  if [ -e .venv ]; then
    echo "Vorhandene .venv ist zu alt oder defekt, wird neu angelegt."
    rm -rf .venv
  fi
  if ! "$python_befehl" -m venv .venv; then
    echo "Die Umgebung ließ sich nicht anlegen."
    echo "  Ubuntu/Debian: sudo apt install python3-venv"
    echo "  openSUSE:      Paket für venv zur Python-Version nachinstallieren"
    exit 1
  fi
  echo "Angelegt."
fi

PY=.venv/bin/python
echo "Pakete installieren (kann beim ersten Mal etwas dauern) ..."
"$PY" -m pip install --disable-pip-version-check -q -r backend/requirements.txt
echo "Pakete installiert."

# --- 3. .env ----------------------------------------------------------------------
schritt "Konfiguration .env"

neu_angelegt=false
if [ ! -f .env ]; then
  cp .env.example .env
  neu_angelegt=true
  echo "Aus .env.example angelegt."
else
  echo "Vorhanden, wird weiterverwendet."
fi
chmod 600 .env   # nur der eigene Benutzer darf lesen (enthält den Key)

lies_wert() {   # NAME -> Wert aus der .env (leer, wenn nicht vorhanden)
  grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- || true
}

setze_wert() {  # NAME WERT -> Zeile ersetzen oder anhängen
  local name="$1" wert="$2" tmp
  tmp=$(mktemp .env.XXXXXX)
  awk -v n="$name" -v w="$wert" '
    index($0, n "=") == 1 { if (!fertig) print n "=" w; fertig = 1; next }
    { print }
    END { if (!fertig) print n "=" w }
  ' .env > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" .env
}

if [ "$neu_angelegt" = true ] || [ -n "$modus" ]; then
  modus="${modus:-tailscale}"
  case "$modus" in
    tailscale)
      setze_wert LLAMA_URL "http://$MACPRO_TAILSCALE:8080"
      setze_wert EMBED_URL "http://$MACPRO_TAILSCALE:8081"
      setze_wert LLAMA_MODEL "$MODELL"
      setze_wert KI_MOCK false
      setze_wert TAILSCALE_ERLAUBT 1 ;;
    lan)
      setze_wert LLAMA_URL "http://$MACPRO_LAN:8080"
      setze_wert EMBED_URL "http://$MACPRO_LAN:8081"
      setze_wert LLAMA_MODEL "$MODELL"
      setze_wert KI_MOCK false
      setze_wert TAILSCALE_ERLAUBT 0 ;;
    mock)
      setze_wert KI_MOCK true ;;
  esac
  echo "Modus $modus eingetragen."
fi

# --- 4. API-Key -------------------------------------------------------------------
frage_key() {
  local key=""
  if [ ! -t 0 ]; then
    echo "Keine Eingabe möglich (kein Terminal). Key später mit --neuer-key eintragen."
    exit 1
  fi
  while [ -z "$key" ]; do
    printf 'API-Key einfügen (bekommst du von Marlon, Eingabe bleibt unsichtbar): '
    IFS= read -rs key
    echo
    # Leerzeichen, Zeilenumbrüche und Anführungszeichen vom Kopieren entfernen
    key=$(printf '%s' "$key" | tr -d "[:space:]\"'")
    if [ -n "$key" ] && ! [[ "$key" =~ ^[A-Za-z0-9._-]+$ ]]; then
      echo "Der Key enthält ungültige Zeichen. Bitte erneut einfügen."
      key=""
    fi
  done
  setze_wert LLAMA_API_KEY "$key"
  echo "Key in .env gespeichert."
}

if [ "$(lies_wert KI_MOCK)" = "true" ]; then
  schritt "API-Key"
  echo "KI_MOCK=true: Kein Key nötig. Für die echte KI: ./scripts/einrichten.sh --modus tailscale"
else
  schritt "API-Key und Verbindung prüfen"
  if [ "$neuer_key" = true ] || [ -z "$(lies_wert LLAMA_API_KEY)" ]; then
    frage_key
  else
    echo "Key aus der .env wird geprüft (tauschen mit --neuer-key)."
  fi

  versuche=0
  while :; do
    set +e
    "$PY" scripts/pruefe_ki.py
    ergebnis=$?
    set -e
    case "$ergebnis" in
      0) break ;;
      2)
        versuche=$((versuche + 1))
        if [ "$versuche" -ge 3 ]; then
          echo "Dreimal abgelehnt. Key bei Marlon prüfen und erneut mit --neuer-key ausführen."
          exit 1
        fi
        frage_key ;;
      *)
        echo
        echo "Einrichtung abgeschlossen, aber die KI ist gerade nicht nutzbar (siehe oben)."
        echo "Nach der Korrektur erneut prüfen: $PY scripts/pruefe_ki.py"
        echo "Ohne KI arbeiten: ./scripts/einrichten.sh --modus mock"
        exit 1 ;;
    esac
  done
fi

# --- Fertig -----------------------------------------------------------------------
schritt "Fertig"
echo "Backend starten:   ./scripts/start-backend.sh"
echo "Dashboard:         http://127.0.0.1:8000/?jetzt=2026-11-19T11:30"
echo "Test im Dashboard: Ticket #1022 öffnen, \"Ähnliche Fälle suchen\" -> #1001 erscheint"

if [ "$starten" = true ]; then
  echo
  exec ./scripts/start-backend.sh
fi
