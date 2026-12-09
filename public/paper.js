/* StockPulse Paper: a separate practice-trading site. Pretend money, real prices. Shares the StockPulse account. */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = $('#root');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SYM = { USD: '$', INR: '₹' };
const money = (v, cur = 'USD', d = 2) => v == null || isNaN(v) ? '—' : (v < 0 ? '−' : '') + SYM[cur] + Math.abs(v).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const smoney = (v, cur) => v == null ? '—' : (v > 0 ? '+' : '') + money(v, cur);
const pct = v => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%';
const dir = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
const num = (v, d = 6) => v == null ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: d });
const NAMES = { 'GC=F': 'Gold', 'SI=F': 'Silver', 'HG=F': 'Copper', 'CL=F': 'Crude oil', 'PL=F': 'Platinum', 'NG=F': 'Natural gas', 'PA=F': 'Palladium', 'BZ=F': 'Brent oil', 'ALI=F': 'Aluminium' };
const label = s => NAMES[s] || String(s).replace(/\.NS$|-USD$/, '');
const acctOf = s => /\.(NS|BO)$/.test(s) ? 'INR' : 'USD';
const whole = s => !/(-USD|=F)$/.test(s);
const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const I = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-3-5-3.5-5-1.2C7 7 9.5 7 12 7zm0 0c1.5-3 5-3.5 5-1.2C17 7 14.5 7 12 7z"/>',
  logo: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  back: '<path d="M15 18l-6-6 6-6"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', trade: '<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>', dl: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
};
Object.assign(I, { target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.1 0-2.1-.5-2.6-1.5M12 6.5v11"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8.5 10L6 3h4l2 4 2-4h4l-2.5 7"/>', trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-6 6-6 9-1-1-2-2-2-4-2 2-3 4-3 7 0 4 4 7 9 7z"/>' });
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

async function api(path, opts = {}) {
  const r = await fetch(path, { method: opts.body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-StockPulse': '1' }, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' });
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && !path.startsWith('/api/auth/')) { renderAuth(); throw new Error('Please sign in'); }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong'), { status: r.status });
  return j;
}
function toast(title, body = '', level = 'info') {
  const el = document.createElement('div'); el.className = 'toast ' + level;
  el.innerHTML = `<b>${esc(title)}</b>${body ? `<span>${esc(body)}</span>` : ''}`;
  $('#toasts').prepend(el); setTimeout(() => el.remove(), 6000);
}

/* ---------------------------------------------------------------- sign in */
let CFG = {}, ME = null;
function renderAuth(step, ticket) {
  ME = null;
  root.innerHTML = `<div class="pp-auth"><div class="pp-hero">
      <div class="pp-brand big">${icon('logo')}StockPulse <span>Paper</span></div>
      <h1>Make your first trade before you risk your first rupee.</h1>
      <p>You get <b>$10,000</b> for US stocks, crypto and commodities and <b>₹1,00,000</b> for Indian stocks, at today's real prices. If it goes wrong, press reset.</p>
      <ul class="examples"><li>Buy 5 Infosys shares and watch what a 3% drop really feels like.</li><li>Set a stop-loss at −8% and see it sell for you.</li><li>Write down why you bought, then check a month later if you were right.</li></ul>
      <div class="pp-snap" aria-label="Example practice account"><div><span class="label">Practice account</span><b>₹1,04,280</b></div><div><span class="label">Since you started</span><b class="up">+4.28%</b></div>
        <div class="wide"><span>NIFTY 50 over the same time: +1.9%</span><span class="up">You're ahead</span></div></div>
    </div>
    <form class="card pp-card" id="aForm" novalidate>${step === 'code' ? `
      <h2>Enter your code</h2><p class="t2">The 6-digit code from your authenticator app (or a backup code).</p>
      <div class="formerr hidden" id="aErr"></div>
      <label class="field"><span>Code</span><input class="input num" name="code" inputmode="numeric" autocomplete="one-time-code" required></label>
      <button class="btn primary wide">Sign in</button>` : `
      <h2>Sign in</h2><p class="t2">Use your StockPulse account. Your practice money is saved to it.</p>
      <div class="formerr hidden" id="aErr"></div>
      <label class="field"><span>Email</span><input class="input" name="email" type="email" autocomplete="email" required></label>
      <label class="field"><span>Password</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>
      <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <button class="btn primary wide">Sign in</button>
      <button type="button" class="btn wide" id="guest" style="margin-top:10px">Try it as a guest</button>
      ${CFG.google ? '<a class="btn wide" style="margin-top:10px" href="/auth/google">Continue with Google</a>' : ''}
      <p class="t2 small" style="text-align:center;margin-top:16px">No account? <a href="/signup">Create a free StockPulse account</a></p>`}
    </form></div>`;
  const f = $('#aForm');
  const err = m => { $('#aErr').textContent = m; $('#aErr').classList.remove('hidden'); };
  if ($('#guest')) $('#guest').onclick = async () => { try { await api('/api/auth/guest', { body: { ft: CFG.ft, website: f.website.value } }); boot(); } catch (e) { err(e.message); } };
  f.onsubmit = async e => {
    e.preventDefault();
    try {
      if (step === 'code') { await api('/api/auth/login2', { body: { ticket, code: f.code.value } }); return boot(); }
      const r = await api('/api/auth/login', { body: { email: f.email.value.trim(), password: f.password.value, remember: true } });
      if (r.need_code) return renderAuth('code', r.ticket);
      boot();
    } catch (x) { err(x.message); }
  };
}

/* ---------------------------------------------------------------- shell */
let P = null, ACCT = store.get('pp_acct', 'USD'), page = 'home', tradeSym = null, timer = 0;
const PAGES = [['home', 'Dashboard', 'home'], ['trade', 'Trade', 'trade'], ['options', 'Options', 'layers'], ['orders', 'Orders', 'clock'], ['leaders', 'Challenges', 'trophy'], ['replay', 'Replay', 'rewind'], ['journal', 'Journal', 'book'], ['report', 'Report', 'chart'], ['history', 'History', 'list'], ['how', 'Help', 'help']];
function shell() {
  root.innerHTML = `<header class="pp-top"><a class="pp-brand" href="#/home">${icon('logo')}StockPulse <span>Paper</span></a>
      <span class="pp-badge">Practice money</span>
      <nav class="pp-nav">${PAGES.map(([k, l, i]) => `<a href="#/${k}" data-p="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</nav>
      <div class="spacer"></div>
      <a class="btn quiet sm pp-back" href="/">${icon('back')}<span>StockPulse alerts</span></a>
      <span class="pp-me" title="${esc(ME.email)}">${esc((ME.name || '?').slice(0, 1).toUpperCase())}</span></header>
    ${ME.guest ? `<div class="pp-guest">You're trying this as a guest. <a href="/#/account">Save your account</a> to keep your practice money.</div>` : ''}
    <div class="pp-annwrap" id="ppAnn"></div>
    <main class="pp-main" id="view"></main>
    <nav class="pp-tabbar">${PAGES.slice(0, 5).map(([k, l, i]) => `<a href="#/${k}" data-p="${k}">${icon(i)}<span>${l}</span></a>`).join('')}<button type="button" class="pp-moreb" id="ppMore" aria-expanded="false">${icon('dots')}<span>More</span></button></nav>
    <div class="pp-moremenu hidden" id="ppMoreMenu">${PAGES.slice(5).map(([k, l, i]) => `<a href="#/${k}" data-p="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</div>`;
  $('#ppMore').onclick = e => { e.stopPropagation(); const m = $('#ppMoreMenu'); m.classList.toggle('hidden'); $('#ppMore').setAttribute('aria-expanded', !m.classList.contains('hidden')); };
  document.addEventListener('click', () => $('#ppMoreMenu')?.classList.add('hidden'));
}
function onRoute() {
  const m = location.hash.match(/^#\/(\w+)(?:\/(.+))?/) || [];
  page = PAGES.some(p => p[0] === m[1]) ? m[1] : 'home';
  if (page === 'trade' && m[2]) tradeSym = decodeURIComponent(m[2]).toUpperCase();
  if (page === 'leaders' && m[2] && m[2].startsWith('join/')) pendingJoin = m[2].slice(5).toUpperCase().replace(/[^A-Z0-9]/g, '');
  $$('[data-p]').forEach(a => a.classList.toggle('on', a.dataset.p === page));
  $('#ppMore')?.classList.toggle('on', PAGES.slice(5).some(p => p[0] === page)); $('#ppMoreMenu')?.classList.add('hidden');
  render(true);
  scrollTo(0, 0);
}
addEventListener('hashchange', () => ME && onRoute());
async function refresh(full) {
  try { P = await api('/api/paper'); } catch { return; }
  render(!!full);
}
function render(full) {
  const v = $('#view'); if (!v) return;
  if (!P) { v.innerHTML = '<div class="empty">Loading your practice account…</div>'; return; }
  if (page === 'home') home(v);
  else if (page === 'trade') { if (full || !$('#tForm')) trade(v); else paintTradeQuote(); }
  else if (page === 'history') history_(v);
  else if (page === 'leaders') { if (full) leaders(v); }
  else if (page === 'how') how(v);
  else if (page === 'journal') { if (full) journal(v); }
  else if (page === 'report') { if (full) report(v); }
  else if (page === 'orders') ordersPage(v);
  else if (page === 'options') { if (full || !$('#opView')) optionsPage(v); else paintOptPositions(); }
  else if (page === 'replay') { if (full || !$('#rpView')) replay(v); }
  if (page === 'home' || full) checkNewBadges();
  checkGifts();
}
const A = () => P.accounts[ACCT];
const acctSwitch = () => `<div class="seg pp-acct">${[['USD', 'US, crypto & commodities ($)'], ['INR', 'India (₹)']].map(([k, l]) => `<button data-acct="${k}" class="${ACCT === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function bindAcct() { $$('[data-acct]').forEach(b => b.onclick = () => { ACCT = b.dataset.acct; store.set('pp_acct', ACCT); render(true); }); }

/* ---------------------------------------------------------------- dashboard */
function home(v) {
  const a = A(), c = ACCT;
  v.innerHTML = `<div class="pp-head"><div><h1>Your practice account</h1><p class="t2">Pretend money, real prices. Started ${new Date(a.created * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })} with ${money(a.start, c, 0)}.</p></div><div class="pp-headr">${booksSwitch()}${acctSwitch()}</div></div>
    <div class="pp-stats">
      <div class="pp-stat main"><div class="label">Total value</div><div class="v num">${money(a.value, c)}</div><div class="s ${dir(a.pl)} num">${smoney(a.pl, c)} (${pct(a.pl_pct)}) all time</div></div>
      <div class="pp-stat"><div class="label">Cash to spend</div><div class="v num">${money(Math.max(0, a.free_cash ?? a.cash), c)}</div>${a.short_value ? `<div class="s t3">${money(a.cash - Math.max(0, a.free_cash), c)} held back for your short sales</div>` : ''}</div>
      <div class="pp-stat"><div class="label">Invested</div><div class="v num">${money(a.invested, c)}</div></div>
      <div class="pp-stat"><div class="label">Today</div><div class="v num ${dir(a.day_pl)}">${smoney(a.day_pl, c)}</div></div>
      <div class="pp-stat"><div class="label">Highest ever</div><div class="v num">${money(a.peak, c)}</div><div class="s ${a.from_peak_pct > -0.01 ? 'up' : 't3'}">${a.from_peak_pct > -0.01 ? 'That\'s right now!' : `${new Date(a.peak_ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' })} · now ${Math.abs(a.from_peak_pct).toFixed(1)}% below`}</div></div>
      <div class="pp-stat"><div class="label">Closed trades</div><div class="v num">${a.wins + a.losses}</div><div class="s t3">${a.wins} won · ${a.losses} lost${a.wins + a.losses ? ` · ${smoney(a.realized, c)}` : ''}</div></div>
    </div>
    ${badgesPanel()}
    <section class="panel"><div class="panel-h"><h2>Account value over time</h2><div class="spacer"></div><span class="t3 small" id="benchTxt"></span></div><div class="panel-b"><canvas id="eq" class="pp-chart"></canvas>${a.equity.length < 2 && (a.intraday || []).length < 8 ? '<p class="t3 small" style="margin:8px 0 0">The curve fills in as time passes. It records your value every 15 minutes.</p>' : ''}</div></section>
    <section class="panel" style="margin-top:20px"><div class="panel-h"><h2>What you own</h2><div class="spacer"></div>${a.positions.length ? `<button class="btn danger sm" id="sellEvery">Sell everything</button>` : ''}<a class="btn sm" href="#/history">${icon('list')}History</a><a class="btn primary sm" href="#/trade">${icon('trade')}Trade</a></div>
      ${a.positions.length ? `<div class="scroll-x"><table><thead><tr><th class="label">Holding</th><th class="label r">Quantity</th><th class="label r">Avg cost</th><th class="label r">Price</th><th class="label r">Today</th><th class="label r">Value</th><th class="label r">Profit / loss</th><th></th></tr></thead><tbody>
      ${a.positions.map(p => `<tr><td><b class="mono">${esc(label(p.symbol))}</b>${p.short ? ' <span class="chip down">Short</span>' : ''}<div class="t3 small">${esc(p.name)}</div></td><td class="r num">${num(p.qty)}</td><td class="r num">${money(p.avg, c)}</td><td class="r num">${money(p.price, c)}</td>
        <td class="r num ${dir(p.change_pct)}">${pct(p.change_pct)}</td><td class="r num">${money(p.value, c)}</td><td class="r num ${dir(p.pl)}">${smoney(p.pl, c)}<div class="small">${pct(p.pl_pct)}</div></td>
        <td class="r" style="white-space:nowrap">${p.short ? `<a class="btn sm" href="#/trade/${encodeURIComponent(p.symbol)}" data-side-preset="cover" data-sym="${esc(p.symbol)}">Cover</a> <button class="btn sm danger" data-sellall="${esc(p.symbol)}">Cover all</button>`
          : `<a class="btn sm" href="#/trade/${encodeURIComponent(p.symbol)}">Buy / sell</a> <a class="btn sm" href="#/trade/${encodeURIComponent(p.symbol)}" data-stop="${esc(p.symbol)}" title="Sell automatically if the price falls to a level you choose">Stop-loss</a> <button class="btn sm danger" data-sellall="${esc(p.symbol)}">Sell all</button>`}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><h3>You don't own anything yet</h3><p>Pick a stock, coin or commodity and make your first practice trade. Not sure what to pick? Look at <a href="/#/opportunities">today's ideas</a> or the <a href="/#/tools/screener">stock finder</a>.</p><a class="btn primary" href="#/trade">Make a trade</a></div>`}</section>
    ${a.orders.length ? `<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Waiting orders</h2></div><div class="scroll-x"><table><tbody>
      ${a.orders.map(o => `<tr><td><b class="mono">${esc(label(o.symbol))}</b></td><td>${o.type === 'trail' ? 'Trailing stop: sell' : o.type === 'stop' ? 'Stop-loss: sell' : o.side === 'buy' ? 'Buy' : 'Sell'} ${num(o.qty)}</td><td class="t2">${o.type === 'trail' ? `if it falls ${o.trail_pct}% from its top · now <b class="num">${money(o.price, c)}</b>` : `when price ${o.side === 'buy' || o.type === 'stop' ? 'falls to' : 'rises to'} <b class="num">${money(o.price, c)}</b>`}</td><td class="t3 small">${new Date(o.ts * 1000).toLocaleDateString()}</td><td class="r" style="white-space:nowrap"><button class="btn sm" data-edit="${o.id}">Edit</button> <button class="btn quiet sm" data-cancel="${o.id}">Cancel</button></td></tr>`).join('')}</tbody></table></div></section>` : ''}
    ${riskPanel(a, c)}
    ${recurringPanel(a, c)}
    <p class="note">Practice only. Nothing here is real money and no real orders are placed. Prices refresh every 30 seconds.</p>
    ${links()}`;
  bindAcct(); bindBooks(); bindRecurring();
  $$('[data-side-preset]').forEach(b => b.onclick = () => { SIDE_PRESET = b.dataset.sidePreset; });
  $$('[data-sellall]').forEach(b => b.onclick = () => sellAll(b.dataset.sellall));
  $$('[data-stop]').forEach(b => b.onclick = () => { STOP_PRESET = b.dataset.stop; });
  if ($('#sellEvery')) $('#sellEvery').onclick = () => sellAll(null);
  $$('[data-cancel]').forEach(b => b.onclick = async () => { P = await api('/api/paper/cancel', { body: { id: b.dataset.cancel } }); render(true); toast('Order cancelled'); });
  $$('[data-edit]').forEach(b => b.onclick = () => editOrder(b.dataset.edit));
  const hr = (a.intraday || []).map(e => e[1]);
  let eq = a.equity.length >= 14 || hr.length < 3 ? (a.equity.length ? a.equity.map(e => e[1]) : [a.start]) : hr;
  const useHr = !(a.equity.length >= 14 || hr.length < 3);
  let ts = useHr ? a.intraday.map(e => e[0] * 1000) : a.equity.map(e => Date.parse(e[0] + 'T20:00:00Z'));
  if (eq.length === 1) { eq = [a.start, a.value]; ts = [a.created * 1000, Date.now()]; } else if (a.value !== eq[eq.length - 1]) { eq = eq.concat([a.value]); ts = ts.concat([Date.now()]); }
  if (!ts.length || ts.length !== eq.length) ts = eq.map((_, i) => a.created * 1000 + i / Math.max(1, eq.length - 1) * (Date.now() - a.created * 1000));
  const draw = ov => lineChart($('#eq'), eq, a.start, null, v => 'Highest ' + money(v, c), ov);
  draw(null);
  benchOverlay(c, ts, a).then(r => { if (!r || !$('#eq') || ACCT !== c) return; draw(r.line);
    $('#benchTxt').innerHTML = `<span class="pp-legend"><i class="me"></i>You <b class="num ${dir(a.pl_pct)}">${pct(a.pl_pct)}</b></span><span class="pp-legend"><i class="mk"></i>${esc(r.name)} <b class="num ${dir(r.ret)}">${pct(r.ret)}</b></span> since you started`; });
}

async function sellAll(sym) {
  const a = A(), c = ACCT, list = sym ? a.positions.filter(p => p.symbol === sym) : a.positions;
  const worth = list.reduce((t, p) => t + p.value, 0);
  if (!confirm(sym ? `Sell all ${num(list[0].qty)} ${label(sym)} for about ${money(worth, c)}?` : `Sell all ${list.length} holdings in this account for about ${money(worth, c)}? Waiting sell orders for them are cancelled too.`)) return;
  try { const r = await api('/api/paper/sellall', { body: { account: c, symbol: sym || undefined } }); P = r; toast(r.message, 'Practice trade, not real money.'); render(true); }
  catch (x) { toast('Could not sell', x.message, 'high'); }
}

/* ---------------------------------------------------------------- charts */
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/* smooth curve through the points that never overshoots them (monotone cubic) */
function curveThrough(g, p) {
  const n = p.length; g.moveTo(p[0][0], p[0][1]);
  if (n < 3) { for (let i = 1; i < n; i++) g.lineTo(p[i][0], p[i][1]); return; }
  const m = [], t = [];
  for (let i = 0; i < n - 1; i++) m.push((p[i + 1][1] - p[i][1]) / ((p[i + 1][0] - p[i][0]) || 1));
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (!m[i]) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    g.bezierCurveTo(p[i][0] + h, p[i][1] + t[i] * h, p[i + 1][0] - h, p[i + 1][1] - t[i + 1] * h, p[i + 1][0], p[i + 1][1]);
  }
}
function lineChart(cv, vals, base, labels, peakLabel, overlay) {
  if (!cv || !vals.length) return;
  const ov = overlay && overlay.length === vals.length ? overlay : null;
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const all = ov ? vals.concat(ov.filter(v => v != null)) : vals;
  const lo = Math.min(...all, base ?? Infinity), hi = Math.max(...all, base ?? -Infinity), pad = (hi - lo) * 0.12 || hi * 0.01 || 1;
  const y = v => H - 8 - (v - (lo - pad)) / (hi - lo + 2 * pad) * (H - 16), x = i => vals.length === 1 ? W / 2 : 4 + i / (vals.length - 1) * (W - 8);
  const up = vals[vals.length - 1] >= (base ?? vals[0]), col = css(up ? '--up' : '--down');
  if (base != null) { g.strokeStyle = css('--line'); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, y(base)); g.lineTo(W, y(base)); g.stroke(); g.setLineDash([]); }
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, col + '33'); grad.addColorStop(1, col + '00');
  const pts = vals.map((v, i) => [x(i), y(v)]);
  g.beginPath(); curveThrough(g, pts); g.lineTo(x(vals.length - 1), H); g.lineTo(x(0), H); g.closePath(); g.fillStyle = grad; g.fill();
  if (ov) { const op = ov.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean);
    if (op.length > 1) { g.beginPath(); curveThrough(g, op); g.strokeStyle = css('--text-3'); g.lineWidth = 1.5; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); } }
  g.beginPath(); curveThrough(g, pts); g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
  if (peakLabel && vals.length > 1) {
    const mi = vals.indexOf(Math.max(...vals)), px = x(mi), py = y(vals[mi]);
    g.fillStyle = css('--surface'); g.beginPath(); g.arc(px, py, 5.5, 0, 7); g.fill();
    g.strokeStyle = css('--text'); g.lineWidth = 2; g.beginPath(); g.arc(px, py, 4, 0, 7); g.stroke();
    g.font = '600 12px "IBM Plex Mono", monospace'; const t = peakLabel(vals[mi]), tw = g.measureText(t).width;
    g.fillStyle = css('--text'); g.fillText(t, Math.max(4, Math.min(px - tw / 2, W - tw - 4)), Math.max(14, py - 12));
  }
}

/* ---------------------------------------------------------------- trade */
let Q = null, side = 'buy', otype = 'market', qmode = 'qty', STOP_PRESET = null, SIDE_PRESET = null;
function trade(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>Trade</h1><p class="t2">Search for anything: US or Indian stocks (add .NS for NSE, e.g. TCS.NS), crypto like Bitcoin, or commodities like gold.</p></div></div>
    <div class="pp-trade"><section class="panel"><div class="panel-b">
      <div class="pp-search"><input class="input" id="sym" placeholder="Search: Apple, Reliance, Bitcoin, Gold…" autocomplete="off" value="${esc(tradeSym || '')}"><div class="suggest hidden" id="sug"></div></div>
      <div class="pp-picks">${['AAPL', 'NVDA', 'TSLA', 'RELIANCE.NS', 'TCS.NS', 'BTC-USD', 'ETH-USD', 'GC=F', 'SI=F'].map(s => `<button class="chip mono" data-pick="${s}">${esc(label(s))}</button>`).join('')}</div>
      <div id="quote"></div></div></section>
    <section class="panel"><form class="panel-b" id="tForm">
      <div class="seg pp-side"><button type="button" data-side="buy">Buy</button><button type="button" data-side="sell">Sell</button><button type="button" data-side="short" title="Bet that the price will fall">Short</button><button type="button" data-side="cover" id="coverBtn" title="Buy back shares you shorted">Cover</button></div>
      <p class="pp-shorthelp hidden" id="shortHelp"></p>
      <label class="field"><span>Order type</span><select class="input" id="otype"><option value="market">Market: buy or sell now at the current price</option><option value="limit">Limit: only at a price I choose</option><option value="stop">Stop-loss: sell if the price falls to…</option><option value="trail">Trailing stop: sell if it falls a % from its highest price</option><option value="bracket">Bracket: buy now, with a target and a stop-loss</option></select></label>
      <label class="field hidden" id="pxRow"><span id="pxLbl">Price</span><input class="input num" id="px" type="number" step="any" min="0"></label>
      <div class="pp-br hidden" id="brRow"><div class="pp-br2"><label class="field"><span>Take profit at <span class="t3">(target)</span></span><input class="input num" id="brT" type="number" step="any" min="0"></label>
        <label class="field"><span>Cut the loss at <span class="t3">(stop-loss)</span></span><input class="input num" id="brS" type="number" step="any" min="0"></label></div>
        <p class="t3 small" id="brHelp">Buys now. Then whichever price is reached first sells all of these shares, and the other order is cancelled.</p></div>
      <div class="seg" id="qmode" style="margin-bottom:10px"><button type="button" data-q="qty">Quantity</button><button type="button" data-q="amt">Amount of money</button></div>
      <label class="field"><span id="qLbl">How many</span><input class="input num" id="qty" type="number" step="any" min="0" placeholder="e.g. 5"></label>
      <button type="button" class="pp-max hidden" id="maxBtn"></button>
      <label class="field"><span>Why are you making this trade? <span class="t3">(optional, goes in your journal)</span></span><textarea class="input" id="note" rows="2" maxlength="300" placeholder="e.g. Results were strong and the price dipped"></textarea></label>
      <label class="pp-costs"><input type="checkbox" id="costsOn"><span><b>Charge real-life costs</b><span class="t3 small">Brokerage, taxes and exchange fees, like a real broker. Makes your profit true to life.</span></span></label>
      <div class="pp-est" id="est"></div>
      <button class="btn primary wide" id="go" disabled>Choose something to trade</button>
      <p class="t3 small" style="margin:12px 0 0">Want alerts when it hits your price? <a href="/">Add it to your StockPulse watchlist</a>. Practice money only. Real prices from Yahoo Finance (some delayed ~15 min). Market orders fill straight away, even when the market is closed, at the last price.</p>
    </form></section></div>`;
  const inp = $('#sym'), sug = $('#sug'); let t = 0;
  inp.oninput = () => { clearTimeout(t); const q = inp.value.trim(); if (!q) { sug.classList.add('hidden'); return; }
    t = setTimeout(async () => { try { const r = await api('/api/search?q=' + encodeURIComponent(q));
      sug.innerHTML = r.slice(0, 7).map(x => `<button type="button" data-s="${esc(x.symbol)}"><b class="mono">${esc(x.symbol)}</b><span>${esc(x.name)}</span><i>${esc(x.exch)}</i></button>`).join('') || '<div class="help" style="padding:10px">No matches</div>';
      sug.classList.remove('hidden'); $$('[data-s]', sug).forEach(b => b.onmousedown = e => { e.preventDefault(); pick(b.dataset.s); }); } catch {} }, 220); };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pick(inp.value.trim().toUpperCase()); } };
  inp.onblur = () => setTimeout(() => sug.classList.add('hidden'), 150);
  $$('[data-pick]').forEach(b => b.onclick = () => pick(b.dataset.pick));
  $$('[data-side]').forEach(b => b.onclick = () => { side = b.dataset.side; if ((side === 'buy' && (otype === 'stop' || otype === 'trail')) || (side === 'sell' && otype === 'bracket') || side === 'short' || side === 'cover') otype = 'market'; paintForm(); });
  $$('[data-q]').forEach(b => b.onclick = () => { qmode = b.dataset.q; paintForm(); });
  $('#otype').onchange = e => { otype = e.target.value; if (otype !== 'market' && (side === 'short' || side === 'cover')) side = otype === 'bracket' ? 'buy' : 'sell';
    if (otype === 'stop' || otype === 'trail') side = 'sell'; if (otype === 'trail' && !$('#px').value) $('#px').value = 10; if (otype === 'bracket') { side = 'buy'; presetBracket(true); } paintForm(); };
  $('#qty').oninput = paintForm; $('#px').oninput = paintForm; $('#brT').oninput = paintForm; $('#brS').oninput = paintForm;
  $('#costsOn').checked = !!P.costs;
  $('#costsOn').onchange = async e => { try { P = await api('/api/paper/costs', { body: { on: e.target.checked } }); toast(e.target.checked ? 'Real-life costs are on' : 'Real-life costs are off', e.target.checked ? 'Each trade now pays brokerage, taxes and fees, shown before you place it.' : 'Trades are free again.'); } catch (x) { e.target.checked = !e.target.checked; toast('Not changed', x.message, 'high'); } paintForm(); };
  $('#maxBtn').onclick = () => { const a = A(), pos = Q && a.positions.find(p => p.symbol === Q.symbol);
    qmode = 'qty';
    if (side === 'sell' && pos && pos.qty > 0) $('#qty').value = pos.qty;
    else if (side === 'cover' && pos && pos.qty < 0) $('#qty').value = -pos.qty;
    else if (side === 'short' && Q) { const px = Q.live || Q.price, fc = Math.max(0, a.free_cash ?? a.cash); $('#qty').value = whole(Q.symbol) ? Math.floor(fc / px) : Math.floor(fc / px * 1e6) / 1e6; }
    else if (side === 'buy' && Q) { const px = otype === 'market' || otype === 'bracket' ? Q.live || Q.price : +$('#px').value || Q.live, fc = Math.max(0, a.free_cash ?? a.cash);
      let q = whole(Q.symbol) ? Math.floor(fc / px) : Math.floor(fc / px * 1e6) / 1e6;
      if (P.costs) { if (whole(Q.symbol)) { while (q > 0 && q * px + charges(ACCT, Q.symbol, 'buy', q, px).total > a.cash) q--; } else q = Math.floor(a.cash / (px * 1.0025) * 1e6) / 1e6; }
      $('#qty').value = q; }
    paintForm(); };
  $('#tForm').onsubmit = submit;
  paintForm();
  if (tradeSym) pick(tradeSym);
}
async function pick(sym) {
  if (!sym) return;
  tradeSym = sym.toUpperCase(); $('#sym').value = tradeSym; $('#sug').classList.add('hidden');
  if (location.hash !== '#/trade/' + encodeURIComponent(tradeSym)) history.replaceState(null, '', '#/trade/' + encodeURIComponent(tradeSym));
  ACCT = acctOf(tradeSym); store.set('pp_acct', ACCT);
  $('#quote').innerHTML = '<div class="help" style="padding:16px 0">Getting the price…</div>';
  try {
    const h = await api(`/api/history/${encodeURIComponent(tradeSym)}?range=1mo`);
    if (!h.c || !h.c.length) throw new Error('No price data for ' + tradeSym);
    const c = h.c.filter(v => v != null);
    Q = { symbol: tradeSym, price: c[c.length - 1], first: c[0], closes: c };
    if (qmode === 'amt' && whole(tradeSym)) qmode = 'qty';
    if (SIDE_PRESET) { side = SIDE_PRESET; otype = 'market'; qmode = 'qty'; SIDE_PRESET = null; }
    if (STOP_PRESET === tradeSym) {   // came from a holding's Stop-loss button: fill in a sensible order
      const pos = A().positions.find(p => p.symbol === tradeSym);
      side = 'sell'; otype = 'stop'; qmode = 'qty';
      setTimeout(() => { if (pos) $('#qty').value = pos.qty; $('#px').value = (Math.min(pos ? pos.avg : Q.price, Q.price) * 0.92).toFixed(2); paintForm();
        toast('Stop-loss filled in', 'It will sell all your shares if the price falls 8% below what you paid. Change the price if you like, then press Place.'); }, 0);
      STOP_PRESET = null;
    }
  } catch (e) { Q = null; $('#quote').innerHTML = `<div class="formerr">${esc(e.message === 'Unknown symbol' ? `Couldn't find "${tradeSym}". Try the search box.` : e.message)}</div>`; paintForm(); return; }
  paintTradeQuote(); paintForm();
}
function paintTradeQuote() {
  if (!Q || !$('#quote')) return;
  const a = A(), pos = a.positions.find(p => p.symbol === Q.symbol), live = pos ? pos.price : Q.price; Q.live = live;
  const m = (live / Q.first - 1) * 100;
  $('#quote').innerHTML = `<div class="pp-q"><div><div class="pp-qs mono">${esc(label(Q.symbol))}</div><div class="t3 small mono">${esc(Q.symbol)}</div></div><div class="r"><div class="pp-qp num">${money(live, ACCT)}</div><div class="small ${dir(m)}">${pct(m)} this month</div></div></div>
    <canvas id="qc" class="pp-chart sm"></canvas>
    <div class="pp-own">${pos ? (pos.short ? `You’re short <b class="num">${num(-pos.qty)}</b> (<span class="${dir(pos.pl)}">${smoney(pos.pl, ACCT)}</span> so far)` : `You own <b class="num">${num(pos.qty)}</b> (worth ${money(pos.value, ACCT)}, <span class="${dir(pos.pl)}">${smoney(pos.pl, ACCT)}</span>)`) : "You don't own any yet."} · Cash to spend: <b class="num">${money(Math.max(0, a.free_cash ?? a.cash), ACCT)}</b></div>`;
  lineChart($('#qc'), Q.closes.concat([live]), Q.first);
}
function orderQty() {
  const n = +$('#qty').value || 0, px = otype === 'market' || otype === 'bracket' || otype === 'trail' ? Q?.live || Q?.price : +$('#px').value || Q?.live || 0;
  if (!Q || !px) return 0;
  const q = qmode === 'amt' ? n / px : n;
  return whole(Q.symbol) ? Math.floor(q) : Math.round(q * 1e6) / 1e6;
}
function paintForm() {
  $$('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === side));
  $('#tForm').classList.toggle('selling', side === 'sell' || side === 'short');
  const shortPos = Q && A().positions.find(p => p.symbol === Q.symbol && p.short);
  $('#coverBtn').classList.toggle('hidden', !shortPos && side !== 'cover');
  $('#shortHelp').classList.toggle('hidden', side !== 'short' && side !== 'cover');
  $('#shortHelp').innerHTML = side === 'short' ? '<b>Shorting</b> means selling shares you don’t own, hoping to buy them back cheaper later. You make money if the price <b>falls</b>. If it rises you lose, and there’s no limit to how high a price can go. You need cash at least equal to the amount you short.'
    : 'Buy back the shares you shorted. If the price is lower than when you shorted, you made a profit.';
  $('#otype').value = otype;
  $$('[data-q]').forEach(b => { b.classList.toggle('on', b.dataset.q === qmode); });
  $('#qLbl').textContent = qmode === 'amt' ? `How much money (${SYM[ACCT]})` : (Q && whole(Q.symbol) ? 'How many shares (whole numbers)' : 'How many');
  $('#pxRow').classList.toggle('hidden', otype === 'market' || otype === 'bracket');
  $('#brRow').classList.toggle('hidden', otype !== 'bracket');
  if (otype === 'bracket') presetBracket(false);
  $('#pxLbl').textContent = otype === 'trail' ? 'Sell if it falls this % from its highest price' : otype === 'stop' ? 'Sell if the price falls to' : side === 'buy' ? 'Buy when the price falls to' : 'Sell when the price rises to';
  const go = $('#go'), est = $('#est'), mb = $('#maxBtn');
  const posNow = Q && A().positions.find(p => p.symbol === Q.symbol);
  mb.classList.toggle('hidden', !Q || (side === 'sell' && !(posNow && posNow.qty > 0)) || (side === 'cover' && !(posNow && posNow.qty < 0)));
  mb.textContent = side === 'sell' ? `Sell all ${posNow ? num(posNow.qty) : ''}` : side === 'cover' ? `Cover all ${posNow ? num(-posNow.qty) : ''}` : side === 'short' ? 'Short as much as my cash allows' : 'Use all my cash';
  if (!Q) { go.disabled = true; go.textContent = 'Choose something to trade'; est.innerHTML = ''; return; }
  const q = orderQty(), px = otype === 'market' || otype === 'bracket' || otype === 'trail' ? Q.live || Q.price : +$('#px').value, a = A(), pos = a.positions.find(p => p.symbol === Q.symbol);
  const pays = side === 'buy' || side === 'cover', fc = Math.max(0, a.free_cash ?? a.cash);
  const ch = P.costs && q && px ? charges(ACCT, Q.symbol, pays ? 'buy' : 'sell', q, px) : null;
  const total = q * (px || 0) + (ch ? (pays ? ch.total : -ch.total) : 0);
  let warn = '';
  if (side === 'buy' && total > fc) warn = `That's more than your ${money(fc, ACCT)} cash${ch ? ' (including costs)' : ''}.`;
  if (side === 'buy' && pos && pos.short) warn = `You're short ${label(Q.symbol)}. Use Cover to buy it back.`;
  if (side === 'short' && pos && !pos.short) warn = `You own ${label(Q.symbol)}. Sell your shares before shorting it.`;
  else if (side === 'short' && q && px && q * px > fc) warn = `You can short up to about ${money(fc, ACCT)} with your cash.`;
  if (side === 'cover' && q > (pos && pos.short ? -pos.qty : 0)) warn = pos && pos.short ? `You're only short ${num(-pos.qty)}.` : `You haven't shorted ${label(Q.symbol)}.`;
  if (otype === 'trail') { const tp = +$('#px').value; if (!(tp >= 0.5 && tp <= 50)) warn = 'Pick a trailing distance between 0.5% and 50%.'; }
  if (otype === 'bracket' && q && px) { const t = +$('#brT').value, s = +$('#brS').value;
    if (!(t > px)) warn = `The target must be above today's price (${money(px, ACCT)}).`;
    else if (!(s > 0 && s < px)) warn = `The stop-loss must be below today's price (${money(px, ACCT)}).`;
    else $('#brHelp').innerHTML = `Buys now at about ${money(px, ACCT)}. Sells all of them at <b class="up">${money(t, ACCT)}</b> (${pct((t / px - 1) * 100)}, about ${smoney((t - px) * q, ACCT)}) or at <b class="down">${money(s, ACCT)}</b> (${pct((s / px - 1) * 100)}, about ${smoney((s - px) * q, ACCT)}), whichever comes first. The other order is then cancelled.`; }
  if (side === 'sell' && q > Math.max(0, pos?.qty || 0)) warn = pos && pos.short ? `You're short ${label(Q.symbol)}. Use Cover to buy it back.` : `You only own ${num(pos?.qty || 0)}.`;
  if (qmode === 'amt' && whole(Q.symbol) && q === 0 && +$('#qty').value) warn = "That's not enough for one whole share.";
  est.innerHTML = q && px ? `<div><span class="t2">${otype === 'trail' ? 'Sells for about' : pays ? 'You pay' : 'You get'} about</span><b class="num">${money(total, ACCT)}</b></div><div><span class="t2">Quantity</span><b class="num">${num(q)}</b></div>
    ${ch ? `<div title="${esc(ch.parts.map(p => p[0] + ': ' + money(p[1], ACCT)).join('\n'))}"><span class="t2">Costs ${side === 'buy' ? 'included' : 'taken off'}</span><b class="num">${money(ch.total, ACCT)}</b></div><div class="pp-chg t3 small">${ch.parts.map(p => `${esc(p[0])} ${money(p[1], ACCT)}`).join(' · ')}</div>` : ''}
    ${warn ? `<div class="formerr">${esc(warn)}</div>` : ''}` : '';
  go.disabled = !q || !px || !!warn;
  go.textContent = !q ? 'Enter an amount' : otype === 'bracket' ? `Buy ${num(q)} ${label(Q.symbol)} with target and stop-loss` : otype === 'market' ? `${{ buy: 'Buy', sell: 'Sell', short: 'Short', cover: 'Cover (buy back)' }[side]} ${num(q)} ${label(Q.symbol)}` : otype === 'trail' ? 'Place trailing stop' : `Place ${otype === 'stop' ? 'stop-loss' : 'limit'} order`;
}
async function submit(e) {
  e.preventDefault();
  const go = $('#go'); go.disabled = true;
  try {
    const r = await api('/api/paper/order', { body: { symbol: Q.symbol, side, type: otype, qty: orderQty(), price: otype === 'market' || otype === 'bracket' || otype === 'trail' ? undefined : +$('#px').value, note: $('#note').value.trim(),
      trail_pct: otype === 'trail' ? +$('#px').value : undefined,
      target: otype === 'bracket' ? +$('#brT').value : undefined, stop: otype === 'bracket' ? +$('#brS').value : undefined } });
    P = r; toast(r.message, 'Practice trade, not real money.');
    $('#qty').value = ''; $('#note').value = ''; if (otype === 'bracket') { $('#brT').value = ''; $('#brS').value = ''; } paintTradeQuote(); paintForm(); checkNewBadges();
  } catch (x) { toast('Order not placed', x.message, 'high'); go.disabled = false; }
}

const links = () => `<footer class="pp-links"><span>Also in StockPulse:</span><a href="/">Price alerts</a><a href="/#/portfolio">Real portfolio</a><a href="/#/tools/screener">Stock finder</a><a href="/#/markets/ipos">IPOs</a><a href="/#/markets/econ">Economic calendar</a><a href="/#/tools/learn">Lessons</a><a href="/#/tools/calc">SIP calculator</a><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/disclaimer">Disclaimer</a></footer>`;
/* ---------------------------------------------------------------- history, leaderboard, help */
function history_(v) {
  const a = A(), c = ACCT;
  v.innerHTML = `<div class="pp-head"><div><h1>Trade history</h1><p class="t2">Every practice trade in this account.</p></div>${acctSwitch()}</div>
    <section class="panel"><div class="panel-h"><h2>${a.trades.length} trades</h2>${a.fees ? `<span class="t3 small">Costs paid: ${money(a.fees, c)}</span>` : ''}<div class="spacer"></div><a class="btn sm" href="/api/export/paper.csv">${icon('dl')}Excel</a></div>
    ${a.trades.length ? `<div class="scroll-x"><table><thead><tr><th class="label">When</th><th class="label">What</th><th class="label r">Quantity</th><th class="label r">Price</th><th class="label r">Total</th><th class="label r">Costs</th><th class="label r">Profit / loss</th></tr></thead><tbody>
    ${a.trades.map(t => `<tr><td class="small t2">${new Date(t.ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
      <td><span class="chip ${t.side === 'buy' || t.side === 'cover' ? 'up' : 'down'}">${{ buy: 'Bought', sell: 'Sold', short: 'Shorted', cover: 'Covered' }[t.side] || esc(t.side)}</span> <b class="mono">${esc(label(t.symbol))}</b>${t.how !== 'market' ? ` <span class="t3 small">(${{ stop: 'stop-loss', limit: 'limit', bracket: 'bracket', trail: 'trailing stop', recurring: 'recurring buy' }[t.how] || esc(t.how)})</span>` : ''}${t.side === 'sell' || t.side === 'cover' ? `<div class="t3 small" data-wi="${t.id}"></div>` : ''}${t.pl != null ? ` <button class="pp-sharebtn" data-card="${t.id}" title="Share this trade as a picture" aria-label="Share this trade">${icon('share')}</button>` : ''}</td>
      <td class="r num">${num(t.qty)}</td><td class="r num">${money(t.price, c)}</td><td class="r num">${money(t.total, c)}</td><td class="r num t3">${t.fees ? money(t.fees, c) : '—'}</td><td class="r num ${dir(t.pl)}">${t.pl == null ? '' : smoney(t.pl, c)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No trades yet.</div>'}</section>
    ${(a.income || []).length ? `<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Dividends and splits</h2><span class="t3 small">Paid into this account automatically, like a real broker</span></div><div class="panel-b">
      ${a.income.map(x => `<div class="pp-inc"><span class="chip ${x.kind === 'dividend' ? (x.amount >= 0 ? 'up' : 'down') : ''}">${x.kind === 'dividend' ? 'Dividend' : 'Split'}</span><span class="t3 small">${new Date(x.ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}</span><span>${esc(x.text)}</span></div>`).join('')}</div></section>` : ''}
    <section class="panel pp-review" id="ppReview" style="margin-top:20px"></section>
    <section class="panel" style="margin-top:20px"><div class="panel-b"><h3 style="margin-top:0">Start over</h3><p class="t2">Wipe this account and get a fresh ${money(a.start, c, 0)}. This can't be undone.</p><button class="btn danger" id="reset">Reset the ${c === 'INR' ? 'India' : 'US'} account</button></div></section>`;
  bindAcct();
  $('#reset').onclick = async () => { if (!confirm('Reset this practice account? All its trades and holdings will be cleared.')) return; P = await api('/api/paper/reset', { body: { account: ACCT } }); render(true); toast('Account reset', 'Fresh practice money is ready.'); };
  paintWhatIf(a, c);
  paintReview(c);
  $$('[data-card]').forEach(b => b.onclick = () => tradeCard(a.trades.find(t => t.id === b.dataset.card), c));
}
// share a closed trade as a picture (no money amounts, just the % result)
function tradeCard(t, c) {
  if (!t) return;
  const cost = t.side === 'cover' ? t.total + t.pl : t.total - t.pl, pc = cost ? t.pl / cost * 100 : 0, up = pc >= 0;
  const days = t.held != null ? Math.max(1, Math.round(t.held / 86400)) : null;
  ppDialog(`<h2>Share this trade</h2><p class="t2" style="margin-top:0">Shows the % result only, never your amounts.</p><canvas id="tcCv" width="1080" height="1080" class="pp-cardcv"></canvas>
    <div class="acts"><button class="btn quiet" id="tcX">Close</button>${navigator.canShare ? `<button class="btn" id="tcShare">${icon('share')}Share</button>` : ''}<button class="btn primary" id="tcDl">${icon('dl')}Download</button></div>`, w => {
    const cv = $('#tcCv', w), g = cv.getContext('2d'), W = 1080;
    const bg = g.createLinearGradient(0, 0, W, W); bg.addColorStop(0, '#0E1A2B'); bg.addColorStop(1, up ? '#0F3D2E' : '#3D1418'); g.fillStyle = bg; g.fillRect(0, 0, W, W);
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let k = 0; k < 9; k++) g.fillRect(0, 140 + k * 100, W, 1);
    g.strokeStyle = up ? '#3DD68C' : '#FF6369'; g.lineWidth = 10; g.lineJoin = 'round'; g.beginPath();
    const pts = up ? [[80, 860], [260, 800], [420, 830], [600, 650], [760, 690], [1000, 470]] : [[80, 470], [260, 560], [420, 520], [600, 700], [760, 660], [1000, 860]];
    pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.fillStyle = '#9FB3C8'; g.font = '600 40px system-ui, sans-serif'; g.fillText('StockPulse · Practice trading', 80, 120);
    g.fillStyle = '#fff'; g.font = '800 120px system-ui, sans-serif'; g.fillText(label(t.symbol), 80, 290);
    g.fillStyle = up ? '#3DD68C' : '#FF6369'; g.font = '800 170px system-ui, sans-serif'; g.fillText(`${up ? '+' : '−'}${Math.abs(pc).toFixed(1)}%`, 80, 470);
    g.fillStyle = '#C9D4E0'; g.font = '44px system-ui, sans-serif';
    g.fillText(`${t.side === 'cover' ? 'Short trade' : 'Bought and sold'}${days ? ` · held ${days} day${days > 1 ? 's' : ''}` : ''}`, 80, 550);
    g.fillStyle = '#7F93A8'; g.font = '34px system-ui, sans-serif'; g.fillText('Pretend money, real prices. Not financial advice.', 80, 1000);
    const file = () => new Promise(r => cv.toBlob(b => r(new File([b], `trade-${label(t.symbol)}.png`, { type: 'image/png' })), 'image/png'));
    $('#tcX', w).onclick = ppDialogClose;
    $('#tcDl', w).onclick = () => { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = `trade-${label(t.symbol)}.png`; a.click(); };
    if ($('#tcShare', w)) $('#tcShare', w).onclick = async () => { const f = await file(); if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: 'My practice trade' }); } catch {} } else toast('Sharing pictures isn’t supported here', 'Use Download instead.'); };
  });
}
/* friends: add by code, see each other's practice results */
let FR = null;
async function loadFriends() {
  const box = $('#friends'); if (!box) return;
  try { FR = await api('/api/friends'); } catch (e) { box.innerHTML = ''; return; }
  paintFriends();
}
function paintFriends() {
  const box = $('#friends'); if (!box || !FR) return;
  const v = f => { const a = f[ACCT]; return a ? (lbMode === 'week' ? a.week_pct : a.pl_pct) : null; };
  const list = [...FR.friends].sort((a, b) => (v(b) ?? -1e9) - (v(a) ?? -1e9));
  box.innerHTML = `<div class="pp-lhead"><h2>${icon('users')}Friends</h2><p class="t2">Add friends with their code to see how their practice money is doing next to yours.</p></div>
    <section class="panel pp-friends"><div class="panel-h"><span class="t2 small">Your friend code</span><span class="pp-code mono">${esc(FR.code)}</span><button class="btn sm" id="frCopy">${icon('copy')}Copy</button><div class="spacer"></div>
      <form id="frAdd" class="pp-fradd"><input class="input mono" name="code" maxlength="6" placeholder="Friend's code" autocapitalize="characters" aria-label="Friend's code" required><button class="btn primary sm">Add</button></form></div>
    ${list.length ? `<table><tbody>${list.map(f => { const x = v(f); return `<tr><td><b>${esc(f.name)}</b></td><td class="t3 small">${f[ACCT] ? f[ACCT].trades + ' trades' : 'no trades in this account'}</td><td class="r num ${x == null ? '' : dir(x)}">${x == null ? '—' : `<b>${pct(x)}</b>`}</td><td class="r"><button class="btn sm quiet" data-frrm="${f.id}" aria-label="Remove ${esc(f.name)}">${icon('x')}</button></td></tr>`; }).join('')}</tbody></table>`
      : `<div class="t3 small" style="padding:12px 16px">No friends added yet. Send your code to a friend, or type theirs above.</div>`}</section>`;
  $('#frCopy').onclick = async () => { const t = `Add me on StockPulse practice trading. My friend code: ${FR.code}
${location.origin}/paper#/leaders`; try { await navigator.clipboard.writeText(t); toast('Code copied', 'Send it to your friend.'); } catch { prompt('Copy your friend code:', FR.code); } };
  $('#frAdd').onsubmit = async e => { e.preventDefault(); try { FR = await api('/api/friends/add', { body: { code: e.target.code.value } }); paintFriends(); toast('Friend added'); } catch (x) { toast('Could not add', x.message, 'high'); } };
  $$('[data-frrm]', box).forEach(b => b.onclick = async () => { if (!confirm('Remove this friend? You can add them again later.')) return; FR = await api('/api/friends/remove', { body: { id: +b.dataset.frrm } }); paintFriends(); });
}
// coach: a plain-language review of how the user trades
async function paintReview(c) {
  const box = $('#ppReview'); if (!box) return;
  let r; try { r = await api('/api/paper/review?account=' + c); } catch { box.remove(); return; }
  if (!$('#ppReview')) return;
  box.innerHTML = `<div class="panel-h"><h2>Coach’s review</h2><span class="t3 small">How you trade, in plain words</span></div><div class="panel-b">
    ${!r.ready ? `<p class="t2" style="margin:0">${esc(r.text)}</p>` : `<p style="margin:0 0 14px;font-weight:600">${esc(r.headline)}</p>
    <div class="pp-rstats">${r.stats.map(s => `<div class="pp-rstat"><div class="label">${esc(s.label)}</div><div class="num">${esc(s.value)}</div></div>`).join('')}</div>
    <div class="pp-rcols"><div><h3>Doing well</h3><ul>${r.good.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
    <div><h3>Try this next</h3><ul>${r.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div></div>
    <p class="t3 small" style="margin:12px 0 0">Based on your practice trades only. Not financial advice.</p>`}</div>`;
}
let lbMode = 'week';
async function leaders(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>Challenges</h1><p class="t2">Each week, whoever grows their practice money the most wins a badge. First names only. Want to compete with just your friends? <a href="#/leaders" id="toLeagues" role="button">Start a friends league</a>.</p></div>${acctSwitch()}</div><div id="lb"><div class="empty">Loading…</div></div>`;
  $('#toLeagues').onclick = e => { e.preventDefault(); goLeagues(); };
  bindAcct();
  let b; try { b = await api('/api/paper/leaderboard'); } catch { return; }
  const week = lbMode === 'week', month = lbMode === 'month', rows = (week ? b[ACCT + '_week'] : month ? b[ACCT + '_month'] : b[ACCT]) || [], lw = b[ACCT + '_last_winner'], lc = b[ACCT + '_last_champion'];
  const per = r => week ? r.week_pct : month ? r.month_pct : r.pl_pct, cnt = r => week ? r.week_trades + ' trades this week' : month ? r.month_trades + ' trades this month' : r.trades + ' trades';
  const end = new Date(); end.setUTCDate(end.getUTCDate() + ((7 - end.getUTCDay()) % 7)); end.setUTCHours(23, 59, 0, 0);
  const left = Math.max(0, end - Date.now()), dLeft = Math.floor(left / 864e5), hLeft = Math.floor(left % 864e5 / 36e5);
  $('#lb').innerHTML = `<div class="pp-challenge"><div>${icon('trophy')}<span><b>This week's challenge</b><span class="t2 small">Best % return from Monday to Sunday${ACCT === 'INR' ? ' (India account)' : ' (US account)'}. Ends in ${dLeft ? dLeft + ' day' + (dLeft > 1 ? 's ' : ' ') : ''}${hLeft} h. Make at least one trade this week to enter.</span></span></div>
      ${lw ? `<div class="pp-lastwin">Last week's winner: <b>${esc(lw.name)}</b> <span class="${dir(lw.ret)}">${pct(lw.ret)}</span></div>` : ''}
      ${lc ? `<div class="pp-lastwin pp-champ">${icon('medal')}${esc(lc.month)} champion: <b>${esc(lc.name)}</b> <span class="${dir(lc.ret)}">${pct(lc.ret)}</span></div>` : ''}</div>
    <div class="seg" style="margin:16px 0"><button data-lb="week" class="${week ? 'on' : ''}">This week</button><button data-lb="month" class="${month ? 'on' : ''}">This month</button><button data-lb="all" class="${week || month ? '' : 'on'}">All time</button></div>
    <section class="panel">${rows.length ? `<table><tbody>${rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td class="pp-rank"><b class="r${i + 1}">${i + 1}</b></td><td><b>${esc(r.name)}</b>${r.me ? ' <span class="chip">You</span>' : ''}</td><td class="t3 small">${cnt(r)}</td><td class="r num ${dir(per(r))}"><b>${pct(per(r))}</b></td></tr>`).join('')}</tbody></table>`
      : `<div class="empty">${week ? 'Nobody has traded this week yet. Make a trade to take the lead!' : month ? 'Nobody has traded this month yet. Make a trade to take the lead!' : 'Nobody has traded yet. Be the first!'}</div>`}</section>
    <div class="set" style="margin-top:16px"><div><div class="t">Show me on the leaderboard</div><div class="h">Only your first name and your % return are shown.</div></div><label class="switch"><input type="checkbox" id="pub" ${P.public ? 'checked' : ''}><i></i></label></div>
    <div id="friends"></div><div id="leagues"></div>`;
  loadLeagues(); loadFriends();
  $$('[data-lb]').forEach(x => x.onclick = () => { lbMode = x.dataset.lb; leaders(v); });
  $('#pub').onchange = async e => { P = await api('/api/paper/public', { body: { public: e.target.checked } }); toast(e.target.checked ? "You're on the leaderboard" : "You're hidden from the leaderboard"); };
}
function how(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>How it works</h1></div></div><section class="panel"><div class="panel-b pp-how">
    <h3>Two practice accounts</h3><p>You get <b>$10,000</b> for US stocks, crypto and commodities, and <b>₹1,00,000</b> for Indian stocks (NSE/BSE). Each is separate.</p>
    <h3>Order types</h3><p><b>Market</b>: buy or sell right now at the latest price.<br><b>Limit</b>: buy only if the price falls to your number, or sell only if it rises to it. It waits until then.<br><b>Stop-loss</b>: sell automatically if the price falls to your number, to stop a loss growing.</p>
    <p>Waiting orders are checked every minute. You'll get a StockPulse alert when one fills.</p>
    <h3>Rules</h3><p>Stocks are bought in whole shares. Crypto and commodities can be bought in small pieces, so you can buy, say, $100 of Bitcoin. Trading costs are off unless you tick “Charge real-life costs” on the Trade page. You can also short-sell from there. Market orders fill even when the market is closed, at the last price, which real brokers don't do.</p>
    <h3>Why practise?</h3><p>To learn how prices move, try strategies, and make mistakes without losing anything. Keep a note of why you made each trade (the Journal on any stock in <a href="/#/watchlist">StockPulse</a> is good for this), then look back later. New to all this? Start with the <a href="/#/tools/learn">beginner lessons</a>.</p>
    <p class="t3 small">This is a learning tool. It never places real orders, and past practice results don't mean you'll make real money.</p>
    </div></section>${links()}`;
}

/* ---------------------------------------------------------------- boot */
async function boot() {
  try { CFG = await (await fetch('/api/auth/config')).json(); } catch {}
  const r = await fetch('/api/auth/me');
  if (!r.ok) return renderAuth();
  ME = (await r.json()).user;
  const want = new URLSearchParams(location.search).get('sym');
  if (want) { history.replaceState(null, '', '/paper#/trade/' + encodeURIComponent(want)); }
  shell(); paintPpAnn(true); onRoute(); await refresh(true);   // first load draws the whole page (Challenges, Journal, Report need it)
  clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === 'visible') { paintPpAnn(); if (page !== 'leaders') refresh(); } }, 30000);
}
boot();


/* ---------------------------------------------------------------- badges and streaks */
const BADGE_SVG = { monthly_champion: 'medal', first_trade: 'target', first_profit: 'coin', stop_loss: 'shield', limit_fill: 'clock', spread: 'grid', two_markets: 'globe', ten_trades: 'list', fifty_trades: 'medal', up10: 'trend', journal5: 'book', streak5: 'flame', weekly_winner: 'trophy' };
function badgesPanel() {
  const bs = P.badges || [], got = bs.filter(b => b.earned).length;
  return `<section class="panel pp-badges"><div class="panel-h"><h2>Achievements</h2><span class="t3 small">${got} of ${bs.length}</span><div class="spacer"></div>
      ${P.streak ? `<span class="pp-streak" title="Days in a row with at least one trade">${icon('flame')}${P.streak}-day streak</span>` : '<span class="t3 small">Trade today to start a streak</span>'}</div>
    <div class="pp-badge-grid">${bs.map(b => `<div class="pp-b ${b.earned ? 'on' : ''}" title="${esc(b.desc)}"><span class="e">${icon(BADGE_SVG[b.id] || 'trophy')}</span><b>${esc(b.name)}${b.count > 1 ? ' ×' + b.count : ''}</b><span class="t3 small">${esc(b.desc)}</span></div>`).join('')}</div></section>`;
}
function checkNewBadges() {
  if (!P || !P.badges) return;
  const now = P.badges.filter(b => b.earned).map(b => b.id), seen = (store.get('pp_badges', '') || '').split(',').filter(Boolean);
  if (store.get('pp_badges', null) !== null) now.filter(id => !seen.includes(id)).forEach(id => { const b = P.badges.find(x => x.id === id); toast(`New badge: ${b.name}`, b.desc); });
  store.set('pp_badges', now.join(','));
}

/* ---------------------------------------------------------------- journal */
async function journal(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>Trade journal</h1><p class="t2">Why you made each trade, and whether the price went your way afterwards.</p></div></div><div id="jl"><div class="empty">Loading…</div></div>`;
  let rows; try { rows = await api('/api/paper/journal'); } catch { return; }
  const box = $('#jl');
  if (!rows.length) { box.innerHTML = `<div class="empty"><h3>No trades yet</h3><p>When you trade, write down why. Later you'll see here if you were right.</p><a class="btn primary" href="#/trade">Make a trade</a></div>`; return; }
  const right = rows.filter(r => r.right === true).length, judged = rows.filter(r => r.right != null).length;
  box.innerHTML = `${judged ? `<div class="pp-jsum"><b>${right} of ${judged}</b> trades went your way so far <span class="t3 small">(a buy is "right" if the price rose after, a sell if it fell)</span></div>` : ''}
    ${rows.map(t => { const c = t.account;
      return `<article class="pp-j"><div class="pp-jh"><span class="chip ${t.side === 'buy' ? 'up' : 'down'}">${t.side === 'buy' ? 'Bought' : 'Sold'}</span><b class="mono">${esc(label(t.symbol))}</b><span class="t3 small">${num(t.qty)} at ${money(t.price, c)} · ${new Date(t.ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' })}</span><div class="spacer"></div>
        ${t.since_pct != null ? `<span class="pp-verdict ${t.right === true ? 'good' : t.right === false ? 'bad' : ''}">${t.right === true ? '✓ Went your way' : t.right === false ? '✗ Went against you' : 'Too early to tell'} <span class="num">(${pct(t.since_pct)} since)</span></span>` : ''}</div>
        <label class="pp-jf"><span>Why I did it</span><textarea class="input" rows="2" maxlength="300" data-jid="${t.id}" data-acct="${c}" data-k="note" placeholder="Add your reason…">${esc(t.note || '')}</textarea></label>
        <label class="pp-jf"><span>What I learned</span><textarea class="input" rows="1" maxlength="300" data-jid="${t.id}" data-acct="${c}" data-k="lesson" placeholder="Looking back, what would you do differently?">${esc(t.lesson || '')}</textarea></label></article>`; }).join('')}`;
  $$('[data-jid]', box).forEach(el => el.onchange = async () => { try { await api('/api/paper/note', { body: { account: el.dataset.acct, id: el.dataset.jid, [el.dataset.k]: el.value } }); toast('Saved to your journal'); } catch (e) { toast('Not saved', e.message, 'high'); } });
}

/* ---------------------------------------------------------------- performance report */
async function report(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>Performance report</h1><p class="t2">How your trading is going, and how it compares with simply buying the market.</p></div>${acctSwitch()}</div><div id="rp"><div class="empty">Crunching your numbers…</div></div>`;
  bindAcct();
  let all; try { all = await api('/api/paper/report'); } catch { return; }
  const r = all[ACCT], c = ACCT;
  if (!r.trades) { $('#rp').innerHTML = `<div class="empty"><h3>No trades in this account yet</h3><a class="btn primary" href="#/trade">Make a trade</a></div>`; return; }
  const beat = r.bench_pct != null ? r.return_pct - r.bench_pct : null;
  const hold = d => d == null ? '—' : d < 1 ? Math.max(1, Math.round(d * 24)) + ' h' : d.toFixed(1) + ' days';
  $('#rp').innerHTML = `<div class="pp-vs ${beat == null ? '' : beat >= 0 ? 'win' : 'lose'}"><div><div class="label">You</div><b class="num ${dir(r.return_pct)}">${pct(r.return_pct)}</b></div><div class="vs">vs</div>
      <div><div class="label">${esc(r.bench_name)}</div><b class="num ${dir(r.bench_pct)}">${pct(r.bench_pct)}</b></div>
      <p>${beat == null ? '' : beat >= 0 ? `You're <b>beating</b> the market by ${Math.abs(beat).toFixed(2)} points since ${new Date(r.since * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' })}.` : `Just buying ${esc(r.bench_name)} would have done ${Math.abs(beat).toFixed(2)} points better so far. That's normal for most traders, and a useful lesson.`}</p></div>
    <div class="pp-stats" style="grid-template-columns:repeat(4,1fr)">
      <div class="pp-stat"><div class="label">Win rate</div><div class="v num">${r.win_rate == null ? '—' : r.win_rate.toFixed(0) + '%'}</div><div class="s t3">${r.wins} won · ${r.losses} lost of ${r.closed} closed</div></div>
      <div class="pp-stat"><div class="label">Average win</div><div class="v num up">${r.avg_win == null ? '—' : smoney(r.avg_win, c)}</div></div>
      <div class="pp-stat"><div class="label">Average loss</div><div class="v num down">${r.avg_loss == null ? '—' : smoney(r.avg_loss, c)}</div></div>
      <div class="pp-stat"><div class="label">Average hold</div><div class="v num">${hold(r.avg_hold_days)}</div><div class="s t3">from first buy to sell</div></div></div>
    <div class="grid2" style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <section class="panel"><div class="panel-h"><h2>Best and worst sale</h2></div><div class="panel-b">
        ${r.best ? `<div class="pp-bw"><span class="up small" style="width:52px">Best</span><b class="mono">${esc(label(r.best.symbol))}</b><b class="num up">${smoney(r.best.pl, c)}</b></div>` : '<p class="t3">Sell something to see this.</p>'}
        ${r.worst && r.worst.pl < 0 ? `<div class="pp-bw"><span class="down small" style="width:52px">Worst</span><b class="mono">${esc(label(r.worst.symbol))}</b><b class="num down">${smoney(r.worst.pl, c)}</b></div>` : ''}</div></section>
      <section class="panel"><div class="panel-h"><h2>Profit or loss by holding</h2></div><div class="panel-b">${r.by_symbol.length ? r.by_symbol.map(s => `<div class="pp-bw"><b class="mono">${esc(label(s.symbol))}</b><span class="bar"><i class="${s.pl >= 0 ? 'up' : 'down'}" style="width:${Math.min(100, Math.abs(s.pl) / Math.max(...r.by_symbol.map(x => Math.abs(x.pl)), 1) * 100)}%"></i></span><b class="num ${dir(s.pl)}">${smoney(s.pl, c)}</b></div>`).join('') : '<p class="t3">Nothing yet.</p>'}</div></section></div>
    <p class="note">Includes profits you've taken (sold) and ones still on paper (holdings you own now). Practice results don't predict real ones.</p>`;
}


/* ---------------------------------------------------------------- orders */
function ordersPage(v) {
  const all = ['USD', 'INR'].flatMap(c => P.accounts[c].orders.map(o => ({ ...o, acct: c })));
  const done = ['USD', 'INR'].flatMap(c => P.accounts[c].trades.filter(t => t.how && t.how !== 'market').map(t => ({ ...t, acct: c }))).sort((a, b) => b.ts - a.ts).slice(0, 30);
  const kind = o => o.oco ? (o.bracket === 'target' ? 'Bracket target' : 'Bracket stop') : o.type === 'trail' ? 'Trailing stop' : o.type === 'stop' ? 'Stop-loss' : o.side === 'buy' ? 'Buy limit' : 'Sell limit';
  const when = o => o.type === 'trail' ? `falls ${o.trail_pct}% from its top (top so far ${money(o.high, o.acct)})` : o.side === 'buy' || o.type === 'stop' ? 'falls to' : 'rises to';
  const dist = o => { if (!o.now) return '<span class="t3">—</span>'; const d = (o.price / o.now - 1) * 100;
    return `<span class="num">${Math.abs(d) < 0.05 ? 'at the price' : `${Math.abs(d).toFixed(1)}% ${d < 0 ? 'below' : 'above'}`}</span>`; };
  v.innerHTML = `<div class="pp-head"><div><h1>Orders</h1><p class="t2">Orders waiting for a price, and the ones that have filled. Checked every minute.</p></div><a class="btn primary" href="#/trade">${icon('trade')}New order</a></div>
    <section class="panel"><div class="panel-h"><h2>Waiting</h2><span class="t3 small">${all.length} open</span></div>
    ${all.length ? `<div class="scroll-x"><table><thead><tr><th class="label">Order</th><th class="label">Stock</th><th class="label r">Quantity</th><th class="label r">Trigger price</th><th class="label r">Price now</th><th class="label r">Distance</th><th class="label">Placed</th><th></th></tr></thead><tbody>
      ${all.map(o => `<tr data-oid="${o.id}"><td><span class="chip ${o.type === 'stop' || o.side === 'sell' ? 'down' : 'up'}">${kind(o)}</span><div class="t3 small" style="margin-top:4px">${o.side === 'buy' ? 'Buy' : 'Sell'} when the price ${when(o)}</div>${o.note ? `<div class="t3 small">"${esc(o.note)}"</div>` : ''}</td>
        <td><b class="mono">${esc(label(o.symbol))}</b><div class="t3 small">${esc(o.name || '')}</div></td>
        <td class="r num">${num(o.qty)}</td>
        <td class="r num"><b>${money(o.price, o.acct)}</b></td>
        <td class="r num">${money(o.now, o.acct)}</td><td class="r">${dist(o)}</td>
        <td class="t3 small">${new Date(o.ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' })}</td>
        <td class="r" style="white-space:nowrap"><button class="btn sm primary" data-edit="${o.id}">Edit</button> <button class="btn sm danger" data-cancel="${o.id}">Cancel</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><h3>No waiting orders</h3><p>Place a <b>limit</b> order to buy only when the price falls to your number, or a <b>stop-loss</b> to sell automatically if it drops. Tip: the <b>Stop-loss</b> button next to each holding on the Dashboard fills one in for you.</p><a class="btn primary" href="#/trade">Place an order</a></div>`}</section>
    <section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Filled</h2><span class="t3 small">limit, stop-loss and sell-all orders</span></div>
    ${done.length ? `<div class="scroll-x"><table><tbody>${done.map(t => `<tr><td class="t2 small">${new Date(t.ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
      <td><span class="chip ${t.side === 'buy' ? 'up' : 'down'}">${t.how === 'stop' ? 'Stop-loss' : t.how === 'trail' ? 'Trailing stop' : t.how === 'recurring' ? 'Recurring buy' : t.how === 'limit' ? (t.side === 'buy' ? 'Buy limit' : 'Sell limit') : t.how === 'bracket' ? 'Bracket buy' : 'Sell all'}</span></td>
      <td><b class="mono">${esc(label(t.symbol))}</b></td><td class="r num">${num(t.qty)} at ${money(t.price, t.acct)}</td><td class="r num ${dir(t.pl)}">${t.pl == null ? '' : smoney(t.pl, t.acct)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty" style="padding:24px">Nothing has filled yet.</div>'}</section>
    <p class="note">Orders are practice only. A waiting order fills at the first price check after the price reaches your trigger, so the fill can be a little different from your number, like on a real broker.</p>`;
  $$('[data-cancel]', v).forEach(b => b.onclick = async () => { if (!confirm('Cancel this order?')) return; P = await api('/api/paper/cancel', { body: { id: b.dataset.cancel } }); render(true); toast('Order cancelled'); });
  $$('[data-edit]', v).forEach(b => b.onclick = () => editOrder(b.dataset.edit));
}


/* ---------------------------------------------------------------- icons used by the new pages */
Object.assign(I, { dots: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>', rewind: '<path d="M11 18 3 12l8-6zM21 18l-8-6 8-6z"/>', share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6 6 0 0 1 3.5 6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>' });

/* ---------------------------------------------------------------- real-life costs (same formula as the server) */
function charges(cur, sym, side, qty, px) {
  const v = qty * px; let parts;
  if (cur === 'INR') { const brok = Math.min(20, v * 0.001), exch = v * 0.0000297, sebi = v * 0.000001;
    parts = [['Brokerage', brok], ['STT', v * 0.001], ['Exchange charges', exch], ['SEBI fee', sebi], ['Stamp duty', side === 'buy' ? v * 0.00015 : 0], ['GST', 0.18 * (brok + exch + sebi)], ['Depository charge', side === 'sell' ? 15.93 : 0]]; }
  else if (/-USD$/.test(sym)) parts = [['Exchange fee (0.1%)', v * 0.001]];
  else if (/=F$/.test(sym)) parts = [['Broker fee (0.05%)', v * 0.0005]];
  else parts = [['Commission', 0]].concat(side === 'sell' ? [['SEC fee', v * 0.0000278], ['FINRA fee', Math.min(qty * 0.000166, 8.3)]] : []);
  parts = parts.map(([n, x]) => [n, Math.round(x * 100) / 100]).filter(p => p[1] > 0 || p[0] === 'Commission');
  return { total: parts.reduce((t, p) => t + p[1], 0), parts };
}
function presetBracket(force) {
  if (!Q) return; const px = Q.live || Q.price, t = $('#brT'), s = $('#brS'); if (!t) return;
  const dp = px >= 100 ? 2 : px >= 1 ? 2 : 6;
  if (force || !t.value) t.value = (px * 1.10).toFixed(dp);
  if (force || !s.value) s.value = (px * 0.95).toFixed(dp);
}

/* ---------------------------------------------------------------- friends leagues */
let LG = null, pendingJoin = null;
async function loadLeagues() {
  try { LG = await api('/api/paper/leagues'); } catch { return; }
  if (pendingJoin) {
    const code = pendingJoin; pendingJoin = null; history.replaceState(null, '', '#/leaders');
    if (!LG.some(l => l.code === code) && confirm(`Join the friends league with code ${code}?`)) {
      try { const r = await api('/api/paper/league/join', { body: { code } }); LG = r.leagues; toast('You joined the league', 'Your practice returns now show on its leaderboard.'); }
      catch (e) { toast('Could not join', e.message, 'high'); }
    }
  }
  paintLeagues();
}
function paintLeagues() {
  const box = $('#leagues'); if (!box || !LG) return;
  const week = lbMode === 'week';
  box.innerHTML = `<div class="pp-lhead"><h2>${icon('users')}Friends leagues</h2><p class="t2">A private leaderboard for you and the people you invite: classmates, family, the office. Share the code or the link; anyone with a StockPulse account can join. Scores use the ${ACCT === 'INR' ? 'India' : 'US'} account and the ${week ? 'This week' : 'All time'} view chosen above.</p></div>
    ${LG.map(l => { const rows = l.board[ACCT] ? [...l.board[ACCT]].sort((a, b) => week ? b.week_pct - a.week_pct : b.pl_pct - a.pl_pct) : [];
      return `<section class="panel pp-league"><div class="panel-h"><h2>${esc(l.name)}</h2><span class="t3 small">${l.members} ${l.members === 1 ? 'member' : 'members'}</span><div class="spacer"></div>
        <span class="pp-code mono" title="Invite code">${esc(l.code)}</span><button class="btn sm" data-lcopy="${esc(l.code)}">${icon('copy')}Invite</button><button class="btn sm quiet" data-lleave="${esc(l.code)}">Leave</button></div>
        <table><tbody>${rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td class="pp-rank"><b class="r${i + 1}">${i + 1}</b></td><td><b>${esc(r.name)}</b>${r.me ? ' <span class="chip">You</span>' : ''}${r.owner ? ' <span class="t3 small">started it</span>' : ''}</td>
          <td class="t3 small">${(week ? r.week_trades : r.trades) ? (week ? r.week_trades : r.trades) + ((week ? r.week_trades : r.trades) === 1 ? ' trade' : ' trades') + (week ? ' this week' : '') : 'no trades yet'}</td><td class="r num ${dir(week ? r.week_pct : r.pl_pct)}"><b>${pct(week ? r.week_pct : r.pl_pct)}</b></td></tr>`).join('')}</tbody></table>
        ${l.members < 2 ? `<div class="t3 small" style="padding:12px 16px">Just you so far. Press <b>Invite</b> and send the link to your friends.</div>` : ''}</section>`; }).join('')}
    <section class="panel"><div class="panel-b pp-lforms">
      <form id="lgNew"><label class="field"><span>Start a league</span><input class="input" name="name" maxlength="40" placeholder="e.g. Class 10B, Office, Family" required></label><button class="btn primary">Create</button></form>
      <form id="lgJoin"><label class="field"><span>Join with a code</span><input class="input mono" name="code" maxlength="8" placeholder="e.g. K7M2QX" autocapitalize="characters" required></label><button class="btn">Join</button></form></div></section>`;
  $('#lgNew').onsubmit = async e => { e.preventDefault(); try { const r = await api('/api/paper/league/create', { body: { name: e.target.name.value } }); LG = r.leagues; paintLeagues(); toast('League created', `Invite code ${r.joined}. Press Invite to share the link.`); } catch (x) { toast('Not created', x.message, 'high'); } };
  $('#lgJoin').onsubmit = async e => { e.preventDefault(); try { const r = await api('/api/paper/league/join', { body: { code: e.target.code.value } }); LG = r.leagues; paintLeagues(); toast('You joined the league'); } catch (x) { toast('Could not join', x.message, 'high'); } };
  $$('[data-lleave]', box).forEach(b => b.onclick = async () => { if (!confirm('Leave this league? You can rejoin later with the code.')) return; const r = await api('/api/paper/league/leave', { body: { code: b.dataset.lleave } }); LG = r.leagues; paintLeagues(); });
  $$('[data-lcopy]', box).forEach(b => b.onclick = async () => {
    const l = LG.find(x => x.code === b.dataset.lcopy), url = `${location.origin}/paper#/leaders/join/${l.code}`, text = `Join my practice-trading league "${l.name}" on StockPulse (pretend money, real prices). Code: ${l.code}`;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: 'StockPulse league', text, url }); return; } catch {} }
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('Invite link copied', 'Paste it into WhatsApp or anywhere.'); } catch { prompt('Copy this invite link:', url); }
  });
}

/* ---------------------------------------------------------------- replay: practise on the past */
const yearAgo = () => { const d = new Date(Date.now() - 365 * 864e5); return d.toISOString().slice(0, 10); };
const RP_SCEN = [
  { id: 'covid', name: 'The 2020 crash', date: '2020-02-14', blurb: 'February 2020. Markets are at record highs and there is news of a new virus spreading. What would you do?', USD: ['SPY', 'AAPL', 'ZM', 'DAL'], INR: ['NIFTYBEES.NS', 'RELIANCE.NS', 'INDIGO.NS', 'DMART.NS'] },
  { id: 'gfc', name: 'The 2008 crisis', date: '2008-08-01', blurb: 'August 2008. House prices are falling and some banks are in trouble. Can you protect your money?', USD: ['SPY', 'JPM', 'AAPL', 'GE'], INR: ['RELIANCE.NS', 'SBIN.NS', 'ICICIBANK.NS', 'TCS.NS'] },
  { id: 'bull', name: 'The 2020–21 rally', date: '2020-11-02', blurb: 'November 2020. Vaccines are close and markets are starting to climb. How much can you make?', USD: ['SPY', 'TSLA', 'NVDA', 'AMZN'], INR: ['NIFTYBEES.NS', 'TATASTEEL.NS', 'INFY.NS', 'ADANIENT.NS'] },
  { id: 'year', name: 'One year ago', date: null, blurb: 'Start exactly a year ago and step through the past twelve months, day by day.', USD: ['SPY', 'AAPL', 'NVDA', 'MSFT'], INR: ['NIFTYBEES.NS', 'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS'] },
];
const RP_START = { USD: 10000, INR: 100000 };
let RP = null, RPD = {}, rpSaveT = 0;
const fmtD = d => new Date(d + 'T00:00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
const rpAxis = () => RPD[RP.syms[0]].d;
const rpDate = () => rpAxis()[RP.i];
function rpIdx(sym, date) { const d = RPD[sym].d; let lo = 0, hi = d.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] <= date) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
const rpPx = (sym, date = rpDate()) => { const i = rpIdx(sym, date); return i < 0 ? null : RPD[sym].c[i]; };
const rpValue = (date = rpDate()) => RP.cash + Object.entries(RP.pos).reduce((t, [s, p]) => t + p.qty * (rpPx(s, date) || p.avg), 0);
function rpSave() { clearTimeout(rpSaveT); rpSaveT = setTimeout(() => api('/api/paper/replay', { body: { state: RP } }).catch(() => {}), 500); P.replay = RP; }
async function rpLoad(syms, start) {
  const res = await Promise.allSettled(syms.map(s => api(`/api/replay/history?s=${encodeURIComponent(s)}&start=${start}`)));
  const bad = [];
  res.forEach((r, i) => r.status === 'fulfilled' ? RPD[syms[i]] = r.value : bad.push(`${label(syms[i])}: ${r.reason.message}`));
  return bad;
}
async function replay(v) {
  v.innerHTML = '<div id="rpView"><div class="empty">Loading replay…</div></div>';
  const saved = P.replay;
  if (saved && !saved.done && saved.syms && saved.syms.length) {
    RP = saved; const bad = await rpLoad(RP.syms.filter(s => !RPD[s]), RP.start);
    if (bad.length && !RPD[RP.syms[0]]) { $('#rpView').innerHTML = `<div class="empty"><h3>Couldn't load your replay</h3><p>${esc(bad.join(' · '))}</p><button class="btn" id="rpRetry">Try again</button> <button class="btn quiet" id="rpDrop">Start a new one</button></div>`;
      $('#rpRetry').onclick = () => replay(v); $('#rpDrop').onclick = () => { P.replay = null; RP = null; rpSave(); replay(v); }; return; }
    RP.syms = RP.syms.filter(s => RPD[s]); rpGame(); return;
  }
  rpSetup(saved && saved.done ? saved : null);
}
function rpSetup(last) {
  const box = $('#rpView'); if (!box) return;
  const today = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  box.innerHTML = `<div class="pp-head"><div><h1>Replay</h1><p class="t2">Go back in time with ${money(RP_START[ACCT], ACCT, 0)} of pretend money. Prices move forward one day at a time, exactly as they really did, and you can't see what's coming, just like back then.</p></div>${acctSwitch()}</div>
    ${last ? rpSummary(last) : ''}
    <div class="rp-scen">${RP_SCEN.map(s => `<button class="rp-card" data-scen="${s.id}"><span class="t3 small">${fmtD(s.date || yearAgo())}</span><b>${s.name}</b><span class="t2">${s.blurb}</span><span class="rp-syms mono small">${s[ACCT].map(x => esc(label(x))).join(' · ')}</span><span class="rp-go">Start ${icon('rewind')}</span></button>`).join('')}</div>
    <section class="panel" style="margin-top:20px"><form class="panel-b rp-custom" id="rpCustom"><h3 style="margin:0 0 12px">Or pick your own date and stocks</h3>
      <div class="rp-cf"><label class="field"><span>Start date</span><input type="date" class="input" name="date" min="2000-01-03" max="${today}" required></label>
      <label class="field"><span>Up to 4 ${ACCT === 'INR' ? 'Indian stocks' : 'stocks or coins'}, separated by commas</span><input class="input" name="syms" placeholder="${ACCT === 'INR' ? 'e.g. TCS.NS, INFY.NS, SBIN.NS' : 'e.g. AAPL, MSFT, BTC-USD'}" required></label>
      <button class="btn primary">Start</button></div><div class="formerr hidden" id="rpErr"></div></form></section>
    <p class="note">Trades happen at that day's closing price. Replays last up to 3 years from the start date (or until today). Your normal practice accounts aren't touched.</p>`;
  bindAcct();
  $$('[data-scen]', box).forEach(b => b.onclick = () => { const s = RP_SCEN.find(x => x.id === b.dataset.scen); rpStart(s[ACCT], s.date || yearAgo(), s.name); });
  $('#rpCustom').onsubmit = e => { e.preventDefault(); const f = e.target, err = $('#rpErr');
    let syms = [...new Set(f.syms.value.toUpperCase().split(/[,\s]+/).filter(Boolean))].slice(0, 4);
    if (ACCT === 'INR') syms = syms.map(s => /\.(NS|BO)$/.test(s) ? s : s + '.NS');
    const wrong = syms.filter(s => acctOf(s) !== ACCT);
    if (wrong.length) { err.textContent = `${wrong.join(', ')} ${wrong.length > 1 ? "aren't" : "isn't"} in the ${ACCT === 'INR' ? 'India' : 'US'} game. Switch the account at the top to play with ${ACCT === 'INR' ? 'US stocks' : 'Indian stocks'}.`; err.classList.remove('hidden'); return; }
    rpStart(syms, f.date.value, 'My replay'); };
  $$('[data-again]', box).forEach(b => b.onclick = () => rpStart(last.syms, last.start, last.name));
}
async function rpStart(syms, start, name) {
  const box = $('#rpView'); const err = $('#rpErr');
  $$('.rp-card, #rpCustom button').forEach(b => b.disabled = true);
  toast('Setting up your replay…', 'Getting the old prices.');
  const bad = await rpLoad(syms.filter(s => !RPD[s] || RPD[s]._start !== start), start);
  syms.forEach(s => { if (RPD[s]) RPD[s]._start = start; });
  const ok = syms.filter(s => RPD[s] && RPD[s]._start === start && !bad.some(b => b.startsWith(label(s) + ':')));
  if (!ok.length) { $$('.rp-card, #rpCustom button').forEach(b => b.disabled = false); if (err) { err.textContent = bad.join(' · '); err.classList.remove('hidden'); } else toast("Couldn't start", bad.join(' · '), 'high'); return; }
  if (bad.length) toast('Some stocks were left out', bad.join(' · '), 'high');
  const i = RPD[ok[0]].d.findIndex(d => d >= start);
  RP = { v: 1, cur: ACCT, name, syms: ok, start: RPD[ok[0]].d[i], i, cash: RP_START[ACCT], startCash: RP_START[ACCT], pos: {}, trades: [], hist: [], done: false };
  RP.hist.push([rpDate(), RP.cash]);
  rpSave(); if (box) rpGame();
}
function rpStep(n) {
  const ax = rpAxis(), end = ax.length - 1;
  const to = Math.min(end, RP.i + n);
  for (let k = RP.i + 1; k <= to; k++) RP.hist.push([ax[k], Math.round(rpValue(ax[k]) * 100) / 100]);
  if (RP.hist.length > 800) RP.hist = RP.hist.filter((_, j) => j % 2 === 0 || j > RP.hist.length - 200);
  RP.i = to;
  if (RP.i >= end) { RP.done = true; toast('That\'s the end of the replay', ax[end] >= new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10) ? 'You\'ve caught up with today.' : 'Replays last up to 3 years.'); }
  rpSave(); rpGame();
}
function rpTrade(sym, side, qty) {
  const px = rpPx(sym); if (!px) return toast('No price that day', '', 'high');
  qty = whole(sym) ? Math.floor(qty) : Math.round(qty * 1e6) / 1e6;
  if (!(qty > 0)) return toast('Enter how many', whole(sym) ? 'Stocks are bought in whole shares.' : '', 'high');
  const p = RP.pos[sym];
  if (side === 'buy') {
    if (qty * px > RP.cash + 1e-6) return toast('Not enough cash', `That needs ${money(qty * px, RP.cur)} and you have ${money(RP.cash, RP.cur)}.`, 'high');
    RP.cash -= qty * px;
    if (p) { p.avg = (p.avg * p.qty + qty * px) / (p.qty + qty); p.qty += qty; } else RP.pos[sym] = { qty, avg: px };
  } else {
    if (!p || p.qty + 1e-9 < qty) return toast('You don\'t own that many', `You own ${num(p ? p.qty : 0)}.`, 'high');
    RP.cash += qty * px; p.qty -= qty;
    RP.trades.unshift({ d: rpDate(), s: sym, side, q: qty, p: px, pl: (px - p.avg) * qty });
    if (p.qty <= 1e-9) delete RP.pos[sym];
    RP.trades.length = Math.min(RP.trades.length, 200); rpSave(); return rpGame();
  }
  RP.trades.unshift({ d: rpDate(), s: sym, side, q: qty, p: px }); RP.trades.length = Math.min(RP.trades.length, 200);
  if (RP.hist.length && RP.hist[RP.hist.length - 1][0] === rpDate()) RP.hist[RP.hist.length - 1][1] = rpValue();
  rpSave(); rpGame();
}
function rpHold() { const s = RP.syms[0], p0 = rpPx(s, RP.start), p1 = rpPx(s); return p0 && p1 ? RP.startCash / p0 * p1 : null; }
function rpSummary(r) {
  const saved = RP; RP = r;
  let html = '';
  try {
    if (!r.syms.every(s => RPD[s])) {
      const last = r.hist[r.hist.length - 1] || [r.start, r.startCash], ret = (last[1] / r.startCash - 1) * 100;
      html = `<section class="panel rp-sum"><div class="panel-b"><div class="t3 small">Your last replay · ${esc(r.name || '')}</div><h2>${money(r.startCash, r.cur, 0)} became <span class="${dir(ret)}">${money(last[1], r.cur)}</span> (${pct(ret)})</h2>
        <p class="t2">${fmtD(r.start)} to ${fmtD(last[0])}, ${r.trades.length} trades.</p><button class="btn" data-again>Play it again</button></div></section>`;
    } else {
      const val = rpValue(), ret = (val / r.startCash - 1) * 100, hold = rpHold(), hret = hold ? (hold / r.startCash - 1) * 100 : null;
      const sells = r.trades.filter(t => t.pl != null), best = [...sells].sort((a, b) => b.pl - a.pl)[0], worst = [...sells].sort((a, b) => a.pl - b.pl)[0];
      html = `<section class="panel rp-sum"><div class="panel-b"><div class="t3 small">Replay finished · ${esc(r.name || '')}</div>
        <h2>${money(r.startCash, r.cur, 0)} became <span class="${dir(ret)}">${money(val, r.cur)}</span> (${pct(ret)})</h2>
        <p class="t2">From ${fmtD(r.start)} to ${fmtD(rpDate())}, ${r.trades.length} trade${r.trades.length === 1 ? '' : 's'}.</p>
        ${hold ? `<p>If you had put everything into <b>${esc(label(r.syms[0]))}</b> on day one and done nothing: <b class="num ${dir(hret)}">${money(hold, r.cur)}</b> (${pct(hret)}). ${ret > hret + 0.05 ? '<b class="up">You beat it.</b>' : ret < hret - 0.05 ? '<b class="down">Doing nothing would have done better</b>, which happens to most traders.' : 'You matched it.'}</p>` : ''}
        ${best && best.pl > 0 ? `<p class="t2">Best sale: ${esc(label(best.s))} on ${fmtD(best.d)}, <span class="up">${smoney(best.pl, r.cur)}</span>.</p>` : ''}
        ${worst && worst.pl < 0 ? `<p class="t2">Worst sale: ${esc(label(worst.s))} on ${fmtD(worst.d)}, <span class="down">${smoney(worst.pl, r.cur)}</span>.</p>` : ''}
        <button class="btn" data-again>Play it again</button></div></section>`;
    }
  } finally { RP = saved; }
  return html;
}
function rpGame() {
  const box = $('#rpView'); if (!box || !RP) return;
  if (RP.done) { const last = RP; rpSetup(last); return; }
  const c = RP.cur, D = rpDate(), val = rpValue(), ret = (val / RP.startCash - 1) * 100, hold = rpHold(), hret = hold ? (hold / RP.startCash - 1) * 100 : null;
  const days = RP.i - rpAxis().indexOf(RP.start);
  box.innerHTML = `<div class="pp-head rp-head"><div><div class="t3 small">Replay · ${esc(RP.name || '')} · day ${days + 1}</div><h1 class="rp-date">${fmtD(D)}</h1><p class="t2">Started ${fmtD(RP.start)} with ${money(RP.startCash, c, 0)}. Use the buttons to move time forward.</p></div>
      <div class="rp-steps"><button class="btn" data-step="1">Next day</button><button class="btn" data-step="5">Next week</button><button class="btn primary" data-step="21">Next month ${icon('rewind')}</button><button class="btn quiet" id="rpEnd">End</button></div></div>
    <div class="pp-stats rp-stats"><div class="pp-stat main"><div class="label">Your money</div><div class="v num">${money(val, c)}</div><div class="s ${dir(ret)}">${pct(ret)} since you started</div></div>
      <div class="pp-stat"><div class="label">Cash</div><div class="v num">${money(RP.cash, c)}</div></div>
      <div class="pp-stat"><div class="label">If you'd just held ${esc(label(RP.syms[0]))}</div><div class="v num">${hold ? money(hold, c) : '—'}</div><div class="s ${dir(hret)}">${pct(hret)}</div></div></div>
    <div class="rp-grid">${RP.syms.map((s, k) => { const px = rpPx(s), i = rpIdx(s, D), prev = i > 0 ? RPD[s].c[i - 1] : px, p0 = rpPx(s, RP.start), p = RP.pos[s];
      return `<section class="panel rp-sym"><div class="panel-h"><div style="min-width:0"><b class="mono">${esc(label(s))}</b><div class="t3 small rp-nm">${esc(RPD[s].name || s)}</div></div><div class="spacer"></div>
        <div class="r"><b class="num">${money(px, c)}</b><div class="small num ${dir(px - prev)}">${pct((px / prev - 1) * 100)} that day</div></div></div>
        <canvas class="pp-chart sm" id="rpc${k}"></canvas>
        <div class="panel-b"><div class="small t2">Since you started: <b class="num ${dir(px - p0)}">${pct((px / p0 - 1) * 100)}</b>${p ? ` · You own <b class="num">${num(p.qty)}</b> worth ${money(p.qty * px, c)} (<span class="${dir(px - p.avg)}">${smoney((px - p.avg) * p.qty, c)}</span>)` : ''}</div>
        <div class="rp-tr"><input class="input num" data-rq="${esc(s)}" type="number" min="0" step="any" placeholder="How many" aria-label="How many ${esc(label(s))}">
          <button class="btn sm" data-rmax="${esc(s)}">Max</button><button class="btn sm primary" data-rb="${esc(s)}">Buy</button><button class="btn sm danger" data-rs="${esc(s)}"${p ? '' : ' disabled'}>Sell</button></div></div></section>`; }).join('')}</div>
    <section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Your money over time</h2></div><div class="panel-b"><canvas class="pp-chart" id="rpEq"></canvas></div></section>
    <section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Your trades</h2><span class="t3 small">at each day's closing price</span></div>
      ${RP.trades.length ? `<div class="scroll-x"><table><tbody>${RP.trades.slice(0, 40).map(t => `<tr><td class="t2 small">${fmtD(t.d)}</td><td><span class="chip ${t.side === 'buy' ? 'up' : 'down'}">${t.side === 'buy' ? 'Bought' : 'Sold'}</span> <b class="mono">${esc(label(t.s))}</b></td>
        <td class="r num">${num(t.q)} at ${money(t.p, c)}</td><td class="r num ${dir(t.pl)}">${t.pl == null ? '' : smoney(t.pl, c)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty" style="padding:24px">No trades yet. Buy something, then move time forward and see what happens.</div>'}</section>
    <p class="note">Tip: the right-arrow key moves forward one day. Your replay is saved, so you can come back to it later.</p>`;
  RP.syms.forEach((s, k) => { const i = rpIdx(s, D), a = Math.max(0, i - 120), vals = RPD[s].c.slice(a, i + 1); lineChart($('#rpc' + k), vals, rpPx(s, RP.start) >= Math.min(...vals) && rpPx(s, RP.start) <= Math.max(...vals) ? rpPx(s, RP.start) : vals[0]); });
  lineChart($('#rpEq'), RP.hist.map(h => h[1]).concat(RP.hist.length < 2 ? [val] : []), RP.startCash, null, v => 'Highest ' + money(v, c));
  $$('[data-step]', box).forEach(b => b.onclick = () => rpStep(+b.dataset.step));
  $('#rpEnd').onclick = () => { if (!confirm('End this replay and see how you did?')) return; RP.done = true; rpSave(); rpGame(); };
  const qv = s => +($(`[data-rq="${CSS.escape(s)}"]`, box).value);
  $$('[data-rb]', box).forEach(b => b.onclick = () => rpTrade(b.dataset.rb, 'buy', qv(b.dataset.rb)));
  $$('[data-rs]', box).forEach(b => b.onclick = () => rpTrade(b.dataset.rs, 'sell', qv(b.dataset.rs)));
  $$('[data-rmax]', box).forEach(b => b.onclick = () => { const s = b.dataset.rmax, px = rpPx(s), inp = $(`[data-rq="${CSS.escape(s)}"]`, box);
    inp.value = RP.pos[s] && !(RP.cash >= px) ? RP.pos[s].qty : whole(s) ? Math.floor(RP.cash / px) : Math.floor(RP.cash / px * 1e6) / 1e6; inp.focus(); });
}
addEventListener('keydown', e => { if (page === 'replay' && RP && !RP.done && $('#rpView .rp-steps') && e.key === 'ArrowRight' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); rpStep(1); } });

/* ---------------------------------------------------------------- shrink big numbers to fit their cards */
function fitStatNums() {
  document.querySelectorAll('.pp-stat .v, .pp-stat .s').forEach(el => {
    el.style.fontSize = '';
    const max = el.clientWidth; if (!max) return;
    let fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
    while (el.scrollWidth > max + 1 && fs > 11 && n++ < 40) { fs -= 1; el.style.fontSize = fs + 'px'; }
  });
}
(function () {
  let q = 0; const go = () => { if (!q) q = setTimeout(() => { q = 0; fitStatNums(); }, 30); };
  new MutationObserver(go).observe(document.body, { childList: true, subtree: true, characterData: true });
  addEventListener('resize', go); go();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
  if (window.ResizeObserver) new ResizeObserver(go).observe(document.body);
})();

/* ---------------------------------------------------------------- small dialog */
function ppDialog(html, onMount) {
  ppDialogClose();
  const w = document.createElement('div'); w.className = 'modal-wrap'; w.id = 'ppDlg';
  w.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  w.onclick = e => { if (e.target === w) ppDialogClose(); };
  document.body.append(w);
  if (onMount) onMount(w);
}
function ppDialogClose() { const d = document.getElementById('ppDlg'); if (d) d.remove(); }
addEventListener('keydown', e => { if (e.key === 'Escape') ppDialogClose(); });

/* ---------------------------------------------------------------- gifts from the founder */
let giftShowing = false;
function checkGifts() {
  if (!P || !P.gifts || giftShowing || document.getElementById('ppDlg')) return;
  const g = P.gifts.find(x => !x.seen); if (!g) return;
  giftShowing = true;
  ppDialog(`<div class="pp-gift"><div class="pp-gift-ic">${icon('gift')}</div>
      ${(() => { const where = g.currency === 'INR' ? 'India (₹)' : 'US ($)', amt = `<span class="num">${money(g.amount, g.currency, 0)}</span>`;
        if (g.kind === 'take') return `<div class="label">A note from the founder</div><h2>The founder took ${amt} from your account</h2>
          <p class="t2">It was taken from the cash in your ${where} practice account. Pretend money, real prices.</p>`;
        if (g.kind === 'reset') return `<div class="label">A note from the founder</div><h2>The founder reset your account</h2>
          <p class="t2">Your ${where} practice account is back to ${amt} with a fresh start: no holdings, orders or history.</p>`;
        return `<div class="label">A gift for you</div><h2>The founder gifted you ${amt}</h2>
          <p class="t2">It’s been added to your ${where} practice account. Pretend money, real prices.</p>`; })()}
      ${g.note ? `<blockquote class="pp-gift-note">${esc(g.note)}<cite>— the founder</cite></blockquote>` : ''}
      <div class="acts"><button class="btn primary" id="giftOk">${g.kind === 'take' || g.kind === 'reset' ? 'OK' : 'Thanks!'}</button></div></div>`, w => {
    const done = async () => {
      ppDialogClose(); giftShowing = false; g.seen = true;
      try { await api('/api/paper/gift/seen', { body: { id: g.id } }); } catch {}
      if (ACCT !== g.currency) { ACCT = g.currency; store.set('pp_acct', ACCT); }
      render(true);
    };
    w.querySelector('#giftOk').onclick = done;
    w.onclick = e => { if (e.target === w) done(); };
    w.querySelector('#giftOk').focus();
  });
}

/* ---------------------------------------------------------------- edit a waiting order */
function editOrder(id) {
  let o = null, acct = 'USD';
  ['USD', 'INR'].forEach(c => { const f = P.accounts[c].orders.find(x => x.id === id); if (f) { o = f; acct = c; } });
  if (!o) { toast('That order already filled or was cancelled'); return; }
  const trail = o.type === 'trail';
  const kind = o.oco ? (o.bracket === 'target' ? 'Bracket target (take profit)' : 'Bracket stop-loss') : trail ? 'Trailing stop' : o.type === 'stop' ? 'Stop-loss' : o.side === 'buy' ? 'Buy limit' : 'Sell limit';
  const when = o.side === 'buy' || o.type === 'stop' ? 'falls to' : 'rises to';
  ppDialog(`<h2>Edit order: ${esc(label(o.symbol))}</h2>
    <p class="t2 small" style="margin-top:0">${kind}. ${o.side === 'buy' ? 'Buys' : 'Sells'} when the price ${when} your trigger price.${o.now ? ` Price now: <b class="num">${money(o.now, acct)}</b>.` : ''}</p>
    <form id="eoForm" novalidate>
      <label class="field"><span>Quantity</span><input class="input num" name="qty" type="number" step="any" min="0" value="${o.qty}"></label>
      <label class="field"><span>${trail ? 'Sell if it falls this % from its top' : 'Trigger price'}</span><input class="input num" name="price" type="number" step="any" min="0" value="${trail ? o.trail_pct : (+o.price).toFixed(2)}"></label>
      <p class="t3 small" id="eoHint"></p>
      <div class="formerr hidden" id="eoErr"></div>
      <div class="acts"><button type="button" class="btn danger quiet" id="eoCancelOrder">Cancel order</button><span class="spacer"></span><button type="button" class="btn" id="eoClose">Close</button><button class="btn primary">Save changes</button></div>
    </form>`, w => {
    const f = w.querySelector('#eoForm'), hint = w.querySelector('#eoHint'), err = w.querySelector('#eoErr');
    const upd = () => {
      let pr = +f.price.value; const q = +f.qty.value;
      if (!(pr > 0) || !(q > 0)) { hint.textContent = ''; return; }
      if (trail) { pr = o.high * (1 - pr / 100); hint.innerHTML = `Right now it would sell at about <b class="num">${money(pr, acct)}</b> (top so far ${money(o.high, acct)}). Total about <b class="num">${money(pr * q, acct)}</b>.`; return; }
      const d = o.now ? (pr / o.now - 1) * 100 : null;
      hint.innerHTML = `Total about <b class="num">${money(pr * q, acct)}</b>${d == null ? '' : ` · trigger is <b class="num">${Math.abs(d).toFixed(1)}% ${d < 0 ? 'below' : 'above'}</b> today's price`}.`;
    };
    f.price.oninput = upd; f.qty.oninput = upd; upd();
    w.querySelector('#eoClose').onclick = ppDialogClose;
    w.querySelector('#eoCancelOrder').onclick = async () => {
      if (!confirm('Cancel this order?')) return;
      P = await api('/api/paper/cancel', { body: { id: o.id } }); ppDialogClose(); render(true); toast('Order cancelled');
    };
    f.onsubmit = async e => {
      e.preventDefault(); err.classList.add('hidden');
      try { P = await api('/api/paper/order/edit', { body: trail ? { id: o.id, qty: f.qty.value, trail_pct: f.price.value } : { id: o.id, qty: f.qty.value, price: f.price.value } }); ppDialogClose(); render(true); toast('Order updated'); }
      catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
    };
    f.price.focus();
  });
}

/* ---------------------------------------------------------------- batch 2: accounts, risk, recurring buys, market comparison, what-if */
function booksSwitch() {
  const b = P.books || { active: 'Main', names: ['Main'] };
  return `<div class="pp-books"><label class="t3 small" for="bookSel">Account</label><select class="input" id="bookSel">${b.names.map(n => `<option ${n === b.active ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__new">+ New account…</option></select>
    ${b.active !== 'Main' ? `<button class="btn quiet sm icon" id="bookDel" title="Delete another account" aria-label="Manage accounts">${icon('dots')}</button>` : ''}</div>`;
}
function bindBooks() {
  const s = $('#bookSel'); if (!s) return;
  s.onchange = async () => {
    const v = s.value;
    if (v === '__new') { s.value = P.books.active; newBook(); return; }
    try { P = await api('/api/paper/book/switch', { body: { name: v } }); render(true); toast(`Switched to “${v}”`, v === 'Main' ? 'Main is the account that counts for the leaderboard.' : 'Only Main counts for the leaderboard.'); } catch (x) { toast('Not switched', x.message, 'high'); }
  };
  const d = $('#bookDel'); if (d) d.onclick = () => {
    const others = P.books.names.filter(n => n !== 'Main' && n !== P.books.active);
    ppDialog(`<h2>Your practice accounts</h2><p class="t2">You’re in <b>${esc(P.books.active)}</b>. Main is the one on the leaderboard.</p>
      ${others.length ? others.map(n => `<div class="pp-inc"><b style="flex:1">${esc(n)}</b><button class="btn sm danger" data-bdel="${esc(n)}">Delete</button></div>`).join('') : '<p class="t3">To delete this account, switch to another one first.</p>'}
      <div class="acts"><button class="btn" id="bkClose">Close</button></div>`, w => {
      w.querySelector('#bkClose').onclick = ppDialogClose;
      w.querySelectorAll('[data-bdel]').forEach(b => b.onclick = async () => {
        if (!confirm(`Delete the “${b.dataset.bdel}” practice account? Its money, holdings and history are wiped. This can’t be undone.`)) return;
        try { P = await api('/api/paper/book/delete', { body: { name: b.dataset.bdel } }); ppDialogClose(); render(true); toast('Account deleted'); } catch (x) { toast('Not deleted', x.message, 'high'); }
      });
    });
  };
}
function newBook() {
  ppDialog(`<h2>New practice account</h2><p class="t2">Try a different style without touching your Main account, for example a “Safe” and a “Risky” account. Each one gets fresh starting money in both US and India.</p>
    <form id="bkForm"><label class="field"><span>Name</span><input class="input" name="name" maxlength="20" required placeholder="e.g. Risky"></label>
    <div class="formerr hidden" id="bkErr"></div>
    <div class="acts"><button type="button" class="btn" id="bkNo">Cancel</button><button class="btn primary">Create and switch</button></div></form>`, w => {
    const f = w.querySelector('#bkForm'); f.name.focus();
    w.querySelector('#bkNo').onclick = ppDialogClose;
    f.onsubmit = async e => { e.preventDefault();
      try { P = await api('/api/paper/book/new', { body: { name: f.name.value } }); ppDialogClose(); render(true); toast(`“${f.name.value.trim()}” is ready`, 'Fresh practice money. Switch back any time from the Account menu.'); }
      catch (x) { const er = w.querySelector('#bkErr'); er.textContent = x.message; er.classList.remove('hidden'); } };
  });
}

function riskPanel(a, c) {
  const ps = a.positions; if (!ps.length || !(a.value > 0)) return '';
  const big = [...ps].sort((x, y) => Math.abs(y.value) - Math.abs(x.value))[0], share = Math.abs(big.value) / a.value * 100;
  const shortShare = ps.filter(p => p.short).reduce((t, p) => t + Math.abs(p.value), 0) / a.value * 100;
  const lvl = share > 40 || shortShare > 50 ? 'risky' : share > 25 ? 'ok' : 'good';
  const word = { good: 'Well spread out', ok: 'A bit concentrated', risky: 'Risky' }[lvl];
  const tip = lvl === 'risky' ? (share > 40 ? `<b>${esc(label(big.symbol))}</b> is ${share.toFixed(0)}% of your account. If it fell 20%, your whole account would drop about ${(share * 0.2).toFixed(0)}%. Spreading money across more things lowers that risk.` : `Short sales are ${shortShare.toFixed(0)}% of your account. Shorts can lose more than you put in if prices jump.`)
    : lvl === 'ok' ? `Your biggest holding, <b>${esc(label(big.symbol))}</b>, is ${share.toFixed(0)}% of your account. Under 25% each is usually considered well spread.`
    : `Your biggest holding is ${share.toFixed(0)}% of your account, and you own ${ps.length} different thing${ps.length === 1 ? '' : 's'}. Nice and balanced.`;
  return `<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Risk meter</h2><div class="spacer"></div><span class="chip ${lvl === 'good' ? 'up' : lvl === 'risky' ? 'down' : ''}">${word}</span></div><div class="panel-b">
    <div class="pp-risk"><i style="width:${Math.min(100, share).toFixed(0)}%" class="${lvl}"></i><span style="left:25%"></span><span style="left:40%"></span></div>
    <div class="pp-riskl t3 small"><span>Spread out</span><span>Concentrated</span></div>
    <p class="t2" style="margin:10px 0 0">${tip}</p></div></section>`;
}

function recurringPanel(a, c) {
  const r = a.recurring || [];
  const ev = { day: 'every day', week: 'every week', month: 'every month' };
  return `<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Recurring buys</h2><span class="t3 small">Like a SIP: buy a fixed amount on a schedule</span><div class="spacer"></div><button class="btn sm primary" id="recAdd">${icon('plus')}Add</button></div>
    ${r.length ? `<div class="scroll-x"><table><tbody>${r.map(x => `<tr><td><b class="mono">${esc(label(x.symbol))}</b><div class="t3 small">${esc(x.name || '')}</div></td><td class="num">${money(x.amount, c)} ${ev[x.every]}</td><td class="t3 small">Next: ${new Date(x.next * 1000).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td class="r"><button class="btn sm quiet danger" data-recdel="${x.id}">Stop</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="panel-b t2">Buying a little on a schedule, whatever the price, smooths out the ups and downs. Try ${c === 'INR' ? '₹1,000 of NIFTYBEES.NS every month' : '$100 of SPY every week'}.</div>`}</section>`;
}
function bindRecurring() {
  $$('[data-recdel]').forEach(b => b.onclick = async () => { if (!confirm('Stop this recurring buy? Shares already bought stay in your account.')) return; P = await api('/api/paper/recurring/delete', { body: { id: b.dataset.recdel } }); render(true); toast('Recurring buy stopped'); });
  const ad = $('#recAdd'); if (!ad) return;
  ad.onclick = () => ppDialog(`<h2>New recurring buy</h2><p class="t2">We’ll buy this amount for you on a schedule, in the account that matches the stock (US or India). Stocks are bought in whole shares, so the amount must cover at least one share.</p>
    <form id="recForm"><label class="field"><span>Stock, fund or coin</span><input class="input" name="symbol" required placeholder="e.g. SPY, AAPL, NIFTYBEES.NS, BTC-USD" value="${ACCT === 'INR' ? 'NIFTYBEES.NS' : 'SPY'}"></label>
    <div class="pp-br2"><label class="field"><span>Amount each time</span><input class="input num" name="amount" type="number" min="0" step="any" required value="${ACCT === 'INR' ? 1000 : 100}"></label>
    <label class="field"><span>How often</span><select class="input" name="every"><option value="day">Every day</option><option value="week" selected>Every week</option><option value="month">Every month</option></select></label></div>
    <div class="formerr hidden" id="recErr"></div>
    <div class="acts"><button type="button" class="btn" id="recNo">Cancel</button><button class="btn primary">Start recurring buy</button></div></form>`, w => {
    const f = w.querySelector('#recForm'); w.querySelector('#recNo').onclick = ppDialogClose;
    f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.primary'); b.disabled = true;
      try { const r = await api('/api/paper/recurring', { body: { symbol: f.symbol.value.trim().toUpperCase(), amount: +f.amount.value, every: f.every.value } }); P = r; ppDialogClose(); render(true); toast('Recurring buy started', r.message); }
      catch (x) { const er = w.querySelector('#recErr'); er.textContent = x.message; er.classList.remove('hidden'); b.disabled = false; } };
  });
}

const BENCH = {};
async function benchOverlay(c, ts, a) {
  const sym = c === 'INR' ? '^NSEI' : 'SPY', name = c === 'INR' ? 'Nifty 50' : 'S&P 500';
  const age = Date.now() / 1000 - a.created, rng = age < 25 * 86400 ? '1mo' : age < 80 * 86400 ? '3mo' : age < 170 * 86400 ? '6mo' : age < 360 * 86400 ? '1y' : '2y';
  const key = sym + rng;
  try { BENCH[key] = BENCH[key] || await api(`/api/history/${encodeURIComponent(sym)}?range=${rng}`); } catch { return null; }
  const h = BENCH[key]; if (!h || !h.c || !h.t) return null;
  const T = h.t.map(t => t > 1e12 ? t : t * 1000), C = h.c;
  const at = ms => { let r = null; for (let i = 0; i < T.length; i++) { if (T[i] > ms) break; if (C[i] != null) r = C[i]; } return r; };
  const firstValid = C.find(v => v != null);
  const b0 = at(a.created * 1000) || firstValid; if (!b0) return null;
  const line = ts.map(t => { const v = at(t); return v == null ? null : a.start * v / b0; });
  const last = C.filter(v => v != null).pop();
  return { line, name, ret: (last / b0 - 1) * 100 };
}

const WHATIF = {};
async function paintWhatIf(a, c) {
  if (!a.trades.some(t => t.side === 'sell' || t.side === 'cover')) return;
  try { if (!WHATIF.p || Date.now() - WHATIF.t > 60000) { WHATIF.p = (await api('/api/paper/whatif', { body: {} })).prices; WHATIF.t = Date.now(); } } catch { return; }
  a.trades.forEach(t => {
    const el = document.querySelector(`[data-wi="${t.id}"]`), now = WHATIF.p[t.symbol]; if (!el || !now) return;
    const diff = (now - t.price) * t.qty * (t.side === 'cover' ? -1 : 1);
    el.innerHTML = Math.abs(diff) < 0.005 ? 'Same price now' : t.side === 'cover'
      ? `If you’d stayed short: <span class="${dir(diff)}">${smoney(diff, c)}</span> ${diff > 0 ? 'more' : 'less'} by now`
      : `If you’d kept them: worth ${money(now * t.qty, c)} now, <span class="${dir(diff)}">${smoney(diff, c)}</span> ${diff > 0 ? '(sold too early)' : '(good sell)'}`;
  });
}
// "Start a friends league": scroll to the leagues box (waiting for it to load if needed) and put the cursor in the name box
function goLeagues(tries = 0) {
  const box = $('#leagues'), inp = $('#lgNew input');
  if (box && box.innerHTML.trim()) { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { inp && inp.focus({ preventScroll: true }); box.classList.add('pp-flash'); setTimeout(() => box.classList.remove('pp-flash'), 1600); }, 450); return; }
  if (tries < 40) setTimeout(() => goLeagues(tries + 1), 150);
}


/* ---------------------------------------------------------------- practice options (US account) */
let OPT = { sym: store.get('pp_opt_sym', 'AAPL'), exp: null, chain: null };
function optionsPage(v) {
  v.innerHTML = `<div id="opView"><div class="pp-head"><div><h1>Options</h1><p class="t2">Practise calls and puts with pretend money. US stocks and funds, paid from your US account.</p></div></div>
    <details class="panel pp-optintro" ${store.get('pp_opt_seen', '') ? '' : 'open'}><summary><b>New to options? Read this first</b></summary><div class="panel-b">
      <p>An <b>option</b> is a contract that lets you bet on a stock’s price without buying the stock. One contract covers <b>100 shares</b>.</p>
      <p>A <b>call</b> gains value when the price goes <b class="up">up</b>. A <b>put</b> gains value when the price goes <b class="down">down</b>.</p>
      <p>You pay a <b>premium</b> up front. That’s the most you can lose. Each option has a <b>strike</b> price and an <b>expiry</b> date. At expiry, a call is worth (stock price − strike) if that’s positive, otherwise nothing. A put is worth (strike − stock price) if positive.</p>
      <p>Options lose a little value every day as expiry gets closer, so the price has to move <b>enough</b> and <b>soon enough</b>. Most options bought by beginners expire worthless: that’s why practising first is smart.</p>
      <p class="t3 small">Prices here are calculated from the stock’s real recent price swings (the Black-Scholes formula), with a small gap between the buy and sell price like a real market. Real option prices differ.</p></div></details>
    <section class="panel" style="margin-top:16px"><div class="panel-h pp-opth"><form id="opSym" class="pp-optsym"><input class="input mono" name="s" value="${esc(OPT.sym)}" maxlength="12" aria-label="Stock symbol" placeholder="e.g. AAPL"><button class="btn sm">Show</button></form><div id="opExp" class="seg"></div><div class="spacer"></div><span class="t3 small" id="opInfo"></span></div>
      <div id="opChain"><div class="empty">Loading prices…</div></div></section>
    <section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Your options</h2><span class="t3 small" id="opCash"></span></div><div id="opPos"></div></section></div>`;
  $('.pp-optintro').addEventListener('toggle', () => store.set('pp_opt_seen', '1'));
  $('#opSym').onsubmit = e => { e.preventDefault(); const x = e.target.s.value.trim().toUpperCase(); if (!x) return; OPT.sym = x; OPT.exp = null; store.set('pp_opt_sym', x); loadChain(); };
  loadChain(); paintOptPositions();
}
async function loadChain() {
  const box = $('#opChain'); if (!box) return;
  box.innerHTML = '<div class="empty">Loading prices…</div>';
  try { OPT.chain = await api('/api/paper/options/chain?symbol=' + encodeURIComponent(OPT.sym) + (OPT.exp ? '&exp=' + OPT.exp : '')); }
  catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; $('#opExp').innerHTML = ''; $('#opInfo').textContent = ''; return; }
  const c = OPT.chain; OPT.exp = c.exp;
  $('#opExp').innerHTML = c.expiries.map(x => `<button type="button" data-ex="${x}" class="${x === c.exp ? 'on' : ''}">${new Date(x + 'T12:00:00Z').toLocaleDateString([], { day: 'numeric', month: 'short' })}</button>`).join('');
  $$('[data-ex]').forEach(b => b.onclick = () => { OPT.exp = b.dataset.ex; loadChain(); });
  $('#opInfo').textContent = `${c.name} ${money(c.price)} · expires in ${c.days} day${c.days === 1 ? '' : 's'} · swings ${c.vol}% a year`;
  const atm = c.rows.reduce((b, r) => Math.abs(r.strike - c.price) < Math.abs(b.strike - c.price) ? r : b, c.rows[0]);
  box.innerHTML = `<div class="scroll-x"><table class="pp-chain"><thead><tr><th class="label r">Call price</th><th class="label"></th><th class="label c">Strike</th><th class="label"></th><th class="label r">Put price</th></tr></thead><tbody>
    ${c.rows.map(r => `<tr class="${r === atm ? 'atm' : ''}"><td class="r num ${r.strike < c.price ? 'itm' : ''}">${money(r.call.ask)}<div class="t3 small">${money(r.call.ask * 100, 'USD', 0)} a contract</div></td>
      <td><button class="btn sm" data-buy="call|${r.strike}">Buy call</button></td><td class="c num"><b>${money(r.strike)}</b>${r === atm ? '<div class="t3 small">near today’s price</div>' : ''}</td>
      <td><button class="btn sm" data-buy="put|${r.strike}">Buy put</button></td><td class="r num ${r.strike > c.price ? 'itm' : ''}">${money(r.put.ask)}<div class="t3 small">${money(r.put.ask * 100, 'USD', 0)} a contract</div></td></tr>`).join('')}</tbody></table></div>
    <p class="t3 small" style="padding:0 16px 12px">Prices shown are what you pay per share; one contract is 100 shares. Shaded = already “in the money”.</p>`;
  $$('[data-buy]').forEach(b => b.onclick = () => { const [t, k] = b.dataset.buy.split('|'); buyOptDialog(t, +k); });
}
function buyOptDialog(type, k) {
  const c = OPT.chain, r = c.rows.find(x => x.strike === k), q = r[type], call = type === 'call';
  const be = call ? k + q.ask : k - q.ask;
  ppDialog(`<h2>Buy a ${call ? 'call' : 'put'}: ${esc(c.symbol)} ${money(k)}</h2>
    <p class="t2" style="margin-top:0">You’re betting ${esc(c.symbol)} ${call ? 'rises above' : 'falls below'} <b>${money(be)}</b> (the break-even) by ${new Date(c.exp + 'T12:00:00Z').toLocaleDateString([], { day: 'numeric', month: 'long' })}.</p>
    <label class="field"><span>Contracts (each = 100 shares)</span><input class="input num" id="ocQ" type="number" min="1" max="100" step="1" value="1"></label>
    <div class="pp-optsum" id="ocSum"></div>
    <div class="acts"><button class="btn quiet" id="ocX">Cancel</button><button class="btn primary" id="ocGo">Buy</button></div>`, w => {
    const sum = () => { const n = Math.max(1, Math.floor(+$('#ocQ', w).value || 1)), cost = q.ask * 100 * n;
      $('#ocSum', w).innerHTML = `<div><span>You pay</span><b>${money(cost)}</b></div><div><span>Most you can lose</span><b class="down">${money(cost)}</b></div><div><span>Break-even at expiry</span><b>${money(be)}</b></div><div><span>Cash available</span><b>${money(P.accounts.USD.free_cash ?? P.accounts.USD.cash)}</b></div>`; };
    sum(); $('#ocQ', w).oninput = sum;
    $('#ocX', w).onclick = ppDialogClose;
    $('#ocGo', w).onclick = async () => { const b = $('#ocGo', w); b.disabled = true;
      try { await api('/api/paper/options/order', { body: { symbol: c.symbol, type, strike: k, exp: c.exp, qty: Math.floor(+$('#ocQ', w).value || 1), side: 'buy' } });
        ppDialogClose(); toast('Option bought', `${c.symbol} ${money(k)} ${call ? 'call' : 'put'}. Track it under Your options.`); await refresh(); paintOptPositions(); }
      catch (e) { toast('Could not buy', e.message, 'high'); b.disabled = false; } };
  });
}
function paintOptPositions() {
  const box = $('#opPos'); if (!box || !P) return;
  const a = P.accounts.USD, list = a.options || [];
  $('#opCash').textContent = `US cash ${money(a.free_cash ?? a.cash)}`;
  box.innerHTML = list.length ? `<div class="scroll-x"><table><thead><tr><th class="label">Contract</th><th class="label r">Qty</th><th class="label r">Paid</th><th class="label r">Now</th><th class="label r">Profit / loss</th><th class="label r">Expires</th><th></th></tr></thead><tbody>
    ${list.map(o => `<tr><td><span class="chip ${o.type === 'call' ? 'up' : 'down'}">${o.type === 'call' ? 'Call' : 'Put'}</span> <b class="mono">${esc(o.symbol)}</b> ${money(o.strike)}</td><td class="r num">${o.qty}</td><td class="r num">${money(o.cost)}</td><td class="r num">${money(o.value)}</td>
      <td class="r num ${dir(o.pl)}">${smoney(o.pl, 'USD')} <span class="t3 small">(${pct(o.pl_pct)})</span></td><td class="r small t2">${o.days < 1 ? 'today' : Math.round(o.days) + ' days'}</td><td class="r"><button class="btn sm" data-osell="${esc(o.id)}">Sell</button></td></tr>`).join('')}</tbody></table></div>
    <p class="t3 small" style="padding:0 16px 12px">Anything you still hold at expiry is settled automatically: you get its value in cash, or nothing if it finished out of the money.</p>`
    : '<div class="empty">No options yet. Pick a strike above and press Buy call or Buy put.</div>';
  $$('[data-osell]', box).forEach(b => b.onclick = async () => {
    const o = list.find(x => x.id === b.dataset.osell); const n = o.qty > 1 ? prompt(`Sell how many of your ${o.qty} contracts?`, o.qty) : 1; if (!n) return;
    const [sym, t, k, exp] = o.id.split('|');
    try { await api('/api/paper/options/order', { body: { symbol: sym, type: t === 'C' ? 'call' : 'put', strike: +k, exp, qty: Math.floor(+n), side: 'sell' } }); toast('Sold', `${o.label}`); await refresh(); paintOptPositions(); }
    catch (e) { toast('Could not sell', e.message, 'high'); }
  });
}

/* ---------------------------------------------------------------- offline mode notice */
function paintOffline() {
  let b = document.getElementById('offBar');
  if (navigator.onLine) { if (b) { b.remove(); toastOnline(); } return; }
  if (b) return;
  b = document.createElement('div'); b.id = 'offBar'; b.className = 'offbar'; b.setAttribute('role', 'status');
  b.textContent = 'You’re offline. Showing what was saved on this device; prices aren’t updating. It reconnects by itself.';
  document.body.prepend(b);
}
let _wasOff = !navigator.onLine;
function toastOnline() { _wasOff = false; }
addEventListener('offline', () => { _wasOff = true; paintOffline(); });
addEventListener('online', paintOffline);
paintOffline();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});


/* ---------------------------------------------------------------- the owner's announcement (the same one as on StockPulse) */
I.bell = I.bell || '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>';
async function paintPpAnn(force) {
  const el = $('#ppAnn'); if (!el) return;
  if (!force && Date.now() - (+el.dataset.at || 0) < 300000) return;   // look again every 5 minutes
  el.dataset.at = Date.now();
  let a; try { a = await api('/api/announce'); } catch { return; }
  if (!a || !a.text || store.get('sp_ann_x', '') === a.id || a.where === 'app' || (a.until && Date.now() / 1000 > a.until)) { el.innerHTML = ''; return; }
  const ext = /^https:/.test(a.link || '');
  el.innerHTML = `<div class="ann ${esc(a.level || 'info')}" role="status">${icon('bell')}<div class="ann-t"><p>${esc(a.text)}</p><div class="who">From the founder</div>
      ${a.link ? `<a class="btn sm ann-go" href="${esc(a.link)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(a.link_text || 'Learn more')}</a>` : ''}</div>
    <button class="btn quiet sm icon" id="ppAnnX" aria-label="Close announcement">${icon('x')}</button></div>`;
  $('#ppAnnX').onclick = () => { store.set('sp_ann_x', a.id); el.innerHTML = ''; };
}
