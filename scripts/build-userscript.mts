/**
 * Builds public/rotblock.user.js — the Safari "Userscripts" add-on that does
 * Stillwane's blocking on iPhone, where the web app can't filter other sites.
 *
 * Uses the exact same engine + filter rules as the native app. On top of the
 * engine it adds, for the iPhone setup:
 *  - a sign-in prompt on YouTube when you're signed out
 *  - a brief "Stillwane is on" tag so you can see the blocker is running
 *  - block counts, shared with the Stillwane app via the add-on's storage
 *  - a marker on the Stillwane site so the app can show "Blocker: active"
 *
 * Run: node scripts/build-userscript.mts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dayKey, isToday } from '../src/lib/day.ts';
import { ENGINE_SOURCE } from '../src/lib/engine.ts';
import { PLATFORM_LIST, defaultRules, hide, sel } from '../src/lib/platforms.ts';
import { readStats } from '../src/lib/stats.ts';
import { LEGACY, readSwitches } from '../src/lib/switches.ts';
import { BLOCKER_VERSION as VERSION } from '../src/lib/version.ts';

// The app's own rule code goes into the blocker as text (Node keeps function
// source, with the types blanked out).
const platforms = PLATFORM_LIST.map(
  (p) => `${p.id}: { defaults: ${JSON.stringify(defaultRules(p))}, legacy: ${JSON.stringify(LEGACY[p.id])}, build: ${p.build} }`,
).join(',\n');

const font = (name: string) => readFileSync(new URL(`../public/fonts/${name}`, import.meta.url)).toString('base64');
const SITE = 'https://stillwane.vercel.app';

const script = `// ==UserScript==
// @name         Stillwane
// @description  Hides Shorts, Reels and endless feeds on YouTube, Instagram and LinkedIn.
// @version      ${VERSION}
// @match        *://m.youtube.com/*
// @match        *://www.youtube.com/*
// @match        *://youtube.com/*
// @match        *://www.instagram.com/*
// @match        *://instagram.com/*
// @match        *://www.linkedin.com/*
// @match        *://linkedin.com/*
// @match        *://stillwane.vercel.app/*
// @match        *://rotblock.vercel.app/*
// @match        *://localhost/*
// @run-at       document-start
// @inject-into  content
// @grant        GM.getValue
// @grant        GM.setValue
// @updateURL    ${SITE}/rotblock.user.js
// @downloadURL  ${SITE}/rotblock.user.js
// ==/UserScript==

(function () {
  var VERSION = '${VERSION}';
  var STATS_KEY = 'rotblock:stats';
  var hasGM = typeof GM !== 'undefined' && GM && typeof GM.getValue === 'function';
  ${dayKey}
  ${isToday}
  ${readStats}
  function zero() { return { youtube: 0, instagram: 0, linkedin: 0 }; }
  function emptyStats() { return { day: dayKey(new Date()), localDay: true, total: 0, today: 0, byApp: zero(), todayByApp: zero() }; }
  function loadStats() {
    if (!hasGM) return Promise.resolve(emptyStats());
    return Promise.resolve(GM.getValue(STATS_KEY, null)).then(function (raw) {
      var s = null;
      try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) {}
      s = readStats(s) || emptyStats();
      var now = new Date();
      if (!isToday(s.day, s.localDay, now)) { s.today = 0; s.todayByApp = zero(); }
      var moved = !s.localDay || s.day !== dayKey(now);
      s.day = dayKey(now); s.localDay = true;
      // Save a new day straight away. An old version's UTC day, or a day from before
      // the clock went back, could otherwise pass for tomorrow's.
      return moved ? Promise.resolve(GM.setValue(STATS_KEY, JSON.stringify(s))).then(function () { return s; }) : s;
    }).catch(function () { return emptyStats(); });
  }

  var host = location.hostname.replace(/^(www|m)\\./, '');

  // ── On the Stillwane site: tell the app the blocker is installed, and hand it the counts.
  if (host === 'stillwane.vercel.app' || host === 'rotblock.vercel.app' || host === 'localhost') {
    var mark = function (stats) {
      var root = document.documentElement;
      if (!root) return;
      root.setAttribute('data-rotblock-blocker', VERSION);
      if (stats) root.setAttribute('data-rotblock-stats', JSON.stringify(stats));
    };
    mark(null);
    loadStats().then(mark);
    // Notice a new day while the page stays open.
    setInterval(function () { loadStats().then(mark); }, 30000);
    // Refresh when you come back to Stillwane from another tab.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') loadStats().then(mark);
    });
    return;
  }

  var id = host.indexOf('youtube') === 0 ? 'youtube' : host.indexOf('instagram') === 0 ? 'instagram' : host.indexOf('linkedin') === 0 ? 'linkedin' : null;
  if (!id) return;

  // ── Count blocks (the engine calls __rbReport). Queue writes so they don't race.
  // The first load converts an old version's record.
  var writing = loadStats();
  function __rbReport(m) {
    if (!m || m.type !== 'blocked' || !hasGM) return;
    writing = writing.then(function () {
      return loadStats().then(function (s) {
        s.total++; s.today++;
        s.byApp[id] = (s.byApp[id] || 0) + 1;
        s.todayByApp[id] = (s.todayByApp[id] || 0) + 1;
        return GM.setValue(STATS_KEY, JSON.stringify(s));
      });
    }).catch(function () {});
  }

  // ── Filters: from the Stillwane link (#rb=...), else last saved, else defaults.
  // Any website can make such a link, so only the on/off switches are taken from it.
  const sel = ${sel};
  const hide = ${hide};
  ${readSwitches}
  var PLATFORM = {
${platforms}
  }[id];
  var MAX_LINK = 20000; // the app's own links stay under half of this
  function toConfig(text) {
    var s = readSwitches(JSON.parse(text), PLATFORM.defaults, PLATFORM.legacy);
    return s && Object.assign({ enabled: s.enabled, rules: s.rules }, PLATFORM.build(s.rules));
  }
  var KEY = 'rotblock:cfg';
  var saved = null;
  var m = location.hash.match(/[#&]rb=([^&]+)/);
  if (m) {
    try {
      // Not from inside a frame, where another site could do it unseen.
      if (window.top === window && m[1].length <= MAX_LINK) saved = toConfig(decodeURIComponent(m[1]));
      if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
    } catch (e) {}
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
  }
  if (!saved) { try { saved = toConfig(localStorage.getItem(KEY) || 'null'); } catch (e) {} }
  if (!saved) saved = toConfig(JSON.stringify({ enabled: true, rules: PLATFORM.defaults }));

  // ── UI helpers (DOM calls only — YouTube rejects HTML strings).
  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function whenBody(fn) {
    if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn);
  }
  // The app's own fonts, carried in this file and loaded from bytes because
  // these sites refuse fonts from other addresses. System fonts if it fails.
  function addFont(name, weight, b64) {
    try {
      var raw = atob(b64), bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      var face = new FontFace(name, bytes.buffer, { weight: weight });
      face.load().then(function () { document.fonts.add(face); }).catch(function () {});
    } catch (e) {}
  }
  addFont('RB Fell', '400', '${font('im-fell-dw-pica-400-latin.woff2')}');
  addFont('RB Grotesk', '300 800', '${font('host-grotesk-latin.woff2')}');

  var FONT = 'font-family:"RB Grotesk",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';

  // ── "Stillwane is on" tag, once per tab, so you can see the blocker running.
  whenBody(function () {
    try { if (sessionStorage.getItem('rotblock:tag')) return; sessionStorage.setItem('rotblock:tag', '1'); } catch (e) {}
    var tag = el('div', FONT + 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translate(-50%,-8px);' +
      'z-index:2147483647;background:#2B1A10;color:#F7EEDA;font-size:14px;font-weight:600;padding:9px 14px;border-radius:3px;' +
      'opacity:0;transition:opacity .3s,transform .3s;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.25)',
      saved && saved.enabled === false ? 'Stillwane is paused' : 'Stillwane is on \\u2713');
    document.body.appendChild(tag);
    requestAnimationFrame(function () { tag.style.opacity = '1'; tag.style.transform = 'translate(-50%,0)'; });
    setTimeout(function () { tag.style.opacity = '0'; setTimeout(function () { tag.remove(); }, 400); }, 2200);
  });

  // ── Sign-in prompt, YouTube only. Instagram and LinkedIn already show their
  // own login screen when you're signed out.
  //
  // Signed-in state comes from YouTube's own page data ("LOGGED_IN": true/false
  // in an inline script), not cookies: YouTube's sign-in cookies aren't always
  // visible to scripts, which made the old check say "signed out" when you
  // weren't. If the flag can't be found, stay quiet rather than guess.
  var SKIP_KEY = 'rotblock:login-skip-until';
  function youtubeSignedOut() {
    var scripts = document.querySelectorAll('script:not([src])');
    for (var i = 0; i < scripts.length; i++) {
      var hit = (scripts[i].textContent || '').match(/"LOGGED_IN"\\s*:\\s*(true|false)/);
      if (hit) return hit[1] === 'false';
    }
    return false;
  }
  function skipped() {
    try { return Number(localStorage.getItem(SKIP_KEY) || 0) > Date.now(); } catch (e) { return false; }
  }
  function loginUrl() {
    return 'https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent('https://m.youtube.com/');
  }
  function showLogin() {
    if (id !== 'youtube' || skipped() || !youtubeSignedOut() || document.getElementById('rb-login')) return;
    var name = 'YouTube';
    var wrap = el('div', FONT + 'position:fixed;inset:0;z-index:2147483647;background:rgba(28,19,13,.6);display:flex;align-items:flex-end;justify-content:center');
    wrap.id = 'rb-login';
    var sheet = el('div', 'width:100%;max-width:520px;background:#F7EEDA;border-radius:3px 3px 0 0;padding:24px 22px calc(env(safe-area-inset-bottom,0px) + 22px);box-sizing:border-box');
    sheet.appendChild(el('div', 'font-family:"RB Fell",Georgia,serif;font-size:18px;letter-spacing:.5px;color:#664D39', 'STILLWANE'));
    sheet.appendChild(el('div', 'font-family:"RB Fell",Georgia,serif;font-size:34px;line-height:1.12;font-weight:400;color:#2B1A10;margin:4px 0 8px', 'Sign in to ' + name));
    sheet.appendChild(el('div', 'font-size:15px;line-height:1.45;color:#664D39;margin-bottom:20px', (id === 'youtube' ? 'You\\u2019re signed out, so your subscriptions and history won\\u2019t show.' : 'You\\u2019re signed out, so your messages won\\u2019t show.') + ' Your filters work either way.'));
    var go = el('a', 'display:block;text-align:center;background:#2B1A10;color:#F7EEDA;text-decoration:none;font-size:17px;font-weight:600;padding:15px;border-radius:3px', 'Sign in');
    go.href = loginUrl();
    var skip = el('button', 'display:block;width:100%;margin-top:10px;background:none;border:0;color:#664D39;font-size:15px;font-weight:500;padding:12px', 'Not now');
    skip.addEventListener('click', function () {
      // Don't ask again for a week.
      try { localStorage.setItem(SKIP_KEY, String(Date.now() + 7 * 24 * 3600 * 1000)); } catch (e) {}
      wrap.remove();
    });
    sheet.appendChild(go); sheet.appendChild(skip); wrap.appendChild(sheet);
    document.body.appendChild(wrap);
  }
  // Wait for the page's own data to load before checking.
  whenBody(function () { setTimeout(showLogin, 1500); });

${ENGINE_SOURCE.replace('__RB_CFG__', () => 'saved')}
})();
`;

writeFileSync(new URL('../public/rotblock.user.js', import.meta.url), script);
// Same file under /download/, served as an attachment (see public/vercel.json)
// so iPhone Safari saves it straight to Downloads instead of showing code.
mkdirSync(new URL('../public/download/', import.meta.url), { recursive: true });
writeFileSync(new URL('../public/download/rotblock.user.js', import.meta.url), script);
console.log(`wrote public/rotblock.user.js v${VERSION} (${(script.length / 1024).toFixed(1)} KB)`);
