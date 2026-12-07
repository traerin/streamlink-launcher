// Streamlink Launcher - content.js

(function () {
  'use strict';

  // Avoid running twice if the script gets injected twice into the same page
  if (window.__slLauncherLoaded) return;
  window.__slLauncherLoaded = true;

  const t = SL_I18N.t;

  // ─── Settings ────────────────────────────────────────────────────────────────
  const settings = { cmd: 'streamlink', player: '', token: '', quality: 'best', mode: 'copy', lang: 'auto' };
  const KEYS = ['streamlinkCmd', 'streamlinkPlayer', 'streamlinkToken', 'streamlinkQuality', 'streamlinkMode', 'streamlinkLang'];

  function applySettings(data) {
    settings.cmd     = (data.streamlinkCmd || 'streamlink').trim() || 'streamlink';
    settings.player  = (data.streamlinkPlayer || '').trim();
    settings.token   = (data.streamlinkToken || '').trim().replace(/^oauth:/i, '');
    settings.quality = (data.streamlinkQuality || 'best').trim() || 'best';
    settings.mode    = data.streamlinkMode === 'launch' ? 'launch' : 'copy';
    const lang = ['en', 'fr'].includes(data.streamlinkLang) ? data.streamlinkLang : 'auto';
    if (lang !== settings.lang) {
      settings.lang = lang;
      SL_I18N.setLang(lang);
      refreshTexts();
    }
  }

  // Re-translate the controls already on the page after a language change
  function refreshTexts() {
    document.querySelectorAll('.sl-overlay, .sl-card-trigger > .sl-btn').forEach(el => {
      el.setAttribute('aria-label', t('ariaCopy'));
    });
    // Only called asynchronously (storage callbacks), after streamBtn is declared
    if (streamBtn &&
        !streamBtn.classList.contains('sl-copied') && !streamBtn.classList.contains('sl-error')) {
      setControlState(streamBtn, 'idle');
    }
  }

  // ─── Targets ─────────────────────────────────────────────────────────────────
  // A target is what a button opens:
  //   { site: 'twitch',  channel: 'xqc' }
  //   { site: 'youtube', id: 'dQw4w9WgXcQ' }   (11-character video id)
  const IS_TWITCH  = /(^|\.)twitch\.tv$/i.test(location.hostname);
  const IS_YOUTUBE = /(^|\.)youtube\.com$/i.test(location.hostname);

  const twitchTarget = ch => (ch ? { site: 'twitch', channel: ch } : null);

  function targetLabel(target) {
    return target.site === 'youtube' ? `youtu.be/${target.id}` : `twitch.tv/${target.channel}`;
  }

  // YouTube quality names don't always match Twitch's (e.g. no 1080p60):
  // let Streamlink fall back to "best" when the chosen one doesn't exist.
  function youtubeQuality() {
    const q = settings.quality;
    return (q === 'best' || q === 'worst') ? q : `${q},best`;
  }

  // ─── Direct launch through the streamlink:// protocol ────────────────────────
  // The launcher installed on the PC/Mac only receives the channel or video id,
  // the quality and the token (all validated on its side). Never a full command.
  function buildLaunchUrl(target) {
    const q = encodeURIComponent(settings.quality);
    if (target.site === 'youtube') {
      return `streamlink://youtube/${encodeURIComponent(target.id)}/${q}`;
    }
    let url = `streamlink://open/${encodeURIComponent(target.channel)}/${q}`;
    if (/^[a-z0-9]+$/i.test(settings.token)) url += `?token=${settings.token}`;
    return url;
  }

  function launchViaProtocol(url) {
    // Hidden iframe: if the launcher isn't installed, the failure stays inside
    // the iframe instead of replacing the page with an error page.
    const f = document.createElement('iframe');
    f.style.cssText = 'display:none!important';
    f.src = url;
    (document.body || document.documentElement).appendChild(f);
    setTimeout(() => f.remove(), 5000);
  }

  browser.storage.local.get(KEYS).then(applySettings).catch(() => {});
  // Update immediately when a setting changes in the popup (no polling)
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (!KEYS.some(k => k in changes)) return;
    browser.storage.local.get(KEYS).then(applySettings).catch(() => {});
  });

  // Quote a value that contains spaces (e.g. a Windows path)
  function quoteArg(s) {
    if (/^(".*"|'.*')$/.test(s)) return s;
    return /\s/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
  }

  function buildCommand(target) {
    let cmd = settings.cmd;
    if (settings.player) cmd += ` --player ${quoteArg(settings.player)}`;
    if (target.site === 'youtube') {
      // Full URL, quoted: "?" and "=" would break in zsh / PowerShell otherwise.
      // The Twitch token and codec options don't apply to YouTube.
      return `${cmd} "https://www.youtube.com/watch?v=${target.id}" ${youtubeQuality()}`;
    }
    if (settings.token) {
      // Two separate arguments, each in its own quotes
      cmd += ` "--twitch-supported-codecs=h264,h265,av1"`;
      cmd += ` "--twitch-api-header=Authorization=OAuth ${settings.token}"`;
    }
    return `${cmd} twitch.tv/${target.channel} ${settings.quality}`;
  }

  // ─── Channel extraction ──────────────────────────────────────────────────────
  const IGNORED = new Set(['directory', 'search', 'subscriptions', 'following', 'settings',
    'downloads', 'jobs', 'p', 'turbo', 'prime', 'bits', 'login', 'signup', 'friends', 'inbox', 'u',
    'moderating', 'moderator', 'popout', 'embed', 'videos', 'clips', 'schedule', 'about', 'wallet',
    'drops', 'rewards', 'inventory', 'collections', 'event', 'team', 'home', 'browse', 'category',
    'game', 'tag', 'esports', 'news', 'store', 'products', 'payments', 'subs', 'creatorcamp',
    'broadcast', 'dashboard', 'messages', 'privacy', 'legal', 'security', 'activate', 'passport']);

  function channelFromHref(href) {
    if (!href) return null;
    let path = href;
    if (/^https?:\/\//i.test(href)) {
      try {
        const u = new URL(href);
        if (!/(^|\.)twitch\.tv$/i.test(u.hostname)) return null;
        path = u.pathname + u.search + u.hash;
      } catch (_) { return null; }
    }
    const m = path.match(/^\/([a-zA-Z0-9_]+)\/?(?:[?#].*)?$/);
    if (!m) return null;
    const ch = m[1].toLowerCase();
    return IGNORED.has(ch) ? null : ch;
  }

  function channelFromPreviewUrl(src) {
    if (!src) return null;
    const m = src.match(/previews-ttv\/live_user_([a-zA-Z0-9_]+)-/i);
    return m ? m[1].toLowerCase() : null;
  }

  function previewSrc(img) {
    return img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('srcset') || '';
  }

  // ─── Icons (built without innerHTML) ────────────────────────────────────────
  const SVG_NS  = 'http://www.w3.org/2000/svg';
  const TWITCH_D = 'M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z';
  const CHECK_D  = 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z';
  const PLAY_D   = 'M8 5v14l11-7z';

  function makeIcon(check, site) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', check ? CHECK_D : site === 'youtube' ? PLAY_D : TWITCH_D);
    svg.appendChild(p);
    return svg;
  }

  // ─── Styles ──────────────────────────────────────────────────────────────────
  function injectStyles() {
    if (!document.getElementById('sl-styles')) {
      const s = document.createElement('style');
      s.id = 'sl-styles';
      s.textContent = `
        /* ── Sidebar: overlay on top of the avatar ── */
        .sl-avatar-host { position: relative !important; }
        .sl-overlay {
          position: absolute;
          inset: 0;
          background: rgba(145, 71, 255, 0.92);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transform: scale(0.75);
          transition: opacity 0.15s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1);
          cursor: pointer;
          z-index: 2;
        }
        .sl-overlay svg {
          width: 45%; height: 45%;
          fill: white;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,0.4));
          pointer-events: none;
        }
        .sl-row-hover:hover .sl-overlay { opacity: 1; transform: scale(1); }
        .sl-overlay.sl-copied {
          opacity: 1 !important; transform: scale(1) !important;
          background: rgba(0, 181, 126, 0.92) !important;
        }
        .sl-overlay.sl-error { background: rgba(235, 4, 0, 0.92) !important; }

        /* ── Thumbnail cards (grids) ── */
        .sl-card-trigger { position: relative !important; }
        .sl-card-trigger > .sl-btn {
          position: absolute;
          width: 36px; height: 36px;
          top: 8px; left: 8px;
          padding: 0;
          background: rgba(145, 71, 255, 0.92);
          border: none;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 9999;
          box-shadow: 0 2px 10px rgba(0,0,0,0.6);
          opacity: 0;
          transform: scale(0.7);
          pointer-events: none;
          transition: opacity 0.14s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), background 0.1s;
        }
        .sl-card-trigger > .sl-btn svg { width: 16px; height: 16px; fill: white; pointer-events: none; }
        .sl-card-trigger:hover > .sl-btn,
        .sl-card-trigger > .sl-btn.sl-copied,
        .sl-card-trigger > .sl-btn:focus-visible {
          opacity: 1; transform: scale(1); pointer-events: auto;
        }
        .sl-card-trigger > .sl-btn:hover { background: rgba(162, 89, 255, 0.99) !important; }
        .sl-card-trigger > .sl-btn.sl-copied { background: rgba(0, 181, 126, 0.96) !important; }
        .sl-card-trigger > .sl-btn.sl-error { background: rgba(235, 4, 0, 0.92) !important; }

        /* ── Stream page button (inline after the h1) ── */
        #sl-stream-btn {
          display: inline-flex !important;
          align-items: center !important;
          gap: 6px !important;
          background: rgba(145, 71, 255, 0.18) !important;
          border: 1px solid rgba(145, 71, 255, 0.5) !important;
          border-radius: 6px !important;
          color: #bf94ff !important;
          font-size: 12px !important;
          font-weight: 700 !important;
          line-height: 1.2 !important;
          padding: 4px 10px 4px 7px !important;
          cursor: pointer !important;
          white-space: nowrap !important;
          flex-shrink: 0 !important;
          margin-left: 6px !important;
          transition: background 0.15s, border-color 0.15s, color 0.15s !important;
          vertical-align: middle !important;
        }
        #sl-stream-btn:hover {
          background: rgba(145, 71, 255, 0.35) !important;
          border-color: rgba(145, 71, 255, 1) !important;
          color: #fff !important;
        }
        #sl-stream-btn.sl-copied {
          background: rgba(0, 80, 55, 0.75) !important;
          border-color: rgba(0, 181, 126, 0.7) !important;
          color: #00e5a0 !important;
        }
        #sl-stream-btn.sl-error {
          border-color: rgba(235, 4, 0, 0.7) !important;
          color: #ff6b6b !important;
        }
        #sl-stream-btn.sl-yt {
          background: rgba(255, 0, 51, 0.12) !important;
          border-color: rgba(255, 0, 51, 0.45) !important;
          color: #ff4e6a !important;
          font-size: 14px !important;
          padding: 6px 12px 6px 9px !important;
          margin: 8px 0 0 0 !important;
          border-radius: 18px !important;
        }
        #sl-stream-btn.sl-yt:hover {
          background: rgba(255, 0, 51, 0.28) !important;
          border-color: rgba(255, 0, 51, 0.9) !important;
          color: #fff !important;
        }
        #sl-stream-btn.sl-yt svg { width: 14px !important; height: 14px !important; }
        #sl-stream-btn svg {
          width: 12px !important; height: 12px !important;
          fill: currentColor !important; flex-shrink: 0 !important; filter: none !important;
        }

        /* ── Tooltip ── */
        #sl-tooltip {
          position: fixed;
          background: #18181b; color: #efeff1;
          font-family: 'Helvetica Neue', Arial, sans-serif;
          font-size: 11px; font-weight: 600;
          white-space: nowrap; padding: 5px 9px;
          border-radius: 4px; border: 1px solid #3a3a3e;
          pointer-events: none; z-index: 99999;
          box-shadow: 0 4px 12px rgba(0,0,0,0.5);
          max-width: calc(100vw - 16px);
          overflow: hidden; text-overflow: ellipsis;
          opacity: 0; transition: opacity 0.12s;
        }
        #sl-tooltip.sl-visible { opacity: 1; }
      `;
      (document.head || document.documentElement).appendChild(s);
    }
    if (!document.getElementById('sl-tooltip') && document.body) {
      const tip = document.createElement('div');
      tip.id = 'sl-tooltip';
      document.body.appendChild(tip);
    }
  }

  // ─── Tooltip ─────────────────────────────────────────────────────────────────
  let tipAnchor = null;

  function showTip(el, text) {
    const tip = document.getElementById('sl-tooltip');
    if (!tip || !el.isConnected) return;
    tipAnchor = el;
    tip.textContent = text;
    tip.classList.add('sl-visible');
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    let left = r.right + 8;
    // If the tooltip overflows on the right, move it to the left
    if (left + w > window.innerWidth - 8) {
      left = r.left - w - 8;
      if (left < 8) left = Math.max(8, window.innerWidth - w - 8);
    }
    let top = r.top + r.height / 2 - tip.offsetHeight / 2;
    top = Math.max(8, Math.min(top, window.innerHeight - tip.offsetHeight - 8));
    tip.style.left = left + 'px';
    tip.style.top  = top + 'px';
  }

  function hideTip() {
    tipAnchor = null;
    const tip = document.getElementById('sl-tooltip');
    if (tip) tip.classList.remove('sl-visible');
  }

  // ─── Copy + visual feedback (shared by all buttons) ──────────────────────────
  const feedbackTimers = new WeakMap();

  function setControlState(el, state) {
    // state: 'idle' | 'copied' | 'error'
    el.classList.toggle('sl-copied', state === 'copied');
    el.classList.toggle('sl-error', state === 'error');
    const isStream = el.id === 'sl-stream-btn';
    el.textContent = '';
    el.appendChild(makeIcon(state === 'copied', el.dataset.site));
    if (isStream) {
      el.appendChild(document.createTextNode(' ' + t(
        state === 'copied' ? (settings.mode === 'launch' ? 'btnLaunched' : 'btnCopied')
          : state === 'error' ? 'btnError' : 'btnVlc')));
    }
  }

  function copyFrom(el, target) {
    if (!target) return;
    const prev = feedbackTimers.get(el);
    if (prev) clearTimeout(prev);
    const launching = settings.mode === 'launch';
    if (launching) launchViaProtocol(buildLaunchUrl(target));
    // In launch mode we still copy, as a fallback if the launcher isn't installed
    navigator.clipboard.writeText(buildCommand(target)).then(() => {
      setControlState(el, 'copied');
      showTip(el, t(launching ? 'tipLaunchingCopied' : 'tipCopied'));
    }).catch(() => {
      if (launching) {
        setControlState(el, 'copied');
        showTip(el, t('tipLaunching'));
        return;
      }
      setControlState(el, 'error');
      showTip(el, t('tipCopyFailed'));
    }).finally(() => {
      feedbackTimers.set(el, setTimeout(() => {
        setControlState(el, 'idle');
        if (tipAnchor === el) hideTip();
      }, 2000));
    });
  }

  // The channel is resolved at click / hover time: Twitch reuses its DOM
  // elements (sidebar list reordering, recycled cards), so a channel captured
  // when the button was created eventually becomes wrong.
  function targetForControl(el) {
    if (el.id === 'sl-stream-btn') return streamTarget;
    if (el.classList.contains('sl-overlay')) {
      const a = el.closest('a[href]');
      return a ? twitchTarget(channelFromHref(a.getAttribute('href'))) : null;
    }
    if (el.classList.contains('sl-btn')) {
      const img = el.parentElement && el.parentElement.querySelector('img[src*="previews-ttv"], img[data-src*="previews-ttv"], img[srcset*="previews-ttv"]');
      return img ? twitchTarget(channelFromPreviewUrl(previewSrc(img))) : null;
    }
    return null;
  }

  const CONTROL_SEL = '#sl-stream-btn, .sl-overlay, .sl-card-trigger > .sl-btn';

  function controlFromEvent(e) {
    const t = e.target;
    return t && t.closest ? t.closest(CONTROL_SEL) : null;
  }

  // Capture-phase listener on window: runs before the site's router and blocks
  // navigation of the parent <a>.
  window.addEventListener('click', e => {
    const el = controlFromEvent(e);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    copyFrom(el, targetForControl(el));
  }, true);

  // Stop middle-click / Ctrl+click from opening the link under our buttons
  window.addEventListener('auxclick', e => {
    if (controlFromEvent(e)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  document.addEventListener('mouseover', e => {
    const el = controlFromEvent(e);
    if (!el || el === tipAnchor) return;
    if (el.classList.contains('sl-copied') || el.classList.contains('sl-error')) return;
    const target = targetForControl(el);
    if (!target) return;
    if (settings.mode === 'launch') showTip(el, t('tipOpenInVlc', [targetLabel(target)]));
    else showTip(el, el.id === 'sl-stream-btn' ? buildCommand(target) : `▶ ${targetLabel(target)}`);
  }, true);

  document.addEventListener('mouseout', e => {
    const el = controlFromEvent(e);
    if (!el) return;
    if (e.relatedTarget && el.contains(e.relatedTarget)) return;
    if (!el.classList.contains('sl-copied') && !el.classList.contains('sl-error')) hideTip();
  }, true);

  // ─── SIDEBAR ─────────────────────────────────────────────────────────────────
  // Don't move the <img> (React owns it and could crash or re-create it):
  // put an overlay on top of it, in the same parent.
  const SIDEBAR_SEL = 'nav a[href], aside a[href], [class*="side-nav"] a[href], [class*="SideNav"] a[href], [class*="side_nav"] a[href]';

  function instrumentSidebarLink(a) {
    const img = a.querySelector('img');
    if (!img || !img.parentElement) return;
    const host = img.parentElement;
    if (host.querySelector(':scope > .sl-overlay')) return;

    a.classList.add('sl-row-hover');
    host.classList.add('sl-avatar-host');

    const overlay = document.createElement('div');
    overlay.className = 'sl-overlay';
    overlay.setAttribute('role', 'button');
    overlay.setAttribute('aria-label', t('ariaCopy'));
    const br = getComputedStyle(img).borderRadius;
    if (br && br !== '0px') overlay.style.borderRadius = br;
    overlay.appendChild(makeIcon(false));
    host.appendChild(overlay);
  }

  function scanSidebar() {
    document.querySelectorAll(SIDEBAR_SEL).forEach(a => {
      if (!channelFromHref(a.getAttribute('href'))) return;
      instrumentSidebarLink(a);
    });
  }

  // ─── THUMBNAIL CARDS ─────────────────────────────────────────────────────────
  function findCardTrigger(img) {
    let cur = img.parentElement;
    for (let i = 0; i < 4 && cur; i++) {
      if (cur.offsetWidth >= 80) return cur;
      cur = cur.parentElement;
    }
    return null; // not rendered yet: retried on the next scan
  }

  function scanPreviewImages() {
    document.querySelectorAll('img[src*="previews-ttv"], img[data-src*="previews-ttv"], img[srcset*="previews-ttv"]').forEach(img => {
      if (img.closest('#sl-tooltip')) return;
      if (!channelFromPreviewUrl(previewSrc(img))) return;
      const trigger = findCardTrigger(img);
      if (!trigger) return;
      // One button per card, even if Twitch replaces the <img>
      if (trigger.querySelector(':scope > .sl-btn')) return;
      trigger.classList.add('sl-card-trigger');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sl-btn';
      btn.setAttribute('aria-label', t('ariaCopy'));
      btn.appendChild(makeIcon(false));
      trigger.appendChild(btn);
    });
  }

  // ─── STREAM PAGE ─────────────────────────────────────────────────────────────
  // A single button, created once and moved when needed. No more competing
  // retry intervals: they were what inserted the VLC button several times.
  let streamBtn = null;
  let streamTarget = null;

  function getStreamBtn(site) {
    if (!streamBtn) {
      streamBtn = document.createElement('button');
      streamBtn.type = 'button';
      streamBtn.id = 'sl-stream-btn';
    }
    if (streamBtn.dataset.site !== site) {
      streamBtn.dataset.site = site;
      streamBtn.classList.toggle('sl-yt', site === 'youtube');
      setControlState(streamBtn, 'idle');
    }
    return streamBtn;
  }

  function findChannelH1(channel) {
    const h1s = Array.from(document.querySelectorAll('h1')).filter(el =>
      !el.closest('nav, aside, [class*="side-nav"], [class*="SideNav"], #sl-tooltip'));
    // 1) h1 whose text is the channel login
    const byText = h1s.find(el => el.textContent.trim().toLowerCase() === channel);
    if (byText) return byText;
    // 2) display name differs from the login (e.g. non-Latin characters):
    //    rely on the link wrapping the h1
    return h1s.find(el => {
      const a = el.closest('a[href]');
      return a && channelFromHref(a.getAttribute('href')) === channel;
    }) || null;
  }

  function removeStreamBtn() {
    if (streamBtn) streamBtn.remove();
    if (tipAnchor === streamBtn) hideTip();
  }

  function handleTwitchStreamPage() {
    const ch = channelFromHref(location.pathname);
    streamTarget = twitchTarget(ch);
    if (!ch) { removeStreamBtn(); return; }

    const h1 = findChannelH1(ch);
    if (!h1) { removeStreamBtn(); return; } // retried on the next scan

    const btn = getStreamBtn('twitch');
    if (h1.nextElementSibling === btn) return; // already in place

    const parent = h1.parentElement;
    if (parent) {
      const cs = getComputedStyle(parent);
      if (cs.display !== 'flex' && cs.display !== 'inline-flex') {
        parent.style.display = 'flex';
        parent.style.alignItems = 'center';
        parent.style.flexWrap = 'wrap';
      }
    }
    h1.insertAdjacentElement('afterend', btn); // moves the single element
  }

  // ─── YOUTUBE ─────────────────────────────────────────────────────────────────
  // Streamlink's YouTube plugin only supports live streams, so the button is
  // only shown while the video being watched is live.
  function youtubeVideoId() {
    const u = new URL(location.href);
    let id = null;
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/live\/([A-Za-z0-9_-]{11})\/?$/);
      if (m) id = m[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }

  function isYoutubeLive() {
    const player = document.querySelector('#movie_player');
    if (!player) return false;
    // The time display gets the "ytp-live" class on live streams
    if (player.querySelector('.ytp-time-display.ytp-live')) return true;
    // Fallback: the red "LIVE" badge, hidden on regular videos
    const badge = player.querySelector('.ytp-live-badge');
    return !!(badge && badge.offsetParent !== null && !badge.hasAttribute('disabled'));
  }

  function findYoutubeTitle() {
    const candidates = document.querySelectorAll(
      'ytd-watch-metadata #title h1, ytd-watch-metadata h1, #above-the-fold #title h1, h1.title.ytd-video-primary-info-renderer');
    for (const el of candidates) {
      if (el.offsetParent !== null) return el; // visible one (skip hidden/miniplayer copies)
    }
    return null;
  }

  function handleYoutubePage() {
    const id = youtubeVideoId();
    if (!id || !isYoutubeLive()) { streamTarget = null; removeStreamBtn(); return; }
    streamTarget = { site: 'youtube', id };

    const h1 = findYoutubeTitle();
    if (!h1) { removeStreamBtn(); return; } // retried on the next scan

    const btn = getStreamBtn('youtube');
    if (h1.nextElementSibling === btn) return;
    h1.insertAdjacentElement('afterend', btn);
  }

  function handleStreamPage() {
    // Remove possible duplicates (e.g. left by an older version of the script)
    document.querySelectorAll('#sl-stream-btn').forEach(b => { if (b !== streamBtn) b.remove(); });
    if (IS_TWITCH) handleTwitchStreamPage();
    else if (IS_YOUTUBE) handleYoutubePage();
  }

  // The popup asks whether the current page has something to open (used for
  // YouTube, where only live videos work)
  browser.runtime.onMessage.addListener(msg => {
    if (!msg || msg.type !== 'sl-get-target') return undefined;
    if (IS_YOUTUBE) {
      const id = youtubeVideoId();
      return Promise.resolve(id && isYoutubeLive() ? { site: 'youtube', id } : null);
    }
    return Promise.resolve(streamTarget);
  });

  // ─── Global scan ─────────────────────────────────────────────────────────────
  let lastUrl = location.href;

  function scanAll() {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      hideTip();
    }
    if (tipAnchor && !tipAnchor.isConnected) hideTip();
    injectStyles();
    if (IS_TWITCH) {
      scanSidebar();
      scanPreviewImages();
    }
    handleStreamPage();
  }

  // Throttle (not debounce): on a stream page the chat mutates the DOM
  // constantly, so a debounce kept postponing the scan forever.
  let scanQueued = false;
  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    setTimeout(() => { scanQueued = false; scanAll(); }, 250);
  }

  function isOwnNode(n) {
    return n.nodeType === 1 && (n.id === 'sl-stream-btn' || n.id === 'sl-tooltip' ||
      n.classList.contains('sl-overlay') || n.classList.contains('sl-btn') ||
      (n.closest && n.closest('#sl-stream-btn, #sl-tooltip, .sl-overlay, .sl-btn')));
  }

  new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === 'attributes') { scheduleScan(); return; }
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && !isOwnNode(n)) { scheduleScan(); return; }
      }
      for (const n of m.removedNodes) {
        if (n.nodeType === 1 && !isOwnNode(n)) { scheduleScan(); return; }
      }
    }
  }).observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ['src', 'srcset', 'data-src', 'href'],
  });

  // Safety net for SPA navigation without visible mutations. On YouTube, a
  // video going live (or ending) only changes classes in the player, which
  // the observer doesn't watch: re-check regularly.
  setInterval(() => { if (IS_YOUTUBE || location.href !== lastUrl) scanAll(); }, IS_YOUTUBE ? 1500 : 1000);

  scanAll();
})();
