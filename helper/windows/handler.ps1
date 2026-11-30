# Streamlink Launcher - streamlink:// handler for Windows
# Receives a URL like streamlink://open/<channel>/<quality>?token=<token>
# Everything is validated here: only a Twitch channel can be opened, never an arbitrary command.

param([string]$Url = '')

$fr = (Get-UICulture).TwoLetterISOLanguageName -eq 'fr'
function T([string]$en, [string]$frText) { if ($fr) { $frText } else { $en } }

$dir = Join-Path $env:LOCALAPPDATA 'StreamlinkLauncher'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$log    = Join-Path $dir 'last-run.log'
$logErr = Join-Path $dir 'last-run-errors.log'

function Show-Error([string]$msg) {
    "$(Get-Date -Format s)  $msg" | Out-File -FilePath $log -Encoding utf8
    try {
        Add-Type -AssemblyName PresentationFramework
        [System.Windows.MessageBox]::Show($msg, 'Streamlink Launcher', 'OK', 'Error') | Out-Null
    } catch {}
    exit 1
}

$pattern = '^streamlink://open/([A-Za-z0-9_]{1,25})/([A-Za-z0-9_]{1,20})/?(?:\?token=([A-Za-z0-9]{1,64}))?/?$'
$m = [regex]::Match($Url.Trim(), $pattern, 'IgnoreCase')
if (-not $m.Success) { Show-Error ((T 'Link rejected: ' 'Lien refusé : ') + $Url) }

$channel = $m.Groups[1].Value.ToLowerInvariant()
$quality = $m.Groups[2].Value
$token   = $m.Groups[3].Value

# Find streamlink.exe (PATH, then the usual install locations)
$exe = $null
$cmd = Get-Command streamlink -ErrorAction SilentlyContinue
if ($cmd) { $exe = $cmd.Source }
if (-not $exe) {
    $candidates = @(
        (Join-Path $env:ProgramFiles 'Streamlink\bin\streamlink.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Streamlink\bin\streamlink.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\Streamlink\bin\streamlink.exe')
    )
    foreach ($p in $candidates) { if ($p -and (Test-Path $p)) { $exe = $p; break } }
}
if (-not $exe) {
    Show-Error (T 'streamlink.exe not found. Install Streamlink: https://streamlink.github.io/install.html' `
                  'streamlink.exe introuvable. Installe Streamlink : https://streamlink.github.io/install.html')
}

# Start-Process (PowerShell 5.1) doesn't quote arguments: do it ourselves
$argList = @()
if ($token) {
    $argList += '"--twitch-supported-codecs=h264,h265,av1"'
    $argList += "`"--twitch-api-header=Authorization=OAuth $token`""
}
$argList += "twitch.tv/$channel"
$argList += $quality

Start-Process -FilePath $exe -ArgumentList ($argList -join ' ') -WindowStyle Hidden `
    -RedirectStandardOutput $log -RedirectStandardError $logErr
