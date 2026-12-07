"""Generates the add-on translations from the table below.

Run from anywhere:  python3 tools/build_i18n.py
Writes extension/i18n.js (UI strings) and extension/_locales/*/messages.json
(add-on name and description, used by Firefox and addons.mozilla.org).
To add or change a string, edit the table and re-run the script.
"""
import json, os
EXT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
# key: (english, french[, placeholders])
M = {
 "extName": ("Streamlink Launcher for Twitch", "Streamlink Launcher for Twitch"),
 "extDescription": ('Open Twitch streams and YouTube lives in VLC with Streamlink: one click copies the command or launches the player.', 'Ouvre les streams Twitch et les lives YouTube dans VLC avec Streamlink : un clic copie la commande ou lance le lecteur.'),
 "headerSubtitle": ("Launch streams in VLC", "Lance les streams dans VLC"),
 "statusDetecting": ("Detecting…", "Détection en cours…"),
 "statusDetected": ("Stream detected", "Stream détecté"),
 "statusNone": ("No stream detected", "Aucun stream détecté"),
 "noStreamMsg": ('Go to a Twitch stream or a YouTube live to generate the command.', 'Navigue vers un stream Twitch ou un live YouTube pour générer la commande.'),
 "commandPlaceholder": ('Go to a Twitch stream or a YouTube live…', 'Navigue vers un stream Twitch ou un live YouTube…'),
 "commandWaiting": ('Waiting for a Twitch stream or YouTube live…', "En attente d'un stream Twitch ou d'un live YouTube…"),
 "qualityLabel": ("Quality", "Qualité"),
 "commandLabel": ("Terminal command", "Commande terminal"),
 "copyButton": ("Copy command", "Copier la commande"),
 "copiedButton": ("✓ Copied!", "✓ Copié !"),
 "copyFailedButton": ("✗ Copy failed", "✗ Échec de la copie"),
 "toastCopied": ("✓ Command copied!", "✓ Commande copiée !"),
 "toastCopyFailed": ("✗ Couldn't copy", "✗ Impossible de copier"),
 "settingsTitle": ("Settings", "Paramètres"),
 "settingsHeading": ("⚙ Settings", "⚙ Paramètres"),
 "clickModeLabel": ("Click on Twitch", "Clic sur Twitch"),
 "modeCopy": ("Copy the command", "Copier la commande"),
 "modeLaunch": ("Launch VLC directly", "Lancer VLC directement"),
 "modeHintBefore": ("Launching directly requires the small streamlink:// launcher installed on your PC/Mac (Windows and macOS):",
                    "Le lancement direct nécessite le petit lanceur streamlink:// installé sur ton PC/Mac (Windows et macOS) :"),
 "modeHintDownload": ("download the launcher", "télécharger le lanceur"),
 "modeHintInstructions": ("instructions", "instructions"),
 "modeHintAfter": ("The command is still copied as a fallback.", "La commande est quand même copiée en secours."),
 "tokenLabel": ("Twitch OAuth token", "Token OAuth Twitch"),
 "tokenPlaceholder": ("Paste your token here…", "Colle ton token ici…"),
 "tokenToggle": ("Show / hide", "Afficher / masquer"),
 "tokenHintBefore": ("On twitch.tv (logged in), open the console (F12) and run:", "Sur twitch.tv (connecté), ouvre la console (F12) et exécute :"),
 "tokenHintAfter": ("Paste the 30 characters you get here, without quotes.", "Colle ici les 30 caractères obtenus, sans guillemets."),
 "tokenHintDoc": ("Streamlink docs", "Doc Streamlink"),
 "cmdLabel": ("Command", "Commande"),
 "playerLabel": ("Player (--player)", "Lecteur (--player)"),
 "playerPlaceholder": ("vlc (default) or full path", "vlc (défaut) ou chemin complet"),
 "autosaveHint": ("Changes are saved automatically", "Les modifications sont sauvegardées automatiquement"),
 "savedHint": ("✓ Saved", "✓ Sauvegardé"),
 "footerTip": ("Paste in a terminal ·", "Colle dans un terminal ·"),
 "footerCode": ("streamlink [url] [quality]", "streamlink [url] [qualité]"),
 # content script
 "btnVlc": ("VLC", "VLC"),
 "btnCopied": ("Copied!", "Copié !"),
 "btnLaunched": ("Launched!", "Lancé !"),
 "btnError": ("Error", "Erreur"),
 "ariaCopy": ("Copy the Streamlink command", "Copier la commande Streamlink"),
 "tipCopied": ("✓ Command copied!", "✓ Commande copiée !"),
 "tipCopyFailed": ("✗ Couldn't copy", "✗ Impossible de copier"),
 "tipLaunching": ("▶ Opening in VLC…", "▶ Lancement dans VLC…"),
 "tipLaunchingCopied": ("▶ Opening in VLC… (command also copied)", "▶ Lancement dans VLC… (commande aussi copiée)"),
 "languageLabel": ("Language", "Langue"),
 "languageAuto": ("Automatic (browser)", "Automatique (navigateur)"),
 "tipOpenInVlc": ("▶ Open $TARGET$ in VLC", "▶ Ouvrir $TARGET$ dans VLC", {"target": {"content": "$1", "example": "twitch.tv/xqc"}}),
 "statusYoutubeLive": ("YouTube live detected", "Live YouTube détecté"),
 "statusYoutube": ("YouTube video detected", "Vidéo YouTube détectée"),
 "statusYoutubeNotLive": ("YouTube video (not live)", "Vidéo YouTube (pas en direct)"),
 "youtubeLiveOnly": ("Streamlink only supports YouTube live streams, not regular videos.", "Streamlink ne gère que les lives YouTube, pas les vidéos classiques."),
}
import re
MANIFEST_KEYS = ["extName", "extDescription"]
for i, lang in enumerate(["en", "fr"]):
    out = {k: {"message": M[k][i]} for k in MANIFEST_KEYS}
    d = os.path.join(EXT, "_locales", lang); os.makedirs(d, exist_ok=True)
    json.dump(out, open(os.path.join(d, "messages.json"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)

# UI strings: own dictionary so the user can override the browser language
def flat(v, i):
    m = v[i]
    if len(v) > 2:
        for n, p in v[2].items():
            m = re.sub(r"\$" + n + r"\$", p["content"], m, flags=re.I)
    return m
dicts = {lang: {k: flat(v, i) for k, v in M.items() if k not in MANIFEST_KEYS} for i, lang in enumerate(["en", "fr"])}
js = """// Streamlink Launcher - i18n.js (generated by tools/build_i18n.py: edit the strings there, not here)
// UI translations. Not using browser.i18n for the UI because it always follows
// the browser language and can't be overridden by a user setting.

var SL_I18N = (function () {
  'use strict';
  const MESSAGES = %s;

  let pref = 'auto';

  function lang() {
    if (pref === 'en' || pref === 'fr') return pref;
    const ui = ((browser.i18n && browser.i18n.getUILanguage()) || 'en').toLowerCase();
    return ui.startsWith('fr') ? 'fr' : 'en';
  }

  function t(key, subs) {
    const msg = (MESSAGES[lang()] || {})[key] || MESSAGES.en[key];
    if (msg === undefined) return key;
    const s = subs === undefined ? [] : [].concat(subs);
    return msg.replace(/\\$(\\d)/g, (_, i) => (s[i - 1] !== undefined ? String(s[i - 1]) : ''));
  }

  function setLang(value) { pref = (value === 'en' || value === 'fr') ? value : 'auto'; }

  return { t, setLang, lang };
})();
""" % json.dumps(dicts, indent=2, ensure_ascii=False).replace("\n", "\n  ")
open(os.path.join(EXT, "i18n.js"), "w", encoding="utf-8").write(js)
print(f"{len(M)} strings written to {os.path.normpath(EXT)}")
