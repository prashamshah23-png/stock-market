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
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  news: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  minus: '<path d="M5 12h14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  google: '<path d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" fill="#4285F4" stroke="none"/><path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" fill="#34A853" stroke="none"/><path d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z" fill="#FBBC05" stroke="none"/><path d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9z" fill="#EA4335" stroke="none"/>',
};
const icon = (n, extra = '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${IC[n] || ''}</svg>`;
const KIND_ICON = { ipo: 'rocket', ipo_new: 'rocket', dividend: 'briefcase', digest: 'list', target: 'target', position: 'briefcase', move: 'activity', spike: 'zap', drop: 'down', gap: 'updown', rsi: 'activity', '52w': 'mountain', cross: 'cross', volume: 'bars', opportunity: 'target', test: 'bell', rule: 'sliders', news: 'news', earnings: 'calendar' };

/* ---------------------------------------------------------------- helpers */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CURSYM = { USD: '$', INR: '₹', EUR: '€', GBP: '£', JPY: '¥' };
const curOf = c => c || (typeof S !== 'undefined' && S && S.currency) || 'USD';
const csym = c => CURSYM[curOf(c)] ?? curOf(c) + ' ';
const money = (v, d = 2, cur) => {
  if (v == null || isNaN(v)) return '—';
  const c = curOf(cur);
  return csym(c) + Number(v).toLocaleString(c === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};
const signed = (v, d = 2) => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const pct = v => v == null || isNaN(v) ? '—' : signed(v) + '%';
const arrow = v => v > 0 ? '▲ ' : v < 0 ? '▼ ' : '';
const dir = v => v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
const big = v => v == null ? '—' : v >= 1e12 ? (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'K' : String(Math.round(v));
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

function modal(html, onMount) {
  closeModal();
  const w = document.createElement('div'); w.className = 'modal-wrap'; w.id = 'modal';
  w.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  w.onclick = e => { if (e.target === w) closeModal(); };
  document.body.append(w);
  if (onMount) onMount(w);
  ($('input,button', w) || {}).focus?.();
}
function closeModal() { $('#modal')?.remove(); }
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch { const i = document.createElement('textarea'); i.value = text; document.body.append(i); i.select(); try { document.execCommand('copy'); } catch {} i.remove(); }
  if (btn) { const old = btn.innerHTML; btn.innerHTML = icon('check') + 'Copied'; setTimeout(() => btn.innerHTML = old, 1800); }
}
const PARAMS = new URLSearchParams(location.search);
let PENDING_LIST = PARAMS.get('list');
function cleanUrl() { history.replaceState(null, '', location.pathname + location.hash); }

/* ---------------------------------------------------------------- app state */
let ME = null, S = null, ALERTS = [], es = null, CFG = { invite_required: false, desktop_toasts: true, cloud: false };
let route = 'watchlist', alertFilter = 'all', sortKey = store.get('sp_sort', 'custom'), sortDir = 1;
let soundOn = store.get('sp_sound', '0') === '1';
let deviceNotif = store.get('sp_notify_device', '1') === '1';   // per device/browser, not per account
let lastPx = {}, openSym = null, chartRange = '1y', chartData = null, chartView = null, chartCur = null;
let chartOpts = (() => { try { return { type: 'line', sma50: false, sma200: false, vol: true, rsi: false, levels: false, ...JSON.parse(store.get('sp_chart2', '{}')) }; } catch { return { type: 'line', sma50: false, sma200: false, vol: true, rsi: false, levels: false }; } })();

/* ================================================================ AUTH */
const ART = `<svg class="art" viewBox="0 0 520 260" aria-hidden="true">
  <defs><linearGradient id="af" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--primary)" stop-opacity=".22"/><stop offset="1" stop-color="var(--primary)" stop-opacity="0"/></linearGradient></defs>
  ${[40, 100, 160, 220].map(y => `<line x1="0" x2="520" y1="${y}" y2="${y}" stroke="var(--grid)"/>`).join('')}
  <path d="M0 190 L40 175 L80 182 L120 150 L160 158 L200 120 L240 132 L280 96 L320 110 L360 70 L400 84 L440 52 L480 60 L520 34 L520 260 L0 260Z" fill="url(#af)"/>
  <path d="M0 190 L40 175 L80 182 L120 150 L160 158 L200 120 L240 132 L280 96 L320 110 L360 70 L400 84 L440 52 L480 60 L520 34" fill="none" stroke="var(--primary)" stroke-width="2.5"/>
  <line x1="0" x2="520" y1="140" y2="140" stroke="var(--signal)" stroke-dasharray="5 5" stroke-width="1.5"/>
  <circle cx="200" cy="120" r="6" fill="var(--signal)"/><rect x="214" y="98" width="148" height="34" rx="8" fill="var(--surface-3)" stroke="var(--line)"/>
  <text x="226" y="120" fill="var(--text)" font-size="13" font-family="IBM Plex Sans,system-ui" font-weight="600">Target $182 hit ▲</text>
</svg>`;

const authAside = () => `<aside class="auth-art">
      <div class="brand"><img src="/icon.svg" alt="">StockPulse</div>
      <div>
        <p class="kicker">Stock alerts for India and the US</p>
        <h2>Tell it what you're waiting for. It tells you when it happens.</h2>
        <p>StockPulse watches the prices you care about all day and sends one clear alert the moment something matters. It never buys or sells anything for you.</p>
        <ul class="examples">
          <li><b>"Tell me if Reliance drops 5%</b> from today's price."</li>
          <li><b>"Tell me when TCS is back to ₹3,900,</b> the price I sold at."</li>
          <li><b>"Warn me the day before Apple reports results."</b></li>
        </ul>
        <div class="snap" aria-label="Example of the StockPulse alert feed">
          <div class="snap-h"><span>Your alerts</span><span>Live example</span></div>
          <div class="snap-row"><i class="dotk down"></i><div><b>RELIANCE fell 5% from ₹1,382</b><span>Now ₹1,313 · down 2.1% today</span></div><time>09:42</time></div>
          <div class="snap-row"><i class="dotk"></i><div><b>TCS reports results tomorrow</b><span>Prices often move sharply around results</span></div><time>08:30</time></div>
          <div class="snap-row"><i class="dotk up"></i><div><b>AAPL hit your target of $355</b><span>Now $358.54 · a new 1-year high</span></div><time>Fri</time></div>
        </div>
      </div>
      <p class="t3" style="font-size:12px;margin:24px 0 0">Prices from Yahoo Finance; some exchanges are delayed about 15 minutes. Not financial advice.</p>
    </aside>`;

function simpleAuth(title, lead, fields, btnText, onSubmit) {
  closeStream(); ME = null; S = null;
  root.innerHTML = `<div class="auth">${authAside()}<main class="auth-form"><form class="card" id="authForm" novalidate>
    <h1>${title}</h1><p class="lead">${lead}</p><div class="formerr hidden" id="formErr" role="alert"></div>${fields}
    <button class="btn primary" style="width:100%;height:42px" id="authBtn">${btnText}</button>
    <p class="switchline"><button type="button" class="linkbtn" id="backLogin">Back to sign in</button></p></form></main></div>`;
  const f = $('#authForm');
  $('#backLogin').onclick = () => { cleanUrl(); renderAuth('login'); };
  $('input', f)?.focus();
  f.onsubmit = async e => {
    e.preventDefault(); const err = $('#formErr'); err.classList.add('hidden');
    const btn = $('#authBtn'); btn.disabled = true;
    try { await onSubmit(f); } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
    btn.disabled = false;
  };
}
function renderForgot(email = '') {
  simpleAuth('Reset your password', 'Enter the email you signed up with. We\'ll send you a link to choose a new password.',
    `<label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" value="${esc(email)}"></label>`, 'Send reset link',
    async f => {
      const em = f.email.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new Error('Enter a valid email address');
      const fr = await api('/api/auth/forgot', { body: { email: em } });
      if (fr.owner_log) { $('#authForm').innerHTML = `<h1>Ask the site owner</h1><p class="lead">Email isn't set up on this site yet, so the reset link went to the site owner's private server log. If that's you, open the Render logs for StockPulse and look for "password-reset". The link works once and expires in 1 hour.</p><button type="button" class="btn" id="backLogin2" style="width:100%">Back to sign in</button>`; $('#backLogin2').onclick = () => renderAuth('login', { email: em }); return; }
      $('#authForm').innerHTML = `<h1>Check your email</h1><p class="lead">If an account exists for <b>${esc(em)}</b>, a reset link is on its way. It works once and expires in 1 hour. Check your spam folder too.</p>
        <button type="button" class="btn" id="backLogin2" style="width:100%">Back to sign in</button>`;
      $('#backLogin2').onclick = () => renderAuth('login', { email: em });
    });
}
function renderReset(token) {
  simpleAuth('Choose a new password', 'Pick a password you don\'t use anywhere else. You\'ll be signed out of your other devices.',
    `<label class="field"><span>New password</span><input class="input" name="password" type="password" autocomplete="new-password" minlength="8"><small class="help">At least 8 characters.</small></label>`,
    'Save new password', async f => {
      if (f.password.value.length < 8) throw new Error('Use at least 8 characters');
      const r = await api('/api/auth/reset', { body: { token, password: f.password.value } });
      cleanUrl(); ME = r.user; startApp(); toast({ title: 'Password changed', body: 'You are signed in.', level: 'info' });
    });
}

function renderAuth(mode = 'login', prefill = {}) {
  closeStream(); ME = null; S = null; if (typeof dropGuideUI === 'function') dropGuideUI();
  const signup = mode === 'signup';
  root.innerHTML = `<div class="auth">
    ${authAside()}
    <main class="auth-form">
      <form class="card" id="authForm" novalidate>
        <h1>${signup ? 'Create your account' : 'Welcome back'}</h1>
        <p class="lead">${signup ? 'Your watchlist, alerts and settings are saved to your account.' : 'Sign in to see your watchlist and alerts.'}</p>
        ${PARAMS.get('error') === 'google' ? `<div class="formerr" role="alert">Google sign-in didn't work. Try again, or use your email and password.</div>` : ''}
        ${PENDING_LIST ? `<div class="banner" style="margin-bottom:14px">${icon('share')}<span style="flex:1">Someone shared a watchlist with you. ${signup ? 'Create a free account' : 'Sign in'} to add it to yours.</span></div>` : ''}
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
        ${signup ? '' : `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><label class="check"><input type="checkbox" name="remember" checked>Keep me signed in for 30 days</label><button type="button" class="linkbtn" id="forgotBtn" style="font-size:13px;margin-bottom:14px">Forgot password?</button></div>`}
        <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
        <button class="btn primary" style="width:100%;height:44px" id="authBtn">${signup ? 'Create account' : 'Sign in'}</button>
        <button type="button" class="btn" id="guestBtn" style="width:100%;height:44px;margin-top:10px">${icon('user')}Continue as guest</button>
        ${CFG.google ? `<div class="or"><span>or</span></div><a class="btn" style="width:100%;height:44px;justify-content:center" href="/auth/google">${icon('google')}Continue with Google</a>` : ''}
        <p class="switchline">${signup ? 'Already have an account?' : 'New to StockPulse?'} <button type="button" class="linkbtn" id="authSwitch">${signup ? 'Sign in' : 'Create an account'}</button></p>
        <p class="legal">${signup ? 'By creating an account you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a>. ' : ''}Your password is stored as a salted PBKDF2 hash${CFG.cloud ? '' : ' on this computer'}. StockPulse only watches prices and sends alerts. It never buys or sells anything, and its ratings are automated, not personal financial advice. <a href="/disclaimer">Disclaimer</a> · <a href="/about">About</a></p>
      </form>
    </main>
  </div>`;
  const f = $('#authForm');
  $('#authSwitch').onclick = () => renderAuth(signup ? 'login' : 'signup', { email: f.email.value, invite: f.invite ? f.invite.value : '' });
  if ($('#forgotBtn')) $('#forgotBtn').onclick = () => renderForgot(f.email.value.trim());
  $('#guestBtn').onclick = () => continueAsGuest($('#guestBtn'));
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
    const body = { email: f.email.value.trim(), password: f.password.value, website: f.website.value, ft: CFG.ft };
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
      if (r.need_code) return show2FA(r.ticket);
      ME = r.user; if (location.pathname === '/admin') renderAdminPage(); else startApp();
    } catch (err) {
      btn.disabled = false; btn.textContent = signup ? 'Create account' : 'Sign in';
      bad(err.field || '_form', err.message);
    }
  };
}

function dropGuideUI() { $('#chat')?.remove(); $('#chatFab')?.remove(); $('#tour')?.remove(); }
function signedOut() { if (ME) toast({ title: 'You were signed out', body: 'Sign in again to keep getting alerts here.', level: 'info' }); renderAuth('login'); }

/* ================================================================ APP SHELL */
const NAV_BASE = [['watchlist', 'Watchlist', 'list'], ['portfolio', 'Portfolio', 'briefcase'], ['markets', 'Markets', 'grid'], ['opportunities', 'Ideas', 'target'], ['alerts', 'Alerts', 'bell'], ['friends', 'Friends', 'users'], ['tools', 'Tools', 'search'], ['settings', 'Settings', 'sliders'], ['account', 'Account', 'user'], ['more', 'More', 'grid']];
let NAV = NAV_BASE;

function startApp() {
  NAV = NAV_BASE;
  if (/^\/(login|signup|join\/.*)$/.test(location.pathname)) history.replaceState(null, '', '/' + (location.hash || '#/watchlist'));
  const tabs = ['watchlist', 'portfolio', 'markets', 'alerts', 'more'].map(k => NAV.find(n => n[0] === k));   // phone tab bar; the rest sit under More
  root.innerHTML = `<div class="app">
    <aside class="side">
      <div class="brand"><img src="/icon.svg" alt="">StockPulse</div>
      <nav class="nav" id="nav">${NAV.filter(n => n[0] !== 'more').map(([k, l, i]) => `<a href="#/${k}" data-r="${k}">${icon(i)}${l}${k === 'alerts' ? '<span class="count hidden" data-unread></span>' : k === 'friends' ? '<span class="count hidden" data-funread></span>' : ''}</a>`).join('')}<a href="/paper" class="paperlink">${icon('gauge')}Practice trading${icon('ext')}</a></nav>
      <div class="side-foot">
        <div class="status"><span class="dot" id="mdot"></span><span id="mlabel">Connecting…</span></div>
        <div style="display:flex;gap:6px">
          <button class="btn quiet sm" id="themeBtn" style="flex:1"></button>
          <button class="btn quiet sm icon" id="soundBtn"></button>
          <button class="btn quiet sm icon" id="textBtn" title="Bigger text" aria-label="Bigger text"><b style="font-size:13px">A</b><b style="font-size:17px">A</b></button>
        </div>
        <button class="me" id="meBtn"><span class="avatar" id="avatar"></span><span style="min-width:0"><div class="n" id="meName"></div><div class="e" id="meEmail"></div></span></button>
      </div>
    </aside>
    <main class="main" id="view"></main>
    <nav class="tabbar" id="tabbar">${tabs.map(([k, l, i]) => `<a href="#/${k}" data-r="${k}">${icon(i)}${l}${k === 'alerts' ? '<span class="count hidden" data-unread></span>' : ''}</a>`).join('')}</nav>
  </div>`;
  $('#meBtn').onclick = () => go('account');
  $('#soundBtn').onclick = () => { soundOn = !soundOn; store.set('sp_sound', soundOn ? '1' : '0'); paintChrome(); if (soundOn) beep('info'); };
  $('#themeBtn').onclick = () => { const nx = (document.documentElement.dataset.theme || 'dark') === 'dark' ? 'light' : 'dark'; store.set('sp_theme', nx); document.documentElement.dataset.theme = nx; paintChrome(); if (openSym) drawChart(); };
  $('#textBtn').onclick = () => { const on = document.documentElement.dataset.size !== 'big'; store.set('sp_size', on ? 'big' : ''); applySize(); toast({ title: on ? 'Bigger text on' : 'Normal text size', level: 'info' }); };
  paintChrome();
  connect(); loadAlerts();
  onRoute();
  if (PENDING_LIST) showImport(PENDING_LIST);
  initSW();
  mountChat();
  if (store.get('sp_tour_done', '') !== '1') { const t = setInterval(() => { if (S && route === 'watchlist' && $('#wlPanel')) { clearInterval(t); if (!S.watchlist.length) startTour(); else store.set('sp_tour_done', '1'); } }, 400); setTimeout(() => clearInterval(t), 20000); }
  const want = PARAMS.get('open');
  if (want) { cleanUrl(); const t = setInterval(() => { if (S) { clearInterval(t); openDrawer(want.toUpperCase()); } }, 300); setTimeout(() => clearInterval(t), 15000); }
}

/* ---------- shared watchlists */
async function showImport(id) {
  PENDING_LIST = null; cleanUrl();
  let L;
  try { L = await api('/api/shared/' + encodeURIComponent(id)); } catch (e) { toast({ title: 'Could not open that shared list', body: e.message, level: 'high' }); return; }
  modal(`<h2>${esc(L.title)}</h2><p class="help" style="margin-top:0">${esc(L.owner)} shared ${L.symbols.length} stock${L.symbols.length === 1 ? '' : 's'} with you.</p>
    <div class="chips" style="margin:12px 0">${L.symbols.map(s => `<span class="chip mono">${esc(s)}</span>`).join('')}</div>
    <p class="help">Stocks you already watch are skipped. Their targets and notes aren't shared, only the list.</p>
    <div class="acts"><button class="btn quiet" id="mNo">Not now</button><button class="btn primary" id="mYes">${icon('plus')}Add to my watchlist</button></div>`, w => {
    $('#mNo', w).onclick = closeModal;
    $('#mYes', w).onclick = async () => {
      try { const r = await api(`/api/shared/${encodeURIComponent(id)}/import`, { body: {} }); S = r.state; closeModal(); go('watchlist'); renderView(true);
        toast({ title: r.added ? `Added ${r.added} stock${r.added === 1 ? '' : 's'}` : 'You already watch all of these', level: 'info' }); }
      catch (e) { toast({ title: 'Could not add', body: e.message, level: 'high' }); }
    };
  });
}
async function shareList() {
  try {
    const r = await api('/api/share', { body: {} });
    modal(`<h2>Share your ${esc(S.market_name)} watchlist</h2><p class="help" style="margin-top:0">Anyone with this link can see the ${r.count} stocks and copy them into their own StockPulse. Your targets, positions and notes stay private.</p>
      <div class="copyrow"><input class="input" id="shareUrl" readonly value="${esc(r.url)}"><button class="btn primary" id="copyBtn">${icon('copy')}Copy</button></div>
      <div class="acts"><button class="btn quiet" id="mDone">Done</button></div>`, w => {
      $('#copyBtn', w).onclick = () => copyText(r.url, $('#copyBtn', w));
      $('#mDone', w).onclick = closeModal;
      $('#shareUrl', w).onfocus = e => e.target.select();
    });
  } catch (e) { toast({ title: 'Could not share', body: e.message, level: 'high' }); }
}
const mktToggle = () => `<div class="seg mkt" role="group" aria-label="Market">${[['US', 'US'], ['IN', 'India'], ['CRYPTO', 'Crypto'], ['COMMOD', 'Commodities'], ['FX', 'Currencies']].map(([k, l]) => `<button data-mkt="${k}" class="${S.market_code === k ? 'on' : ''}" aria-pressed="${S.market_code === k}">${l}</button>`).join('')}</div>`;
function bindMkt() {
  $$('[data-mkt]').forEach(b => b.onclick = async () => {
    if (S.market_code === b.dataset.mkt) return;
    $$('[data-mkt]').forEach(x => x.classList.toggle('on', x === b));
    try { S = await api('/api/settings', { body: { market: b.dataset.mkt } }); lastPx = {}; renderView(true); }
    catch (e) { toast({ title: 'Could not switch market', body: e.message, level: 'high' }); renderView(true); }
  });
}
function paintChrome() {
  if (!ME) return;
  $('#avatar').textContent = (ME.name || ME.email).split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  $('#meName').textContent = ME.name; $('#meEmail').textContent = ME.email;
  const t = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  $('#themeBtn').innerHTML = icon(t === 'dark' ? 'moon' : 'sun') + (t === 'dark' ? 'Dark' : 'Light');
  $('#themeBtn').title = t === 'dark' ? 'Dark mode on. Click for light mode.' : 'Light mode on. Click for dark mode.';
  $('#soundBtn').innerHTML = icon(soundOn ? 'sound' : 'mute'); $('#soundBtn').title = soundOn ? 'Alert sound on' : 'Alert sound off';
  $('#soundBtn').setAttribute('aria-label', $('#soundBtn').title);
}
function go(r) { location.hash = '#/' + r; }
addEventListener('hashchange', () => ME && onRoute());
function onRoute() {
  const r = (location.hash.match(/^#\/(\w+)/) || [])[1];
  route = NAV.some(n => n[0] === r) ? r : 'watchlist';
  if (typeof applySubRoute === 'function') applySubRoute();
  $$('[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === route));
  if (route === 'alerts') loadAlerts();
  renderView(true);
}

function connect() {
  closeStream();
  es = new EventSource('/api/stream');
  es.addEventListener('state', e => { S = JSON.parse(e.data); renderView(); });
  es.addEventListener('alert', e => onAlert(JSON.parse(e.data)));
  es.addEventListener('digest', e => notifyHere(JSON.parse(e.data)));
  es.onerror = async () => {
    const d = $('#mdot'); if (d) { d.className = 'dot off'; $('#mlabel').textContent = 'Reconnecting…'; }
    try { const r = await fetch('/api/auth/me'); if (r.status === 401) { closeStream(); signedOut(); } } catch {}
  };
}
/* where an alert goes when clicked: stock alerts open the stock, the rest open their page */
function alertGo(sym, text) {
  if (!sym || ['TEST', 'DIGEST'].includes(sym)) return;
  const t = String(text || '');
  if (sym === 'PAPER') { if (/gift|invited you|league|as a friend/i.test(t)) go('friends'); else location.href = '/paper'; return; }
  const page = { SECURITY: 'account', SYSTEM: null, PORTFOLIO: 'portfolio', WEEKLY: 'tools', ECON: 'markets/econ' };
  if (sym in page) { if (sym === 'SYSTEM') location.href = '/admin'; else location.hash = '#/' + page[sym]; return; }
  openDrawer(sym);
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
  else if (route === 'markets') { if (force || !$('#marketsView')) { v.innerHTML = marketsShell(); bindMarkets(); } paintSectors(); }
  else if (route === 'portfolio') { if (force || !$('#pfView')) { v.innerHTML = portfolioShell(); bindPortfolio(); } }
  else if (route === 'tools') { if (force || !$('#toolsView')) { v.innerHTML = toolsShell(); bindTools(); } }
  else if (route === 'friends') { if (typeof friendsView === 'function' && (force || !$('#friendsView'))) friendsView(v); }
  else if (route === 'more') { if (force || !$('#moreView')) v.innerHTML = moreView(); }
  if (openSym) paintDrawerHead();
}

function paintStatus() {
  const m = S && S.market;
  const d = $('#mdot'); if (!d || !m) return;
  d.className = 'dot ' + (m.open ? 'live' : '');
  const when = m.next_change ? new Date(m.next_change * 1000).toLocaleString([], m.open ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  $('#mlabel').textContent = `${m.label}${when ? (m.open ? ' · closes ' : ' · opens ') + when : ''}`;
  if (window.paintDelayed) { paintDelayed(); paintAnnounce(); }
  $$('[data-unread]').forEach(c => { c.textContent = S.unread > 99 ? '99+' : S.unread; c.classList.toggle('hidden', !S.unread); });
  document.title = (S.unread ? `(${S.unread}) ` : '') + 'StockPulse';
}

/* ---------- watchlist */
const earnDate = e => { const d = new Date(e.date + 'T12:00:00'); return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + (e.estimate ? ' (est.)' : ''); };
function chipHelp(t) {
  if (/Oversold/.test(t)) return 'RSI under 30: the price fell a lot, quickly. Sometimes it bounces back, sometimes it keeps falling.';
  if (/Overbought/.test(t)) return 'RSI over 70: the price rose a lot, quickly. It may pause or pull back.';
  if (/in 15m/.test(t)) return 'A sudden move within about 15 minutes. Often caused by news.';
  if (/day$/.test(t)) return 'A big move today compared with yesterday\'s closing price.';
  if (/Gap/.test(t)) return 'It opened very differently from yesterday\'s close: something happened overnight.';
  if (/52-week high/.test(t)) return 'At its highest price of the past year.';
  if (/52-week low/.test(t)) return 'At its lowest price of the past year.';
  if (/Golden cross/.test(t)) return 'Its 50-day average price moved above its 200-day average: often read as the trend turning up.';
  if (/Death cross/.test(t)) return 'Its 50-day average moved below its 200-day average: often read as the trend turning down.';
  if (/Volume/.test(t)) return 'Far more shares are trading than usual today: people are paying attention.';
  return t;
}
function explainColumns() {
  modal(`<h2>What the watchlist shows</h2>
    <dl class="gloss">
      <dt>Today</dt><dd>A small chart of today's price. The dotted line is yesterday's closing price.</dd>
      <dt>Price</dt><dd>The latest price, and how much it's up (green ▲) or down (red ▼) since yesterday.</dd>
      <dt>1 month</dt><dd>How much the price changed over the last month.</dd>
      <dt>RSI</dt><dd>How fast the price moved over the last 14 days, from 0 to 100. Under 30 = fell fast. Over 70 = rose fast. In between = normal.</dd>
      <dt>Signals</dt><dd>Things StockPulse noticed today, like a big move or a 1-year high. Hover or tap-and-hold one for an explanation.</dd>
      <dt>Long-term up / down</dt><dd>Whether the price is above or below its average of the last 200 trading days (about 10 months).</dd>
    </dl>
    <p class="help">Tap any stock to see its chart, set price alerts and read the news. None of this is advice to buy or sell.</p>
    <div class="acts"><button class="btn primary" id="glOk">Got it</button></div>`, w => { $('#glOk', w).onclick = closeModal; });
}
function greet() { const h = new Date().getHours(); return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function watchlistShell() {
  const notif = false;
  return `<div class="home"><header class="home-head">
      <div class="home-title"><h1>${greet()}, ${esc(ME.name.split(' ')[0])}</h1><div class="sub" id="upd"></div></div>
      <div class="home-actions">${mktToggle()}
        <button class="btn icon" id="refreshBtn" title="Refresh prices" aria-label="Refresh prices">${icon('refresh')}</button>
        <button class="btn icon" id="shareBtn" title="Share this watchlist" aria-label="Share this watchlist">${icon('share')}</button></div>
    </header>
    ${guestBanner()}
    ${notif ? `<div class="banner" id="notifBanner">${icon('bell')}<span style="flex:1">Turn on browser notifications to get pop-ups while this tab is in the background.</span><button class="btn primary sm" id="notifOn">Turn on</button><button class="btn quiet sm icon" id="notifX" aria-label="Dismiss">${icon('x')}</button></div>` : ''}
    <div id="annSlot"></div><div id="startSlot"></div>
    <div id="brief"></div>
    <div id="wotd"></div>
    <div class="indexes" id="idx"></div>
    <div class="home-grid">
      <div class="home-main">
      <section class="panel" id="wlPanel">
        <div class="panel-h"><h2>Watchlist</h2><span class="t3" id="wlCount" style="font-size:13px"></span><button class="linkbtn small" id="explainBtn">What do these mean?</button><div class="spacer"></div>
          <div class="search">${icon('search')}<input class="input" id="addInput" placeholder="${S.market_code === 'COMMOD' ? 'Add a commodity, e.g. gold' : S.market_code === 'CRYPTO' ? 'Add a coin, e.g. Bitcoin' : S.market_code === 'IN' ? 'Add a stock, ETF or mutual fund' : 'Add a stock or ETF'}" autocomplete="off" aria-label="Add to watchlist"><div class="sugg hidden" id="sugg"></div></div>
        </div>
        <div id="folders" class="folders"></div>
        <div class="thead">
          <span class="label" data-sort="sym" title="Company and ticker symbol">Stock</span><span class="label" data-sort="chg" title="Price line for today">Today</span><span class="label" style="text-align:right" data-sort="price" title="Latest price and change since yesterday">Price</span>
          <span class="label" style="text-align:right" data-sort="chg1m" title="Change over the last month">1 month</span><span class="label" style="text-align:right" data-sort="rsi" title="How fast it moved lately: under 30 fell fast, over 70 rose fast">RSI</span><span class="label" title="Things StockPulse noticed today">Signals</span>
        </div>
        <div id="wl"></div>
      </section>
      <div class="home-below">
        <section class="panel"><div class="panel-h"><h2>Ideas to look at</h2><div class="spacer"></div><a href="#/opportunities" style="font-size:13px">View all</a></div><div id="railOpps"></div></section>
        ${typeof shortcutsCard === 'function' ? shortcutsCard() : ''}
      </div>
      </div>
      <aside class="home-rail">
        <section class="panel"><div class="panel-h"><h2>Today at a glance</h2></div><div class="glance" id="stats"></div></section>
        <section class="panel"><div class="panel-h"><h2>Latest alerts</h2><div class="spacer"></div><a href="#/alerts" style="font-size:13px">View all</a></div><div id="railAlerts"></div></section>
      </aside>
    </div></div>`;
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
  $('#idx').innerHTML = (S.indexes.length ? S.indexes : [1, 2, 3, 4].map(() => ({ symbol: '', name: 'Loading…' }))).map(i => `
    <div class="idx" data-open="${esc(i.symbol)}" tabindex="0" role="button" aria-label="${esc(i.name || i.symbol)} details"><div class="l"><div class="s">${esc(i.symbol.startsWith('^') || /=F$/.test(i.symbol) || !i.symbol ? (COMMOD_NAMES[i.symbol] || i.name) : i.symbol)}</div><div class="p num">${money(i.price)}</div></div>
    ${spark(i.spark, i.prev_close, 72, 28)}<span class="delta ${dir(i.change_pct)}" style="min-width:72px">${arrow(i.change_pct)}${pct(i.change_pct)}</span></div>`).join('');
  // stats
  const q = S.quotes.filter(x => x.price != null), pos = q.filter(x => x.position);
  const adv = q.filter(x => x.change_pct > 0).length;
  const mover = [...q].sort((a, b) => Math.abs(b.change_pct) - Math.abs(a.change_pct))[0];
  let st = '';
  if (pos.length) {
    const val = pos.reduce((a, x) => a + x.position.value, 0), pnl = pos.reduce((a, x) => a + x.position.pnl, 0), dp = pos.reduce((a, x) => a + x.position.day_pnl, 0);
    const sm = s => s.replace(/^([+−]?)/, (_, g) => g + csym());
    st += `<div class="stat"><div class="label">Portfolio value</div><div class="v num">${money(val, 0)}</div><div class="d num ${dir(pnl)}">${arrow(pnl)}${sm(signed(pnl, 0))} all time</div></div>
           <div class="stat"><div class="label">Today's P&amp;L</div><div class="v num ${dir(dp)}">${sm(signed(dp, 0))}</div><div class="d t3">${pos.length} position${pos.length > 1 ? 's' : ''}</div></div>`;
  } else {
    st += `<div class="stat"><div class="label">Watching</div><div class="v num">${S.quotes.length}</div><div class="d t3">stocks on your list</div></div>
           <div class="stat"><div class="label">Up / down today</div><div class="v num"><span class="up">${adv}</span> <span class="t3">/</span> <span class="down">${q.length - adv}</span></div><div class="d t3">on your watchlist</div></div>`;
  }
  st += `<div class="stat"><div class="label">Biggest mover</div><div class="v"><span class="mono">${mover ? esc(COMMOD_NAMES[mover.symbol] || mover.symbol) : '—'}</span></div><div class="d num ${mover ? dir(mover.change_pct) : ''}">${mover ? arrow(mover.change_pct) + pct(mover.change_pct) + ' today' : '—'}</div></div>
         <div class="stat"><div class="label">Unread alerts</div><div class="v num ${S.unread ? '' : 't3'}" style="${S.unread ? 'color:var(--signal)' : ''}">${S.unread}</div><div class="d t3"><a href="#/alerts">read them</a></div></div>`;
  $('#stats').innerHTML = st;
  // rows
  $('#wlCount').textContent = `${S.quotes.length} stocks`;
  $$('.thead [data-sort]').forEach(h => { h.classList.toggle('on', h.dataset.sort === sortKey); h.textContent = h.textContent.replace(/ [↑↓]$/, '') + (h.dataset.sort === sortKey ? (sortDir > 0 ? ' ↑' : ' ↓') : ''); });
  const wl = Object.fromEntries(S.watchlist.map(w => [w.symbol, w]));
  $('#wl').innerHTML = S.quotes.length ? sorted().filter(qq => typeof inFolder !== 'function' || inFolder(qq)).map(qq => {
    const w = wl[qq.symbol] || {};
    const delBtn = `<button class="wl-del" data-del-sym="${esc(qq.symbol)}" aria-label="Remove ${esc(qq.symbol)} from watchlist" title="Remove from watchlist">${icon('x')}</button>`;
    if (qq.loading) return `<div class="row" aria-busy="true"><div><div class="sym">${esc(qq.symbol)}</div><div class="nm"><i class="skel in" style="width:110px"></i><span class="sr-only">Loading</span></div></div><div class="skel-px"><i class="skel in" style="width:64px"></i><i class="skel in" style="width:44px"></i></div>${delBtn}</div>`;
    const prev = lastPx[qq.symbol]; const tick = prev != null && qq.price != null && prev !== qq.price ? (qq.price > prev ? 'tick-up' : 'tick-down') : '';
    const tg = [w.above ? `above ${money(w.above)}` : '', w.below ? `below ${money(w.below)}` : ''].filter(Boolean).join(' · ');
    const chips = (qq.signals || []).map(s => `<span class="chip ${s.c === 'neutral' ? '' : s.c}" title="${esc(chipHelp(s.t))}">${esc(s.t)}</span>`).join('');
    const trend = qq.trend ? `<span class="chip" title="${qq.trend === 'up' ? 'Above its average price of the last 200 trading days: the long-term trend is up.' : 'Below its average price of the last 200 trading days: the long-term trend is down.'}">${qq.trend === 'up' ? 'Long-term up' : 'Long-term down'}</span>` : '';
    return `<div class="row" data-open="${esc(qq.symbol)}" tabindex="0" role="button" aria-label="${esc(qq.symbol)} details">
      <div style="min-width:0"><div class="sym">${esc(COMMOD_NAMES[qq.symbol] || qq.symbol)}</div><div class="nm">${esc(qq.name)}</div>${typeof goldInr === 'function' ? goldInr(qq.symbol, qq.price) : ''}
        ${tg ? `<div class="tg">${icon('target')}${tg}</div>` : ''}${(w.rules || []).length ? `<div class="tg">${icon('sliders')}${w.rules.length} rule${w.rules.length > 1 ? 's' : ''}</div>` : ''}
        ${qq.earnings ? `<div class="tg" style="color:var(--signal)">${icon('calendar')}Earnings ${earnDate(qq.earnings)}</div>` : ''}${qq.position ? `<div class="nm num ${dir(qq.position.pnl)}">${qq.position.shares} sh · ${arrow(qq.position.pnl)}${pct(qq.position.pnl_pct)}</div>` : ''}
        ${qq.error ? `<div class="err">${esc(qq.error)}</div>` : ''}</div>
      <div>${spark(qq.spark, qq.prev_close)}</div>
      <div class="r"><div class="px num ${tick}">${money(qq.price)}</div><span class="delta ${dir(qq.change_pct)}">${arrow(qq.change_pct)}${pct(qq.change_pct)}</span></div>
      <div class="r num ${dir(qq.chg_1m)}">${pct(qq.chg_1m)}</div>
      <div class="r num ${qq.rsi <= S.settings.rsi_low ? 'up' : qq.rsi >= S.settings.rsi_high ? 'down' : 't2'}">${qq.rsi != null ? qq.rsi.toFixed(0) : '—'}</div>
      <div class="chips">${chips}${trend}</div>${delBtn}</div>`;
  }).join('') : `<div class="empty">${icon('list', 'style="width:28px;height:28px;color:var(--text-3)"')}<h3>Add your first stock</h3>Search above, or tap a popular one to start getting alerts.${quickAdd()}<div style="margin-top:14px"><button class="btn sm" data-tour>${icon('activity')}Take the tour</button></div></div>`;
  S.quotes.forEach(x => { if (x.price != null) lastPx[x.symbol] = x.price; });
  // rail
  $('#railAlerts').innerHTML = ALERTS.length ? ALERTS.slice(0, 6).map(alertItem).join('') : '<div class="empty" style="padding:24px">No alerts yet. They show up here the moment something happens.</div>';
  $('#railOpps').innerHTML = S.opportunities.length ? S.opportunities.slice(0, 4).map(o => `
    <div class="alert opportunity" data-open="${esc(o.symbol)}" style="border-left-color:transparent"><span class="score">${o.score}</span>
    <div style="min-width:0"><div class="tt"><span class="mono">${esc(o.symbol)}</span> <span class="num ${dir(o.day_chg)}" style="font-weight:500;font-size:13px">${arrow(o.day_chg)}${pct(o.day_chg)}</span></div><div class="bb">${esc(o.setups[0])}</div></div></div>`).join('')
    : `<div class="empty" style="padding:24px">${S.last_scan ? 'No setups right now.' : 'The scanner is running its first check…'}</div>`;
  bindWatchlist();
  if (typeof paintFolders === 'function') { paintFolders(); paintBriefing(); loadBriefData(); }
}
let wlBound = false;
function bindWatchlist() {
  $$('[data-open]').forEach(el => { el.onclick = () => openDrawer(el.dataset.open); el.onkeydown = e => { if (e.key === 'Enter') openDrawer(el.dataset.open); }; });
  $$('#railAlerts .alert').forEach(el => el.onclick = () => alertGo(el.dataset.sym, el.textContent));
  $$('.thead [data-sort]').forEach(h => h.onclick = () => { if (sortKey === h.dataset.sort) sortDir *= -1; else { sortKey = h.dataset.sort; sortDir = h.dataset.sort === 'sym' ? 1 : -1; } store.set('sp_sort', sortKey); paintWatchlist(); });
  const rb = $('#refreshBtn'); if (rb) rb.onclick = () => { api('/api/refresh', { body: {} }); toast({ title: 'Refreshing prices…', level: 'info' }); };
  const sb = $('#shareBtn'); if (sb) sb.onclick = shareList;
  const xb = $('#explainBtn'); if (xb) xb.onclick = explainColumns;
  $$('#wl [data-del-sym]').forEach(b => b.onclick = e => { e.stopPropagation(); removeFromWatchlist(b.dataset.delSym); });
  bindQuickAdd($('#wl')); bindGuest();
  $$('[data-tour]').forEach(b => b.onclick = startTour);
  bindMkt();
  const nb = $('#notifOn'); if (nb) nb.onclick = askNotif;
  const nx = $('#notifX'); if (nx) nx.onclick = () => $('#notifBanner').remove();
  const inp = $('#addInput');
  if (inp && !inp.dataset.bound) { inp.dataset.bound = '1'; bindSearch(inp); }
}

async function removeFromWatchlist(sym) {
  try { S = await api('/api/watchlist/' + encodeURIComponent(sym), { method: 'DELETE' }); delete lastPx[sym]; renderView(); }
  catch (e) { return toast({ title: 'Could not remove', body: e.message, level: 'high' }); }
  const el = document.createElement('div'); el.className = 'toast info';
  el.innerHTML = `<b>${esc(COMMOD_NAMES[sym] || sym)} removed from your watchlist</b><button class="btn sm" style="margin-top:8px">Undo</button>`;
  $('button', el).onclick = async () => { el.remove(); try { S = await api('/api/watchlist', { body: { symbol: sym } }); renderView(); } catch {} };
  $('#toasts').prepend(el); setTimeout(() => el.remove(), 8000);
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

/* ---------- markets: sector heatmap + IPO calendar */
let mktTab = store.get('sp_mtab', 'sectors'), heatPeriod = 'change_pct', SECT = null, IPOS = null, ipoFilter = null, sectTimer = 0;
const fday = d => d ? new Date(d + 'T12:00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '—';
const daysTo = d => d ? Math.round((new Date(d + 'T12:00:00') - new Date(new Date().toDateString() + ' 12:00')) / 864e5) : null;
function marketsShell() {
  return `<div id="marketsView"><div class="top"><div><h1>Markets</h1><div class="sub">How each part of the market is doing, and IPOs coming up.</div></div><div class="spacer"></div>${mktToggle()}</div>
    <div class="tabs" id="mTabs" role="tablist"><button data-t="sectors" role="tab">${icon('grid')}Sectors</button><button data-t="ipos" role="tab">${icon('rocket')}Upcoming IPOs</button><button data-t="econ" role="tab">${icon('calendar')}Calendar</button><button data-t="deals" role="tab">${icon('briefcase')}Big investors</button><button data-t="popular" role="tab">${icon('user')}Most watched</button><button data-t="news" role="tab">${icon('news')}News</button><button data-t="earnings" role="tab">${icon('calendar')}Earnings</button></div>
    <div id="mBody"></div></div>`;
}
function bindMarkets() {
  bindMkt();
  $$('#mTabs button').forEach(b => b.onclick = () => { mktTab = b.dataset.t; store.set('sp_mtab', mktTab); paintMarkets(true); });
  SECT = null; ipoFilter = null;
  paintMarkets(true);
}
function paintSectors() { if (route === 'markets' && mktTab === 'sectors' && Date.now() - sectTimer > 60000) loadSectors(); }
function paintMarkets(fetchNow) {
  $$('#mTabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === mktTab); b.setAttribute('aria-selected', b.dataset.t === mktTab); });
  if (['econ', 'deals', 'popular', 'news', 'earnings'].includes(mktTab)) { if (fetchNow) paintMarketsExtra(mktTab); return; }
  if (mktTab === 'sectors') { drawSectors(); if (fetchNow) loadSectors(); } else { drawIpos(); if (fetchNow || !IPOS) loadIpos(); }
}
async function loadSectors() {
  sectTimer = Date.now();
  try { SECT = await api('/api/sectors?market=' + S.market_code); } catch { SECT = { sectors: [] }; }
  drawSectors();
}
function heatStyle(v) {
  if (v == null) return '';
  const scale = heatPeriod === 'change_pct' ? 3 : heatPeriod === 'chg_5d' ? 6 : 12;
  return `--a:${Math.round(10 + Math.min(1, Math.abs(v) / scale) * 55)}%;--c:${v >= 0 ? 'var(--up)' : 'var(--down)'}`;
}
function drawSectors() {
  const b = $('#mBody'); if (!b || mktTab !== 'sectors') return;
  const list = (SECT && SECT.sectors) || [], k = heatPeriod;
  const src = S.market_code === 'US' ? 'US sectors are tracked through their sector funds (XLK for technology, XLF for financials…).'
    : S.market_code === 'IN' ? 'India sectors use the NSE sector indices (NIFTY IT, BANK NIFTY…).' : S.market_code === 'COMMOD' ? 'Metals and energy, priced in US dollars (futures).' : 'The 12 largest coins.';
  b.innerHTML = `<div class="ctools"><div class="seg" id="hp">${[['change_pct', 'Today'], ['chg_5d', '5 days'], ['chg_1m', '1 month']].map(([kk, l]) => `<button data-k="${kk}" class="${kk === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="spacer"></div><span class="t3 small">${SECT && SECT.updated ? 'Updated ' + ago(SECT.updated) : 'Loading…'}</span></div>
    <div class="heat">${list.length ? [...list].sort((a, c) => (c[k] ?? -999) - (a[k] ?? -999)).map(x => `<button class="cell" data-open="${esc(x.symbol)}" style="${heatStyle(x[k])}">
        <span class="nm">${esc(x.name)}</span><span class="v num">${arrow(x[k])}${pct(x[k])}</span><span class="sy mono">${esc(x.symbol.replace(/^\^/, ''))}</span></button>`).join('')
      : `<div class="empty" style="grid-column:1/-1">${SECT ? 'Sector data is loading on the server. It appears within a minute.' : 'Loading…'}</div>`}</div>
    <p class="note">${src} Green means up and red means down; the stronger the colour, the bigger the move. Tap a tile for its chart.</p>`;
  $$('#hp button').forEach(x => x.onclick = () => { heatPeriod = x.dataset.k; drawSectors(); });
  $$('#mBody [data-open]').forEach(x => x.onclick = () => openDrawer(x.dataset.open));
}
async function loadIpos() {
  try { IPOS = await api('/api/ipos'); } catch { IPOS = { ipos: [], reminders: [] }; }
  drawIpos();
}
function drawIpos() {
  const b = $('#mBody'); if (!b || mktTab !== 'ipos') return;
  if (!ipoFilter) ipoFilter = S.market_code === 'IN' ? 'IN' : 'US';
  const rem = new Set((IPOS && IPOS.reminders) || []);
  const all = (IPOS && IPOS.ipos) || [];
  const today = new Date().toISOString().slice(0, 10);
  const inGroup = (i, f) => f === 'US' ? i.market === 'US' : f === 'IN' ? i.market === 'IN' && i.segment !== 'SME' : i.market === 'IN' && i.segment === 'SME';
  const list = all.filter(i => inGroup(i, ipoFilter)).filter(i => (i.close_date || i.list_date || today) >= today);
  const count = f => all.filter(i => inGroup(i, f)).length;
  const status = i => {
    if (i.market === 'IN') {
      const o = daysTo(i.open_date), c = daysTo(i.close_date);
      if (o != null && o <= 0 && c != null && c >= 0) return ['live', c === 0 ? 'Last day today' : `Open · closes in ${c} day${c > 1 ? 's' : ''}`];
      if (o != null && o > 0) return ['soon', o === 1 ? 'Opens tomorrow' : `Opens in ${o} days`];
      return ['', i.status || ''];
    }
    const d = daysTo(i.list_date);
    return d === 0 ? ['live', 'Expected today'] : d === 1 ? ['soon', 'Expected tomorrow'] : d > 1 ? ['soon', `In ${d} days`] : ['', i.status || 'Expected'];
  };
  b.innerHTML = `<div class="ctools"><div class="seg" id="ipoF">${[['US', 'US'], ['IN', 'India'], ['SME', 'India SME']].map(([k, l]) => `<button data-f="${k}" class="${k === ipoFilter ? 'on' : ''}">${l} <span class="t3">${count(k)}</span></button>`).join('')}</div>
      <div class="spacer"></div><span class="t3 small">${IPOS && IPOS.updated ? 'Updated ' + ago(IPOS.updated) : IPOS ? 'Loading on the server…' : 'Loading…'}</span></div>
    <div class="ipos">${list.length ? list.map(i => { const [cls, st] = status(i); const on = rem.has(i.id); return `<article class="ipo">
        <div class="ipo-main"><div class="ipo-name">${esc(i.name)}</div><div class="t3 small"><span class="mono">${esc(i.symbol)}</span> · ${esc(i.exchange)}</div></div>
        <div class="ipo-dates">${i.market === 'IN' ? `<div><b>Opens</b>${fday(i.open_date)}</div><div><b>Closes</b>${fday(i.close_date)}</div>${i.price ? `<div><b>Price band</b>${esc(i.price)}</div>` : ''}${i.subscribed ? `<div><b>Subscribed</b>${esc(i.subscribed)}×</div>` : ''}`
          : `<div><b>Expected</b>${fday(i.list_date)}</div><div><b>Status</b>${esc(i.status || 'Expected')}</div>`}</div>
        <div class="ipo-act">${st ? `<span class="pill ${cls}">${esc(st)}</span>` : ''}<button class="btn sm ${on ? '' : 'primary'}" data-rem="${esc(i.id)}" aria-pressed="${on}">${on ? icon('check') + 'Reminder set' : icon('bell') + 'Remind me'}</button></div>
      </article>`; }).join('') : `<div class="empty">${IPOS ? 'No upcoming IPOs here right now. New ones appear automatically.' : 'Loading…'}</div>`}</div>
    <p class="note">${ipoFilter === 'US' ? 'US IPO dates come from Yahoo Finance and are estimates; companies often move them. Reminders arrive the day before and the morning of the expected first trading day.'
      : 'Indian IPO dates and price bands come from NSE. Reminders arrive the day it opens and on the last day to apply. Apply through your broker or bank app (UPI); StockPulse never applies for you.'}</p>`;
  $$('#ipoF button').forEach(x => x.onclick = () => { ipoFilter = x.dataset.f; drawIpos(); });
  $$('[data-rem]').forEach(x => x.onclick = async () => {
    const on = !rem.has(x.dataset.rem); x.disabled = true;
    try {
      const r = await api('/api/ipos/remind', { body: { id: x.dataset.rem, on } }); IPOS.reminders = r.reminders; drawIpos();
      toast({ title: on ? 'Reminder set' : 'Reminder removed', body: on ? 'You\'ll get an alert when it opens and before it closes.' : '', level: 'info' });
    } catch (e) { x.disabled = false; toast({ title: 'Could not save reminder', body: e.message, level: 'high' }); }
  });
}

/* ---------- opportunities */
function opportunitiesView() {
  const inWl = new Set(S.watchlist.map(w => w.symbol));
  return `<div class="top"><div><h1>Buy ideas</h1><div class="sub">Buy signals from price patterns. ${S.last_scan ? `Checked ~${S.universe_size} big ${esc(S.market_name)} stocks ${ago(S.last_scan)}; ${S.opportunities.length} found.` : 'First check is running (about a minute)…'} Automated, not personal advice.</div></div>
    <div class="spacer"></div>${mktToggle()}<button class="btn" id="scanBtn">${icon('refresh')}Scan now</button></div>
    <section class="panel"><div class="scroll-x"><table>
      <thead><tr><th class="label">Rating</th><th class="label">Stock</th><th class="label r">Price</th><th class="label r">Today</th><th class="label r">1 month</th><th class="label r">RSI</th><th class="label">Why it showed up</th><th></th></tr></thead>
      <tbody>${S.opportunities.length ? S.opportunities.map(o => `<tr>
        <td>${rateBadge(o.rating || (o.trend === 'up' && o.score >= 5 ? 'Strong buy' : o.trend === 'up' && o.score >= 2 ? 'Buy' : 'Watch'))}<div class="t3 small" style="margin-top:4px">score ${o.score}</div></td>
        <td><div class="mono" style="font-weight:600">${esc(o.symbol)}</div><div class="t3" style="font-size:12px">${esc(o.name)}</div></td>
        <td class="r num">${money(o.price)}</td><td class="r num ${dir(o.day_chg)}">${arrow(o.day_chg)}${pct(o.day_chg)}</td>
        <td class="r num ${dir(o.chg_1m)}">${pct(o.chg_1m)}</td><td class="r num">${o.rsi != null ? o.rsi.toFixed(0) : '—'}</td>
        <td><div class="why">${o.setups.map(s => `<span>${esc(s)}</span>`).join('')}</div><span class="chip" style="margin-top:6px">${o.trend === 'up' ? 'Above' : 'Below'} 200-day</span></td>
        <td class="r">${inWl.has(o.symbol) ? `<button class="btn sm quiet" data-open="${esc(o.symbol)}">View</button>` : `<button class="btn sm" data-add="${esc(o.symbol)}">${icon('plus')}Watch</button>`}</td></tr>`).join('')
      : `<tr><td colspan="8"><div class="empty">${S.last_scan ? 'No setups right now. The scanner checks again every 15 minutes while the market is open.' : 'Scanning…'}</div></td></tr>`}</tbody></table></div></section>
    <p class="note"><b>How these signals work:</b> the score adds up price patterns such as oversold dips in an uptrend, golden crosses, breakouts and pullbacks to the 50-day average. In a long-term uptrend, 5 or more is a strong buy signal and 2 or more a buy signal; anything below its 200-day average is marked Watch, because buying a falling stock is riskier. Automated signals, the same for everyone, not personal advice. <a href="/disclaimer">Disclaimer</a></p>`;
}
function bindOpps() {
  $('#scanBtn').onclick = () => { api('/api/scan', { body: {} }); toast({ title: 'Scanning…', body: 'Results appear in about a minute.', level: 'info' }); };
  bindMkt();
  $$('[data-open]').forEach(b => b.onclick = () => openDrawer(b.dataset.open));
  $$('[data-add]').forEach(b => b.onclick = async () => { b.disabled = true; try { S = await api('/api/watchlist', { body: { symbol: b.dataset.add } }); toast({ title: `${b.dataset.add} added to your watchlist`, level: 'info' }); renderView(true); } catch (e) { b.disabled = false; toast({ title: 'Could not add', body: e.message, level: 'high' }); } });
}

/* ---------- alerts */
const FILTERS = [['all', 'All'], ['digest', 'Summaries'], ['high', 'Urgent'], ['opportunity', 'Opportunities'], ['target', 'My targets'], ['rule', 'My rules'], ['move', 'Price moves'], ['spike', 'Sudden moves'], ['earnings', 'Earnings'], ['news', 'News']];
function alertItem(a) {
  return `<div class="alert ${a.level} ${a.read ? '' : 'unread'}${a.link ? ' has-link' : ''}" data-sym="${esc(a.symbol)}"${a.link ? ` data-link="${esc(a.link)}" data-kind="${esc(a.kind)}"` : ''}>
    <span class="ic">${icon(KIND_ICON[a.kind] || 'bell')}</span>
    <div style="min-width:0"><div class="tt">${esc(a.title)}</div><div class="bb">${esc(a.body)}</div>${a.link ? `<div class="readmore">${icon('news')}Read the story</div>` : ''}</div>
    <div class="ww"><span title="${new Date(a.ts * 1000).toLocaleString()}">${ago(a.ts)}</span>${a.read ? '' : '<span class="udot" aria-label="Unread"></span>'}${a.kind === 'test' || a.symbol === 'DIGEST' ? '' : `<button class="btn quiet sm icon snz" data-snz="${esc(a.id)}" title="Remind me later" aria-label="Remind me later">${icon('clock')}</button>`}</div></div>`;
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
  $('#alertSub').textContent = `Everything StockPulse noticed about your stocks · ${ALERTS.length} saved · ${S.unread} unread`;
  $('#alertList').innerHTML = list.length ? list.map(alertItem).join('') : `<div class="empty">${icon('bell', 'style="width:28px;height:28px;color:var(--text-3)"')}<h3>No alerts here yet</h3>They show up here, and as notifications, the moment something happens.</div>`;
  $$('#alertList .alert').forEach(el => el.onclick = e => { if (!e.target.closest('button,a')) alertGo(el.dataset.sym, el.textContent); });
}
async function loadAlerts() { try { ALERTS = await api('/api/alerts'); } catch {} if (route === 'alerts') paintAlerts(); else if (route === 'watchlist' && $('#railAlerts')) paintWatchlist(); }
function onAlert(a) {
  ALERTS.unshift(a);
  if (route === 'alerts') paintAlerts();
  else if (route === 'watchlist' && $('#railAlerts')) $('#railAlerts').innerHTML = ALERTS.slice(0, 6).map(alertItem).join('');
  if (!a.quiet) notifyHere(a);       // quiet = bundled into a digest that arrives separately
}
const URGENT_K = ['target', 'rule', 'position', 'ipo', 'test'];
function notifyHere(a) {
  const nl = (S && S.settings && S.settings.notify_level) || 'off';
  if (a.kind !== 'test' && (nl === 'off' || (nl === 'important' && a.level !== 'high' && !URGENT_K.includes(a.kind)))) return;
  toast(a);
  if (soundOn) beep(a.level);
  // with background push on, the service worker already shows the system notification
  if (!PUSH_SUB && deviceNotif && 'Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try { const n = new Notification(a.title, { body: a.body, icon: '/icon-192.png', tag: a.id }); n.onclick = () => { focus(); alertGo(a.symbol, a.title); }; } catch {}
  }
}

/* ---------- phone / desktop push + install */
let SWREG = null, PUSH_SUB = null, installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (route === 'settings') renderView(true); });
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = () => !!(CFG.push && CFG.vapid && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
const urlB64 = str => { const b = atob((str + '='.repeat((4 - str.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function initSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    SWREG = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    PUSH_SUB = SWREG.pushManager ? await SWREG.pushManager.getSubscription() : null;
    if (PUSH_SUB && deviceNotif) await api('/api/push/subscribe', { body: PUSH_SUB.toJSON() });   // link this device to whoever is signed in
    else if (!PUSH_SUB && deviceNotif && pushSupported() && Notification.permission === 'granted') await enablePush(true);
  } catch {}
  if (route === 'settings') renderView(true);
}
async function enablePush(quiet) {
  if (!('Notification' in window)) return false;
  if (Notification.permission !== 'granted') {
    const r = await Notification.requestPermission();
    if (r !== 'granted') { renderView(true); return false; }
  }
  deviceNotif = true; store.set('sp_notify_device', '1');
  if (pushSupported()) {
    try {
      SWREG = SWREG || await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      PUSH_SUB = (await SWREG.pushManager.getSubscription()) || (await SWREG.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(CFG.vapid) }));
      await api('/api/push/subscribe', { body: PUSH_SUB.toJSON() });
      if (!quiet) toast({ title: 'Notifications are on for this device', body: 'Alerts reach you even when StockPulse is closed.', level: 'info' });
    } catch (e) { if (!quiet) toast({ title: 'Pop-ups are on, but background alerts failed', body: 'Alerts will show while StockPulse is open. ' + (e.message || ''), level: 'high' }); }
  }
  renderView(true);
  return true;
}
async function disablePush() {
  deviceNotif = false; store.set('sp_notify_device', '0');
  try { if (PUSH_SUB) { await api('/api/push/unsubscribe', { body: { endpoint: PUSH_SUB.endpoint } }); await PUSH_SUB.unsubscribe(); } } catch {}
  PUSH_SUB = null;
  renderView(true);
}
async function unlinkDevice() { try { if (PUSH_SUB) await api('/api/push/unsubscribe', { body: { endpoint: PUSH_SUB.endpoint } }); } catch {} }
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
async function askNotif() { await enablePush(false); }

/* ---------- settings */
const NUM = (k, t, h, step = 'any') => `<div class="set"><div><div class="t">${t}</div><div class="h">${h}</div></div><input class="input num" type="number" step="${step}" data-s="${k}" aria-label="${t}"></div>`;
const SW = (k, t, h) => `<div class="set"><div><div class="t">${t}</div><div class="h">${h}</div></div><label class="switch"><input type="checkbox" data-s="${k}" aria-label="${t}"><i></i></label></div>`;
function settingsView() {
  const p = 'Notification' in window ? Notification.permission : 'unsupported';
  const devHelp = p === 'granted' ? (deviceNotif ? (PUSH_SUB ? 'On. Alerts reach this device even when StockPulse is closed.' : 'On. Pop-ups appear while StockPulse is open in the background.') : 'Off for this device. Your other devices are not affected.')
    : p === 'denied' ? 'Blocked by your browser. Allow notifications for this site in the browser settings, then come back.'
    : p === 'unsupported' ? (isIOS() && !isStandalone() ? 'On iPhone, first add StockPulse to your Home Screen (below), then open it from there.' : 'This browser does not support notifications.')
    : 'Get alerts on this device, even when StockPulse is closed.';
  const installRow = isStandalone() ? '' : installEvt
    ? `<div class="set"><div><div class="t">${icon('download', 'class="i ti"')}Install StockPulse as an app</div><div class="h">Opens like a normal app with its own icon. Recommended on phones.</div></div><button class="btn sm primary" id="installBtn">Install</button></div>`
    : isIOS() ? `<div class="set"><div><div class="t">${icon('download', 'class="i ti"')}Add to Home Screen</div><div class="h">In Safari tap the Share button, then <b>Add to Home Screen</b>. Open StockPulse from that icon to get notifications on iPhone.</div></div></div>` : '';
  const NL = (S.settings.notify_level || 'off');
  const nlHelp = { off: 'No pop-ups, sounds or phone alerts. Everything still collects quietly on your <a class="inlink" href="#/alerts">Alerts page</a>, to read whenever you like.',
    important: 'Only what you set up yourself: your price targets, your own rules, IPO reminders, plus big drops.',
    all: 'Every alert. Small ones (news, RSI, volume…) are bundled into one summary so you aren\'t flooded.' }[NL];
  return `<div id="settingsView"><div class="top"><div><h1>Settings</h1><div class="sub">Choose what you hear about. Everything saves automatically.</div></div><div class="spacer"></div><span class="t3" id="saved" style="font-size:13px"></span><a class="btn" href="#/account">${icon('user')}Account</a></div>
  <section class="panel notify-panel"><div class="panel-b">
    <div class="nl-row"><div><h2 class="nl-title">${icon('bell')}Notifications</h2><p class="nl-help" id="nlHelp">${nlHelp}</p></div>
      <div class="seg seg-lg" id="nlSeg" role="radiogroup" aria-label="Notifications">${[['off', 'Off'], ['important', 'Only important'], ['all', 'Everything']].map(([k, l]) => `<button role="radio" data-nl="${k}" class="${NL === k ? 'on' : ''}" aria-checked="${NL === k}">${l}</button>`).join('')}</div></div>
    ${NL !== 'off' ? `<div class="nl-devices">
      <div class="set"><div><div class="t">Pop-ups on this device</div><div class="h">${devHelp}</div></div>
        ${p === 'granted' ? `<label class="switch"><input type="checkbox" id="devNotif" ${deviceNotif ? 'checked' : ''} aria-label="Pop-ups on this device"><i></i></label>` : `<button class="btn sm ${p === 'default' ? 'primary' : ''}" id="bnBtn" ${p === 'denied' || p === 'unsupported' ? 'disabled' : ''}>Turn on</button>`}</div>
      <div class="set"><div><div class="t">Sound</div><div class="h">A short beep when an alert arrives while StockPulse is open.</div></div>
        <label class="switch"><input type="checkbox" id="devSound" ${soundOn ? 'checked' : ''} aria-label="Sound"><i></i></label></div>
      ${quietRow()}
      ${installRow}
      ${CFG.desktop_toasts ? SW('desktop_toast', 'Windows pop-ups', 'Work even with the browser closed, as long as StockPulse is running.') : ''}
    </div>` : ''}
  </div></section>
  <div class="grid2" style="margin-top:24px">
    <section class="panel"><div class="panel-h"><h2>What should I watch for?</h2></div><div class="panel-b" style="padding-top:4px">
      ${SW('earnings_alerts', 'Earnings days', 'The day before and the day a company you watch reports its results. Prices often jump around then.')}
      ${SW('news_alerts', 'News', 'Fresh headlines about companies you watch (at most 3 per company a day).')}
      ${SW('dividend_alerts', 'Dividends and splits', 'When a company you watch pays shareholders or splits its shares.')}
      ${SW('ipo_alerts', 'New IPOs', 'When a company is about to list on the stock market in your country. Set reminders on the <a class="inlink" href="#/markets/ipos">IPO page</a>.')}
      ${SW('ipo_sme', 'Small company IPOs (India)', 'Smaller, riskier listings (NSE SME). Off unless you want them.')}
      ${SW('scanner_notify', 'New ideas', 'When StockPulse spots a stock showing a pattern worth a look (the <a class="inlink" href="#/opportunities">Ideas page</a>).')}
    </div></section>
    <section class="panel"><div class="panel-h"><h2>How big a price move counts?</h2></div><div class="panel-b" style="padding-top:4px">
      <div class="presets"><span class="t3 small">Quick pick:</span>
        <button class="btn sm" data-preset="quiet">Fewer alerts</button><button class="btn sm" data-preset="normal">Normal</button><button class="btn sm" data-preset="busy">More alerts</button></div>
      ${NUM('move_pct', 'Big move today (%)', 'Alert when a stock is up or down this much today, and again each time it moves that much more.', '0.5')}
      ${NUM('spike_pct', 'Sudden jump or drop (%)', 'Moves this much within about 15 minutes. Usually means news.', '0.1')}
      ${NUM('drop_from_high_pct', 'Falling from today\'s high (%)', 'It rose earlier today but has now dropped this much from its top.', '0.5')}
      ${NUM('gap_pct', 'Opens very differently (%)', 'Starts the day this much above or below yesterday\'s closing price.', '0.5')}
      ${NUM('near_52w_pct', 'Near its 1-year high or low (%)', 'How close to the highest or lowest price of the past year counts.', '0.5')}
      ${NUM('sector_alert_pct', 'A whole sector moves (%)', 'Alert when a whole sector, like banks or tech, is up or down this much today. 0 turns it off.', '0.5')}
      <p class="note">Bigger numbers mean fewer, more important alerts.</p>
    </div></section>
  </div>
  ${extraSettings()}
  <details class="adv"><summary>${icon('sliders')}Advanced settings</summary>
  <div class="grid2" style="margin-top:16px">
    <section class="panel"><div class="panel-h"><h2>Technical signals</h2></div><div class="panel-b" style="padding-top:4px">
      ${NUM('rsi_low', 'Oversold below (RSI)', 'RSI measures how fast a price moved over 14 days (0-100). Under this = fell a lot, quickly.', '1')}
      ${NUM('rsi_high', 'Overbought above (RSI)', 'Over this = rose a lot, quickly.', '1')}
      ${NUM('volume_mult', 'Unusual trading (× normal)', 'Alert when today\'s trading is this many times the usual amount.', '0.1')}
      ${SW('scanner_enabled', 'Look for new ideas', 'Check the biggest stocks in your market for interesting patterns.')}
      ${NUM('min_scanner_score', 'Only strong ideas (score)', 'Higher = fewer, stronger ideas.', '1')}
      ${SW('smart_digest', 'Bundle small alerts', 'Group small alerts into one summary notification. You can read them under <a class="inlink" href="#/alerts">Alerts → Summaries</a>.')}
    </div></section>
    <section class="panel"><div class="panel-h"><h2>Other ways to be told</h2></div><div class="panel-b" style="padding-top:4px">
      <div class="set"><div><div class="t">Email</div><div class="h">${CFG.email ? `Sent to ${esc(ME.email)}, at most one email every 5 minutes.` : 'Email isn\'t set up on this site yet.'}</div></div>
        <select class="input" style="width:auto;min-width:140px" data-s="email_alerts" aria-label="Email alerts" ${CFG.email ? '' : 'disabled'}><option value="off">Off</option><option value="urgent">Important only</option><option value="all">Everything</option></select></div>
      ${SW('daily_summary', 'Daily summary email', 'After the market closes: how each of your stocks did.')}
      <div class="set" style="flex-direction:column;align-items:stretch"><div><div class="t">ntfy phone app (optional)</div>
        <div class="h">Another way to get phone alerts: install the free <b>ntfy</b> app, subscribe to a random topic and paste it here.</div></div>
        <div style="display:flex;gap:8px"><input class="input" data-s="ntfy_topic" placeholder="e.g. stockpulse-k38fh2x9" aria-label="ntfy topic"><button class="btn" id="genTopic">Generate</button></div></div>
      ${NUM('poll_open_sec', 'Check prices every (seconds)', 'While the market is open. Minimum 30.', '5')}
      ${NUM('poll_closed_sec', 'When the market is closed (seconds)', 'Prices barely change then, so this can be slow.', '60')}
      <div style="padding-top:12px"><button class="btn" id="testBtn">${icon('bell')}Send a test notification</button></div>
      <p class="note">US market: 9:30 AM to 4:00 PM New York time (8:00 PM to 2:30 AM India time). India (NSE/BSE): 9:15 AM to 3:30 PM. Prices come from Yahoo Finance; some are delayed about 15 minutes. <a href="/status" target="_blank" rel="noopener">Service status</a></p>
      <div id="errBox"></div>
    </div></section>
  </div></details></div>`;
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
  $$('#nlSeg [data-nl]').forEach(b => b.onclick = async () => {
    try { S = await api('/api/settings', { body: { notify_level: b.dataset.nl } }); renderView(true);
      if (b.dataset.nl !== 'off' && 'Notification' in window && Notification.permission === 'default') toast({ title: 'Notifications are on', body: 'Turn on "Pop-ups on this device" below to get them on this phone or computer.', level: 'info' }); }
    catch (e) { toast({ title: 'Could not save', body: e.message, level: 'high' }); }
  });
  const PRESETS = { quiet: { move_pct: 5, spike_pct: 3, drop_from_high_pct: 6, gap_pct: 5, near_52w_pct: 0.5 },
    normal: { move_pct: 3, spike_pct: 1.5, drop_from_high_pct: 4, gap_pct: 3, near_52w_pct: 1 },
    busy: { move_pct: 2, spike_pct: 1, drop_from_high_pct: 3, gap_pct: 2, near_52w_pct: 2 } };
  $$('[data-preset]').forEach(b => b.onclick = async () => {
    try { S = await api('/api/settings', { body: PRESETS[b.dataset.preset] }); syncSettings(); toast({ title: 'Saved', body: b.textContent + ' selected.', level: 'info' }); }
    catch (e) { toast({ title: 'Could not save', body: e.message, level: 'high' }); }
  });
  const dn = $('#devNotif'); if (dn) dn.onchange = () => dn.checked ? enablePush(false) : disablePush();
  const ib = $('#installBtn'); if (ib) ib.onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; renderView(true); };
  const ds = $('#devSound'); if (ds) ds.onchange = () => { soundOn = ds.checked; store.set('sp_sound', soundOn ? '1' : '0'); paintChrome(); if (soundOn) beep('info'); };
  $('#genTopic').onclick = () => { const el = $('[data-s="ntfy_topic"]'); const a = new Uint8Array(6); crypto.getRandomValues(a); el.value = 'stockpulse-' + [...a].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 10); el.dispatchEvent(new Event('change')); };
  $('#testBtn').onclick = () => api('/api/test-notify', { body: {} });
  bindExtraSettings();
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
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="logoutBtn">${icon('logout')}Sign out</button><button class="btn quiet" id="logoutAll">Sign out of all devices</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-tour>${icon('activity')}Take the tour again</button>${ME.guest ? '<button class="btn primary" data-upgrade>Save my account</button>' : ''}</div>
      <p class="help" style="margin-bottom:0"><a href="/status" target="_blank" rel="noopener">Service status</a></p></div></section>
    ${extraAccount()}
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
  $$('[data-tour]').forEach(b => b.onclick = startTour); bindGuest(); bindExtraAccount();
  $('#logoutBtn').onclick = async () => { await unlinkDevice(); await api('/api/auth/logout', { body: {} }); ME = null; renderAuth('login'); };
  $('#logoutAll').onclick = async () => { if (!confirm('Sign out on every device, including this one?')) return; await unlinkDevice(); await api('/api/account/logout-all', { body: {} }); ME = null; renderAuth('login'); };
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
    <div class="ctools">
      <div class="seg ranges" id="ranges">${['1d', '5d', '1mo', '3mo', '6mo', '1y', '5y'].map(r => `<button data-r="${r}" class="${r === chartRange ? 'on' : ''}">${r.replace('mo', 'M').toUpperCase()}</button>`).join('')}</div>
      <div class="spacer"></div>
      <div class="seg" id="ctype"><button data-t="line">Line</button><button data-t="candle">Candles</button></div>
    </div>
    <div class="ctools" id="ctogs">
      <button class="tog" data-o="sma50" style="--c:var(--signal)"><i style="background:var(--signal)"></i>50-day</button>
      <button class="tog" data-o="sma200"><i style="background:var(--primary)"></i>200-day</button>
      <button class="tog" data-o="vol"><i style="background:var(--text-3)"></i>Volume</button>
      <button class="tog" data-o="rsi"><i style="background:var(--text-2)"></i>RSI</button>
      <button class="tog" data-o="levels"><i style="background:var(--text-3)"></i>Levels</button>
      <button class="tog" id="cmpBtn">${icon('plus')}Compare</button>
      <span id="cmpChips" class="cmpchips"></span>
      <div class="spacer"></div>
      <button class="btn quiet sm icon" id="zOut" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button>
      <button class="btn quiet sm icon" id="zIn" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button>
      <button class="btn quiet sm" id="zReset">Reset</button>
    </div>
    <div class="chart"><canvas id="chart" aria-label="Price chart"></canvas><div class="tip hidden" id="tip"></div></div>
    <div class="zoomhint">Scroll on the chart to zoom, drag to move along it, double-click to reset.</div>
    <div class="kv" id="dkv"></div>
    <div id="ptrade"></div>
    <div class="fundwrap"><div class="sec">${icon('briefcase')}<h2 style="margin:0;font-size:16px">Company facts</h2></div><div id="fund"><div class="help">Loading…</div></div></div>
    ${w ? `<form id="wForm">
      <div class="sec">${icon('target')}<h2 style="margin:0;font-size:16px">My alerts for <span class="mono">${esc(sym)}</span></h2></div>
      <div id="lvls" class="lvls"><span class="help">Finding support and resistance…</span></div>
      <div class="f2"><label class="field"><span>Notify me when price rises above</span><input class="input num" name="above" type="number" step="any" placeholder="e.g. 250" value="${w.above ?? ''}"></label>
      <label class="field"><span>Notify me when price falls below</span><input class="input num" name="below" type="number" step="any" placeholder="e.g. 180" value="${w.below ?? ''}"></label></div>
      <div class="sec">${icon('briefcase')}<h2 style="margin:0;font-size:16px">My position <span class="t3" style="font-weight:400;font-size:13px">optional, tracks P&amp;L</span></h2></div>
      <div class="f2"><label class="field"><span>Shares owned</span><input class="input num" name="shares" type="number" step="any" value="${w.shares ?? ''}"></label>
      <label class="field"><span>Average cost per share</span><input class="input num" name="cost" type="number" step="any" value="${w.cost ?? ''}"></label>
      <label class="field"><span>Stop-loss alert at a loss of (%)</span><input class="input num" name="stop_pct" type="number" step="any" placeholder="e.g. 8" value="${w.stop_pct ?? ''}"></label>
      <label class="field"><span>Take-profit alert at a gain of (%)</span><input class="input num" name="take_pct" type="number" step="any" placeholder="e.g. 20" value="${w.take_pct ?? ''}"></label></div>
      <label class="field"><span>Notes</span><input class="input" name="notes" maxlength="500" value="${esc(w.notes ?? '')}" placeholder="Why are you watching this?"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary">Save alerts</button><button type="button" class="btn quiet danger" id="delW">Remove from watchlist</button></div></form>
      ${typeof quickAlertsHtml === 'function' ? quickAlertsHtml(sym) : ''}
      <div class="sec">${icon('sliders')}<h2 style="margin:0;font-size:16px">Custom alert rules</h2></div>
      <p class="help" style="margin-top:0">Get an alert when a rule becomes true, for example "RSI below 25" or "5-day change below −8".</p>
      <div class="rules" id="rules"></div>
      <div class="ruleform">
        <label class="field" style="margin:0"><span>When</span><select class="input" id="rMetric">${Object.entries(S.rule_metrics || {}).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        <label class="field" style="margin:0"><span>is</span><select class="input" id="rOp"><option value="below">below</option><option value="above">above</option></select></label>
        <label class="field" style="margin:0"><span>Value</span><input class="input num" id="rVal" type="number" step="any" placeholder="e.g. 25"></label>
        <label class="field" style="margin:0"><span>Alert me</span><select class="input" id="rRep"><option value="once">Once</option><option value="daily">Once a day</option></select></label>
        <button class="btn primary" type="button" id="rAdd">${icon('plus')}Add</button>
      </div>`
      : `<button class="btn primary" id="addW">${icon('plus')}Add to watchlist</button>`}
    <div class="sec">${icon('book')}<h2 style="margin:0;font-size:16px">Journal</h2><span class="t3" style="font-size:13px">private notes, with the price when you wrote them</span></div>
    <form id="jForm" class="jform"><textarea class="input" name="text" rows="2" maxlength="1000" placeholder="Why are you watching ${esc(sym)}? What would make you change your mind?"></textarea>
      <div class="jrow"><div class="seg" id="jView"><button type="button" data-v="bullish">Bullish</button><button type="button" data-v="neutral" class="on">Neutral</button><button type="button" data-v="bearish">Bearish</button></div>
      <button class="btn primary sm">Add entry</button></div></form>
    <div id="journal"></div>
    <div class="sec">${icon('bars')}<h2 style="margin:0;font-size:16px">How did signals do on ${esc(sym)}?</h2><span class="t3" style="font-size:13px">last 5 years</span></div>
    <div id="bt"><div class="help">Crunching 5 years of prices…</div></div>
    <div class="sec">${icon('news')}<h2 style="margin:0;font-size:16px">Latest news</h2></div><div class="news" id="news"><div class="help">Loading…</div></div>
  </div>`;
  document.body.append(scrim, d);
  paintDrawerHead();
  $$('#ranges button').forEach(b => b.onclick = () => { chartRange = b.dataset.r; $$('#ranges button').forEach(x => x.classList.toggle('on', x === b)); loadChart(); });
  const paintTools = () => {
    $$('#ctype button').forEach(b => b.classList.toggle('on', b.dataset.t === chartOpts.type));
    $$('#ctogs [data-o]').forEach(b => { b.classList.toggle('on', !!chartOpts[b.dataset.o]); b.setAttribute('aria-pressed', !!chartOpts[b.dataset.o]); });
  };
  const saveOpts = () => { store.set('sp_chart2', JSON.stringify(chartOpts)); paintTools(); drawChart(); };
  $$('#ctype button').forEach(b => b.onclick = () => { chartOpts.type = b.dataset.t; saveOpts(); });
  $$('#ctogs [data-o]').forEach(b => b.onclick = () => { chartOpts[b.dataset.o] = !chartOpts[b.dataset.o]; saveOpts(); });
  $('#zIn').onclick = () => zoomChart(0.7, 1); $('#zOut').onclick = () => zoomChart(1.45, 1);   // keep the latest prices in view $('#zReset').onclick = () => { chartView = null; drawChart(); };
  paintTools();
  if (w) {
    const paintRules = () => {
      const cur = S.watchlist.find(x => x.symbol === sym) || {};
      const rs = cur.rules || [];
      $('#rules').innerHTML = rs.length ? rs.map(r => `<div class="rule">${icon('sliders')}<span>${esc((S.rule_metrics || {})[r.metric] || r.metric)} ${r.op} <b class="num">${r.metric === 'price' ? money(r.value, 2, chartCur) : r.value}</b> <span class="t3">· ${r.repeat === 'daily' ? 'once a day' : 'once'}</span></span><button class="btn quiet sm icon" data-del="${esc(r.id)}" aria-label="Delete rule">${icon('x')}</button></div>`).join('')
        : '<div class="help">No custom rules yet.</div>';
      $$('#rules [data-del]').forEach(b => b.onclick = () => saveRules(rs.filter(r => r.id !== b.dataset.del)));
    };
    const saveRules = async rules => {
      try { S = await api('/api/watchlist/' + encodeURIComponent(sym), { body: { rules } }); paintRules(); renderView(); }
      catch (e) { toast({ title: 'Could not save rule', body: e.message, level: 'high' }); }
    };
    paintRules();
    $('#rAdd').onclick = () => {
      const v = parseFloat($('#rVal').value);
      if (isNaN(v)) { $('#rVal').focus(); return toast({ title: 'Enter a number for the rule', level: 'high' }); }
      const cur = (S.watchlist.find(x => x.symbol === sym) || {}).rules || [];
      if (cur.length >= 10) return toast({ title: 'Up to 10 rules per stock', level: 'high' });
      saveRules([...cur, { id: Math.random().toString(36).slice(2, 10), metric: $('#rMetric').value, op: $('#rOp').value, value: v, repeat: $('#rRep').value }]);
      $('#rVal').value = '';
      toast({ title: 'Rule added', body: 'You\'ll get an alert when it becomes true.', level: 'info' });
    };
    $('#wForm').onsubmit = async e => {
      e.preventDefault(); const f = e.target; const body = {};
      ['above', 'below', 'shares', 'cost', 'stop_pct', 'take_pct', 'notes'].forEach(k => body[k] = f[k].value);
      try { S = await api('/api/watchlist/' + encodeURIComponent(sym), { body }); renderView(); toast({ title: `${sym} alerts saved`, level: 'info' }); } catch (err) { toast({ title: 'Could not save', body: err.message, level: 'high' }); }
    };
    $('#delW').onclick = async () => { if (!confirm(`Remove ${sym} from your watchlist? Its targets and position will be deleted.`)) return; S = await api('/api/watchlist/' + encodeURIComponent(sym), { method: 'DELETE' }); closeDrawer(); renderView(true); };
  } else $('#addW').onclick = async () => { try { S = await api('/api/watchlist', { body: { symbol: sym } }); closeDrawer(); renderView(true); toast({ title: `${sym} added`, level: 'info' }); } catch (e) { toast({ title: 'Could not add', body: e.message, level: 'high' }); } };
  loadChart(); loadNews(sym); loadBacktest(sym); loadLevels(sym); loadJournal(sym); loadFund(sym);
  $('#cmpBtn').onclick = () => pickCompare(sym);
  let jv = 'neutral';
  $$('#jView button').forEach(b => b.onclick = () => { jv = b.dataset.v; $$('#jView button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#jForm').onsubmit = async e => {
    e.preventDefault(); const t = e.target.text.value.trim(); if (!t) return;
    try { paintJournal(sym, await api('/api/journal/' + encodeURIComponent(sym), { body: { text: t, view: jv } })); e.target.text.value = ''; }
    catch (err) { toast({ title: 'Could not save', body: err.message, level: 'high' }); }
  };
}
async function loadLevels(sym) {
  try { LEVELS = await api('/api/levels/' + encodeURIComponent(sym)); } catch { LEVELS = null; }
  if (sym !== openSym) return;
  drawChart();
  const el = $('#lvls'); if (!el) return;
  if (!LEVELS || (!LEVELS.support.length && !LEVELS.resistance.length)) { el.innerHTML = '<span class="help">No clear support or resistance levels in the last 6 months.</span>'; return; }
  const btn = (l, kind) => `<button type="button" class="lvl ${kind}" data-lv="${l.price}" data-k="${kind}" title="Tested ${l.touches} times">
      <span>${kind === 'support' ? 'Support' : 'Resistance'}</span><b class="num">${money(l.price, 2, chartCur)}</b><small>${pct(l.distance)} · ${l.touches}×</small></button>`;
  el.innerHTML = `<div class="lvl-h">${icon('target')}Suggested levels <span class="t3">· tap one to use it as an alert</span></div>
    <div class="lvl-row">${LEVELS.support.slice(0, 2).map(l => btn(l, 'support')).join('')}${LEVELS.resistance.slice(0, 2).map(l => btn(l, 'resistance')).join('')}</div>
    <p class="help" style="margin:6px 0 0">Support is where buyers stepped in before; resistance is where sellers did. Prices often pause there, but levels break too.</p>`;
  $$('[data-lv]', el).forEach(b => b.onclick = () => {
    const f = $('#wForm'); if (!f) return;
    const field = b.dataset.k === 'support' ? f.below : f.above;
    field.value = (+b.dataset.lv).toFixed(2); field.focus();
    toast({ title: `Filled "${b.dataset.k === 'support' ? 'falls below' : 'rises above'}" with ${money(+b.dataset.lv, 2, chartCur)}`, body: 'Press Save alerts to keep it.', level: 'info' });
  });
}
async function loadJournal(sym) { try { paintJournal(sym, await api('/api/journal/' + encodeURIComponent(sym))); } catch {} }
function paintJournal(sym, entries) {
  const el = $('#journal'); if (!el || sym !== openSym) return;
  const now = (S.quotes.find(x => x.symbol === sym) || {}).price ?? (chartData ? chartData.c[chartData.c.length - 1] : null);
  el.innerHTML = entries.length ? [...entries].reverse().map(e => {
    const ch = e.price && now ? (now / e.price - 1) * 100 : null;
    const right = ch == null || Math.abs(ch) < 0.5 ? '' : e.view === 'bullish' ? (ch >= 0 ? 'right so far' : 'wrong so far') : e.view === 'bearish' ? (ch <= 0 ? 'right so far' : 'wrong so far') : '';
    return `<div class="jentry ${e.view}"><div class="jtop"><span class="pill ${e.view === 'bullish' ? 'up' : e.view === 'bearish' ? 'down' : ''}">${e.view}</span>
      <span class="t3 small">${new Date(e.ts * 1000).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}${e.price ? ' at ' + money(e.price, 2, e.currency || chartCur) : ''}</span>
      ${ch != null ? `<span class="num small ${dir(ch)}">${arrow(ch)}${pct(ch)} since${right ? ' · ' + right : ''}</span>` : ''}
      <button class="btn quiet sm icon" data-jdel="${esc(e.id)}" aria-label="Delete entry">${icon('x')}</button></div><p>${esc(e.text)}</p></div>`;
  }).join('') : '<p class="help">No entries yet. Write down why you\'re watching, and see later whether you were right.</p>';
  $$('[data-jdel]', el).forEach(b => b.onclick = async () => { try { paintJournal(sym, await api(`/api/journal/${encodeURIComponent(sym)}/delete`, { body: { id: b.dataset.jdel } })); } catch {} });
}
async function loadBacktest(sym) {
  const box = () => $('#bt');
  let d;
  try { d = await api('/api/backtest/' + encodeURIComponent(sym)); } catch { if (sym === openSym && box()) box().innerHTML = '<div class="help">Backtest unavailable for this symbol.</div>'; return; }
  if (sym !== openSym || !box()) return;
  const cell = s => s && s.n ? `<span class="num ${dir(s.avg)}">${pct(s.avg)}</span><br><span class="t3">${s.win}% rose</span>` : '<span class="t3">—</span>';
  const rows = d.signals.filter(s => s.count).map(s => `<tr><td class="lbl">${esc(s.label)}<br><span class="t3">${s.count}× · last ${new Date(s.last * 1000).toLocaleDateString([], { month: 'short', year: 'numeric' })}</span></td>
    <td class="r">${cell(s.stats['5'])}</td><td class="r">${cell(s.stats['20'])}</td><td class="r">${cell(s.stats['60'])}</td></tr>`).join('');
  box().innerHTML = `<div class="panel"><div class="scroll-x"><table class="bt"><thead><tr><th class="label">Signal</th><th class="label r">1 week later</th><th class="label r">1 month later</th><th class="label r">3 months later</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4" class="t3">None of the signals happened in this period.</td></tr>'}
    <tr class="base"><td>Any day (for comparison)</td><td class="r">${cell(d.baseline['5'])}</td><td class="r">${cell(d.baseline['20'])}</td><td class="r">${cell(d.baseline['60'])}</td></tr></tbody></table></div></div>
    <p class="note">Average price change after each signal, and how often the price was higher. A signal only helped if it beats the "any day" row. Past results don't predict future moves.</p>`;
}
function paintDrawerHead() {
  const h = $('#dhead'); if (!h) return;
  const q = S.quotes.find(x => x.symbol === openSym) || (S.indexes || []).find(x => x.symbol === openSym) || S.opportunities.find(x => x.symbol === openSym) || (window.EXTRA_Q || {})[openSym] || { symbol: openSym };
  const chg = q.change_pct ?? q.day_chg;
  const cur = chartCur = q.currency || (/\.(NS|BO)$/.test(openSym) || /^\^(NSE|BSE|CNX)/.test(openSym) ? 'INR' : S.currency);
  const m = (v, d) => money(v, d, cur);
  h.innerHTML = `<div style="flex:1;min-width:0"><div class="mono" style="font-size:18px;font-weight:600">${esc((openSym.startsWith('^') || /=F$/.test(openSym)) && q.name ? q.name : openSym)}</div><div class="t3" style="font-size:13px">${esc(q.name || '')}${q.exchange ? ' · ' + esc(q.exchange) : ''}</div>
      ${q.earnings ? `<span class="pill earn" style="margin-top:6px">Earnings ${earnDate(q.earnings)}</span>` : ''}</div>
    <div style="text-align:right"><div class="bigpx num ${dir(chg)}">${m(q.price)}</div><div class="num ${dir(chg)}" style="font-size:14px;font-weight:600">${arrow(chg)}${q.change != null ? signed(q.change) + ' ' : ''}(${pct(chg)}) today</div></div>
    <button class="btn quiet icon" id="dClose" aria-label="Close">${icon('x')}</button>`;
  $('#dClose').onclick = closeDrawer;
  const kv = $('#dkv'); if (!kv) return;
  const rows = [['Previous close', m(q.prev_close)], ['Open', m(q.open)], ['Day range', q.day_low ? `${m(q.day_low)} – ${m(q.day_high)}` : '—'],
    ['52-week range', q.low52 ? `${m(q.low52, 0)} – ${m(q.high52, 0)}` : '—'], ['RSI (14)', q.rsi != null ? q.rsi.toFixed(1) : '—'], ['Volume', big(q.volume) + (q.avg_vol ? ` · avg ${big(q.avg_vol)}` : '')],
    ['50-day average', m(q.sma50)], ['200-day average', m(q.sma200)], ['5 days', `<span class="${dir(q.chg_5d)}">${pct(q.chg_5d)}</span>`]];
  const gi = typeof goldInr === 'function' ? goldInr(openSym, q.price, true) : '';
  if (gi) rows.unshift(['Price in India', gi]);
  if (q.dividend) rows.push(['Dividend yield', `${q.dividend.yield != null ? q.dividend.yield.toFixed(2) + '%' : '—'} <span class="t3">· last ${m(q.dividend.last.amount)}</span>`]);
  kv.innerHTML = rows.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join('');
}
function closeDrawer() { openSym = null; chartData = null; chartView = null; hoverIdx = null; CMP = []; LEVELS = null; $('#drawer')?.remove(); $('#scrim')?.remove(); }
window.closeDrawer = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#modal')) closeModal(); else if (openSym) closeDrawer(); } });
async function loadChart() {
  const sym = openSym, rng = chartRange;
  try { const d = await api(`/api/history/${encodeURIComponent(sym)}?range=${rng}`); if (sym === openSym && rng === chartRange) { chartData = d; chartView = null; if (CMP.length) reloadCompare(); else drawChart(); } }
  catch { const cv = $('#chart'); if (cv) { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); } }
}
function viewOf(n) {
  let [a, b] = chartView || [0, n - 1];
  const span = Math.min(n - 1, Math.max(Math.min(9, n - 1), b - a));
  a = Math.max(0, Math.min(a, n - 1 - span)); b = a + span;
  return (chartView = [a, b]);
}
function zoomChart(f, centerFrac = 0.5) {
  if (!chartData) return;
  const n = chartData.c.length, [a, b] = viewOf(n), span = b - a;
  const ns = Math.max(Math.min(9, n - 1), Math.min(n - 1, Math.round(span * f)));
  const c = a + span * centerFrac;
  chartView = [Math.round(c - ns * centerFrac), Math.round(c - ns * centerFrac) + ns];
  drawChart();
}
let drag = null, hoverIdx = null;
const mkOf = x => /=X$/.test(x) ? 'FX' : /=F$/.test(x) ? 'COMMOD' : /-(USD|INR|EUR|USDT)$/.test(x) ? 'CRYPTO' : /\.(NS|BO)$/.test(x) || /^\^(NSE|BSE|CNX)/.test(x) ? 'IN' : 'US';
let CMP = [], LEVELS = null;   // CMP: [{sym, data}] other stocks drawn as % change
const CMP_COLORS = ['--primary', '--signal', '--violet'];
function alignTo(t, other) {      // other stock's close at (or just before) each of our timestamps
  const out = []; let j = 0;
  for (let i = 0; i < t.length; i++) { while (j + 1 < other.t.length && other.t[j + 1] <= t[i] + 3600) j++; out.push(other.t[j] <= t[i] + 3600 ? other.c[j] : null); }
  return out;
}
async function pickCompare(sym) {
  if (CMP.length >= 3) return toast({ title: 'Compare up to 3 at a time', level: 'info' });
  modal(`<h2>Compare ${esc(sym)} with…</h2><p class="help" style="margin-top:0">Both are drawn as % change from the start of the chart, so different prices line up.</p>
    <div class="search" style="max-width:none">${icon('search')}<input class="input" id="cmpIn" placeholder="Name or ticker, e.g. Infosys or MSFT" autocomplete="off"><div class="sugg hidden" id="cmpSugg"></div></div>
    <div class="chips" style="margin-top:12px">${S.watchlist.filter(w => w.symbol !== sym && mkOf(w.symbol) === mkOf(sym)).slice(0, 10).map(w => `<button class="chip mono" data-c="${esc(w.symbol)}">${esc(w.symbol)}</button>`).join('')}</div>
    <div class="acts"><button class="btn quiet" id="cmpX">Cancel</button></div>`, w => {
    const add = async c => { closeModal(); c = c.toUpperCase(); if (c === sym || CMP.some(x => x.sym === c)) return;
      try { const d = await api(`/api/history/${encodeURIComponent(c)}?range=${chartRange}`); CMP.push({ sym: c, data: d }); paintCmp(); drawChart(); }
      catch (e) { toast({ title: 'Could not load ' + c, body: e.message, level: 'high' }); } };
    $('#cmpX', w).onclick = closeModal;
    $$('[data-c]', w).forEach(b => b.onclick = () => add(b.dataset.c));
    const inp = $('#cmpIn', w), box = $('#cmpSugg', w); let tm;
    inp.oninput = () => { clearTimeout(tm); const qv = inp.value.trim(); if (!qv) { box.classList.add('hidden'); return; }
      tm = setTimeout(async () => { let items = []; try { items = await api('/api/search?q=' + encodeURIComponent(qv)); } catch {}
        box.innerHTML = items.map(x => `<div data-c="${esc(x.symbol)}"><b class="mono">${esc(x.symbol)}</b><span class="t2" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)}</span></div>`).join('');
        box.classList.toggle('hidden', !items.length); $$('div[data-c]', box).forEach(d => d.onmousedown = e => { e.preventDefault(); add(d.dataset.c); }); }, 220); };
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) add(inp.value.trim()); };
    inp.focus();
  });
}
function paintCmp() {
  const el = $('#cmpChips'); if (!el) return;
  el.innerHTML = CMP.map((c, k) => `<button class="tog on" data-rm="${esc(c.sym)}" title="Remove"><i style="background:var(${CMP_COLORS[k]})"></i>${esc(c.sym)} ${icon('x')}</button>`).join('');
  $$('[data-rm]', el).forEach(b => b.onclick = () => { CMP = CMP.filter(c => c.sym !== b.dataset.rm); paintCmp(); drawChart(); });
}
async function reloadCompare() {
  const rng = chartRange;
  CMP = await Promise.all(CMP.map(async c => { try { return { sym: c.sym, data: await api(`/api/history/${encodeURIComponent(c.sym)}?range=${rng}`) }; } catch { return c; } }));
  drawChart();
}
function drawCompare(cv, g, W, H, hover) {
  const D = chartData, n = D.c.length, [i0, i1] = viewOf(n), N = i1 - i0 + 1;
  const L = 8, R = 62, T = 10, B = 22, slot = (W - L - R) / N, X = i => L + (i - i0 + 0.5) * slot;
  const series = [{ sym: openSym, vals: D.c, color: css(D.c[i1] >= D.c[i0] ? '--up' : '--down') },
    ...CMP.map((c, k) => ({ sym: c.sym, vals: alignTo(D.t, c.data), color: css(CMP_COLORS[k]) }))];
  series.forEach(sr => { const base = sr.vals.slice(i0, i1 + 1).find(v => v != null); sr.pct = sr.vals.map((v, i) => v == null || !base || i < i0 ? null : (v / base - 1) * 100); });
  const all = series.flatMap(sr => sr.pct.slice(i0, i1 + 1).filter(v => v != null));
  let lo = Math.min(0, ...all), hi = Math.max(0, ...all); const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - B - T);
  g.font = '11px IBM Plex Sans, system-ui';
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = Y(v); g.strokeStyle = css('--grid'); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = css('--text-3'); g.fillText((v > 0 ? '+' : '') + v.toFixed(1) + '%', W - R + 8, y + 4); }
  g.setLineDash([2, 3]); g.strokeStyle = css('--text-3'); g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(W - R, Y(0)); g.stroke(); g.setLineDash([]);
  series.forEach(sr => { g.beginPath(); g.strokeStyle = sr.color; g.lineWidth = 2; let st = false; for (let i = i0; i <= i1; i++) { const v = sr.pct[i]; if (v == null) continue; st ? g.lineTo(X(i), Y(v)) : (g.moveTo(X(i), Y(v)), st = true); } g.stroke(); g.lineWidth = 1; });
  const fd = ts => new Date(ts * 1000).toLocaleDateString([], N > 400 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' });
  g.fillStyle = css('--text-3'); [0, 0.5, 1].forEach(f => { const i = i0 + Math.round(f * (N - 1)); g.fillText(fd(D.t[i]), Math.max(L, Math.min(X(i) - 20, W - R - 60)), H - 6); });
  const tip = $('#tip');
  if (hover != null && hover >= i0 && hover <= i1) {
    g.strokeStyle = css('--text-3'); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(hover), T); g.lineTo(X(hover), H - B); g.stroke(); g.setLineDash([]);
    tip.classList.remove('hidden');
    tip.innerHTML = `<span class="t3">${new Date(D.t[hover] * 1000).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>` + series.map(sr => `<br><span style="color:${sr.color}">●</span> <b class="mono">${esc(sr.sym)}</b> <span class="num">${pct(sr.pct[hover])}</span>`).join('');
    tip.style.left = Math.max(8, Math.min(X(hover) + 12, W - 220)) + 'px'; tip.style.top = '14px';
  } else tip.classList.add('hidden');
}
function drawChart(hover = hoverIdx) {
  const cv = $('#chart'); if (!cv || !chartData || !chartData.c.length) return;
  if (CMP.length) {
    cv.classList.remove('tall');
    const dpr0 = devicePixelRatio || 1, W0 = cv.clientWidth, H0 = cv.clientHeight;
    cv.width = W0 * dpr0; cv.height = H0 * dpr0; const g0 = cv.getContext('2d'); g0.scale(dpr0, dpr0);
    drawCompare(cv, g0, W0, H0, hover);
    bindChartPointer(cv, W0);
    return;
  }
  const D = chartData, n = D.c.length, [i0, i1] = viewOf(n), N = i1 - i0 + 1;
  cv.classList.toggle('tall', !!chartOpts.rsi);
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const candle = chartOpts.type === 'candle' && D.o && D.h;
  const L = 8, R = 62, T = 30, B = 26;
  const volH = chartOpts.vol && D.v ? Math.round((H - T - B) * 0.16) : 0, rsiH = chartOpts.rsi ? Math.round((H - T - B) * 0.22) : 0;
  const gap = 10, priceBot = H - B - volH - (volH ? gap : 0) - rsiH - (rsiH ? gap : 0);
  const slot = (W - L - R) / N, X = i => L + (i - i0 + 0.5) * slot;
  const idx = []; for (let i = i0; i <= i1; i++) idx.push(i);
  const C = { up: css('--up'), down: css('--down'), grid: css('--grid'), line: css('--line'), t3: css('--text-3'), t2: css('--text-2'), text: css('--text'), sig: css('--signal'), pri: css('--primary'), bg: css('--surface') };
  const q = (S.quotes || []).find(x => x.symbol === openSym) || {};
  const prevClose = chartRange === '1d' ? (q.prev_close ?? null) : null;
  // nice round price scale
  const vals = [];
  idx.forEach(i => { if (candle) vals.push(D.h[i], D.l[i]); else vals.push(D.c[i]); if (chartOpts.sma50 && D.sma50[i] != null) vals.push(D.sma50[i]); if (chartOpts.sma200 && D.sma200[i] != null) vals.push(D.sma200[i]); });
  if (prevClose) vals.push(prevClose);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const raw = (hi - lo) / 4 || hi * 0.01 || 1, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s2 => s2 >= raw);
  lo = Math.floor((lo - raw * 0.15) / step) * step; hi = Math.ceil((hi + raw * 0.15) / step) * step;
  const Y = v => T + (1 - (v - lo) / (hi - lo)) * (priceBot - T);
  const fmtAxis = v => v >= 1000 ? Math.round(v).toLocaleString() : v.toFixed(step < 1 ? (step < 0.1 ? 3 : 2) : step < 10 ? 1 : 0);
  g.font = '11px IBM Plex Sans, system-ui'; g.lineWidth = 1; g.textBaseline = 'middle';
  for (let v = lo; v <= hi + step / 2; v += step) { const y = Y(v); g.strokeStyle = C.grid; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = C.t3; g.fillText(fmtAxis(v), W - R + 8, y); }
  // period change, top left (like Yahoo)
  const first = prevClose ?? D.c[i0], last = D.c[i1], chg = last - first, chgPct = first ? chg / first * 100 : 0, col = chg >= 0 ? C.up : C.down;
  const per = { '1d': 'today', '5d': 'past 5 days', '1mo': 'past month', '3mo': 'past 3 months', '6mo': 'past 6 months', '1y': 'past year', '5y': 'past 5 years' }[chartRange] || '';
  g.font = '600 13px IBM Plex Sans, system-ui'; g.fillStyle = col; g.textBaseline = 'alphabetic';
  const ptxt = `${chg >= 0 ? '+' : '−'}${money(Math.abs(chg), 2, chartCur)} (${chgPct >= 0 ? '+' : '−'}${Math.abs(chgPct).toFixed(2)}%)`;
  g.fillText(ptxt, L + 2, 18); const pw = g.measureText(ptxt).width; g.font = '12px IBM Plex Sans, system-ui'; g.fillStyle = C.t3; g.fillText(per + (N < n ? ' (zoomed)' : ''), L + 10 + pw, 18);
  g.textBaseline = 'middle'; g.font = '11px IBM Plex Sans, system-ui';
  // baseline: previous close (1 day) or start of the period
  { const by = Y(first); g.setLineDash([2, 4]); g.strokeStyle = C.t3; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(L, by); g.lineTo(W - R, by); g.stroke(); g.globalAlpha = 1; g.setLineDash([]);
    if (prevClose) { g.fillStyle = C.t3; g.fillText('Prev close', L + 4, by - 8); } }
  // price
  if (candle) {
    idx.forEach(i => {
      const o = D.o[i], c = D.c[i], up = c >= o; g.strokeStyle = g.fillStyle = up ? C.up : C.down;
      g.beginPath(); g.moveTo(X(i), Y(D.h[i])); g.lineTo(X(i), Y(D.l[i])); g.stroke();
      const bw = Math.max(1, slot * 0.62), y1 = Y(Math.max(o, c)), y2 = Y(Math.min(o, c));
      g.fillRect(X(i) - bw / 2, y1, bw, Math.max(1, y2 - y1));
    });
  } else {
    const grd = g.createLinearGradient(0, T, 0, priceBot); grd.addColorStop(0, css(chg >= 0 ? '--up-fill' : '--down-fill')); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.beginPath(); g.moveTo(X(i0), priceBot); idx.forEach(i => g.lineTo(X(i), Y(D.c[i]))); g.lineTo(X(i1), priceBot); g.fillStyle = grd; g.fill();
  }
  const line = (arr, color, w, yf = Y, alpha = 1) => { g.beginPath(); g.strokeStyle = color; g.lineWidth = w; g.globalAlpha = alpha; let st = false; idx.forEach(i => { const v = arr[i]; if (v == null) return; st ? g.lineTo(X(i), yf(v)) : (g.moveTo(X(i), yf(v)), (st = true)); }); g.stroke(); g.lineWidth = 1; g.globalAlpha = 1; };
  if (chartOpts.sma200) line(D.sma200, C.pri, 1.5, Y, 0.85);
  if (chartOpts.sma50) line(D.sma50, C.sig, 1.5, Y, 0.85);
  if (!candle) { g.lineJoin = 'round'; line(D.c, col, 2.2); }
  // support / resistance: only the two nearest of each, labelled inside the chart so they never cover the price scale
  if (chartOpts.levels && LEVELS) {
    const near = (arr, below) => arr.filter(l => below ? l.price <= last : l.price >= last).sort((a, b) => Math.abs(a.price - last) - Math.abs(b.price - last)).slice(0, 2);
    const lv = [...near(LEVELS.support, true).map(l => [l, C.up, 'Support']), ...near(LEVELS.resistance, false).map(l => [l, C.down, 'Resistance'])];
    const used = [];
    lv.forEach(([l, c, name]) => {
      if (l.price < lo || l.price > hi) return;
      const y = Y(l.price); g.setLineDash([5, 5]); g.strokeStyle = c; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.globalAlpha = 1; g.setLineDash([]);
      if (used.some(u => Math.abs(u - y) < 16)) return; used.push(y);
      const t = `${name} ${money(l.price, l.price > 100 ? 0 : 2, chartCur)}`; g.font = '600 10px IBM Plex Sans, system-ui'; const tw = g.measureText(t).width + 10;
      g.fillStyle = C.bg; g.globalAlpha = 0.9; g.fillRect(L + 4, y - 8, tw, 16); g.globalAlpha = 1; g.strokeStyle = c; g.strokeRect(L + 4.5, y - 7.5, tw - 1, 15); g.fillStyle = c; g.fillText(t, L + 9, y + 0.5); g.font = '11px IBM Plex Sans, system-ui';
    });
  }
  // current price pill on the price scale
  const pill = (y, text, bg, fg = '#fff') => { g.font = '600 11px IBM Plex Sans, system-ui'; const tw = g.measureText(text).width + 10; g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(W - R + 2, y - 9, Math.max(tw, R - 4), 18, 4) : g.rect(W - R + 2, y - 9, Math.max(tw, R - 4), 18); g.fill(); g.fillStyle = fg; g.fillText(text, W - R + 7, y + 0.5); g.font = '11px IBM Plex Sans, system-ui'; };
  { const ly = Y(last); g.setLineDash([1, 3]); g.strokeStyle = col; g.beginPath(); g.moveTo(X(i1), ly); g.lineTo(W - R, ly); g.stroke(); g.setLineDash([]); pill(ly, fmtAxis(last), col); }
  // volume pane (its own space under the price)
  if (volH) {
    const top = priceBot + gap, bot = top + volH, mv = Math.max(1, ...idx.map(i => D.v[i] || 0));
    idx.forEach(i => { const up = D.c[i] >= (D.o ? D.o[i] : D.c[i - 1] ?? D.c[i]); const hgt = ((D.v[i] || 0) / mv) * (volH - 2); g.fillStyle = up ? C.up : C.down; g.globalAlpha = 0.45; g.fillRect(X(i) - Math.max(0.5, slot * 0.35), bot - hgt, Math.max(1, slot * 0.7), hgt); });
    g.globalAlpha = 1; g.fillStyle = C.t3; g.fillText('Volume', L + 4, top + 7); g.fillText(big(mv), W - R + 8, top + 7);
  }
  // RSI pane
  if (rsiH && D.rsi) {
    const top = H - B - rsiH, bot = H - B, YR = v => top + (1 - v / 100) * (bot - top);
    g.strokeStyle = C.grid; g.strokeRect(L, top, W - L - R, bot - top);
    g.setLineDash([3, 3]); [30, 70].forEach(v => { g.strokeStyle = v === 30 ? C.up : C.down; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(L, YR(v)); g.lineTo(W - R, YR(v)); g.stroke(); g.globalAlpha = 1; g.fillStyle = C.t3; g.fillText(String(v), W - R + 8, YR(v)); }); g.setLineDash([]);
    g.fillStyle = C.t3; g.fillText('RSI', L + 4, top + 9);
    line(D.rsi, C.t2, 1.25, YR);
  }
  // time axis: evenly spaced, never overlapping
  const intraday = chartRange === '1d' || chartRange === '5d';
  const fd = ts => new Date(ts * 1000).toLocaleString([], chartRange === '1d' ? { hour: 'numeric', minute: '2-digit' } : chartRange === '5d' ? { weekday: 'short', day: 'numeric' } : N > 400 ? { month: 'short', year: 'numeric' } : N > 130 ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' });
  g.strokeStyle = C.line; g.beginPath(); g.moveTo(L, H - B + 0.5); g.lineTo(W - R, H - B + 0.5); g.stroke();
  const ticks = Math.max(2, Math.min(6, Math.floor((W - L - R) / 110)));
  let lastLbl = '', lastX = -999; g.fillStyle = C.t3; g.textAlign = 'center';
  for (let k = 0; k <= ticks; k++) { const i = i0 + Math.round(k / ticks * (N - 1)), lbl = fd(D.t[i]); const x = Math.max(L + 30, Math.min(X(i), W - R - 30));
    if (lbl === lastLbl || x - lastX < 70) continue; lastLbl = lbl; lastX = x; g.fillText(lbl, x, H - B + 14); g.strokeStyle = C.line; g.beginPath(); g.moveTo(X(i), H - B); g.lineTo(X(i), H - B + 4); g.stroke(); }
  g.textAlign = 'left';
  // crosshair
  const tip = $('#tip');
  if (hover != null && hover >= i0 && hover <= i1) {
    const i = hover, hy = Y(D.c[i]); g.strokeStyle = C.t3; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(i), T); g.lineTo(X(i), H - B); g.moveTo(L, hy); g.lineTo(W - R, hy); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.bg; g.beginPath(); g.arc(X(i), hy, 5, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(X(i), hy, 3.5, 0, 7); g.fill();
    pill(hy, fmtAxis(D.c[i]), C.t2, C.bg);
    const m = v => money(v, 2, chartCur), fromStart = first ? (D.c[i] / first - 1) * 100 : 0;
    const when = new Date(D.t[i] * 1000).toLocaleString([], intraday ? { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    tip.classList.remove('hidden');
    tip.innerHTML = `<div class="t3 small">${when}</div><b class="num" style="font-size:15px">${m(D.c[i])}</b> <span class="small ${fromStart >= 0 ? 'up' : 'down'}">${fromStart >= 0 ? '+' : ''}${fromStart.toFixed(2)}%</span>`
      + (candle ? `<div class="t3 small">Open ${m(D.o[i])} · High ${m(D.h[i])} · Low ${m(D.l[i])}</div>` : '')
      + (chartOpts.sma50 && D.sma50[i] ? `<div class="small" style="color:var(--signal)">50-day avg ${m(D.sma50[i])}</div>` : '')
      + (chartOpts.sma200 && D.sma200[i] ? `<div class="small" style="color:var(--primary)">200-day avg ${m(D.sma200[i])}</div>` : '')
      + (D.v && D.v[i] ? `<div class="t3 small">Volume ${big(D.v[i])}${D.rsi && D.rsi[i] != null ? ` · RSI ${D.rsi[i].toFixed(0)}` : ''}</div>` : '');
    tip.style.left = (X(i) > W / 2 ? Math.max(8, X(i) - 200) : X(i) + 14) + 'px'; tip.style.top = (T + 4) + 'px';
  } else tip.classList.add('hidden');
  bindChartPointer(cv, W);
}
function bindChartPointer(cv, W) {
  const n = chartData.c.length, [i0, i1] = viewOf(n), N = i1 - i0 + 1, L = 8, R = 62, slot = (W - L - R) / N;
  // interaction: hover, drag to pan, wheel to zoom, double-click to reset
  const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, i: Math.max(i0, Math.min(i1, i0 + Math.floor((e.clientX - r.left - L) / slot))) }; };
  cv.onpointerdown = e => { drag = { x: e.clientX, view: [i0, i1], slot }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => {
    if (drag) { const shift = Math.round((drag.x - e.clientX) / drag.slot); if (shift) { chartView = [drag.view[0] + shift, drag.view[1] + shift]; } hoverIdx = null; drawChart(null); return; }
    hoverIdx = at(e).i; drawChart(hoverIdx);
  };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  cv.onpointerleave = () => { if (!drag) { hoverIdx = null; drawChart(null); } };
  cv.onwheel = e => { e.preventDefault(); const p = at(e); zoomChart(e.deltaY > 0 ? 1.2 : 0.83, (p.i - i0) / Math.max(1, N - 1)); };
  cv.ondblclick = () => { chartView = null; drawChart(); };
}
addEventListener('resize', () => openSym && drawChart());
async function loadNews(sym) {
  try {
    const n = await api('/api/news/' + encodeURIComponent(sym)); if (sym !== openSym) return;
    $('#news').innerHTML = n.length ? n.map(x => `<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}<small>${esc(x.publisher)} · ${ago(x.ts)}</small></a>`).join('') : '<div class="help">No recent headlines.</div>';
  } catch { const el = $('#news'); if (el) el.innerHTML = '<div class="help">News is unavailable right now.</div>'; }
}

/* ================================================================ GUIDE: tour + assistant */
const GUIDE_IMG = '/guide-suit.webp';
const COMMOD_NAMES = { 'GC=F': 'Gold', 'SI=F': 'Silver', 'HG=F': 'Copper', 'CL=F': 'Crude oil', 'PL=F': 'Platinum', 'NG=F': 'Natural gas', 'PA=F': 'Palladium', 'BZ=F': 'Brent oil', 'ALI=F': 'Aluminium' };
const POPULAR = {
  US: ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'TSLA', 'META', 'SPY'],
  IN: ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS', 'SBIN.NS', 'ITC.NS', 'BHARTIARTL.NS'],
  CRYPTO: ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'BNB-USD', 'DOGE-USD'],
  FX: ['INR=X', 'EURUSD=X', 'GBPUSD=X', 'JPY=X', 'EURINR=X', 'AEDINR=X'],
  COMMOD: ['GC=F', 'SI=F', 'HG=F', 'CL=F', 'PL=F', 'NG=F'],
};
const quickAdd = () => `<div class="quick"><span class="t3 small">Popular:</span>${(POPULAR[S.market_code] || POPULAR.US).filter(s => !S.watchlist.some(w => w.symbol === s)).map(s => `<button class="chip mono" data-qa="${esc(s)}">${icon('plus')}${esc(COMMOD_NAMES[s] || s.replace(/\.NS$|-USD$/, ''))}</button>`).join('')}</div>`;
function bindQuickAdd(root = document) {
  $$('[data-qa]', root).forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { S = await api('/api/watchlist', { body: { symbol: b.dataset.qa } }); toast({ title: `${b.dataset.qa} added`, body: 'Live prices appear in a few seconds.', level: 'info' }); renderView(true); }
    catch (e) { b.disabled = false; toast({ title: 'Could not add', body: e.message, level: 'high' }); }
  });
}

/* ---------- guided tour */
const TOUR = [
  { t: 'Hi, welcome to StockPulse!', b: 'I’m your guide. In about a minute I’ll show you around. StockPulse watches prices for you and tells you the moment something important happens. It never buys or sells anything.' },
  { sel: '.mkt', t: 'Pick your market', b: 'Switch between US stocks, Indian stocks (NSE/BSE, plus mutual funds), Crypto, and Commodities like gold, silver, copper and oil. Each keeps its own watchlist.' },
  { sel: '#addInput', t: 'Add stocks to watch', b: 'Type a company name or ticker here. Or tap one of the popular picks below the list to start quickly.' },
  { sel: '#wlPanel', t: 'Your watchlist', b: 'Live prices, today’s move and signals for every stock. Tap any stock to see its chart, set price alerts and write notes. Further down that panel, below the company facts, you’ll find similar stocks to compare it with.' },
  { sel: '#wlMode', t: 'New: heat map', b: 'Switch from List to Heat map to see your whole watchlist as coloured tiles: green is up, red is down, bigger moves are brighter. You can look at today or the past month.' },
  { sel: '[data-r="portfolio"]', t: 'Your portfolio', b: 'Track what you own and how much you’ve made or lost. New: tap "Import from broker" to bring in your holdings from a broker file (Zerodha, Groww and others) instead of typing them one by one.' },
  { sel: '[data-r="markets"]', t: 'Markets and IPOs', b: 'See which sectors are up or down, and upcoming IPOs in the US and India. Tap "Remind me" on an IPO and I’ll tell you when it opens.' },
  { sel: '[data-r="opportunities"]', t: 'Ideas', b: 'A daily top 10 for each market, worked out by a formula from price trends and company numbers. It’s a starting point for your own research, not advice.' },
  { sel: '[data-r="tools"]', t: 'New: compare stocks', b: 'In Tools, open Compare to put up to 4 stocks side by side: returns over 1 month to 2 years, how bumpy the ride was, the biggest fall, and key company numbers.' },
  { sel: '[data-r="alerts"]', t: 'Your alerts', b: 'Every alert lands here: price targets, big moves, earnings, news and new setups. Small alerts are bundled so you don’t get spammed.' },
  { sel: '[data-r="settings"]', t: 'Notifications are off for now', b: 'Alerts collect quietly on the Alerts page. When you want pop-ups or phone alerts, open Settings and choose "Only important" or "Everything".' },
  { sel: '.paperlink', t: 'Practice trading', b: 'Buy and sell with pretend money at real prices. New: replay a past crash or boom day by day, start a league with friends, use bracket orders with a target and a stop-loss, and turn on real-life costs like brokerage and taxes.' },
  { sel: '#chatFab', t: 'Ask me anything', b: 'Tap here any time to chat with me: how to use StockPulse, what RSI means, or the price of a stock.' },
  { t: 'You’re all set!', b: 'Start by adding a few stocks you care about. You can replay this tour from the Account page.' },
];
let tourStep = 0;
function startTour() {
  if (location.hash !== '#/watchlist' && route !== 'watchlist') go('watchlist');
  tourStep = 0; setTimeout(showTourStep, 250);
}
function endTour() { $('#tour')?.remove(); store.set('sp_tour_done', '1'); }
function visibleEl(sel) { return $$(sel).find(e => e.offsetParent !== null && e.getBoundingClientRect().width > 0); }
function showTourStep() {
  $('#tour')?.remove();
  const st = TOUR[tourStep]; if (!st) return endTour();
  const target = st.sel ? visibleEl(st.sel) : null;
  if (target) target.scrollIntoView({ block: 'center', behavior: 'instant' });
  const w = document.createElement('div'); w.id = 'tour'; w.className = 'tour';
  const r = target ? target.getBoundingClientRect() : null;
  const pad = 6;
  w.innerHTML = `${r ? `<div class="tour-spot" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>` : '<div class="tour-dim"></div>'}
    <div class="tour-card" role="dialog" aria-modal="true" aria-label="${esc(st.t)}">
      <div class="tour-head"><img src="${GUIDE_IMG}" alt="" class="guide-face"><div><div class="tour-who">StockPulse guide <span class="pill">AI</span></div><div class="t3 small">Step ${tourStep + 1} of ${TOUR.length}</div></div></div>
      <h3>${esc(st.t)}</h3><p>${esc(st.b)}</p>
      ${tourStep === 2 && S ? quickAdd() : ''}
      <div class="tour-acts"><button class="btn quiet sm" id="tSkip">Skip tour</button><span class="spacer"></span>
        ${tourStep ? '<button class="btn sm" id="tBack">Back</button>' : ''}<button class="btn primary sm" id="tNext">${tourStep === TOUR.length - 1 ? 'Finish' : 'Next'}</button></div>
    </div>`;
  document.body.append(w);
  const card = $('.tour-card', w);
  // place the card next to the highlighted element, inside the screen
  const cw = card.offsetWidth, ch = card.offsetHeight, vw = innerWidth, vh = innerHeight;
  let left = vw / 2 - cw / 2, top = vh / 2 - ch / 2;
  if (r) {
    top = r.bottom + 14 + ch < vh ? r.bottom + 14 : Math.max(12, r.top - ch - 14);
    left = Math.min(Math.max(12, r.left + r.width / 2 - cw / 2), vw - cw - 12);
  }
  card.style.left = left + 'px'; card.style.top = top + 'px';
  $('#tSkip').onclick = endTour;
  $('#tNext').onclick = () => { tourStep++; showTourStep(); };
  if ($('#tBack')) $('#tBack').onclick = () => { tourStep--; showTourStep(); };
  bindQuickAdd(w);
  $('#tNext').focus();
}
addEventListener('resize', () => { if ($('#tour')) showTourStep(); });

/* ---------- assistant chat */
let CHAT = (() => { try { return JSON.parse(sessionStorage.getItem('sp_chat') || '[]'); } catch { return []; } })();
const saveChat = () => { try { sessionStorage.setItem('sp_chat', JSON.stringify(CHAT.slice(-30))); } catch {} };
function mountChat() {
  if ($('#chatFab')) return;
  const fab = document.createElement('button');
  fab.id = 'chatFab'; fab.className = 'chat-fab'; fab.setAttribute('aria-label', 'Ask the StockPulse guide');
  fab.innerHTML = `<img src="${GUIDE_IMG}" alt=""><span>Ask me</span>`;
  fab.onclick = toggleChat;
  document.body.append(fab);
}
function toggleChat() {
  if ($('#chat')) { $('#chat').remove(); return; }
  const c = document.createElement('section'); c.id = 'chat'; c.className = 'chat'; c.setAttribute('aria-label', 'Chat with the StockPulse guide');
  c.innerHTML = `<header><img src="${GUIDE_IMG}" alt="" class="guide-face"><div style="flex:1;min-width:0"><b>StockPulse guide</b><div class="t3 small">${CFG.ai ? 'AI assistant · can make mistakes' : 'Prices, your stocks, how-tos and money words'}</div></div>
      <button class="btn quiet sm icon" id="chatX" aria-label="Close chat">${icon('x')}</button></header>
    <div class="chat-log" id="chatLog" aria-live="polite"></div>
    <div class="chat-sugg" id="chatSugg">${['How is my watchlist?', S && S.market_code === 'IN' ? 'Price of Reliance' : 'Price of Apple', S && S.market_code === 'IN' ? 'TCS vs Infosys' : 'Apple vs Microsoft', 'Is the market open?', 'What is a SIP?', 'How do I set a price alert?'].map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form id="chatForm"><input class="input" name="q" placeholder="Ask anything about StockPulse or a stock…" autocomplete="off" maxlength="500"><button class="btn primary icon" aria-label="Send">${icon('up')}</button></form>
    <p class="chat-note">Not financial advice. The guide never buys or sells for you.</p>`;
  document.body.append(c);
  $('#chatX').onclick = toggleChat;
  $$('#chatSugg [data-q]').forEach(b => b.onclick = () => sendChat(b.dataset.q));
  $('#chatForm').onsubmit = e => { e.preventDefault(); const v = e.target.q.value.trim(); if (v) { e.target.q.value = ''; sendChat(v); } };
  paintChat();
  $('#chatForm').q.focus();
}
function paintChat(typing) {
  const log = $('#chatLog'); if (!log) return;
  const hello = `<div class="msg bot">Hi${ME && !ME.guest ? ' ' + esc(ME.name.split(' ')[0]) : ''}! I can explain anything in StockPulse, look up prices, and help you set up alerts. What would you like to know?</div>`;
  log.innerHTML = hello + CHAT.map(m => `<div class="msg ${m.role === 'user' ? 'me' : 'bot'}">${m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : chatFmt(m.content)}</div>`).join('') + (typing ? '<div class="msg bot typing"><i></i><i></i><i></i></div>' : '');
  $('#chatSugg')?.classList.toggle('hidden', CHAT.length > 0);
  log.scrollTop = log.scrollHeight;
}
/* guide replies: **bold**, "- " bullet lines, and [text](#/page) or [text](/paper...) links to pages inside StockPulse only */
function chatFmt(s) {
  const inline = t => esc(t)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]{1,60})\]\(((?:#\/|\/paper)[A-Za-z0-9\/#,._=^-]{0,80})\)/g, (_, txt, href) => `<a href="${href}" class="chatlink">${txt}</a>`);
  const lines = String(s || '').split('\n');
  let out = '', list = false;
  for (const l of lines) {
    const b = l.match(/^\s*[-•]\s+(.*)$/);
    if (b) { if (!list) { out += '<ul>'; list = true; } out += `<li>${inline(b[1])}</li>`; continue; }
    if (list) { out += '</ul>'; list = false; }
    out += (out && !out.endsWith('</ul>') ? '<br>' : '') + inline(l);
  }
  return out + (list ? '</ul>' : '');
}
let chatBusy = false;
async function sendChat(text) {
  if (chatBusy) return;
  chatBusy = true; CHAT.push({ role: 'user', content: text }); saveChat(); paintChat(true);
  try { const r = await api('/api/assistant', { body: { messages: CHAT.slice(-12) } }); CHAT.push({ role: 'assistant', content: r.reply }); }
  catch (e) { CHAT.push({ role: 'assistant', content: 'Sorry, I couldn\'t answer just now (' + e.message + '). Please try again.' }); }
  chatBusy = false; saveChat(); paintChat();
}

/* ---------- guests */
function guestBanner() {
  return ME && ME.guest ? `<div class="banner guestbar">${icon('user')}<span style="flex:1">You're using StockPulse as a guest. Save your account to keep your watchlist and alerts on any device.</span><button class="btn primary sm" data-upgrade>Save my account</button></div>` : '';
}
function bindGuest(root = document) { $$('[data-upgrade]', root).forEach(b => b.onclick = showUpgrade); }
function showUpgrade() {
  modal(`<h2>Save your account</h2><p class="help" style="margin-top:0">Everything you've set up as a guest stays. You'll sign in with this email next time.</p>
    <form id="upForm" novalidate><div class="formerr hidden" id="upErr"></div>
      <label class="field"><span>Name</span><input class="input" name="name" autocomplete="name" maxlength="60"></label>
      <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email"></label>
      <label class="field"><span>Password</span><input class="input" name="password" type="password" autocomplete="new-password" minlength="8"><small class="help">At least 8 characters.</small></label>
      <div class="acts"><button type="button" class="btn quiet" id="upNo">Not now</button><button class="btn primary">Save account</button></div></form>`, w => {
    $('#upNo', w).onclick = closeModal;
    $('#upForm', w).onsubmit = async e => {
      e.preventDefault(); const f = e.target, err = $('#upErr', w); err.classList.add('hidden');
      try { const r = await api('/api/account/upgrade', { body: { name: f.name.value.trim(), email: f.email.value.trim(), password: f.password.value } });
        ME = r.user; closeModal(); startApp(); toast({ title: 'Account saved', body: 'Sign in with ' + ME.email + ' next time.', level: 'info' }); }
      catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
    };
  });
}
async function continueAsGuest(btn) {
  btn.disabled = true;
  try {
    const age = Date.now() / 1000 - parseInt(String(CFG.ft || '0').split('.')[0], 10);
    if (age < 2.2) await new Promise(r => setTimeout(r, (2.2 - age) * 1000));
    const r = await api('/api/auth/guest', { body: { ft: CFG.ft, website: '' } });
    ME = r.user; startApp();
  } catch (e) { btn.disabled = false; toast({ title: 'Could not start a guest visit', body: e.message, level: 'high' }); }
}

/* ================================================================ ADMIN (site owner only) */
const dur = s => s == null ? '—' : s < 90 ? `${s}s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} days`;
async function loadAdmin() {
  const v = $('#view');
  if (!$('#adminView')) v.innerHTML = '<div id="adminView"><div class="empty">Loading…</div></div>';
  let A;
  try { A = await api('/api/admin'); } catch (e) { v.innerHTML = `<div id="adminView" class="empty">${esc(e.message)}</div>`; return; }
  const st = A.status;
  const tile = (l, val, d = '') => `<div class="stat"><div class="label">${l}</div><div class="v num">${val}</div><div class="d t3">${d}</div></div>`;
  v.innerHTML = `<div id="adminView"><div class="top"><div><h1>Admin</h1><div class="sub">Only you can open this page. Bookmark it: it isn't linked from the app.</div></div><div class="spacer"></div><button class="btn" id="admRefresh">${icon('refresh')}Refresh</button></div>
    <div class="stats">${tile('Accounts', A.users, `${A.new_7d} new this week`)}${tile('Online now', A.online_now, `${A.active_sessions} signed in on some device`)}
      ${tile('Alerts sent', A.alerts_24h, `last 24 hours · ${A.alerts_7d} this week`)}${tile('Phones with push', A.push_devices ?? 0, `${A.shares} shared lists · US ${A.markets.US || 0} · India ${A.markets.IN || 0} · Crypto ${A.markets.CRYPTO || 0}`)}</div>
    <div class="grid2">
      <section class="panel"><div class="panel-h"><h2>Most-watched stocks</h2></div><div>${A.popular.length ? A.popular.map(([s, n]) => `<div class="strow"><b class="mono">${esc(s)}</b><span class="t2">${n} watcher${n > 1 ? 's' : ''}</span></div>`).join('') : '<div class="empty">No data yet.</div>'}</div></section>
      <section class="panel"><div class="panel-h"><h2>Health</h2></div><div>
        <div class="strow"><b>Price feed</b><span class="${st.ok ? 'up' : 'down'}">${st.ok ? 'Working' : 'Delayed'} · checked ${dur(st.poll_age)} ago</span></div>
        <div class="strow"><b>Last check</b><span class="t2">${st.poll.symbols} symbols in ${st.poll.seconds ?? '—'}s, ${st.poll.failed} failed</span></div>
        <div class="strow"><b>Errors (last hour)</b><span class="${st.errors_last_hour ? 'down' : 't2'}">${st.errors_last_hour}</span></div>
        <div class="strow"><b>Email</b><span class="${st.email ? 'up' : 't3'}">${st.email ? 'Set up' : 'Not set up'}</span></div>
        <div class="strow"><b>Database</b><span class="t2">${esc(st.database)}</span></div>
        <div class="strow"><b>Server up for</b><span class="t2">${dur(st.uptime)}</span></div>
        <div class="strow"><b>Earnings dates known</b><span class="t2">${st.earnings_known}</span></div></div></section>
    </div>
    <section class="panel" style="margin-top:16px"><div class="panel-h"><h2>${icon('activity')}Practice trading</h2><span class="t3" style="font-size:13px" id="admPaperSum"></span></div><div id="admPaper"><div class="empty">Loading…</div></div></section>
    <section class="panel" style="margin-top:16px"><div class="panel-h"><h2>Recent sign-ins</h2><span class="t3" style="font-size:13px">newest first · updates every minute</span></div><div class="scroll-x"><table class="adm-users">
      <thead><tr><th class="label">When</th><th class="label">Name</th><th class="label">Email</th><th class="label">Device</th><th class="label">What</th></tr></thead>
      <tbody>${(A.signins || []).length ? A.signins.map(s => `<tr><td class="t2" title="${new Date(s.ts * 1000).toLocaleString()}">${ago(s.ts)}</td><td>${esc(s.name)}</td><td class="t2">${s.guest ? '<span class="chip">Guest</span>' : esc(s.email)}</td><td class="t2">${esc(s.device)}</td><td>${s.new_account ? '<span class="chip up">New account</span>' : 'Signed in'}${s.active ? '' : ' <span class="t3">(signed out)</span>'}</td></tr>`).join('') : '<tr><td colspan="5"><div class="empty">No sign-ins yet.</div></td></tr>'}</tbody></table></div></section>
    <section class="panel" style="margin-top:16px"><div class="panel-h"><h2>Accounts</h2><span class="t3" style="font-size:13px">${A.users} (${A.guests || 0} guests)</span></div><div class="scroll-x"><table class="adm-users">
      <thead><tr><th class="label">Name</th><th class="label">Email</th><th class="label">Joined</th><th class="label">Last sign-in</th><th class="label r">Stocks</th><th class="label">Market</th></tr></thead>
      <tbody>${A.user_list.map(u => `<tr data-uid="${u.id}"><td>${esc(u.name)}${Date.now() / 1000 - u.created < 86400 ? ' <span class="chip up">New</span>' : ''}</td><td class="t2">${u.guest ? '<span class="chip">Guest</span>' : esc(u.email)}</td><td class="t2">${new Date(u.created * 1000).toLocaleDateString()}</td><td class="t2">${u.last_sign_in ? ago(u.last_sign_in) : '—'}</td><td class="r num">${u.stocks}</td><td>${u.market === 'IN' ? 'India' : 'US'}</td></tr>`).join('')}</tbody></table></div></section>
    ${A.security ? `<section class="panel" style="margin-top:16px"><div class="panel-h"><h2>${icon('shield')}Security</h2><span class="t3" style="font-size:13px">${A.security.failed_24h} wrong passwords · ${A.security.blocked_24h} blocked attempts in 24 h</span></div><div class="panel-b">${A.security.recent.length ? A.security.recent.map(e => `<div class="help">${new Date(e.ts * 1000).toLocaleString()} · ${e.kind === 'login_blocked' ? 'Blocked (too many tries)' : 'Wrong password'} · ${esc(e.who)}</div>`).join('') : '<div class="help">No failed sign-ins since the server started.</div>'}</div></section>` : ''}
    <section class="panel" style="margin-top:16px"><div class="panel-h"><h2>Recent errors</h2></div><div class="panel-b">${A.errors.length ? A.errors.slice().reverse().map(e => `<div class="help">${new Date(e.ts * 1000).toLocaleString()} · ${esc(e.msg)}</div>`).join('') : '<div class="help">None. All good.</div>'}</div></section></div>`;
  $('#admRefresh').onclick = loadAdmin;
  loadAdminPaper();
  const upd = $('#adminView .sub'); if (upd) upd.textContent = `Only you can open this page. Bookmark it: it isn't linked from the app. Updated ${new Date().toLocaleTimeString()}.`;
}
// refresh the admin numbers every minute, but never while you're typing or have a form filled in (that would wipe it)
function adminBusy() {
  const av = $('#adminView'); if (!av) return true;
  if ($('#modal')) return true;
  const ae = document.activeElement; if (ae && av.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
  return [...av.querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea')].some(el => el.value && el.value !== el.defaultValue);
}
async function refreshAdminQuietly() {
  const sc = document.scrollingElement, main = $('.main'), y1 = sc ? sc.scrollTop : 0, y2 = main ? main.scrollTop : 0;
  await loadAdmin();
  const back = () => { if (sc) sc.scrollTop = y1; if (main) main.scrollTop = y2; };
  back(); setTimeout(back, 600); setTimeout(back, 1500);   // the practice-trading section loads a moment later
}
setInterval(() => { if (location.pathname === '/admin' && $('#adminView') && document.visibilityState === 'visible' && !adminBusy()) refreshAdminQuietly(); }, 60000);

async function renderAdminPage() {
  closeStream();
  root.innerHTML = `<div class="adminpage"><header class="adm-head"><a class="brand" href="/"><img src="/icon.svg" alt="">StockPulse</a><span class="pill">Admin</span>
    <div class="spacer"></div><a class="btn quiet sm" href="/">Open app</a><a class="btn quiet sm" href="/status" target="_blank" rel="noopener">Status</a>
    <button class="btn quiet sm" id="admOut">${icon('logout')}Sign out</button></header><main class="adm-main" id="view"></main></div>`;
  $('#admOut').onclick = async () => { await api('/api/auth/logout', { body: {} }); ME = null; renderAuth('login'); };
  if (!ME.admin) { $('#view').innerHTML = `<div class="empty"><h3>This page is only for the site owner</h3><a href="/">Back to StockPulse</a></div>`; return; }
  loadAdmin();
}

/* ================================================================ STATUS PAGE (public, /status) */
async function renderStatus() {
  let s;
  try { s = await (await fetch('/api/status')).json(); } catch { s = null; }
  const ok = s && s.ok;
  root.innerHTML = `<div class="statuspage"><a class="brand" href="/" style="color:var(--text);text-decoration:none"><img src="/icon.svg" alt="">StockPulse</a>
    <div class="sthead"><span class="stdot ${ok ? '' : 'bad'}"></span><div><div class="big">${!s ? 'Status unavailable' : ok ? 'All systems working' : 'Prices are delayed'}</div>
      <div class="t3" style="font-size:13px">${s ? `Prices last checked ${dur(s.poll_age)} ago · updates every 30 seconds while a market is open` : 'Could not reach the server.'}</div></div></div>
    ${s ? `<section class="panel">
      ${Object.values(s.markets).map(m => `<div class="strow"><b>${esc(m.name)} market</b><span class="${m.open ? 'up' : 't2'}">${m.open ? 'Open' : 'Closed'}${m.next_change ? (m.open ? ' · closes ' : ' · opens ') + new Date(m.next_change * 1000).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : ''}</span></div>`).join('')}
      <div class="strow"><b>Price feed</b><span class="${ok ? 'up' : 'down'}">${ok ? 'Working' : 'Delayed'} · ${s.poll.symbols} symbols, ${s.poll.failed} failed last check</span></div>
      <div class="strow"><b>Opportunity scanner</b><span class="t2">${s.last_scan ? 'ran ' + ago(s.last_scan) : 'starting'}</span></div>
      <div class="strow"><b>News check</b><span class="t2">${s.last_news ? 'ran ' + ago(s.last_news) : 'starting'}</span></div>
      <div class="strow"><b>Errors in the last hour</b><span class="${s.errors_last_hour > 10 ? 'down' : 't2'}">${s.errors_last_hour}</span></div>
      <div class="strow"><b>Email alerts</b><span class="t2">${s.email ? 'Available' : 'Not set up'}</span></div>
      <div class="strow"><b>Server up for</b><span class="t2">${dur(s.uptime)}</span></div></section>` : ''}
    <p class="note">Market data comes from Yahoo Finance's public feed; some exchanges are delayed about 15 minutes. This page refreshes every 30 seconds. <a href="/">Back to StockPulse</a></p></div>`;
}

/* ================================================================ BOOT */
setInterval(() => { if (S && route === 'watchlist' && $('#upd')) $('#upd').textContent = `Prices updated ${ago(S.last_poll)}`; }, 15000);
(async () => {
  if (location.pathname === '/status') { renderStatus(); setInterval(renderStatus, 30000); return; }
  // wait until every script on the page has loaded, so their add-ons are in place before the first screen is drawn
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
  try { CFG = { ...CFG, ...(await (await fetch('/api/auth/config')).json()) }; } catch {}
  const reset = PARAMS.get('reset');
  if (reset) return renderReset(reset);
  try { const r = await fetch('/api/auth/me'); if (r.ok) { ME = (await r.json()).user; if (location.pathname === '/admin') renderAdminPage(); else startApp(); return; } } catch {}
  renderAuth(location.pathname === '/signup' || location.pathname.startsWith('/join/') || location.hash === '#/signup' || PARAMS.has('invite') || PENDING_LIST ? 'signup' : 'login');
})();
