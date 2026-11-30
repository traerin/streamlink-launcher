#!/bin/bash
# Streamlink Launcher - installs the streamlink:// protocol (macOS)
# Usage:  bash install.sh              (install)
#         bash install.sh --uninstall  (uninstall)
set -e

APP="$HOME/Applications/Streamlink Launcher.app"
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
HERE="$(cd "$(dirname "$0")" && pwd)"

# Messages in French if the system's first language is French, English otherwise
FR=0
if /usr/bin/defaults read -g AppleLanguages 2>/dev/null | sed -n 2p | grep -qiE '^[[:space:]]*"?fr'; then FR=1; fi
msg() { if [[ $FR == 1 ]]; then printf '%s' "$2"; else printf '%s' "$1"; fi; }

if [[ "$1" == "--uninstall" ]]; then
  [[ -d "$APP" ]] && "$LSREGISTER" -u "$APP" 2>/dev/null || true
  rm -rf "$APP"
  msg "Streamlink Launcher uninstalled." "Streamlink Launcher désinstallé."; echo
  exit 0
fi

if [[ ! -f "$HERE/handler.sh" ]]; then
  msg "handler.sh not found next to install.sh" "handler.sh introuvable à côté de install.sh" >&2; echo >&2
  exit 1
fi

mkdir -p "$HOME/Applications"
rm -rf "$APP"

DIALOG="$(msg 'Streamlink Launcher is installed. streamlink:// links will open Twitch streams in VLC.' \
              'Streamlink Launcher est installé. Les liens streamlink:// ouvriront les streams Twitch dans VLC.')"

# 1) Small AppleScript app: macOS delivers streamlink:// links through the
#    "open location" event, which a plain shell script can't receive.
TMP_SCPT="$(mktemp -t slscpt).applescript"
cat > "$TMP_SCPT" <<APPLESCRIPT
on open location theURL
	set handlerPath to POSIX path of (path to me) & "Contents/Resources/handler.sh"
	do shell script "/bin/bash " & quoted form of handlerPath & " " & quoted form of theURL & " > /dev/null 2>&1 &"
end open location

on run
	display dialog "$DIALOG" buttons {"OK"} default button "OK" with title "Streamlink Launcher"
end run
APPLESCRIPT
osacompile -o "$APP" "$TMP_SCPT"
rm -f "$TMP_SCPT"

# 2) The script that launches streamlink
cp "$HERE/handler.sh" "$APP/Contents/Resources/handler.sh"
chmod +x "$APP/Contents/Resources/handler.sh"

# 3) Declare the streamlink:// protocol in Info.plist
PB=/usr/libexec/PlistBuddy
PL="$APP/Contents/Info.plist"
$PB -c "Delete :CFBundleIdentifier" "$PL" 2>/dev/null || true
$PB -c "Add :CFBundleIdentifier string io.github.traerin.streamlink-launcher" "$PL"
$PB -c "Delete :CFBundleURLTypes" "$PL" 2>/dev/null || true
$PB -c "Add :CFBundleURLTypes array" "$PL"
$PB -c "Add :CFBundleURLTypes:0 dict" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLName string Streamlink Launcher" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PL"
$PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string streamlink" "$PL"
$PB -c "Delete :LSUIElement" "$PL" 2>/dev/null || true
$PB -c "Add :LSUIElement bool true" "$PL"   # no Dock icon

# 4) Re-sign (required after editing, especially on Apple Silicon) and register
codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || true
"$LSREGISTER" -f "$APP"

msg "streamlink:// protocol installed: $APP" "Protocole streamlink:// installé : $APP"; echo
if ! PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH" command -v streamlink >/dev/null; then
  msg "Warning: streamlink not found. Install it with: brew install streamlink" \
      "Attention : streamlink introuvable. Installe-le avec : brew install streamlink"; echo
fi
echo
msg "In Firefox: extension popup > Settings > Click on Twitch > Launch VLC directly." \
    "Dans Firefox : popup de l'extension > Paramètres > Clic sur Twitch > Lancer VLC directement."; echo
open "$APP"
