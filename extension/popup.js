// Streamlink Launcher - popup.js

document.addEventListener('DOMContentLoaded', () => {

  // ─── i18n ────────────────────────────────────────────────────────────────────
  const t = SL_I18N.t;
  const REPO_URL = 'https://github.com/traerin/streamlink-launcher';

  function link(href, text) {
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = text;
    return a;
  }
  function code(text) {
    const c = document.createElement('code');
    c.textContent = text;
    return c;
  }

  // (Re)applies every translated text; called at startup and when the language changes
  function applyI18n() {
    document.documentElement.lang = SL_I18N.lang();
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });

    const modeHint = document.getElementById('modeHint');
    modeHint.textContent = '';
    modeHint.append(
      t('modeHintBefore'), ' ',
      link(`${REPO_URL}/releases/latest/download/streamlink-launcher-helper.zip`, t('modeHintDownload')),
      ' · ',
      link(`${REPO_URL}#readme`, t('modeHintInstructions')),
      '. ', t('modeHintAfter')
    );

    const tokenHint = document.getElementById('tokenHint');
    tokenHint.textContent = '';
    tokenHint.append(
      t('tokenHintBefore'), document.createElement('br'),
      code('document.cookie.split("; ").find(i=>i.startsWith("auth-token="))?.split("=")[1]'),
      document.createElement('br'),
      t('tokenHintAfter'), ' ',
      link('https://streamlink.github.io/cli/plugins/twitch.html#authentication', t('tokenHintDoc'))
    );

    // Texts that depend on the current state
    if (detectionDone) {
      if (currentChannel) setLive(currentChannel); else setNoStream();
    }
  }

  const statusDot     = document.getElementById('statusDot');
  const statusLabel   = document.getElementById('statusLabel');
  const streamerName  = document.getElementById('streamerName');
  const noStreamMsg   = document.getElementById('noStreamMsg');
  const commandBox    = document.getElementById('commandBox');
  const copyBtn       = document.getElementById('copyBtn');
  const copyBtnText   = document.getElementById('copyBtnText');
  const qualitySelect = document.getElementById('qualitySelect');
  const settingsBtn   = document.getElementById('settingsBtn');
  const settingsPanel = document.getElementById('settingsPanel');
  const toast         = document.getElementById('toast');
  const cmdInput      = document.getElementById('cmdInput');
  const playerInput   = document.getElementById('playerInput');
  const tokenInput    = document.getElementById('tokenInput');
  const tokenEye      = document.getElementById('tokenEye');
  const eyeIcon       = document.getElementById('eyeIcon');
  const autosaveHint  = document.getElementById('autosaveHint');
  const modeSelect    = document.getElementById('modeSelect');

  const langSelect    = document.getElementById('langSelect');

  let currentChannel = null;
  let detectionDone  = false;

  // ─── Command ─────────────────────────────────────────────────────────────────

  function quoteArg(s) {
    if (/^(".*"|'.*')$/.test(s)) return s;
    return /\s/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
  }

  function cleanToken(v) {
    return v.trim().replace(/^oauth:/i, '').replace(/^OAuth\s+/i, '');
  }

  // Returns the command as colored parts; used for both display and copy
  function commandParts(channel) {
    const base   = cmdInput.value.trim() || 'streamlink';
    const player = playerInput.value.trim();
    const token  = cleanToken(tokenInput.value);
    const parts  = [{ text: base, cls: 'cmd-keyword' }];
    if (player) parts.push({ text: ` --player ${quoteArg(player)}`, cls: 'cmd-player' });
    if (token) {
      parts.push({ text: ' "--twitch-supported-codecs=h264,h265,av1"', cls: 'cmd-flag' });
      parts.push({ text: ' "--twitch-api-header=Authorization=OAuth ', cls: 'cmd-flag' });
      parts.push({ text: token, cls: 'cmd-player' });
      parts.push({ text: '"', cls: 'cmd-flag' });
    }
    parts.push({ text: ` twitch.tv/${channel}`, cls: 'cmd-url' });
    parts.push({ text: ` ${qualitySelect.value}`, cls: 'cmd-quality' });
    return parts;
  }

  function buildCommand(channel) {
    return commandParts(channel).map(p => p.text).join('');
  }

  function renderCommand() {
    if (!currentChannel) return;
    commandBox.textContent = '';
    for (const p of commandParts(currentChannel)) {
      const span = document.createElement('span');
      span.className = p.cls;
      span.textContent = p.text;
      commandBox.appendChild(span);
    }
  }

  // ─── Autosave (600 ms debounce) ──────────────────────────────────────────────

  let saveTimer = null;
  let hintTimer = null;

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doSave, 600);
  }

  function doSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    const data = {
      streamlinkCmd:     cmdInput.value.trim() || 'streamlink',
      streamlinkPlayer:  playerInput.value.trim(),
      streamlinkToken:   cleanToken(tokenInput.value),
      streamlinkQuality: qualitySelect.value,
      streamlinkMode:    modeSelect.value === 'launch' ? 'launch' : 'copy',
      streamlinkLang:    langSelect.value,
    };
    return browser.storage.local.set(data).then(() => {
      autosaveHint.textContent = t('savedHint');
      autosaveHint.classList.add('saved');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        autosaveHint.textContent = t('autosaveHint');
        autosaveHint.classList.remove('saved');
      }, 2000);
    }).catch(err => console.error('save error', err));
  }

  // If the popup closes during the debounce delay, save anyway
  window.addEventListener('pagehide', () => { if (saveTimer) doSave(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && saveTimer) doSave();
  });

  [tokenInput, cmdInput, playerInput].forEach(input => {
    input.addEventListener('input', () => {
      renderCommand();
      scheduleSave();
    });
  });

  qualitySelect.addEventListener('change', () => {
    renderCommand();
    doSave();
  });

  modeSelect.addEventListener('change', () => doSave());

  langSelect.addEventListener('change', () => {
    SL_I18N.setLang(langSelect.value);
    applyI18n();
    doSave();
  });

  // ─── Channel detection (same list as content.js) ─────────────────────────────

  const IGNORED = new Set(['directory', 'search', 'subscriptions', 'following', 'settings',
    'downloads', 'jobs', 'p', 'turbo', 'prime', 'bits', 'login', 'signup', 'friends', 'inbox', 'u',
    'moderating', 'moderator', 'popout', 'embed', 'videos', 'clips', 'schedule', 'about', 'wallet',
    'drops', 'rewards', 'inventory', 'collections', 'event', 'team', 'home', 'browse', 'category',
    'game', 'tag', 'esports', 'news', 'store', 'products', 'payments', 'subs', 'creatorcamp',
    'broadcast', 'dashboard', 'messages', 'privacy', 'legal', 'security', 'activate', 'passport']);

  function extractChannel(url) {
    if (!url) return null;
    try {
      const u = new URL(url);
      if (!/(^|\.)twitch\.tv$/i.test(u.hostname)) return null;
      const parts = u.pathname.split('/').filter(Boolean);
      if (!parts.length) return null;
      // Chat / player popout: /popout/<channel>/...
      let ch = parts[0].toLowerCase();
      if ((ch === 'popout' || ch === 'moderator') && parts[1]) ch = parts[1].toLowerCase();
      if (!/^[a-z0-9_]+$/.test(ch)) return null;
      if (IGNORED.has(ch)) return null;
      return ch;
    } catch (_) { return null; }
  }

  function setLive(channel) {
    currentChannel = channel;
    statusDot.className = 'status-dot detected';
    statusLabel.textContent = t('statusDetected');
    streamerName.textContent = '';
    const prefix = document.createElement('span');
    prefix.textContent = 'twitch.tv/';
    streamerName.append(prefix, channel);
    noStreamMsg.style.display = 'none';
    renderCommand();
    copyBtn.disabled = false;
  }

  function setNoStream() {
    currentChannel = null;
    statusDot.className = 'status-dot offline';
    statusLabel.textContent = t('statusNone');
    streamerName.textContent = '—';
    noStreamMsg.style.display = 'block';
    commandBox.textContent = '';
    const ph = document.createElement('span');
    ph.className = 'command-placeholder';
    ph.textContent = t('commandPlaceholder');
    commandBox.appendChild(ph);
    copyBtn.disabled = true;
  }

  // ─── Copy ─────────────────────────────────────────────────────────────────────

  let copyTimer = null;

  copyBtn.addEventListener('click', () => {
    if (!currentChannel) return;
    navigator.clipboard.writeText(buildCommand(currentChannel)).then(() => {
      copyBtn.classList.add('copied');
      copyBtnText.textContent = t('copiedButton');
      showToast(t('toastCopied'));
    }).catch(() => {
      copyBtnText.textContent = t('copyFailedButton');
      showToast(t('toastCopyFailed'), true);
    }).finally(() => {
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        copyBtn.classList.remove('copied');
        copyBtnText.textContent = t('copyButton');
      }, 2000);
    });
  });

  // ─── Settings panel ───────────────────────────────────────────────────────────

  settingsBtn.addEventListener('click', () => {
    settingsPanel.classList.toggle('open');
  });

  // ─── Token show/hide ─────────────────────────────────────────────────────────

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  }

  tokenEye.addEventListener('click', () => {
    const show = tokenInput.type === 'password';
    tokenInput.type = show ? 'text' : 'password';
    eyeIcon.textContent = '';
    if (show) {
      eyeIcon.append(
        svgEl('path', { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24' }),
        svgEl('line', { x1: 1, y1: 1, x2: 23, y2: 23 })
      );
    } else {
      eyeIcon.append(
        svgEl('path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' }),
        svgEl('circle', { cx: 12, cy: 12, r: 3 })
      );
    }
  });

  // ─── Toast ────────────────────────────────────────────────────────────────────

  let toastTimer = null;
  function showToast(msg, isError) {
    toast.textContent = msg;
    toast.classList.toggle('error', !!isError);
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  applyI18n(); // first pass with the browser language, before settings load

  // ─── Init ─────────────────────────────────────────────────────────────────────

  browser.storage.local.get(['streamlinkCmd', 'streamlinkPlayer', 'streamlinkToken', 'streamlinkQuality', 'streamlinkMode', 'streamlinkLang'])
    .catch(() => ({}))
    .then(data => {
      cmdInput.value    = data.streamlinkCmd    || 'streamlink';
      playerInput.value = data.streamlinkPlayer || '';
      tokenInput.value  = data.streamlinkToken  || '';
      if (data.streamlinkQuality) qualitySelect.value = data.streamlinkQuality;
      if (!qualitySelect.value) qualitySelect.value = 'best';
      modeSelect.value = data.streamlinkMode === 'launch' ? 'launch' : 'copy';
      langSelect.value = ['en', 'fr'].includes(data.streamlinkLang) ? data.streamlinkLang : 'auto';
      SL_I18N.setLang(langSelect.value);
      applyI18n();
      return browser.tabs.query({ active: true, currentWindow: true });
    })
    .then(tabs => {
      const channel = tabs && tabs.length ? extractChannel(tabs[0].url) : null;
      detectionDone = true;
      if (channel) setLive(channel);
      else setNoStream();
    })
    .catch(() => { detectionDone = true; applyI18n(); setNoStream(); });

}); // end DOMContentLoaded
