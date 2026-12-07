# Streamlink Launcher - streamlink:// handler for Windows
# Receives a URL like:
#   streamlink://open/<twitch channel>/<quality>?token=<token>
#   streamlink://youtube/<11-char video id>/<quality>
# Everything is validated here: only a Twitch channel or a YouTube video can be
# opened, never an arbitrary command.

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

$twitchPattern  = '^streamlink://open/([A-Za-z0-9_]{1,25})/([A-Za-z0-9_]{1,20})/?(?:\?token=([A-Za-z0-9]{1,64}))?/?$'
$youtubePattern = '^streamlink://youtube/([A-Za-z0-9_-]{11})/([A-Za-z0-9_]{1,20})/?$'

$argList = @()
$mt = [regex]::Match($Url.Trim(), $twitchPattern, 'IgnoreCase')
$my = [regex]::Match($Url.Trim(), $youtubePattern, 'IgnoreCase')
if ($mt.Success) {
    $channel = $mt.Groups[1].Value.ToLowerInvariant()
    $quality = $mt.Groups[2].Value
    $token   = $mt.Groups[3].Value
    if ($token) {
        # Start-Process (PowerShell 5.1) doesn't quote arguments: do it ourselves
        $argList += '"--twitch-supported-codecs=h264,h265,av1"'
        $argList += "`"--twitch-api-header=Authorization=OAuth $token`""
    }
    $argList += "twitch.tv/$channel"
    $argList += $quality
} elseif ($my.Success) {
    # Video ids are case-sensitive: keep as is
    $videoId = $my.Groups[1].Value
    $quality = $my.Groups[2].Value
    # YouTube quality names differ from Twitch's: fall back to "best"
    if ($quality -notin @('best', 'worst')) { $quality = "$quality,best" }
    $argList += "`"https://www.youtube.com/watch?v=$videoId`""
    $argList += $quality
} else {
    Show-Error ((T 'Link rejected: ' 'Lien refusé : ') + $Url)
}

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

Start-Process -FilePath $exe -ArgumentList ($argList -join ' ') -WindowStyle Hidden `
    -RedirectStandardOutput $log -RedirectStandardError $logErr
