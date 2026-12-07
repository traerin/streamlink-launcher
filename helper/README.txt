STREAMLINK LAUNCHER - streamlink:// launcher
=============================================

Lets the Firefox extension open Twitch streams and YouTube lives directly in VLC.
Requires Streamlink and VLC.

Full instructions: https://github.com/traerin/streamlink-launcher#readme

WINDOWS
  Double-click windows\install.cmd (no admin rights needed).
  Uninstall: windows\uninstall.cmd
  Last run log: %LOCALAPPDATA%\StreamlinkLauncher\last-run.log

MACOS
  In Terminal:  bash <path to>/macos/install.sh
  (tip: drag install.sh into the Terminal window to get its path)
  Uninstall:    bash <path to>/macos/install.sh --uninstall
  Last run log: ~/Library/Logs/streamlink-launcher.log

FIREFOX
  Extension popup > Settings > "Click on Twitch" > "Launch VLC directly".
  On the first click, Firefox asks permission to open the link with
  Streamlink Launcher: tick "Always allow".

--------------------------------------------------------------------------

FRANÇAIS
  Instructions complètes : https://github.com/traerin/streamlink-launcher#readme
  Windows : double-clic sur windows\install.cmd (désinstaller : uninstall.cmd)
  macOS   : dans le Terminal, bash <chemin>/macos/install.sh
  Firefox : popup de l'extension > Paramètres > « Clic sur Twitch » >
            « Lancer VLC directement », puis cocher « Toujours autoriser »
            au premier clic.
