# Streamlink Launcher - installs the streamlink:// protocol (Windows)
# No admin rights needed: everything is written to the current user's profile.

param([switch]$Uninstall)

$fr = (Get-UICulture).TwoLetterISOLanguageName -eq 'fr'
function T([string]$en, [string]$frText) { if ($fr) { $frText } else { $en } }

$dir = Join-Path $env:LOCALAPPDATA 'StreamlinkLauncher'
$key = 'HKCU:\Software\Classes\streamlink'

if ($Uninstall) {
    if (Test-Path $key) { Remove-Item -Path $key -Recurse -Force }
    if (Test-Path $dir) { Remove-Item -Path $dir -Recurse -Force }
    Write-Host (T 'Streamlink Launcher uninstalled.' 'Streamlink Launcher désinstallé.') -ForegroundColor Green
    exit 0
}

New-Item -ItemType Directory -Force -Path $dir | Out-Null
$handler = Join-Path $dir 'handler.ps1'
Copy-Item -Path (Join-Path $PSScriptRoot 'handler.ps1') -Destination $handler -Force
Unblock-File -Path $handler -ErrorAction SilentlyContinue

$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$command = "`"$ps`" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$handler`" `"%1`""

New-Item -Path $key -Force | Out-Null
Set-Item -Path $key -Value 'URL:Streamlink Launcher'
New-ItemProperty -Path $key -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
New-Item -Path "$key\shell\open\command" -Force | Out-Null
Set-Item -Path "$key\shell\open\command" -Value $command

Write-Host (T 'streamlink:// protocol installed.' 'Protocole streamlink:// installé.') -ForegroundColor Green

$found = (Get-Command streamlink -ErrorAction SilentlyContinue) -or
         (Test-Path (Join-Path $env:ProgramFiles 'Streamlink\bin\streamlink.exe')) -or
         (Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\Streamlink\bin\streamlink.exe'))
if (-not $found) {
    Write-Host (T 'Warning: Streamlink does not seem to be installed. https://streamlink.github.io/install.html' `
                  'Attention : Streamlink ne semble pas installé. https://streamlink.github.io/install.html') -ForegroundColor Yellow
}
Write-Host ''
Write-Host (T 'In Firefox: extension popup > Settings > Click on Twitch > Launch VLC directly.' `
              'Dans Firefox : popup de l''extension > Paramètres > Clic sur Twitch > Lancer VLC directement.')
