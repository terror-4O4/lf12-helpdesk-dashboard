#!/bin/bash
# Richtet das Backend (FastAPI, Dashboard) auf dem Mac Pro als Dienst (LaunchDaemon) ein.
#
# Der Dienst
#   - startet beim Hochfahren, ohne dass jemand angemeldet ist
#   - läuft als Standard-User "kiserver" (keine Adminrechte), wie llama-server
#   - läuft ohne --reload (kein Entwicklungsmodus)
#   - holt den Code aus dem Repo in einem festen Stand (Branch oder Tag)
#   - bekommt seine .env automatisch, der API-Key wird direkt aus
#     /opt/ki-projekt/config/api-key übernommen und nie angezeigt
#   - startet nach einem Absturz automatisch neu
#
# Voraussetzungen
#   - llama-server-Dienst ist eingerichtet (install-llama-dienst.sh)
#   - Python 3.11 oder neuer von python.org (Homebrew geht auf dem Intel-Mac nicht),
#     das vorinstallierte python3 von Apple ist 3.9 und zu alt
#
# Aufruf auf dem Mac Pro als Admin (nicht als kiserver):
#   sudo bash install-backend-dienst.sh               einrichten oder aktualisieren (Stand main)
#   sudo REF=v1.0-demo bash install-backend-dienst.sh bestimmten Tag oder Branch ausliefern
#   sudo bash install-backend-dienst.sh --status      Zustand anzeigen
#   sudo bash install-backend-dienst.sh --entfernen   Dienst entfernen (Code und Laufzeitdaten bleiben)
#
# Erreichbarkeit (APP_HOST):
#   Standard ist die LAN-IP, das Dashboard ist dann im Heimnetz unter
#   http://<LAN-IP>:8000/ erreichbar (auch über WireGuard).
#   ACHTUNG: Das Dashboard hat keinen Login. Jedes Gerät im Heimnetz kann es öffnen.
#   Das ist nur vertretbar, weil ausschließlich fiktive Testdaten verwendet werden.
#   APP_HOST=127.0.0.1 = nur auf dem Mac Pro selbst.
#   APP_HOST=0.0.0.0   = zusätzlich über Tailscale, dann in der Tailscale-ACL Port 8000 freigeben.

set -euo pipefail

DIENST_USER="${DIENST_USER:-kiserver}"
BASIS="${BASIS:-/opt/ki-projekt}"
REPO_URL="${REPO_URL:-https://github.com/terror-4O4/lf12-helpdesk-dashboard.git}"
REF="${REF:-main}"
APP_PORT="${APP_PORT:-8000}"
LLAMA_PORT="${LLAMA_PORT:-8080}"
EMBED_PORT="${EMBED_PORT:-8081}"
LLAMA_MODEL="${LLAMA_MODEL:-gemma-4-26B-A4B-it-Q4_0}"
RAG_SCHWELLE="${RAG_SCHWELLE:-0.75}"

APP="$BASIS/app"
CONFIG="$BASIS/config"
LOGS="$BASIS/logs"
KEY_DATEI="$CONFIG/api-key"
ENV_DATEI="$CONFIG/backend.env"
LABEL="de.lf12.backend"
PLIST="/Library/LaunchDaemons/$LABEL.plist"
LOG_DATEI="$LOGS/backend.log"
NEWSYSLOG="/etc/newsyslog.d/$LABEL.conf"

fehler() { echo "FEHLER: $*" >&2; exit 1; }
info()   { echo "==> $*"; }
als_dienst() { sudo -u "$DIENST_USER" -H "$@"; }

[ "$(uname -s)" = "Darwin" ] || fehler "Dieses Skript ist nur für macOS gedacht."
[ "$(id -u)" -eq 0 ] || fehler "Bitte mit sudo starten: sudo bash $0"

LAN_IP="${LLAMA_HOST:-$(ipconfig getifaddr en0 2>/dev/null || true)}"
APP_HOST="${APP_HOST:-$LAN_IP}"

# --- Status -----------------------------------------------------------------

zeige_status() {
    echo "Dienst:"
    if launchctl print "system/$LABEL" >/dev/null 2>&1; then
        launchctl print "system/$LABEL" | grep -E "^[[:space:]]+(state|pid|last exit code) =" || true
    else
        echo "  nicht eingerichtet"
    fi
    if [ -d "$APP/.git" ]; then
        echo "Code-Stand: $(als_dienst git -C "$APP" log -1 --format='%h %s' 2>/dev/null || echo '?')"
    fi
    echo -n "Status-API: "
    local host="$APP_HOST"
    [ "$host" = "0.0.0.0" ] && host="$LAN_IP"
    curl -s --max-time 5 "http://$host:$APP_PORT/api/status" | head -c 300 || echo "nicht erreichbar"
    echo
    echo "Letzte Log-Zeilen ($LOG_DATEI):"
    tail -n 5 "$LOG_DATEI" 2>/dev/null || echo "  kein Log vorhanden"
}

if [ "${1:-}" = "--status" ]; then
    zeige_status
    exit 0
fi

if [ "${1:-}" = "--entfernen" ]; then
    info "Stoppe und entferne den Dienst $LABEL"
    launchctl bootout "system/$LABEL" 2>/dev/null || true
    rm -f "$PLIST" "$NEWSYSLOG"
    echo "Entfernt. Code in $APP und $ENV_DATEI bleiben erhalten."
    exit 0
fi

[ -z "${1:-}" ] || fehler "Unbekannte Option: $1 (erlaubt: --status, --entfernen)"

# --- Voraussetzungen prüfen ---------------------------------------------------

info "Prüfe Voraussetzungen"
id "$DIENST_USER" >/dev/null 2>&1 || fehler "User $DIENST_USER existiert nicht."
MITGLIED="$(dsmemberutil checkmembership -U "$DIENST_USER" -G admin 2>/dev/null || true)"
case "$MITGLIED" in
    *"is a member"*) fehler "$DIENST_USER hat Adminrechte. Der Dienst soll ohne Adminrechte laufen." ;;
esac
[ -s "$KEY_DATEI" ] || fehler "API-Key fehlt ($KEY_DATEI). Zuerst install-llama-dienst.sh ausführen."
command -v git >/dev/null || fehler "git fehlt (xcode-select --install)."

[ -n "$LAN_IP" ] || fehler "Keine LAN-IP auf en0 gefunden. Mit LLAMA_HOST=<IP> angeben."
case "$LAN_IP" in
    10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[0-1].*) ;;
    *) fehler "$LAN_IP ist keine private Adresse." ;;
esac
case "$APP_HOST" in
    127.0.0.1|"$LAN_IP"|0.0.0.0) ;;
    *) fehler "APP_HOST darf nur 127.0.0.1, $LAN_IP oder 0.0.0.0 sein." ;;
esac

# Python 3.11+ suchen: zuerst PYTHON, dann python.org-Installationen
PY="${PYTHON:-}"
if [ -z "$PY" ]; then
    for kandidat in /Library/Frameworks/Python.framework/Versions/3.1{3,2,1}/bin/python3 \
                    /usr/local/bin/python3.1{3,2,1}; do
        [ -x "$kandidat" ] && { PY="$kandidat"; break; }
    done
fi
[ -n "$PY" ] && [ -x "$PY" ] || fehler "Kein Python 3.11+ gefunden. Installer von python.org (macOS 64-bit universal2) installieren oder PYTHON=<Pfad> angeben."
"$PY" -c 'import sys; sys.exit(sys.version_info < (3, 11))' \
    || fehler "$PY ist älter als 3.11."
info "Python: $("$PY" --version) ($PY)"

if launchctl print "system/$LABEL" >/dev/null 2>&1; then
    info "Dienst ist bereits eingerichtet, wird aktualisiert"
    launchctl bootout "system/$LABEL" 2>/dev/null || true
    sleep 2
fi
if lsof -nP -iTCP:"$APP_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    lsof -nP -iTCP:"$APP_PORT" -sTCP:LISTEN
    fehler "Port $APP_PORT ist belegt."
fi

# --- Code holen -----------------------------------------------------------------

mkdir -p "$APP" "$LOGS"
chown "$DIENST_USER":staff "$APP" "$LOGS"
chmod 750 "$APP" "$LOGS"

if [ ! -d "$APP/.git" ]; then
    info "Klone $REPO_URL nach $APP"
    als_dienst git clone -q "$REPO_URL" "$APP"
fi
info "Wechsle auf Stand $REF"
als_dienst git -C "$APP" fetch -q --tags origin
if als_dienst git -C "$APP" rev-parse -q --verify "origin/$REF" >/dev/null; then
    als_dienst git -C "$APP" checkout -q --detach "origin/$REF"
else
    als_dienst git -C "$APP" checkout -q --detach "$REF"
fi
info "Code-Stand: $(als_dienst git -C "$APP" log -1 --format='%h %s')"

info "Python-Umgebung und Pakete (backend/requirements.txt)"
[ -x "$APP/.venv/bin/python" ] || als_dienst "$PY" -m venv "$APP/.venv"
als_dienst "$APP/.venv/bin/python" -m pip install -q --upgrade pip
als_dienst "$APP/.venv/bin/python" -m pip install -q -r "$APP/backend/requirements.txt"

# --- .env -----------------------------------------------------------------------
# Wird bei jedem Lauf neu geschrieben. Der Key wird nur in die Datei kopiert, nie ausgegeben.

info "Schreibe $ENV_DATEI"
(
    umask 077
    cat > "$ENV_DATEI" <<EOF
# Erzeugt von scripts/macpro/install-backend-dienst.sh, Änderungen werden beim
# nächsten Lauf überschrieben. Enthält den API-Key: nie kopieren oder anzeigen.
LLAMA_URL=http://$LAN_IP:$LLAMA_PORT
LLAMA_MODEL=$LLAMA_MODEL
LLAMA_API_KEY=$(cat "$KEY_DATEI")
EMBED_URL=http://$LAN_IP:$EMBED_PORT
KI_MOCK=false
KI_TIMEOUT=120
RAG_SCHWELLE=$RAG_SCHWELLE
RAG_KUNDENBONUS=0.05
APP_HOST=$APP_HOST
APP_PORT=$APP_PORT
TAILSCALE_ERLAUBT=0
EOF
)
chown "$DIENST_USER":staff "$ENV_DATEI"
chmod 600 "$ENV_DATEI"
als_dienst ln -sfn "$ENV_DATEI" "$APP/.env"

# --- Firewall ----------------------------------------------------------------------
# Die macOS-Firewall ist an. Python muss eingehende Verbindungen annehmen dürfen,
# sonst ist das Dashboard nur auf dem Mac Pro selbst erreichbar.

if [ "$APP_HOST" != "127.0.0.1" ]; then
    FW=/usr/libexec/ApplicationFirewall/socketfilterfw
    PY_ECHT="$("$PY" -c 'import os, sys; print(os.path.realpath(sys.executable))')"
    PY_APP="$(dirname "$(dirname "$PY_ECHT")")/Resources/Python.app/Contents/MacOS/Python"
    for prog in "$PY_ECHT" "$PY_APP"; do
        [ -x "$prog" ] || continue
        info "Firewall: eingehende Verbindungen für $prog erlauben"
        "$FW" --add "$prog" >/dev/null || true
        "$FW" --unblockapp "$prog" >/dev/null || true
    done
fi

# --- LaunchDaemon --------------------------------------------------------------

info "Schreibe $PLIST"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$LABEL</string>

    <!-- Läuft als kiserver, nicht als root -->
    <key>UserName</key>
    <string>$DIENST_USER</string>
    <key>GroupName</key>
    <string>staff</string>

    <!-- Ohne --reload: Betrieb, nicht Entwicklung -->
    <key>ProgramArguments</key>
    <array>
        <string>$APP/.venv/bin/python</string>
        <string>-m</string>
        <string>uvicorn</string>
        <string>backend.app:app</string>
        <string>--host</string>
        <string>$APP_HOST</string>
        <string>--port</string>
        <string>$APP_PORT</string>
    </array>

    <key>WorkingDirectory</key>
    <string>$APP</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>HOME</key>
        <string>/Users/$DIENST_USER</string>
        <key>PATH</key>
        <string>/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    </dict>

    <!-- Beim Hochfahren starten, nach Absturz neu starten (frühestens nach 30 s) -->
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>ThrottleInterval</key>
    <integer>30</integer>

    <key>StandardOutPath</key>
    <string>$LOG_DATEI</string>
    <key>StandardErrorPath</key>
    <string>$LOG_DATEI</string>
</dict>
</plist>
EOF
chown root:wheel "$PLIST"
chmod 644 "$PLIST"
plutil -lint "$PLIST" >/dev/null || fehler "plist ist ungültig: $PLIST"

cat > "$NEWSYSLOG" <<EOF
# logfilename                 [owner:group]   mode count size(KB) when flags
$LOG_DATEI  $DIENST_USER:staff  640  5     10240    *    J
EOF

info "Starte Dienst"
touch "$LOG_DATEI"
chown "$DIENST_USER":staff "$LOG_DATEI"
chmod 640 "$LOG_DATEI"
launchctl bootstrap system "$PLIST"
launchctl enable "system/$LABEL"

PRUEF_HOST="$APP_HOST"
[ "$PRUEF_HOST" = "0.0.0.0" ] && PRUEF_HOST="$LAN_IP"
info "Warte auf das Backend (max. 30 s)"
for _ in $(seq 1 30); do
    curl -s --max-time 2 "http://$PRUEF_HOST:$APP_PORT/api/status" >/dev/null 2>&1 && break
    sleep 1
done
curl -s --max-time 2 "http://$PRUEF_HOST:$APP_PORT/api/status" >/dev/null 2>&1 \
    || fehler "Backend antwortet nicht. Log prüfen: tail -n 50 $LOG_DATEI"

echo
zeige_status
echo
info "Fertig. Dashboard: http://$PRUEF_HOST:$APP_PORT/  Testseite: http://$PRUEF_HOST:$APP_PORT/docs"
