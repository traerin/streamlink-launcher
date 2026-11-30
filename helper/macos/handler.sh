#!/bin/bash
# Streamlink Launcher - streamlink:// handler for macOS
# Receives a URL like streamlink://open/<channel>/<quality>?token=<token>
# Everything is validated here: only a Twitch channel can be opened, never an arbitrary command.

LOG_DIR="$HOME/Library/Logs"
LOG="$LOG_DIR/streamlink-launcher.log"
mkdir -p "$LOG_DIR"

# Messages in French if the system's first language is French, English otherwise
FR=0
if /usr/bin/defaults read -g AppleLanguages 2>/dev/null | sed -n 2p | grep -qiE '^[[:space:]]*"?fr'; then FR=1; fi
msg() { if [[ $FR == 1 ]]; then printf '%s' "$2"; else printf '%s' "$1"; fi; }

notify() {
  /usr/bin/osascript -e "display notification \"$1\" with title \"Streamlink Launcher\"" >/dev/null 2>&1
}

url="$1"
shopt -s nocasematch
re='^streamlink://open/([A-Za-z0-9_]{1,25})/([A-Za-z0-9_]{1,20})/?(\?token=([A-Za-z0-9]{1,64}))?/?$'
if [[ ! $url =~ $re ]]; then
  echo "$(date '+%F %T')  Link rejected: $url" > "$LOG"
  notify "$(msg 'Link rejected' 'Lien refusé')"
  exit 1
fi
channel=$(printf '%s' "${BASH_REMATCH[1]}" | tr 'A-Z' 'a-z')
quality="${BASH_REMATCH[2]}"
token="${BASH_REMATCH[4]}"
shopt -u nocasematch

# Apps launched by macOS don't get the terminal's PATH: add Homebrew, pipx…
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:/usr/bin:/bin:$PATH"
SL=$(command -v streamlink)
if [[ -z $SL ]]; then
  echo "$(date '+%F %T')  streamlink not found" > "$LOG"
  notify "$(msg 'streamlink not found (brew install streamlink)' 'streamlink introuvable (brew install streamlink)')"
  exit 1
fi

args=()
if [[ -n $token ]]; then
  args+=("--twitch-supported-codecs=h264,h265,av1")
  args+=("--twitch-api-header=Authorization=OAuth $token")
fi
args+=("twitch.tv/$channel" "$quality")

echo "$(date '+%F %T')  twitch.tv/$channel $quality" > "$LOG"
nohup "$SL" "${args[@]}" >> "$LOG" 2>&1 &
