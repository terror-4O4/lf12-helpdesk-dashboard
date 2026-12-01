# Richtet das Projekt auf einem neuen Rechner ein (Windows).
# Aufruf aus dem Repo-Hauptordner:
#
#   .\scripts\einrichten.ps1                  Tailscale-Zugang zum Mac Pro (Standard)
#   .\scripts\einrichten.ps1 -Modus lan       Im selben Netz wie der Mac Pro
#   .\scripts\einrichten.ps1 -Modus mock      Ohne KI-Server, nur Beispielantworten
#   .\scripts\einrichten.ps1 -NeuerKey        Nur den API-Key tauschen
#   .\scripts\einrichten.ps1 -Starten         Danach gleich das Backend starten
#
# Blockiert Windows das Skript, so aufrufen (gilt nur fuer diesen Aufruf):
#   powershell -ExecutionPolicy Bypass -File .\scripts\einrichten.ps1
#
# Was passiert:
#   1. Python 3.11 oder neuer suchen
#   2. Python-Umgebung .venv anlegen und Pakete installieren
#   3. .env aus .env.example anlegen und die Werte fuer den Modus eintragen
#   4. API-Key einmal verdeckt abfragen und gegen beide KI-Server pruefen
#
# Mehrfach ausfuehrbar: Eine vorhandene .env bleibt erhalten. Die Werte fuer den
# Modus werden nur bei einer neuen .env oder mit -Modus eingetragen.
# Der API-Key steht nur in der .env (nie im Repo) und wird nie angezeigt.
#
# Hinweis: Die Datei enthaelt bewusst keine Umlaute. Windows PowerShell 5.1
# liest Skripte ohne BOM nicht als UTF-8 und wuerde Umlaute falsch anzeigen.

param(
    [ValidateSet("tailscale", "lan", "mock")]
    [string]$Modus,
    [switch]$NeuerKey,
    [switch]$Starten
)

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

# --- Feste Werte des Projekts ---------------------------------------------------
# Per Umgebungsvariable aenderbar, z. B. wenn sich eine Adresse aendert
$MacProTailscale = if ($env:MACPRO_TAILSCALE) { $env:MACPRO_TAILSCALE } else { "100.120.10.44" }
$MacProLan = if ($env:MACPRO_LAN) { $env:MACPRO_LAN } else { "192.168.2.160" }
$Modell = if ($env:MODELL) { $env:MODELL } else { "gemma-4-26B-A4B-it-Q4_0" }

function Schritt([string]$Text) {
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

function Abbruch([string]$Text) {
    Write-Host $Text -ForegroundColor Red
    exit 1
}

# --- 1. Python ------------------------------------------------------------------
Schritt "Python suchen (3.11 oder neuer)"

# Prueft einen Python-Aufruf. Native Programme schreiben Fehler nach stderr,
# das darf hier nicht zum Abbruch fuehren (Windows PowerShell 5.1).
function Test-Python([string[]]$Befehl) {
    $exe = $Befehl[0]
    $rest = @($Befehl | Select-Object -Skip 1)
    if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { return $false }
    $alt = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $exe @rest -c "import sys; sys.exit(sys.version_info < (3, 11))" 2>$null | Out-Null
        return ($LASTEXITCODE -eq 0)
    } catch {
        return $false
    } finally {
        $ErrorActionPreference = $alt
    }
}

$kandidaten = @(
    @("py", "-3.14"), @("py", "-3.13"), @("py", "-3.12"), @("py", "-3.11"),
    @("python"), @("python3")
)
$python = $null
foreach ($k in $kandidaten) {
    if (Test-Python $k) { $python = $k; break }
}
if (-not $python) {
    Write-Host "Kein Python 3.11 oder neuer gefunden." -ForegroundColor Red
    Write-Host "Installieren von https://www.python.org/downloads/"
    Write-Host "Dabei 'Add python.exe to PATH' anhaken, danach ein neues PowerShell-Fenster oeffnen."
    Write-Host "(Oeffnet 'python' den Microsoft Store, ist kein echtes Python installiert.)"
    exit 1
}
$pyExe = $python[0]
$pyRest = @($python | Select-Object -Skip 1)
$version = (& $pyExe @pyRest --version) 2>&1
Write-Host "Gefunden: $($python -join ' ') ($version)"

# --- 2. Python-Umgebung -----------------------------------------------------------
Schritt "Python-Umgebung .venv"

$venvPython = Join-Path (Get-Location) ".venv\Scripts\python.exe"
if ((Test-Path $venvPython) -and (Test-Python @($venvPython))) {
    Write-Host "Vorhanden, wird weiterverwendet."
} else {
    if (Test-Path ".venv") {
        Write-Host "Vorhandene .venv ist zu alt oder defekt, wird neu angelegt."
        Remove-Item -Recurse -Force ".venv"
    }
    & $pyExe @pyRest -m venv .venv
    if ($LASTEXITCODE -ne 0) { Abbruch "Die Umgebung liess sich nicht anlegen." }
    Write-Host "Angelegt."
}

Write-Host "Pakete installieren (kann beim ersten Mal etwas dauern) ..."
& $venvPython -m pip install --disable-pip-version-check -q -r backend\requirements.txt
if ($LASTEXITCODE -ne 0) { Abbruch "Paketinstallation fehlgeschlagen (Internetverbindung?)." }
Write-Host "Pakete installiert."

# --- 3. .env ----------------------------------------------------------------------
Schritt "Konfiguration .env"

$envPfad = Join-Path (Get-Location) ".env"
$utf8OhneBom = New-Object System.Text.UTF8Encoding($false)

$neuAngelegt = $false
if (-not (Test-Path $envPfad)) {
    Copy-Item ".env.example" $envPfad
    $neuAngelegt = $true
    Write-Host "Aus .env.example angelegt."
} else {
    Write-Host "Vorhanden, wird weiterverwendet."
}

function Get-EnvWert([string]$Name) {
    $treffer = @([IO.File]::ReadAllLines($envPfad) | Where-Object { $_.StartsWith("$Name=") })
    if ($treffer.Count -eq 0) { return "" }
    return $treffer[-1].Substring($Name.Length + 1)
}

function Set-EnvWert([string]$Name, [string]$Wert) {
    $neu = New-Object System.Collections.Generic.List[string]
    $fertig = $false
    foreach ($zeile in [IO.File]::ReadAllLines($envPfad)) {
        if ($zeile.StartsWith("$Name=")) {
            if (-not $fertig) { $neu.Add("$Name=$Wert") }
            $fertig = $true
        } else {
            $neu.Add($zeile)
        }
    }
    if (-not $fertig) { $neu.Add("$Name=$Wert") }
    # UTF-8 ohne BOM und LF wie im Repo
    [IO.File]::WriteAllText($envPfad, (($neu -join "`n") + "`n"), $utf8OhneBom)
}

if ($neuAngelegt -or $Modus) {
    if (-not $Modus) { $Modus = "tailscale" }
    switch ($Modus) {
        "tailscale" {
            Set-EnvWert "LLAMA_URL" "http://${MacProTailscale}:8080"
            Set-EnvWert "EMBED_URL" "http://${MacProTailscale}:8081"
            Set-EnvWert "LLAMA_MODEL" $Modell
            Set-EnvWert "KI_MOCK" "false"
            Set-EnvWert "TAILSCALE_ERLAUBT" "1"
        }
        "lan" {
            Set-EnvWert "LLAMA_URL" "http://${MacProLan}:8080"
            Set-EnvWert "EMBED_URL" "http://${MacProLan}:8081"
            Set-EnvWert "LLAMA_MODEL" $Modell
            Set-EnvWert "KI_MOCK" "false"
            Set-EnvWert "TAILSCALE_ERLAUBT" "0"
        }
        "mock" {
            Set-EnvWert "KI_MOCK" "true"
        }
    }
    Write-Host "Modus $Modus eingetragen."
}

# --- 4. API-Key -------------------------------------------------------------------
function Read-Key {
    while ($true) {
        # Read-Host landet nicht im Befehlsverlauf, -AsSecureString zeigt nichts an
        $sicher = Read-Host "API-Key einfuegen (bekommst du von Marlon, Eingabe bleibt unsichtbar)" -AsSecureString
        $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sicher)
        try {
            $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        }
        # Leerzeichen, Zeilenumbrueche und Anfuehrungszeichen vom Kopieren entfernen
        $key = $key -replace "[\s`"']", ""
        if (-not $key) { continue }
        if ($key -notmatch '^[A-Za-z0-9._-]+$') {
            Write-Host "Der Key enthaelt ungueltige Zeichen. Bitte erneut einfuegen." -ForegroundColor Yellow
            continue
        }
        Set-EnvWert "LLAMA_API_KEY" $key
        Write-Host "Key in .env gespeichert."
        return
    }
}

if ((Get-EnvWert "KI_MOCK") -eq "true") {
    Schritt "API-Key"
    Write-Host "KI_MOCK=true: Kein Key noetig. Fuer die echte KI: .\scripts\einrichten.ps1 -Modus tailscale"
} else {
    Schritt "API-Key und Verbindung pruefen"
    if ($NeuerKey -or -not (Get-EnvWert "LLAMA_API_KEY")) {
        Read-Key
    } else {
        Write-Host "Key aus der .env wird geprueft (tauschen mit -NeuerKey)."
    }

    $versuche = 0
    while ($true) {
        & $venvPython scripts\pruefe_ki.py
        $ergebnis = $LASTEXITCODE
        if ($ergebnis -eq 0) { break }
        if ($ergebnis -eq 2) {
            $versuche++
            if ($versuche -ge 3) {
                Abbruch "Dreimal abgelehnt. Key bei Marlon pruefen und erneut mit -NeuerKey ausfuehren."
            }
            Read-Key
            continue
        }
        Write-Host ""
        Write-Host "Einrichtung abgeschlossen, aber die KI ist gerade nicht nutzbar (siehe oben)." -ForegroundColor Yellow
        Write-Host "Nach der Korrektur erneut pruefen: .venv\Scripts\python.exe scripts\pruefe_ki.py"
        Write-Host "Ohne KI arbeiten: .\scripts\einrichten.ps1 -Modus mock"
        exit 1
    }
}

# --- Fertig -----------------------------------------------------------------------
Schritt "Fertig"
Write-Host "Backend starten:   .\scripts\start-backend.ps1"
Write-Host "Dashboard:         http://127.0.0.1:8000/?jetzt=2026-11-19T11:30"
Write-Host "Test im Dashboard: Ticket #1022 oeffnen, 'Aehnliche Faelle suchen' -> #1001 erscheint"

if ($Starten) {
    Write-Host ""
    & (Join-Path $PSScriptRoot "start-backend.ps1")
}
