#!/bin/bash
# Streamlink Launcher - streamlink:// handler for macOS
# Receives a URL like:
#   streamlink://open/<twitch channel>/<quality>?token=<token>
#   streamlink://youtube/<11-char video id>/<quality>
# Everything is validated here: only a Twitch channel or a YouTube video can be
# opened, never an arbitrary command.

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
twitch_re='^[Ss][Tt][Rr][Ee][Aa][Mm][Ll][Ii][Nn][Kk]://open/([A-Za-z0-9_]{1,25})/([A-Za-z0-9_]{1,20})/?(\?token=([A-Za-z0-9]{1,64}))?/?$'
youtube_re='^[Ss][Tt][Rr][Ee][Aa][Mm][Ll][Ii][Nn][Kk]://youtube/([A-Za-z0-9_-]{11})/([A-Za-z0-9_]{1,20})/?$'

args=()
if [[ $url =~ $twitch_re ]]; then
  channel=$(printf '%s' "${BASH_REMATCH[1]}" | tr 'A-Z' 'a-z')
  quality="${BASH_REMATCH[2]}"
  token="${BASH_REMATCH[4]}"
  if [[ -n $token ]]; then
    args+=("--twitch-supported-codecs=h264,h265,av1")
    args+=("--twitch-api-header=Authorization=OAuth $token")
  fi
  args+=("twitch.tv/$channel" "$quality")
  label="twitch.tv/$channel $quality"
elif [[ $url =~ $youtube_re ]]; then
  # Video ids are case-sensitive: keep as is
  video_id="${BASH_REMATCH[1]}"
  quality="${BASH_REMATCH[2]}"
  # YouTube quality names differ from Twitch's: fall back to "best"
  if [[ $quality != best && $quality != worst ]]; then quality="$quality,best"; fi
  args+=("https://www.youtube.com/watch?v=$video_id" "$quality")
  label="youtube $video_id $quality"
else
  echo "$(date '+%F %T')  Link rejected: $url" > "$LOG"
  notify "$(msg 'Link rejected' 'Lien refusé')"
  exit 1
fi

# Apps launched by macOS don't get the terminal's PATH: add Homebrew, pipx…
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:/usr/bin:/bin:$PATH"
SL=$(command -v streamlink)
if [[ -z $SL ]]; then
  echo "$(date '+%F %T')  streamlink not found" > "$LOG"
  notify "$(msg 'streamlink not found (brew install streamlink)' 'streamlink introuvable (brew install streamlink)')"
  exit 1
fi

echo "$(date '+%F %T')  $label" > "$LOG"
nohup "$SL" "${args[@]}" >> "$LOG" 2>&1 &
