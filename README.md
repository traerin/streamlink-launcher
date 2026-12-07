# Streamlink Launcher for Twitch

A Firefox add-on that adds buttons on Twitch (stream page, sidebar, thumbnails) and on YouTube live streams to open them in VLC with [Streamlink](https://streamlink.github.io/).

➡️ **[Get the add-on on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/streamlink-launcher-for-twitch/)**

Available in English and French: follows your Firefox language by default, or pick one in the settings.

Two modes, selectable in the add-on popup (gear icon → "Click on Twitch"):

- **Copy the command** (default): clicking copies the Streamlink command, ready to paste into a terminal. Nothing else to install.
- **Launch VLC directly**: clicking opens the stream in VLC. Requires the small launcher below.

## YouTube

On a YouTube video page, a red **VLC** button appears under the title **only while the video is live**: Streamlink's YouTube plugin doesn't support regular videos (VODs). The add-on popup also says whether the current YouTube video is live.

The YouTube command uses the full video URL, and the Twitch token isn't used:

```
streamlink "https://www.youtube.com/watch?v=VIDEO_ID" 720p60,best
```

YouTube quality names don't always match Twitch's, so `,best` is added as a fallback when the selected quality doesn't exist.

## `streamlink://` launcher (optional)

📦 **[Download the launcher (Windows + macOS)](https://github.com/traerin/streamlink-launcher/releases/latest/download/streamlink-launcher-helper.zip)**

Requirements: [Streamlink](https://streamlink.github.io/install.html) and VLC.

### Windows
1. Unzip the file and open the `windows` folder.
2. Double-click `install.cmd` (no admin rights needed).
3. To uninstall: `uninstall.cmd`.

Last run log: `%LOCALAPPDATA%\StreamlinkLauncher\last-run.log`

### macOS
1. Install Streamlink if needed: `brew install streamlink`
2. In Terminal:
   ```bash
   bash ~/Downloads/streamlink-launcher-helper/macos/install.sh
   ```
   (tip: drag `install.sh` into the Terminal window to get the right path)
3. To uninstall: `bash .../macos/install.sh --uninstall`

The app is installed in `~/Applications/Streamlink Launcher.app`.
Last run log: `~/Library/Logs/streamlink-launcher.log`

### In Firefox
Add-on popup → gear icon → "Click on Twitch" → "Launch VLC directly".
On the first click, Firefox asks permission to open the link with Streamlink Launcher: tick "Always allow".

### Security
The launcher only accepts two kinds of links and validates every part (letters, digits, `_` and, for YouTube ids, `-`):

- `streamlink://open/<twitch channel>/<quality>?token=<token>`
- `streamlink://youtube/<11-character video id>/<quality>`

A website therefore can't make it run anything other than opening a Twitch channel or a YouTube video. The link can't choose the program that runs (streamlink) or the player.

To use a player other than VLC in launch mode, set it in [Streamlink's config file](https://streamlink.github.io/cli/config.html) (`player=...`). The add-on's "Player" setting only applies to the copied command.

## Twitch token (optional)

To reduce ads or access subscriber-only content, get your token: on twitch.tv (logged in), open the browser console (F12) and run

```js
document.cookie.split("; ").find(i=>i.startsWith("auth-token="))?.split("=")[1]
```

then paste the 30 characters into the add-on settings. See the [Streamlink docs](https://streamlink.github.io/cli/plugins/twitch.html#authentication).

## Repository layout

- `extension/`: Firefox add-on source code
- `tools/build_i18n.py`: all English and French strings; run it to regenerate `extension/i18n.js` and `extension/_locales/`
- `helper/`: the `streamlink://` launcher (Windows and macOS)

## Releasing a new launcher version

Create a new GitHub release and attach a zip named exactly `streamlink-launcher-helper.zip` (containing the `helper/` folder renamed to `streamlink-launcher-helper/`). The download link above always points to the latest release.

## License

[MPL-2.0](LICENSE)
