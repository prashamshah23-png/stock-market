/* StockPulse front end. Plain JS, no build step. */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = $('#root');

/* ---------------------------------------------------------------- icons (Lucide-style strokes) */
const IC = {
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  up: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  down: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  bars: '<path d="M3 3v18h18"/><path d="M7 16v-3M12 16V8M17 16v-6"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  sound: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>',
  updown: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
  cross: '<path d="M3 17 9 11l4 4 8-8"/><path d="M3 7l6 6"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};
const icon = (n, extra = '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${IC[n] || ''}</svg>`;
const KIND_ICON = { target: 'target', position: 'briefcase', move: 'activity', spike: 'zap', drop: 'down', gap: 'updown', rsi: 'activity', '52w': 'mountain', cross: 'cross', volume: 'bars', opportunity: 'target', test: 'bell' };

/* ---------------------------------------------------------------- helpers */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v, d = 2) => v == null || isNaN(v) ? '—' : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v, d = 2) => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const pct = v => v == null || isNaN(v) ? '—' : signed(v) + '%';
const arrow = v => v > 0 ? '▲ ' : v < 0 ? '▼ ' : '';
const dir = v => v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
const big = v => v == null ? '—' : v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : String(Math.round(v));
const ago = ts => { if (!ts) return '—'; const s = Math.max(0, Math.round(Date.now() / 1000 - ts)); return s < 45 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

async function api(path, opts = {}) {
  const r = await fetch(path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', 'X-StockPulse': '1' },
    body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin',
  });
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && !path.startsWith('/api/auth/')) { signedOut(); throw new Error('Please sign in'); }
  if (!r.ok) { const e = new Error(j.error || 'Something went wrong'); e.field = j.field; e.status = r.status; throw e; }
  return j;
}

function toast(a) {
  const el = document.createElement('div');
  el.className = 'toast ' + (a.level || '');
  el.innerHTML = `<b>${esc(a.title)}</b>${a.body ? `<span>${esc(a.body)}</span>` : ''}`;
  const box = $('#toasts'); box.prepend(el);
  setTimeout(() => el.remove(), 6500);
  while (box.children.length > 4) box.lastChild.remove();
}

/* ---------------------------------------------------------------- app state */
let ME = null, S = null, ALERTS = [], es = null, CFG = { invite_required: false, desktop_toasts: true, cloud: false };
let route = 'watchlist', alertFilter = 'all', sortKey = store.get('sp_sort', 'custom'), sortDir = 1;
let soundOn = store.get('sp_sound', '1') === '1';
let deviceNotif = store.get('sp_notify_device', '1') === '1';   // per device/browser, not per account
let lastPx = {}, openSym = null, chartRange = '1y', chartData = null;

/* ================================================================ AUTH */
const ART = `<svg class="art" viewBox="0 0 520 260" aria-hidden="true">
  <defs><linearGradient id="af" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--primary)" stop-opacity=".22"/><stop offset="1" stop-color="var(--primary)" stop-opacity="0"/></linearGradient></defs>
  ${[40, 100, 160, 220].map(y => `<line x1="0" x2="520" y1="${y}" y2="${y}" stroke="var(--grid)"/>`).join('')}
  <path d="M0 190 L40 175 L80 182 L120 150 L160 158 L200 120 L240 132 L280 96 L320 110 L360 70 L400 84 L440 52 L480 60 L520 34 L520 260 L0 260Z" fill="url(#af)"/>
  <path d="M0 190 L40 175 L80 182 L120 150 L160 158 L200 120 L240 132 L280 96 L320 110 L360 70 L400 84 L440 52 L480 60 L520 34" fill="none" stroke="var(--primary)" stroke-width="2.5"/>
  <line x1="0" x2="520" y1="140" y2="140" stroke="var(--signal)" stroke-dasharray="5 5" stroke-width="1.5"/>
  <circle cx="200" cy="120" r="6" fill="var(--signal)"/><rect x="214" y="98" width="148" height="34" rx="8" fill="var(--surface-3)" stroke="var(--line)"/>
  <text x="226" y="120" fill="var(--text)" font-size="13" font-family="Inter,system-ui" font-weight="600">Target $182 hit ▲</text>
</svg>`;

function renderAuth(mode = 'login', prefill = {}) {
  closeStream(); ME = null; S = null;
  const signup = mode === 'signup';
  root.innerHTML = `<div class="auth">
    <aside class="auth-art">
      <div class="brand"><img src="/icon.svg" alt="">StockPulse</div>
      <div>
        <h2>Know the moment a stock moves.</h2>
        <p>Set price targets, track your positions and get notified about big moves, sudden drops and new setups, on your desktop, in your browser or on your phone.</p>
        <ul>
          <li>${icon('target')}Price targets, stop-loss and take-profit alerts</li>
          <li>${icon('zap')}Sudden moves, gaps, unusual volume, 52-week highs and lows</li>
          <li>${icon('activity')}A scanner that checks ~55 major stocks for setups</li>
          <li>${icon('shield')}Watch-only. StockPulse never places trades.</li>
        </ul>
      </div>
      <div>${ART}<p class="t3" style="font-size:12px;margin:12px 0 0">Market data from Yahoo Finance. Some exchanges are delayed. Not financial advice.</p></div>
    </aside>
    <main class="auth-form">
      <form class="card" id="authForm" novalidate>
        <h1>${signup ? 'Create your account' : 'Welcome back'}</h1>
        <p class="lead">${signup ? 'Your watchlist, alerts and settings are saved to your account.' : 'Sign in to see your watchlist and alerts.'}</p>
        <div class="formerr hidden" id="formErr" role="alert"></div>
        ${signup ? `<label class="field"><span>Name</span><input class="input" name="name" autocomplete="name" required maxlength="60" value="${esc(prefill.name || '')}"><small class="help err hidden" data-err="name"></small></label>` : ''}
        <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required value="${esc(prefill.email || '')}"><small class="help err hidden" data-err="email"></small></label>
        <label class="field"><span>Password</span>
          <div class="pwwrap"><input class="input" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="${signup ? 8 : 1}">
          <button type="button" class="btn quiet sm" id="pwToggle" aria-label="Show password">${icon('eye')}</button></div>
          ${signup ? '<div class="meter"><i id="pwMeter"></i></div><small class="help" id="pwHint">At least 8 characters.</small>' : ''}
          <small class="help err hidden" data-err="password"></small>
        </label>
        ${signup && CFG.invite_required ? `<label class="field"><span>Invite code</span><input class="input" name="invite" autocomplete="off" required value="${esc(prefill.invite || new URLSearchParams(location.search).get('invite') || '')}"><small class="help">Ask the person who shared StockPulse with you.</small><small class="help err hidden" data-err="invite"></small></label>` : ''}
        ${signup ? '' :'<label class="check"><input type="checkbox" name="remember" checked>Keep me signed in for 30 days</label>'}
        <button class="btn primary" style="width:100%;height:42px" id="authBtn">${signup ? 'Create account' : 'Sign in'}</button>
        <p class="switchline">${signup ? 'Already have an account?' : 'New to StockPulse?'} <button type="button" class="linkbtn" id="authSwitch">${signup ? 'Sign in' : 'Create an account'}</button></p>
        <p class="legal">Your password is stored as a salted PBKDF2 hash${CFG.cloud ? '' : ' on this computer'}. StockPulse only watches prices and sends alerts. It never buys or sells anything, and its signals are not financial advice.</p>
      </form>
    </main>
  </div>`;
  const f = $('#authForm');
  $('#authSwitch').onclick = () => renderAuth(signup ? 'login' : 'signup', { email: f.email.value, invite: f.invite ? f.invite.value : '' });
  $('#pwToggle').onclick = () => { const show = f.password.type === 'password'; f.password.type = show ? 'text' : 'password'; $('#pwToggle').innerHTML = icon(show ? 'eyeOff' : 'eye'); $('#pwToggle').setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
  if (signup) f.password.addEventListener('input', () => {
    const v = f.password.value; let sc = 0;
    if (v.length >= 8) sc++; if (v.length >= 12) sc++; if (/[A-Z]/.test(v) && /[a-z]/.test(v)) sc++; if (/\d/.test(v)) sc++; if (/[^A-Za-z0-9]/.test(v)) sc++;
    const lv = [['0%', 'var(--down)', 'At least 8 characters.'], ['25%', 'var(--down)', 'Weak'], ['50%', 'var(--signal)', 'Okay'], ['75%', 'var(--signal)', 'Good'], ['100%', 'var(--up)', 'Strong'], ['100%', 'var(--up)', 'Strong']][v.length < 8 ? 0 : Math.min(5, sc)];
    $('#pwMeter').style.width = lv[0]; $('#pwMeter').style.background = lv[1]; $('#pwHint').textContent = lv[2];
  });
  (signup ? f.name : (f.email.value ? f.password : f.email)).focus();
  f.onsubmit = async e => {
    e.preventDefault();
    $$('[data-err]').forEach(x => x.classList.add('hidden')); $$('.input', f).forEach(x => x.classList.remove('err')); $('#formErr').classList.add('hidden');
    const body = { email: f.email.value.trim(), password: f.password.value };
    if (signup) { body.name = f.name.value.trim(); if (f.invite) body.invite = f.invite.value.trim(); } else body.remember = f.remember.checked;
    if (signup && f.invite && !body.invite) return bad('invite', 'Enter your invite code');
    const bad = (field, msg) => { const el = $(`[data-err="${field}"]`); if (el) { el.textContent = msg; el.classList.remove('hidden'); f[field].classList.add('err'); f[field].focus(); } else { $('#formErr').textContent = msg; $('#formErr').classList.remove('hidden'); } };
    if (signup && !body.name) return bad('name', 'Enter your name');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) return bad('email', 'Enter a valid email address');
    if (signup && body.password.length < 8) return bad('password', 'Use at least 8 characters');
    if (!body.password) return bad('password', 'Enter your password');
    const btn = $('#authBtn'); btn.disabled = true; btn.textContent = signup ? 'Creating account…' : 'Signing in…';
    try {
      const r = await api('/api/auth/' + (signup ? 'signup' : 'login'), { body });
      ME = r.user; startApp();
    } catch (err) {
      btn.disabled = false; btn.textContent = signup ? 'Create account' : 'Sign in';
      bad(err.field || '_form', err.message);
    }
  };
}

function signedOut() { if (ME) toast({ title: 'You were signed out', body: 'Sign in again to keep getting alerts here.', level: 'info' }); renderAuth('login'); }

/* ================================================================ APP SHELL */
const NAV = [['watchlist', 'Watchlist', 'list'], ['opportunities', 'Opportunities', 'target'], ['alerts', 'Alerts', 'bell'], ['settings', 'Settings', 'sliders'], ['account', 'Account', 'user']];

function startApp() {
  root.innerHTML = `<div class="app">
    <aside class="side">
      <div class="brand"><img src="/icon.svg" alt="">StockPulse</div>
      <nav class="nav" id="nav">${NAV.map(([k, l, i]) => `<a href="#/${k}" data-r="${k}">${icon(i)}${l}${k === 'alerts' ? '<span class="count hidden" data-unread></span>' : ''}</a>`).join('')}</nav>
      <div class="side-foot">
        <div class="status"><span class="dot" id="mdot"></span><span id="mlabel">Connecting…</span></div>
        <div style="display:flex;gap:6px">
          <button class="btn quiet sm" id="themeBtn" style="flex:1"></button>
          <button class="btn quiet sm icon" id="soundBtn"></button>
        </div>
        <button class="me" id="meBtn"><span class="avatar" id="avatar"></span><span style="min-width:0"><div class="n" id="meName"></div><div class="e" id="meEmail"></div></span></button>
      </div>
    </aside>
    <main class="main" id="view"></main>
    <nav class="tabbar" id="tabbar">${NAV.map(([k, l, i]) => `<a href="#/${k}" data-r="${k}">${icon(i)}${l}${k === 'alerts' ? '<span class="count hidden" data-unread></span>' : ''}</a>`).join('')}</nav>
  </div>`;
  $('#meBtn').onclick = () => go('account');
  $('#soundBtn').onclick = () => { soundOn = !soundOn; store.set('sp_sound', soundOn ? '1' : '0'); paintChrome(); if (soundOn) beep('info'); };
  $('#themeBtn').onclick = () => { const order = ['system', 'dark', 'light']; const cur = store.get('sp_theme', 'system'); const nx = order[(order.indexOf(cur) + 1) % 3]; store.set('sp_theme', nx); if (nx === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = nx; paintChrome(); if (openSym) drawChart(); };
  paintChrome();
  connect(); loadAlerts();
  onRoute();
}
function paintChrome() {
  if (!ME) return;
  $('#avatar').textContent = (ME.name || ME.email).split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  $('#meName').textContent = ME.name; $('#meEmail').textContent = ME.email;
  const t = store.get('sp_theme', 'system');
  $('#themeBtn').innerHTML = icon({ system: 'monitor', dark: 'moon', light: 'sun' }[t]) + ({ system: 'Auto', dark: 'Dark', light: 'Light' }[t]);
  $('#themeBtn').title = 'Theme: ' + t;
  $('#soundBtn').innerHTML = icon(soundOn ? 'sound' : 'mute'); $('#soundBtn').title = soundOn ? 'Alert sound on' : 'Alert sound off';
  $('#soundBtn').setAttribute('aria-label', $('#soundBtn').title);
}
function go(r) { location.hash = '#/' + r; }
addEventListener('hashchange', () => ME && onRoute());
function onRoute() {
  const r = (location.hash.match(/^#\/(\w+)/) || [])[1];
  route = NAV.some(n => n[0] === r) ? r : 'watchlist';
  $$('[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === route));
  if (route === 'alerts') loadAlerts();
  renderView(true);
}

function connect() {
  closeStream();
  es = new EventSource('/api/stream');
  es.addEventListener('state', e => { S = JSON.parse(e.data); renderView(); });
  es.addEventListener('alert', e => onAlert(JSON.parse(e.data)));
  es.onerror = async () => {
    const d = $('#mdot'); if (d) { d.className = 'dot off'; $('#mlabel').textContent = 'Reconnecting…'; }
    try { const r = await fetch('/api/auth/me'); if (r.status === 401) { closeStream(); signedOut(); } } catch {}
  };
}
function closeStream() { if (es) { es.close(); es = null; } }

/* ================================================================ VIEWS */
function renderView(force) {
  if (!ME) return;
  paintStatus();
  const v = $('#view'); if (!v) return;
  if (!S) { v.innerHTML = '<div class="empty">Loading your watchlist…</div>'; return; }
  // keep focus/typing intact: only re-render the parts that are live
  if (route === 'watchlist') { if (force || !$('#wl')) v.innerHTML = watchlistShell(); paintWatchlist(); }
  else if (route === 'opportunities') { v.innerHTML = opportunitiesView(); bindOpps(); }
  else if (route === 'alerts') { if (force || !$('#alertList')) { v.innerHTML = alertsShell(); bindAlerts(); } paintAlerts(); }
  else if (route === 'settings') { if (force || !$('#settingsView')) { v.innerHTML = settingsView(); bindSettings(); } syncSettings(); }
  else if (route === 'account') { if (force || !$('#accountView')) { v.innerHTML = accountView(); bindAccount(); } }
  if (openSym) paintDrawerHead();
}

function paintStatus() {
  const m = S && S.market;
  const d = $('#mdot'); if (!d || !m) return;
  d.className = 'dot ' + (m.open ? 'live' : '');
  const when = m.next_change ? new Date(m.next_change * 1000).toLocaleString([], m.open ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  $('#mlabel').textContent = `${m.label}${when ? (m.open ? ' · closes ' : ' · opens ') + when : ''}`;
  $$('[data-unread]').forEach(c => { c.textContent = S.unread > 99 ? '99+' : S.unread; c.classList.toggle('hidden', !S.unread); });
  document.title = (S.unread ? `(${S.unread}) ` : '') + 'StockPulse';
}

/* ---------- watchlist */
function greet() { const h = new Date().getHours(); return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function watchlistShell() {
  const notif = 'Notification' in window && Notification.permission === 'default';
  return `<div class="top"><div><h1>${greet()}, ${esc(ME.name.split(' ')[0])}</h1><div class="sub" id="upd"></div></div><div class="spacer"></div>
    <button class="btn" id="refreshBtn">${icon('refresh')}Refresh</button></div>
    ${notif ? `<div class="banner" id="notifBanner">${icon('bell')}<span style="flex:1">Turn on browser notifications to get pop-ups while this tab is in the background.</span><button class="btn primary sm" id="notifOn">Turn on</button><button class="btn quiet sm icon" id="notifX" aria-label="Dismiss">${icon('x')}</button></div>` : ''}
    <div class="indexes" id="idx"></div>
    <div class="stats" id="stats"></div>
    <div class="cols">
      <section class="panel">
        <div class="panel-h"><h2>Watchlist</h2><span class="t3" id="wlCount" style="font-size:13px"></span><div class="spacer"></div>
          <div class="search">${icon('search')}<input class="input" id="addInput" placeholder="Add a stock: name or ticker" autocomplete="off" aria-label="Add a stock"><div class="sugg hidden" id="sugg"></div></div>
        </div>
        <div class="thead">
          <span class="label" data-sort="sym">Stock</span><span class="label" data-sort="chg">Today</span><span class="label" style="text-align:right" data-sort="price">Price</span>
          <span class="label" style="text-align:right" data-sort="chg1m">1 month</span><span class="label" style="text-align:right" data-sort="rsi">RSI</span><span class="label">Signals</span>
        </div>
        <div id="wl"></div>
      </section>
      <aside class="rail" style="display:flex;flex-direction:column;gap:16px">
        <section class="panel"><div class="panel-h"><h2>Latest alerts</h2><div class="spacer"></div><a href="#/alerts" style="font-size:13px">View all</a></div><div id="railAlerts"></div></section>
        <section class="panel"><div class="panel-h"><h2>Top setups</h2><div class="spacer"></div><a href="#/opportunities" style="font-size:13px">View all</a></div><div id="railOpps"></div></section>
      </aside>
    </div>`;
}
function spark(arr, prev, w = 110, h = 32) {
  if (!arr || arr.length < 2) return `<svg class="spk" viewBox="0 0 ${w} ${h}"></svg>`;
  let lo = Math.min(...arr, prev ?? Infinity), hi = Math.max(...arr, prev ?? -Infinity); if (hi === lo) hi = lo + 1;
  const n = Math.max(arr.length, 78), X = i => (i / (n - 1)) * w, Y = v => h - 2 - ((v - lo) / (hi - lo)) * (h - 4);
  const pts = arr.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const col = arr[arr.length - 1] >= (prev ?? arr[0]) ? 'var(--up)' : 'var(--down)';
  return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    ${prev ? `<line x1="0" x2="${w}" y1="${Y(prev).toFixed(1)}" y2="${Y(prev).toFixed(1)}" stroke="var(--text-3)" stroke-dasharray="2 3" stroke-width="1" vector-effect="non-scaling-stroke"/>` : ''}
    <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.75" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function sorted() {
  const qs = [...S.quotes];
  const k = { sym: q => q.symbol, chg: q => q.change_pct ?? 0, price: q => q.price ?? 0, chg1m: q => q.chg_1m ?? 0, rsi: q => q.rsi ?? 50 }[sortKey];
  if (!k) return qs;
  return qs.sort((a, b) => { const x = k(a), y = k(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sortDir; });
}
function paintWatchlist() {
  $('#upd').textContent = S.last_poll ? `Prices updated ${ago(S.last_poll)} · checking every ${S.market.open ? S.settings.poll_open_sec + ' seconds' : Math.round(S.settings.poll_closed_sec / 60) + ' minutes'}` : 'Fetching first prices…';
  // indexes
  $('#idx').innerHTML = (S.indexes.length ? S.indexes : [{ symbol: 'SPY' }, { symbol: 'QQQ' }, { symbol: 'DIA' }, { symbol: 'IWM' }]).map(i => `
    <div class="idx" data-open="${esc(i.symbol)}" tabindex="0" role="button" aria-label="${esc(i.symbol)} details"><div class="l"><div class="s">${esc(i.symbol)}</div><div class="p num">${money(i.price)}</div></div>
    ${spark(i.spark, i.prev_close, 72, 28)}<span class="delta ${dir(i.change_pct)}" style="min-width:72px">${arrow(i.change_pct)}${pct(i.change_pct)}</span></div>`).join('');
  // stats
  const q = S.quotes.filter(x => x.price != null), pos = q.filter(x => x.position);
  const adv = q.filter(x => x.change_pct > 0).length;
  const mover = [...q].sort((a, b) => Math.abs(b.change_pct) - Math.abs(a.change_pct))[0];
  let st = '';
  if (pos.length) {
    const val = pos.reduce((a, x) => a + x.position.value, 0), pnl = pos.reduce((a, x) => a + x.position.pnl, 0), dp = pos.reduce((a, x) => a + x.position.day_pnl, 0);
    st += `<div class="stat"><div class="label">Portfolio value</div><div class="v num">${money(val, 0)}</div><div class="d num ${dir(pnl)}">${arrow(pnl)}${signed(pnl, 0).replace(/^([+−]?)/, '$1$')} all time</div></div>
           <div class="stat"><div class="label">Today's P&amp;L</div><div class="v num ${dir(dp)}">${signed(dp, 0).replace(/^([+−]?)/, '$1$')}</div><div class="d t3">${pos.length} position${pos.length > 1 ? 's' : ''}</div></div>`;
  } else {
    st += `<div class="stat"><div class="label">Watching</div><div class="v num">${S.quotes.length}</div><div class="d t3">Add shares in a stock's details to track P&amp;L</div></div>
           <div class="stat"><div class="label">Advancers / decliners</div><div class="v num"><span class="up">${adv}</span> <span class="t3">/</span> <span class="down">${q.length - adv}</span></div><div class="d t3">in your watchlist today</div></div>`;
  }
  st += `<div class="stat"><div class="label">Biggest mover</div><div class="v"><span class="mono">${mover ? esc(mover.symbol) : '—'}</span></div><div class="d num ${mover ? dir(mover.change_pct) : ''}">${mover ? arrow(mover.change_pct) + pct(mover.change_pct) + ' today' : '—'}</div></div>
         <div class="stat"><div class="label">Unread alerts</div><div class="v num ${S.unread ? '' : 't3'}" style="${S.unread ? 'color:var(--signal)' : ''}">${S.unread}</div><div class="d t3">${S.opportunities.length} setups found by the scanner</div></div>`;
  $('#stats').innerHTML = st;
  // rows
  $('#wlCount').textContent = `${S.quotes.length} stocks`;
  $$('.thead [data-sort]').forEach(h => { h.classList.toggle('on', h.dataset.sort === sortKey); h.textContent = h.textContent.replace(/ [↑↓]$/, '') + (h.dataset.sort === sortKey ? (sortDir > 0 ? ' ↑' : ' ↓') : ''); });
  const wl = Object.fromEntries(S.watchlist.map(w => [w.symbol, w]));
  $('#wl').innerHTML = S.quotes.length ? sorted().map(qq => {
    const w = wl[qq.symbol] || {};
    if (qq.loading) return `<div class="row"><div><div class="sym">${esc(qq.symbol)}</div><div class="nm">Loading…</div></div></div>`;
    const prev = lastPx[qq.symbol]; const tick = prev != null && qq.price != null && prev !== qq.price ? (qq.price > prev ? 'tick-up' : 'tick-down') : '';
    const tg = [w.above ? `above ${money(w.above)}` : '', w.below ? `below ${money(w.below)}` : ''].filter(Boolean).join(' · ');
    const chips = (qq.signals || []).map(s => `<span class="chip ${s.c === 'neutral' ? '' : s.c}">${esc(s.t)}</span>`).join('');
    const trend = qq.trend ? `<span class="chip">${qq.trend === 'up' ? 'Above' : 'Below'} 200-day</span>` : '';
    return `<div class="row" data-open="${esc(qq.symbol)}" tabindex="0" role="button" aria-label="${esc(qq.symbol)} details">
      <div style="min-width:0"><div class="sym">${esc(qq.symbol)}</div><div class="nm">${esc(qq.name)}</div>
        ${tg ? `<div class="tg">${icon('target')}${tg}</div>` : ''}${qq.position ? `<div class="nm num ${dir(qq.position.pnl)}">${qq.position.shares} sh · ${arrow(qq.position.pnl)}${pct(qq.position.pnl_pct)}</div>` : ''}
        ${qq.error ? `<div class="err">${esc(qq.error)}</div>` : ''}</div>
      <div>${spark(qq.spark, qq.prev_close)}</div>
      <div class="r"><div class="px num ${tick}">${money(qq.price)}</div><span class="delta ${dir(qq.change_pct)}">${arrow(qq.change_pct)}${pct(qq.change_pct)}</span></div>
      <div class="r num ${dir(qq.chg_1m)}">${pct(qq.chg_1m)}</div>
      <div class="r num ${qq.rsi <= S.settings.rsi_low ? 'up' : qq.rsi >= S.settings.rsi_high ? 'down' : 't2'}">${qq.rsi != null ? qq.rsi.toFixed(0) : '—'}</div>
      <div class="chips">${chips}${trend}</div></div>`;
  }).join('') : `<div class="empty">${icon('list', 'style="width:28px;height:28px;color:var(--text-3)"')}<h3>Your watchlist is empty</h3>Search for a company above to start getting alerts.</div>`;
  S.quotes.forEach(x => { if (x.price != null) lastPx[x.symbol] = x.price; });
  // rail
  $('#railAlerts').innerHTML = ALERTS.length ? ALERTS.slice(0, 6).map(alertItem).join('') : '<div class="empty" style="padding:24px">No alerts yet. They show up here the moment something happens.</div>';
  $('#railOpps').innerHTML = S.opportunities.length ? S.opportunities.slice(0, 4).map(o => `
    <div class="alert opportunity" data-open="${esc(o.symbol)}" style="border-left-color:transparent"><span class="score">${o.score}</span>
    <div style="min-width:0"><div class="tt"><span class="mono">${esc(o.symbol)}</span> <span class="num ${dir(o.day_chg)}" style="font-weight:500;font-size:13px">${arrow(o.day_chg)}${pct(o.day_chg)}</span></div><div class="bb">${esc(o.setups[0])}</div></div></div>`).join('')
    : `<div class="empty" style="padding:24px">${S.last_scan ? 'No setups right now.' : 'The scanner is running its first check…'}</div>`;
  bindWatchlist();
}
let wlBound = false;
function bindWatchlist() {
  $$('[data-open]').forEach(el => { el.onclick = () => openDrawer(el.dataset.open); el.onkeydown = e => { if (e.key === 'Enter') openDrawer(el.dataset.open); }; });
  $$('#railAlerts .alert').forEach(el => el.onclick = () => el.dataset.sym !== 'TEST' && openDrawer(el.dataset.sym));
  $$('.thead [data-sort]').forEach(h => h.onclick = () => { if (sortKey === h.dataset.sort) sortDir *= -1; else { sortKey = h.dataset.sort; sortDir = h.dataset.sort === 'sym' ? 1 : -1; } store.set('sp_sort', sortKey); paintWatchlist(); });
  const rb = $('#refreshBtn'); if (rb) rb.onclick = () => { api('/api/refresh', { body: {} }); toast({ title: 'Refreshing prices…', level: 'info' }); };
  const nb = $('#notifOn'); if (nb) nb.onclick = askNotif;
  const nx = $('#notifX'); if (nx) nx.onclick = () => $('#notifBanner').remove();
  const inp = $('#addInput');
  if (inp && !inp.dataset.bound) { inp.dataset.bound = '1'; bindSearch(inp); }
}

/* add-stock search */
function bindSearch(inp) {
  let timer, items = [], idx = -1;
  const box = $('#sugg');
  const draw = () => {
    if (!items.length) { box.classList.add('hidden'); return; }
    box.innerHTML = items.map((s, i) => `<div data-i="${i}" class="${i === idx ? 'sel' : ''}"><b class="mono">${esc(s.symbol)}</b><span class="t2" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</span><span class="t3" style="font-size:12px">${esc(s.exch)}</span></div>`).join('');
    box.classList.remove('hidden');
    $$('div', box).forEach(d => d.onmousedown = e => { e.preventDefault(); addSymbol(items[+d.dataset.i].symbol); });
  };
  inp.addEventListener('input', () => {
    clearTimeout(timer); const q = inp.value.trim();
    if (!q) { items = []; draw(); return; }
    timer = setTimeout(async () => { try { items = await api('/api/search?q=' + encodeURIComponent(q)); } catch { items = []; } idx = -1; draw(); }, 220);
  });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') { const s = idx >= 0 ? items[idx].symbol : inp.value.trim(); if (s) addSymbol(s); }
    else if (e.key === 'Escape') { items = []; draw(); }
  });
  inp.addEventListener('blur', () => setTimeout(() => box.classList.add('hidden'), 150));
  async function addSymbol(sym) {
    items = []; draw(); inp.value = '';
    try { S = await api('/api/watchlist', { body: { symbol: sym } }); toast({ title: `${sym.toUpperCase()} added`, body: 'Live prices will appear in a few seconds.', level: 'info' }); renderView(); }
    catch (e) { toast({ title: 'Could not add that stock', body: e.message, level: 'high' }); }
  }
}

/* ---------- opportunities */
function opportunitiesView() {
  const inWl = new Set(S.watchlist.map(w => w.symbol));
  return `<div class="top"><div><h1>Opportunities</h1><div class="sub">${S.last_scan ? `Scanner checked ~55 major stocks and ETFs ${ago(S.last_scan)} · ${S.opportunities.length} setups` : 'First scan is running (about a minute)…'}</div></div>
    <div class="spacer"></div><button class="btn" id="scanBtn">${icon('refresh')}Scan now</button></div>
    <section class="panel"><div class="scroll-x"><table>
      <thead><tr><th class="label">Score</th><th class="label">Stock</th><th class="label r">Price</th><th class="label r">Today</th><th class="label r">1 month</th><th class="label r">RSI</th><th class="label">Why it showed up</th><th></th></tr></thead>
      <tbody>${S.opportunities.length ? S.opportunities.map(o => `<tr>
        <td><span class="score">${o.score}</span></td>
        <td><div class="mono" style="font-weight:600">${esc(o.symbol)}</div><div class="t3" style="font-size:12px">${esc(o.name)}</div></td>
        <td class="r num">${money(o.price)}</td><td class="r num ${dir(o.day_chg)}">${arrow(o.day_chg)}${pct(o.day_chg)}</td>
        <td class="r num ${dir(o.chg_1m)}">${pct(o.chg_1m)}</td><td class="r num">${o.rsi != null ? o.rsi.toFixed(0) : '—'}</td>
        <td><div class="why">${o.setups.map(s => `<span>${esc(s)}</span>`).join('')}</div><span class="chip" style="margin-top:6px">${o.trend === 'up' ? 'Above' : 'Below'} 200-day</span></td>
        <td class="r">${inWl.has(o.symbol) ? `<button class="btn sm quiet" data-open="${esc(o.symbol)}">View</button>` : `<button class="btn sm" data-add="${esc(o.symbol)}">${icon('plus')}Watch</button>`}</td></tr>`).join('')
      : `<tr><td colspan="8"><div class="empty">${S.last_scan ? 'No setups right now. The scanner checks again every 15 minutes while the market is open.' : 'Scanning…'}</div></td></tr>`}</tbody></table></div></section>
    <p class="note">The score adds up technical patterns: oversold dips in an uptrend, golden crosses, breakouts and pullbacks to the 50-day average. These are pattern flags to research further, not buy recommendations.</p>`;
}
function bindOpps() {
  $('#scanBtn').onclick = () => { api('/api/scan', { body: {} }); toast({ title: 'Scanning ~55 stocks…', body: 'Results appear in about a minute.', level: 'info' }); };
  $$('[data-open]').forEach(b => b.onclick = () => openDrawer(b.dataset.open));
  $$('[data-add]').forEach(b => b.onclick = async () => { b.disabled = true; try { S = await api('/api/watchlist', { body: { symbol: b.dataset.add } }); toast({ title: `${b.dataset.add} added to your watchlist`, level: 'info' }); renderView(true); } catch (e) { b.disabled = false; toast({ title: 'Could not add', body: e.message, level: 'high' }); } });
}

/* ---------- alerts */
const FILTERS = [['all', 'All'], ['high', 'Urgent'], ['opportunity', 'Opportunities'], ['target', 'My targets'], ['move', 'Price moves'], ['spike', 'Sudden moves']];
function alertItem(a) {
  return `<div class="alert ${a.level} ${a.read ? '' : 'unread'}" data-sym="${esc(a.symbol)}">
    <span class="ic">${icon(KIND_ICON[a.kind] || 'bell')}</span>
    <div style="min-width:0"><div class="tt">${esc(a.title)}</div><div class="bb">${esc(a.body)}</div></div>
    <div class="ww"><span title="${new Date(a.ts * 1000).toLocaleString()}">${ago(a.ts)}</span>${a.read ? '' : '<span class="udot" aria-label="Unread"></span>'}</div></div>`;
}
function alertsShell() {
  return `<div class="top"><div><h1>Alerts</h1><div class="sub" id="alertSub"></div></div><div class="spacer"></div>
    <button class="btn" id="readAll">${icon('check')}Mark all read</button><button class="btn quiet danger" id="clearAll">Clear all</button></div>
    <div style="margin-bottom:12px"><div class="seg" id="filters">${FILTERS.map(([k, l]) => `<button data-f="${k}">${l}</button>`).join('')}</div></div>
    <section class="panel" id="alertList"></section>`;
}
function bindAlerts() {
  $$('#filters button').forEach(b => b.onclick = () => { alertFilter = b.dataset.f; paintAlerts(); });
  $('#readAll').onclick = async () => { await api('/api/alerts/read', { body: {} }); ALERTS.forEach(a => a.read = 1); paintAlerts(); };
  $('#clearAll').onclick = async () => { if (!confirm('Delete all of your saved alerts? This cannot be undone.')) return; await api('/api/alerts/clear', { body: {} }); ALERTS = []; paintAlerts(); };
}
function paintAlerts() {
  if (!$('#alertList')) return;
  $$('#filters button').forEach(b => b.classList.toggle('on', b.dataset.f === alertFilter));
  const list = ALERTS.filter(a => alertFilter === 'all' || a.level === alertFilter || a.kind === alertFilter);
  $('#alertSub').textContent = `${ALERTS.length} saved · ${S.unread} unread`;
  $('#alertList').innerHTML = list.length ? list.map(alertItem).join('') : `<div class="empty">${icon('bell', 'style="width:28px;height:28px;color:var(--text-3)"')}<h3>No alerts here yet</h3>They show up here, and as notifications, the moment something happens.</div>`;
  $$('#alertList .alert').forEach(el => el.onclick = () => el.dataset.sym !== 'TEST' && openDrawer(el.dataset.sym));
}
async function loadAlerts() { try { ALERTS = await api('/api/alerts'); } catch {} if (route === 'alerts') paintAlerts(); else if (route === 'watchlist' && $('#railAlerts')) paintWatchlist(); }
function onAlert(a) {
  ALERTS.unshift(a);
  if (route === 'alerts') paintAlerts();
  else if (route === 'watchlist' && $('#railAlerts')) $('#railAlerts').innerHTML = ALERTS.slice(0, 6).map(alertItem).join('');
  toast(a);
  if (soundOn) beep(a.level);
  if (deviceNotif && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try { const n = new Notification(a.title, { body: a.body, icon: '/icon.svg', tag: a.id }); n.onclick = () => { focus(); if (a.symbol !== 'TEST') openDrawer(a.symbol); }; } catch {}
  }
}
let actx;
function beep(level) {
  try {
    actx = actx || new AudioContext();
    const notes = level === 'high' ? [880, 660, 880] : level === 'opportunity' ? [660, 880] : [740];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * 0.15;
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.15);
    });
  } catch {}
}
async function askNotif() {
  if (!('Notification' in window)) return;
  const r = await Notification.requestPermission();
  if (r === 'granted') { deviceNotif = true; store.set('sp_notify_device', '1'); }
  renderView(true);
}

/* ---------- settings */
const NUM = (k, t, h, step = 'any') => `<div class="set"><div><div class="t">${t}</div><div class="h">${h}</div></div><input class="input num" type="number" step="${step}" data-s="${k}" aria-label="${t}"></div>`;
const SW = (k, t, h) => `<div class="set"><div><div class="t">${t}</div><div class="h">${h}</div></div><label class="switch"><input type="checkbox" data-s="${k}" aria-label="${t}"><i></i></label></div>`;
function settingsView() {
  const p = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div id="settingsView"><div class="top"><div><h1>Settings</h1><div class="sub">Changes save automatically.</div></div><div class="spacer"></div><span class="t3" id="saved" style="font-size:13px"></span></div>
  <div class="grid2">
    <section class="panel"><div class="panel-h"><h2>Where to notify me</h2></div><div class="panel-b" style="padding-top:4px">
      <div class="set"><div><div class="t">Notifications on this device</div><div class="h">${p === 'granted' ? (deviceNotif ? 'On for this device. Pop-ups appear when StockPulse is in the background.' : 'Off for this device. Your other devices are not affected.') : p === 'denied' ? 'Blocked by your browser. Allow notifications for this site in the browser settings, then come back.' : p === 'unsupported' ? 'This browser does not support notifications.' : 'Get pop-ups on this device while StockPulse is open in the background.'}</div></div>
        ${p === 'granted' ? `<label class="switch"><input type="checkbox" id="devNotif" ${deviceNotif ? 'checked' : ''} aria-label="Notifications on this device"><i></i></label>` : `<button class="btn sm ${p === 'default' ? 'primary' : ''}" id="bnBtn" ${p === 'denied' || p === 'unsupported' ? 'disabled' : ''}>Turn on</button>`}</div>
      <div class="set"><div><div class="t">Alert sound on this device</div><div class="h">A short beep when an alert arrives while StockPulse is open.</div></div>
        <label class="switch"><input type="checkbox" id="devSound" ${soundOn ? 'checked' : ''} aria-label="Alert sound on this device"><i></i></label></div>
      ${CFG.desktop_toasts ? SW('desktop_toast', 'Windows pop-ups', 'Work even with the browser closed, as long as StockPulse is running.') : ''}
      ${SW('quiet', 'Mute everything', 'Alerts are still saved to your Alerts page.')}
      <div class="set" style="flex-direction:column;align-items:stretch"><div><div class="t">${icon('phone', 'style="width:14px;height:14px;vertical-align:-2px;margin-right:4px"')}Phone push (optional, free)</div>
        <div class="h">Install the <b>ntfy</b> app, subscribe to a hard-to-guess topic, then paste the same topic here. Anyone who knows the topic can read it, so keep it random.</div></div>
        <div style="display:flex;gap:8px"><input class="input" data-s="ntfy_topic" placeholder="e.g. stockpulse-k38fh2x9" aria-label="ntfy topic"><button class="btn" id="genTopic">Generate</button></div></div>
      <div style="padding-top:12px"><button class="btn" id="testBtn">${icon('bell')}Send a test notification</button></div>
    </div></section>
    <section class="panel"><div class="panel-h"><h2>Price movement</h2></div><div class="panel-b" style="padding-top:4px">
      ${NUM('move_pct', 'Day move step (%)', 'Alert each time the day move crosses another ±X%.', '0.5')}
      ${NUM('spike_pct', 'Sudden move (%)', 'Change within about 15 minutes.', '0.1')}
      ${NUM('drop_from_high_pct', 'Drop from day high (%)', 'Fall from today\'s highest price.', '0.5')}
      ${NUM('gap_pct', 'Opening gap (%)', 'Open vs yesterday\'s close.', '0.5')}
      ${NUM('near_52w_pct', 'Near 52-week high/low (%)', 'How close counts as "at" the high or low.', '0.5')}
    </div></section>
    <section class="panel"><div class="panel-h"><h2>Signals &amp; scanner</h2></div><div class="panel-b" style="padding-top:4px">
      ${NUM('rsi_low', 'Oversold below (RSI)', 'Relative Strength Index, 14-day.', '1')}
      ${NUM('rsi_high', 'Overbought above (RSI)', 'Relative Strength Index, 14-day.', '1')}
      ${NUM('volume_mult', 'Unusual volume (× average)', 'Projected volume vs the 20-day average.', '0.1')}
      ${SW('scanner_enabled', 'Opportunity scanner', 'Check ~55 major stocks and ETFs for setups.')}
      ${SW('scanner_notify', 'Notify me about new setups', 'Only setups at or above the minimum score.')}
      ${NUM('min_scanner_score', 'Minimum setup score', 'Higher = fewer, stronger setups.', '1')}
    </div></section>
    <section class="panel"><div class="panel-h"><h2>How often to check</h2></div><div class="panel-b" style="padding-top:4px">
      ${NUM('poll_open_sec', 'While the market is open (seconds)', 'Minimum 30.', '5')}
      ${NUM('poll_closed_sec', 'While the market is closed (seconds)', 'Prices don\'t change much, so this can be slow.', '60')}
      <p class="note">US market hours are 9:30 AM to 4:00 PM New York time (8:00 PM to 2:30 AM India time). Data comes from Yahoo Finance's public feed, and some exchanges are delayed about 15 minutes.</p>
      <div id="errBox"></div>
    </div></section>
  </div></div>`;
}
function syncSettings() {
  $$('[data-s]').forEach(el => { if (document.activeElement === el) return; const v = S.settings[el.dataset.s]; if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? ''; });
  const eb = $('#errBox'); if (eb) eb.innerHTML = S.errors.length ? '<div class="label" style="margin:16px 0 6px">Recent data errors</div>' + S.errors.map(e => `<div class="help">${new Date(e.ts * 1000).toLocaleTimeString()} · ${esc(e.msg)}</div>`).join('') : '';
}
function bindSettings() {
  $$('[data-s]').forEach(el => el.addEventListener('change', async () => {
    try { S = await api('/api/settings', { body: { [el.dataset.s]: el.type === 'checkbox' ? el.checked : el.value } }); $('#saved').textContent = 'Saved'; setTimeout(() => { const s = $('#saved'); if (s) s.textContent = ''; }, 1500); syncSettings(); }
    catch (e) { toast({ title: 'Could not save', body: e.message, level: 'high' }); }
  }));
  const bn = $('#bnBtn'); if (bn) bn.onclick = askNotif;
  const dn = $('#devNotif'); if (dn) dn.onchange = () => { deviceNotif = dn.checked; store.set('sp_notify_device', deviceNotif ? '1' : '0'); renderView(true); };
  const ds = $('#devSound'); if (ds) ds.onchange = () => { soundOn = ds.checked; store.set('sp_sound', soundOn ? '1' : '0'); paintChrome(); if (soundOn) beep('info'); };
  $('#genTopic').onclick = () => { const el = $('[data-s="ntfy_topic"]'); const a = new Uint8Array(6); crypto.getRandomValues(a); el.value = 'stockpulse-' + [...a].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 10); el.dispatchEvent(new Event('change')); };
  $('#testBtn').onclick = () => api('/api/test-notify', { body: {} });
}

/* ---------- account */
function accountView() {
  return `<div id="accountView"><div class="top"><div><h1>Account</h1><div class="sub">Member since ${new Date(ME.created * 1000).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' })}</div></div></div>
  <div class="grid2">
    <section class="panel"><div class="panel-h"><h2>Profile</h2></div><form class="panel-b" id="profileForm">
      <label class="field"><span>Name</span><input class="input" name="name" maxlength="60" value="${esc(ME.name)}" autocomplete="name"></label>
      <label class="field"><span>Email</span><input class="input" value="${esc(ME.email)}" disabled></label>
      <button class="btn primary">Save profile</button></form></section>
    <section class="panel"><div class="panel-h"><h2>Change password</h2></div><form class="panel-b" id="pwForm">
      <label class="field"><span>Current password</span><input class="input" name="current" type="password" autocomplete="current-password"><small class="help err hidden" data-err="current"></small></label>
      <label class="field"><span>New password</span><input class="input" name="new" type="password" autocomplete="new-password" minlength="8"><small class="help err hidden" data-err="new"></small></label>
      <p class="help" style="margin:-6px 0 14px">Changing it signs you out everywhere else.</p>
      <button class="btn primary">Update password</button></form></section>
    <section class="panel"><div class="panel-h"><h2>Sessions</h2></div><div class="panel-b">
      <p class="help" style="margin-top:0">Signed in as <b style="color:var(--text)">${esc(ME.email)}</b>.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="logoutBtn">${icon('logout')}Sign out</button><button class="btn quiet" id="logoutAll">Sign out of all devices</button></div></div></section>
    <section class="panel" style="border-color:var(--down-fill)"><div class="panel-h"><h2 style="color:var(--down)">Delete account</h2></div><form class="panel-b" id="delForm">
      <p class="help" style="margin-top:0">Permanently deletes your account, watchlist, settings and alert history. This cannot be undone.</p>
      <label class="field"><span>Enter your password to confirm</span><input class="input" name="password" type="password" autocomplete="current-password"><small class="help err hidden" data-err="password"></small></label>
      <button class="btn danger">Delete my account</button></form></section>
  </div></div>`;
}
function bindAccount() {
  const showErr = (form, field, msg) => { const el = $(`[data-err="${field}"]`, form); if (el) { el.textContent = msg; el.classList.remove('hidden'); } else toast({ title: msg, level: 'high' }); };
  const clear = form => $$('[data-err]', form).forEach(e => e.classList.add('hidden'));
  $('#profileForm').onsubmit = async e => { e.preventDefault(); try { const r = await api('/api/account', { body: { name: e.target.name.value } }); ME = { ...ME, ...r.user }; paintChrome(); toast({ title: 'Profile saved', level: 'info' }); } catch (err) { toast({ title: err.message, level: 'high' }); } };
  $('#pwForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target; clear(f);
    if (f.new.value.length < 8) return showErr(f, 'new', 'Use at least 8 characters');
    try { await api('/api/account/password', { body: { current: f.current.value, new: f.new.value } }); f.reset(); toast({ title: 'Password updated', body: 'Other devices were signed out.', level: 'info' }); }
    catch (err) { showErr(f, err.field || 'current', err.message); }
  };
  $('#logoutBtn').onclick = async () => { await api('/api/auth/logout', { body: {} }); ME = null; renderAuth('login'); };
  $('#logoutAll').onclick = async () => { if (!confirm('Sign out on every device, including this one?')) return; await api('/api/account/logout-all', { body: {} }); ME = null; renderAuth('login'); };
  $('#delForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target; clear(f);
    if (!f.password.value) return showErr(f, 'password', 'Enter your password');
    if (!confirm('Permanently delete your StockPulse account and all its data? This cannot be undone.')) return;
    try { await api('/api/account/delete', { body: { password: f.password.value } }); ME = null; renderAuth('signup'); toast({ title: 'Account deleted', level: 'info' }); }
    catch (err) { showErr(f, err.field || 'password', err.message); }
  };
}

/* ================================================================ DETAIL DRAWER */
function openDrawer(sym) {
  if (!sym) return;
  closeDrawer(); openSym = sym; chartRange = '1y';
  const w = S.watchlist.find(x => x.symbol === sym);
  const scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.id = 'scrim'; scrim.onclick = closeDrawer;
  const d = document.createElement('aside'); d.className = 'drawer'; d.id = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', sym + ' details');
  d.innerHTML = `<div class="hd" id="dhead"></div><div class="bd">
    <div class="seg ranges" id="ranges">${['5d', '1mo', '6mo', '1y', '5y'].map(r => `<button data-r="${r}" class="${r === chartRange ? 'on' : ''}">${r.toUpperCase()}</button>`).join('')}</div>
    <div class="chart"><canvas id="chart" aria-label="Price chart"></canvas><div class="tip hidden" id="tip"></div>
      <div class="legend"><span><i style="background:var(--up)"></i>Price</span><span><i style="background:var(--signal)"></i>50-day average</span><span><i style="background:var(--primary)"></i>200-day average</span></div></div>
    <div class="kv" id="dkv"></div>
    ${w ? `<form id="wForm">
      <div class="sec">${icon('target')}<h2 style="margin:0;font-size:16px">My alerts for <span class="mono">${esc(sym)}</span></h2></div>
      <div class="f2"><label class="field"><span>Notify me when price rises above</span><input class="input num" name="above" type="number" step="any" placeholder="e.g. 250" value="${w.above ?? ''}"></label>
      <label class="field"><span>Notify me when price falls below</span><input class="input num" name="below" type="number" step="any" placeholder="e.g. 180" value="${w.below ?? ''}"></label></div>
      <div class="sec">${icon('briefcase')}<h2 style="margin:0;font-size:16px">My position <span class="t3" style="font-weight:400;font-size:13px">optional, tracks P&amp;L</span></h2></div>
      <div class="f2"><label class="field"><span>Shares owned</span><input class="input num" name="shares" type="number" step="any" value="${w.shares ?? ''}"></label>
      <label class="field"><span>Average cost per share</span><input class="input num" name="cost" type="number" step="any" value="${w.cost ?? ''}"></label>
      <label class="field"><span>Stop-loss alert at a loss of (%)</span><input class="input num" name="stop_pct" type="number" step="any" placeholder="e.g. 8" value="${w.stop_pct ?? ''}"></label>
      <label class="field"><span>Take-profit alert at a gain of (%)</span><input class="input num" name="take_pct" type="number" step="any" placeholder="e.g. 20" value="${w.take_pct ?? ''}"></label></div>
      <label class="field"><span>Notes</span><input class="input" name="notes" maxlength="500" value="${esc(w.notes ?? '')}" placeholder="Why are you watching this?"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary">Save alerts</button><button type="button" class="btn quiet danger" id="delW">Remove from watchlist</button></div></form>`
      : `<button class="btn primary" id="addW">${icon('plus')}Add to watchlist</button>`}
    <div class="sec"><h2 style="margin:0;font-size:16px">Latest news</h2></div><div class="news" id="news"><div class="help">Loading…</div></div>
  </div>`;
  document.body.append(scrim, d);
  paintDrawerHead();
  $$('#ranges button').forEach(b => b.onclick = () => { chartRange = b.dataset.r; $$('#ranges button').forEach(x => x.classList.toggle('on', x === b)); loadChart(); });
  if (w) {
    $('#wForm').onsubmit = async e => {
      e.preventDefault(); const f = e.target; const body = {};
      ['above', 'below', 'shares', 'cost', 'stop_pct', 'take_pct', 'notes'].forEach(k => body[k] = f[k].value);
      try { S = await api('/api/watchlist/' + encodeURIComponent(sym), { body }); renderView(); toast({ title: `${sym} alerts saved`, level: 'info' }); } catch (err) { toast({ title: 'Could not save', body: err.message, level: 'high' }); }
    };
    $('#delW').onclick = async () => { if (!confirm(`Remove ${sym} from your watchlist? Its targets and position will be deleted.`)) return; S = await api('/api/watchlist/' + encodeURIComponent(sym), { method: 'DELETE' }); closeDrawer(); renderView(true); };
  } else $('#addW').onclick = async () => { try { S = await api('/api/watchlist', { body: { symbol: sym } }); closeDrawer(); renderView(true); toast({ title: `${sym} added`, level: 'info' }); } catch (e) { toast({ title: 'Could not add', body: e.message, level: 'high' }); } };
  loadChart(); loadNews(sym);
}
function paintDrawerHead() {
  const h = $('#dhead'); if (!h) return;
  const q = S.quotes.find(x => x.symbol === openSym) || (S.indexes || []).find(x => x.symbol === openSym) || S.opportunities.find(x => x.symbol === openSym) || { symbol: openSym };
  const chg = q.change_pct ?? q.day_chg;
  h.innerHTML = `<div style="flex:1;min-width:0"><div class="mono" style="font-size:18px;font-weight:600">${esc(openSym)}</div><div class="t3" style="font-size:13px">${esc(q.name || '')}${q.exchange ? ' · ' + esc(q.exchange) : ''}</div></div>
    <div style="text-align:right"><div class="bigpx num ${dir(chg)}">${money(q.price)}</div><div class="num ${dir(chg)}" style="font-size:14px;font-weight:600">${arrow(chg)}${q.change != null ? signed(q.change) + ' ' : ''}(${pct(chg)}) today</div></div>
    <button class="btn quiet icon" onclick="closeDrawer()" aria-label="Close">${icon('x')}</button>`;
  const kv = $('#dkv'); if (!kv) return;
  const rows = [['Previous close', money(q.prev_close)], ['Open', money(q.open)], ['Day range', q.day_low ? `${money(q.day_low)} – ${money(q.day_high)}` : '—'],
    ['52-week range', q.low52 ? `${money(q.low52, 0)} – ${money(q.high52, 0)}` : '—'], ['RSI (14)', q.rsi != null ? q.rsi.toFixed(1) : '—'], ['Volume', big(q.volume) + (q.avg_vol ? ` · avg ${big(q.avg_vol)}` : '')],
    ['50-day average', money(q.sma50)], ['200-day average', money(q.sma200)], ['5 days', `<span class="${dir(q.chg_5d)}">${pct(q.chg_5d)}</span>`]];
  kv.innerHTML = rows.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join('');
}
function closeDrawer() { openSym = null; chartData = null; $('#drawer')?.remove(); $('#scrim')?.remove(); }
window.closeDrawer = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && openSym) closeDrawer(); });
async function loadChart() {
  const sym = openSym, rng = chartRange;
  try { const d = await api(`/api/history/${encodeURIComponent(sym)}?range=${rng}`); if (sym === openSym && rng === chartRange) { chartData = d; drawChart(); } } catch {}
}
function drawChart(hover = null) {
  const cv = $('#chart'); if (!cv || !chartData || !chartData.c.length) return;
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const { c, t, sma50, sma200 } = chartData;
  const vals = c.concat(sma50.filter(v => v != null), sma200.filter(v => v != null));
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
  const L = 10, R = 56, T = 10, B = 24, X = i => L + (i / Math.max(1, c.length - 1)) * (W - L - R), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const up = c[c.length - 1] >= c[0], col = css(up ? '--up' : '--down');
  g.font = '11px Inter, system-ui'; g.fillStyle = css('--text-3'); g.strokeStyle = css('--grid'); g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillText(v.toFixed(v > 100 ? 0 : 2), W - R + 8, y + 4); }
  const fd = ts => new Date(ts * 1000).toLocaleDateString([], chartRange === '5d' ? { weekday: 'short' } : chartRange === '5y' ? { year: 'numeric' } : { month: 'short', day: 'numeric' });
  [0, 0.33, 0.66, 1].forEach(f => { const i = Math.round(f * (c.length - 1)); g.fillText(fd(t[i]), Math.min(X(i), W - R - 44), H - 6); });
  const grd = g.createLinearGradient(0, T, 0, H - B); grd.addColorStop(0, up ? css('--up-fill') : css('--down-fill')); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.beginPath(); g.moveTo(X(0), H - B); c.forEach((v, i) => g.lineTo(X(i), Y(v))); g.lineTo(X(c.length - 1), H - B); g.fillStyle = grd; g.fill();
  const line = (arr, color, w) => { g.beginPath(); g.strokeStyle = color; g.lineWidth = w; let st = false; arr.forEach((v, i) => { if (v == null) return; st ? g.lineTo(X(i), Y(v)) : (g.moveTo(X(i), Y(v)), (st = true)); }); g.stroke(); };
  line(sma200, css('--primary'), 1.25); line(sma50, css('--signal'), 1.25); line(c, col, 2);
  $$('.legend i')[0].style.background = col;
  const tip = $('#tip');
  if (hover != null) {
    const i = hover; g.strokeStyle = css('--text-3'); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(i), T); g.lineTo(X(i), H - B); g.stroke(); g.setLineDash([]);
    g.fillStyle = css('--text'); g.beginPath(); g.arc(X(i), Y(c[i]), 3.5, 0, 7); g.fill();
    tip.classList.remove('hidden');
    tip.innerHTML = `<b class="num">${money(c[i])}</b> <span class="t3">${new Date(t[i] * 1000).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>${sma50[i] ? `<br><span style="color:var(--signal)">50-day ${money(sma50[i])}</span>` : ''}${sma200[i] ? ` · <span style="color:var(--primary)">200-day ${money(sma200[i])}</span>` : ''}`;
    tip.style.left = Math.min(X(i) + 12, W - 230) + 'px'; tip.style.top = '14px';
  } else tip.classList.add('hidden');
  cv.onmousemove = e => { const r = cv.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - L) / (W - L - R)) * (c.length - 1)); drawChart(Math.max(0, Math.min(c.length - 1, i))); };
  cv.onmouseleave = () => drawChart();
}
addEventListener('resize', () => openSym && drawChart());
async function loadNews(sym) {
  try {
    const n = await api('/api/news/' + encodeURIComponent(sym)); if (sym !== openSym) return;
    $('#news').innerHTML = n.length ? n.map(x => `<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}<small>${esc(x.publisher)} · ${ago(x.ts)}</small></a>`).join('') : '<div class="help">No recent headlines.</div>';
  } catch { const el = $('#news'); if (el) el.innerHTML = '<div class="help">News is unavailable right now.</div>'; }
}

/* ================================================================ BOOT */
setInterval(() => { if (S && route === 'watchlist' && $('#upd')) $('#upd').textContent = `Prices updated ${ago(S.last_poll)}`; }, 15000);
(async () => {
  try { CFG = { ...CFG, ...(await (await fetch('/api/auth/config')).json()) }; } catch {}
  try { const r = await fetch('/api/auth/me'); if (r.ok) { ME = (await r.json()).user; startApp(); return; } } catch {}
  renderAuth(location.hash === '#/signup' || new URLSearchParams(location.search).has('invite') ? 'signup' : 'login');
})();
