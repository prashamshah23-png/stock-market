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
  logo: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  back: '<path d="M15 18l-6-6 6-6"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', trade: '<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>', dl: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
};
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
      <h1>Practice trading with pretend money.</h1>
      <p>Start with <b>$10,000</b> for US stocks, crypto and commodities, and <b>₹1,00,000</b> for Indian stocks. Real live prices. No real money, ever.</p>
      <ul class="pp-ticks"><li>Buy and sell at real market prices</li><li>Limit orders and stop-losses, like a real broker</li><li>See your profit or loss, and compare with others</li><li>Reset any time and start over</li></ul>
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
      <p class="t2 small" style="text-align:center;margin-top:16px">No account? <a href="/#/signup">Create a free StockPulse account</a></p>`}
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
const PAGES = [['home', 'Dashboard', 'home'], ['trade', 'Trade', 'trade'], ['history', 'History', 'list'], ['leaders', 'Leaderboard', 'trophy'], ['how', 'How it works', 'help']];
function shell() {
  root.innerHTML = `<header class="pp-top"><a class="pp-brand" href="#/home">${icon('logo')}StockPulse <span>Paper</span></a>
      <span class="pp-badge">Practice money</span>
      <nav class="pp-nav">${PAGES.map(([k, l, i]) => `<a href="#/${k}" data-p="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</nav>
      <div class="spacer"></div>
      <a class="btn quiet sm pp-back" href="/">${icon('back')}<span>StockPulse alerts</span></a>
      <span class="pp-me" title="${esc(ME.email)}">${esc((ME.name || '?').slice(0, 1).toUpperCase())}</span></header>
    ${ME.guest ? `<div class="pp-guest">You're trying this as a guest. <a href="/#/account">Save your account</a> to keep your practice money.</div>` : ''}
    <main class="pp-main" id="view"></main>
    <nav class="pp-tabbar">${PAGES.slice(0, 4).map(([k, l, i]) => `<a href="#/${k}" data-p="${k}">${icon(i)}<span>${l}</span></a>`).join('')}</nav>`;
}
function onRoute() {
  const m = location.hash.match(/^#\/(\w+)(?:\/(.+))?/) || [];
  page = PAGES.some(p => p[0] === m[1]) ? m[1] : 'home';
  if (page === 'trade' && m[2]) tradeSym = decodeURIComponent(m[2]).toUpperCase();
  $$('[data-p]').forEach(a => a.classList.toggle('on', a.dataset.p === page));
  render(true);
  scrollTo(0, 0);
}
addEventListener('hashchange', () => ME && onRoute());
async function refresh() {
  try { P = await api('/api/paper'); } catch { return; }
  render(false);
}
function render(full) {
  const v = $('#view'); if (!v) return;
  if (!P) { v.innerHTML = '<div class="empty">Loading your practice account…</div>'; return; }
  if (page === 'home') home(v);
  else if (page === 'trade') { if (full || !$('#tForm')) trade(v); else paintTradeQuote(); }
  else if (page === 'history') history_(v);
  else if (page === 'leaders') { if (full) leaders(v); }
  else if (page === 'how') how(v);
}
const A = () => P.accounts[ACCT];
const acctSwitch = () => `<div class="seg pp-acct">${[['USD', 'US, crypto & commodities ($)'], ['INR', 'India (₹)']].map(([k, l]) => `<button data-acct="${k}" class="${ACCT === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function bindAcct() { $$('[data-acct]').forEach(b => b.onclick = () => { ACCT = b.dataset.acct; store.set('pp_acct', ACCT); render(true); }); }

/* ---------------------------------------------------------------- dashboard */
function home(v) {
  const a = A(), c = ACCT;
  v.innerHTML = `<div class="pp-head"><div><h1>Your practice account</h1><p class="t2">Pretend money, real prices. Started ${new Date(a.created * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })} with ${money(a.start, c, 0)}.</p></div>${acctSwitch()}</div>
    <div class="pp-stats">
      <div class="pp-stat main"><div class="label">Total value</div><div class="v num">${money(a.value, c)}</div><div class="s ${dir(a.pl)} num">${smoney(a.pl, c)} (${pct(a.pl_pct)}) all time</div></div>
      <div class="pp-stat"><div class="label">Cash to spend</div><div class="v num">${money(a.cash, c)}</div></div>
      <div class="pp-stat"><div class="label">Invested</div><div class="v num">${money(a.invested, c)}</div></div>
      <div class="pp-stat"><div class="label">Today</div><div class="v num ${dir(a.day_pl)}">${smoney(a.day_pl, c)}</div></div>
      <div class="pp-stat"><div class="label">Closed trades</div><div class="v num">${a.wins + a.losses}</div><div class="s t3">${a.wins} won · ${a.losses} lost${a.wins + a.losses ? ` · ${smoney(a.realized, c)}` : ''}</div></div>
    </div>
    <section class="panel"><div class="panel-h"><h2>Account value over time</h2></div><div class="panel-b"><canvas id="eq" class="pp-chart"></canvas>${a.equity.length < 2 ? '<p class="t3 small" style="margin:8px 0 0">The line grows as days pass. It records your value once a day.</p>' : ''}</div></section>
    <section class="panel" style="margin-top:20px"><div class="panel-h"><h2>What you own</h2><div class="spacer"></div>${a.positions.length ? `<button class="btn danger sm" id="sellEvery">Sell everything</button>` : ''}<a class="btn primary sm" href="#/trade">${icon('trade')}Trade</a></div>
      ${a.positions.length ? `<div class="scroll-x"><table><thead><tr><th class="label">Holding</th><th class="label r">Quantity</th><th class="label r">Avg cost</th><th class="label r">Price</th><th class="label r">Today</th><th class="label r">Value</th><th class="label r">Profit / loss</th><th></th></tr></thead><tbody>
      ${a.positions.map(p => `<tr><td><b class="mono">${esc(label(p.symbol))}</b><div class="t3 small">${esc(p.name)}</div></td><td class="r num">${num(p.qty)}</td><td class="r num">${money(p.avg, c)}</td><td class="r num">${money(p.price, c)}</td>
        <td class="r num ${dir(p.change_pct)}">${pct(p.change_pct)}</td><td class="r num">${money(p.value, c)}</td><td class="r num ${dir(p.pl)}">${smoney(p.pl, c)}<div class="small">${pct(p.pl_pct)}</div></td>
        <td class="r" style="white-space:nowrap"><a class="btn sm" href="#/trade/${encodeURIComponent(p.symbol)}">Buy / sell</a> <button class="btn sm danger" data-sellall="${esc(p.symbol)}">Sell all</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><h3>You don't own anything yet</h3><p>Pick a stock, coin or commodity and make your first practice trade. Not sure what to pick? Look at <a href="/#/opportunities">today's ideas</a> or the <a href="/#/tools/screener">stock finder</a>.</p><a class="btn primary" href="#/trade">Make a trade</a></div>`}</section>
    ${a.orders.length ? `<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Waiting orders</h2></div><div class="scroll-x"><table><tbody>
      ${a.orders.map(o => `<tr><td><b class="mono">${esc(label(o.symbol))}</b></td><td>${o.type === 'stop' ? 'Stop-loss: sell' : o.side === 'buy' ? 'Buy' : 'Sell'} ${num(o.qty)}</td><td class="t2">when price ${o.side === 'buy' || o.type === 'stop' ? 'falls to' : 'rises to'} <b class="num">${money(o.price, c)}</b></td><td class="t3 small">${new Date(o.ts * 1000).toLocaleDateString()}</td><td class="r"><button class="btn quiet sm" data-cancel="${o.id}">Cancel</button></td></tr>`).join('')}</tbody></table></div></section>` : ''}
    <p class="note">Practice only. Nothing here is real money and no real orders are placed. Prices refresh every 30 seconds.</p>
    ${links()}`;
  bindAcct();
  $$('[data-sellall]').forEach(b => b.onclick = () => sellAll(b.dataset.sellall));
  if ($('#sellEvery')) $('#sellEvery').onclick = () => sellAll(null);
  $$('[data-cancel]').forEach(b => b.onclick = async () => { P = await api('/api/paper/cancel', { body: { id: b.dataset.cancel } }); render(true); toast('Order cancelled'); });
  const eq = a.equity.length ? a.equity.map(e => e[1]) : [a.start];
  lineChart($('#eq'), eq.length === 1 ? [a.start, a.value] : eq.concat(a.value !== eq[eq.length - 1] ? [a.value] : []), a.start, a.equity.map(e => e[0]));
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
function lineChart(cv, vals, base, labels) {
  if (!cv || !vals.length) return;
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const lo = Math.min(...vals, base ?? Infinity), hi = Math.max(...vals, base ?? -Infinity), pad = (hi - lo) * 0.12 || hi * 0.01 || 1;
  const y = v => H - 8 - (v - (lo - pad)) / (hi - lo + 2 * pad) * (H - 16), x = i => vals.length === 1 ? W / 2 : 4 + i / (vals.length - 1) * (W - 8);
  const up = vals[vals.length - 1] >= (base ?? vals[0]), col = css(up ? '--up' : '--down');
  if (base != null) { g.strokeStyle = css('--line'); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, y(base)); g.lineTo(W, y(base)); g.stroke(); g.setLineDash([]); }
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, col + '33'); grad.addColorStop(1, col + '00');
  g.beginPath(); vals.forEach((v, i) => i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))); g.lineTo(x(vals.length - 1), H); g.lineTo(x(0), H); g.closePath(); g.fillStyle = grad; g.fill();
  g.beginPath(); vals.forEach((v, i) => i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))); g.strokeStyle = col; g.lineWidth = 2; g.stroke();
}

/* ---------------------------------------------------------------- trade */
let Q = null, side = 'buy', otype = 'market', qmode = 'qty';
function trade(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>Trade</h1><p class="t2">Search for anything: US or Indian stocks (add .NS for NSE, e.g. TCS.NS), crypto like Bitcoin, or commodities like gold.</p></div></div>
    <div class="pp-trade"><section class="panel"><div class="panel-b">
      <div class="pp-search"><input class="input" id="sym" placeholder="Search: Apple, Reliance, Bitcoin, Gold…" autocomplete="off" value="${esc(tradeSym || '')}"><div class="suggest hidden" id="sug"></div></div>
      <div class="pp-picks">${['AAPL', 'NVDA', 'TSLA', 'RELIANCE.NS', 'TCS.NS', 'BTC-USD', 'ETH-USD', 'GC=F', 'SI=F'].map(s => `<button class="chip mono" data-pick="${s}">${esc(label(s))}</button>`).join('')}</div>
      <div id="quote"></div></div></section>
    <section class="panel"><form class="panel-b" id="tForm">
      <div class="seg pp-side"><button type="button" data-side="buy">Buy</button><button type="button" data-side="sell">Sell</button></div>
      <label class="field"><span>Order type</span><select class="input" id="otype"><option value="market">Market: buy or sell now at the current price</option><option value="limit">Limit: only at a price I choose</option><option value="stop">Stop-loss: sell if the price falls to…</option></select></label>
      <label class="field hidden" id="pxRow"><span id="pxLbl">Price</span><input class="input num" id="px" type="number" step="any" min="0"></label>
      <div class="seg" id="qmode" style="margin-bottom:10px"><button type="button" data-q="qty">Quantity</button><button type="button" data-q="amt">Amount of money</button></div>
      <label class="field"><span id="qLbl">How many</span><input class="input num" id="qty" type="number" step="any" min="0" placeholder="e.g. 5"></label>
      <button type="button" class="pp-max hidden" id="maxBtn"></button>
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
  $$('[data-side]').forEach(b => b.onclick = () => { side = b.dataset.side; if (side === 'buy' && otype === 'stop') otype = 'market'; paintForm(); });
  $$('[data-q]').forEach(b => b.onclick = () => { qmode = b.dataset.q; paintForm(); });
  $('#otype').onchange = e => { otype = e.target.value; if (otype === 'stop') side = 'sell'; paintForm(); };
  $('#qty').oninput = paintForm; $('#px').oninput = paintForm;
  $('#maxBtn').onclick = () => { const a = A(), pos = Q && a.positions.find(p => p.symbol === Q.symbol);
    qmode = 'qty';
    if (side === 'sell' && pos) $('#qty').value = pos.qty;
    else if (side === 'buy' && Q) { const px = otype === 'market' ? Q.live || Q.price : +$('#px').value || Q.live; $('#qty').value = whole(Q.symbol) ? Math.floor(a.cash / px) : Math.floor(a.cash / px * 1e6) / 1e6; }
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
  } catch (e) { Q = null; $('#quote').innerHTML = `<div class="formerr">${esc(e.message === 'Unknown symbol' ? `Couldn't find "${tradeSym}". Try the search box.` : e.message)}</div>`; paintForm(); return; }
  paintTradeQuote(); paintForm();
}
function paintTradeQuote() {
  if (!Q || !$('#quote')) return;
  const a = A(), pos = a.positions.find(p => p.symbol === Q.symbol), live = pos ? pos.price : Q.price; Q.live = live;
  const m = (live / Q.first - 1) * 100;
  $('#quote').innerHTML = `<div class="pp-q"><div><div class="pp-qs mono">${esc(label(Q.symbol))}</div><div class="t3 small mono">${esc(Q.symbol)}</div></div><div class="r"><div class="pp-qp num">${money(live, ACCT)}</div><div class="small ${dir(m)}">${pct(m)} this month</div></div></div>
    <canvas id="qc" class="pp-chart sm"></canvas>
    <div class="pp-own">${pos ? `You own <b class="num">${num(pos.qty)}</b> (worth ${money(pos.value, ACCT)}, <span class="${dir(pos.pl)}">${smoney(pos.pl, ACCT)}</span>)` : "You don't own any yet."} · Cash: <b class="num">${money(a.cash, ACCT)}</b></div>`;
  lineChart($('#qc'), Q.closes.concat([live]), Q.first);
}
function orderQty() {
  const n = +$('#qty').value || 0, px = otype === 'market' ? Q?.live || Q?.price : +$('#px').value || Q?.live || 0;
  if (!Q || !px) return 0;
  const q = qmode === 'amt' ? n / px : n;
  return whole(Q.symbol) ? Math.floor(q) : Math.round(q * 1e6) / 1e6;
}
function paintForm() {
  $$('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === side));
  $('#tForm').classList.toggle('selling', side === 'sell');
  $('#otype').value = otype;
  $$('[data-q]').forEach(b => { b.classList.toggle('on', b.dataset.q === qmode); });
  $('#qLbl').textContent = qmode === 'amt' ? `How much money (${SYM[ACCT]})` : (Q && whole(Q.symbol) ? 'How many shares (whole numbers)' : 'How many');
  $('#pxRow').classList.toggle('hidden', otype === 'market');
  $('#pxLbl').textContent = otype === 'stop' ? 'Sell if the price falls to' : side === 'buy' ? 'Buy when the price falls to' : 'Sell when the price rises to';
  const go = $('#go'), est = $('#est'), mb = $('#maxBtn');
  const posNow = Q && A().positions.find(p => p.symbol === Q.symbol);
  mb.classList.toggle('hidden', !Q || (side === 'sell' && !posNow));
  mb.textContent = side === 'sell' ? `Sell all ${posNow ? num(posNow.qty) : ''}` : 'Use all my cash';
  if (!Q) { go.disabled = true; go.textContent = 'Choose something to trade'; est.innerHTML = ''; return; }
  const q = orderQty(), px = otype === 'market' ? Q.live || Q.price : +$('#px').value, a = A(), pos = a.positions.find(p => p.symbol === Q.symbol);
  const total = q * (px || 0);
  let warn = '';
  if (side === 'buy' && total > a.cash) warn = `That's more than your ${money(a.cash, ACCT)} cash.`;
  if (side === 'sell' && q > (pos?.qty || 0)) warn = `You only own ${num(pos?.qty || 0)}.`;
  if (qmode === 'amt' && whole(Q.symbol) && q === 0 && +$('#qty').value) warn = "That's not enough for one whole share.";
  est.innerHTML = q && px ? `<div><span class="t2">${side === 'buy' ? 'You pay' : 'You get'} about</span><b class="num">${money(total, ACCT)}</b></div><div><span class="t2">Quantity</span><b class="num">${num(q)}</b></div>${warn ? `<div class="formerr">${esc(warn)}</div>` : ''}` : '';
  go.disabled = !q || !px || !!warn;
  go.textContent = !q ? 'Enter an amount' : otype === 'market' ? `${side === 'buy' ? 'Buy' : 'Sell'} ${num(q)} ${label(Q.symbol)}` : `Place ${otype === 'stop' ? 'stop-loss' : 'limit'} order`;
}
async function submit(e) {
  e.preventDefault();
  const go = $('#go'); go.disabled = true;
  try {
    const r = await api('/api/paper/order', { body: { symbol: Q.symbol, side, type: otype, qty: orderQty(), price: otype === 'market' ? undefined : +$('#px').value } });
    P = r; toast(r.message, 'Practice trade, not real money.');
    $('#qty').value = ''; paintTradeQuote(); paintForm();
  } catch (x) { toast('Order not placed', x.message, 'high'); go.disabled = false; }
}

const links = () => `<footer class="pp-links"><span>Also in StockPulse:</span><a href="/">Price alerts</a><a href="/#/portfolio">Real portfolio</a><a href="/#/tools/screener">Stock finder</a><a href="/#/markets/ipos">IPOs</a><a href="/#/markets/econ">Economic calendar</a><a href="/#/tools/learn">Lessons</a><a href="/#/tools/calc">SIP calculator</a></footer>`;
/* ---------------------------------------------------------------- history, leaderboard, help */
function history_(v) {
  const a = A(), c = ACCT;
  v.innerHTML = `<div class="pp-head"><div><h1>Trade history</h1><p class="t2">Every practice trade in this account.</p></div>${acctSwitch()}</div>
    <section class="panel"><div class="panel-h"><h2>${a.trades.length} trades</h2><div class="spacer"></div><a class="btn sm" href="/api/export/paper.csv">${icon('dl')}Excel</a></div>
    ${a.trades.length ? `<div class="scroll-x"><table><thead><tr><th class="label">When</th><th class="label">What</th><th class="label r">Quantity</th><th class="label r">Price</th><th class="label r">Total</th><th class="label r">Profit / loss</th></tr></thead><tbody>
    ${a.trades.map(t => `<tr><td class="small t2">${new Date(t.ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
      <td><span class="chip ${t.side === 'buy' ? 'up' : 'down'}">${t.side === 'buy' ? 'Bought' : 'Sold'}</span> <b class="mono">${esc(label(t.symbol))}</b>${t.how !== 'market' ? ` <span class="t3 small">(${t.how === 'stop' ? 'stop-loss' : 'limit'})</span>` : ''}</td>
      <td class="r num">${num(t.qty)}</td><td class="r num">${money(t.price, c)}</td><td class="r num">${money(t.total, c)}</td><td class="r num ${dir(t.pl)}">${t.pl == null ? '' : smoney(t.pl, c)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No trades yet.</div>'}</section>
    <section class="panel" style="margin-top:20px"><div class="panel-b"><h3 style="margin-top:0">Start over</h3><p class="t2">Wipe this account and get a fresh ${money(a.start, c, 0)}. This can't be undone.</p><button class="btn danger" id="reset">Reset the ${c === 'INR' ? 'India' : 'US'} account</button></div></section>`;
  bindAcct();
  $('#reset').onclick = async () => { if (!confirm('Reset this practice account? All its trades and holdings will be cleared.')) return; P = await api('/api/paper/reset', { body: { account: ACCT } }); render(true); toast('Account reset', 'Fresh practice money is ready.'); };
}
async function leaders(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>Leaderboard</h1><p class="t2">Who's doing best with their practice money. First names only.</p></div>${acctSwitch()}</div><div id="lb"><div class="empty">Loading…</div></div>`;
  bindAcct();
  let b; try { b = await api('/api/paper/leaderboard'); } catch { return; }
  const rows = b[ACCT] || [];
  $('#lb').innerHTML = `<section class="panel">${rows.length ? `<table><tbody>${rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td class="num pp-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td><b>${esc(r.name)}</b>${r.me ? ' <span class="chip">You</span>' : ''}</td><td class="t3 small">${r.trades} trades</td><td class="r num ${dir(r.pl_pct)}"><b>${pct(r.pl_pct)}</b></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nobody has traded yet. Be the first!</div>'}</section>
    <div class="set" style="margin-top:16px"><div><div class="t">Show me on the leaderboard</div><div class="h">Only your first name and your % return are shown.</div></div><label class="switch"><input type="checkbox" id="pub" ${P.public ? 'checked' : ''}><i></i></label></div>`;
  $('#pub').onchange = async e => { P = await api('/api/paper/public', { body: { public: e.target.checked } }); toast(e.target.checked ? "You're on the leaderboard" : "You're hidden from the leaderboard"); };
}
function how(v) {
  v.innerHTML = `<div class="pp-head"><div><h1>How it works</h1></div></div><section class="panel"><div class="panel-b pp-how">
    <h3>Two practice accounts</h3><p>You get <b>$10,000</b> for US stocks, crypto and commodities, and <b>₹1,00,000</b> for Indian stocks (NSE/BSE). Each is separate.</p>
    <h3>Order types</h3><p><b>Market</b>: buy or sell right now at the latest price.<br><b>Limit</b>: buy only if the price falls to your number, or sell only if it rises to it. It waits until then.<br><b>Stop-loss</b>: sell automatically if the price falls to your number, to stop a loss growing.</p>
    <p>Waiting orders are checked every minute. You'll get a StockPulse alert when one fills.</p>
    <h3>Rules</h3><p>Stocks are bought in whole shares. Crypto and commodities can be bought in small pieces, so you can buy, say, $100 of Bitcoin. There are no fees and no short-selling. Market orders fill even when the market is closed, at the last price, which real brokers don't do.</p>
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
  shell(); onRoute(); await refresh();
  clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === 'visible' && page !== 'leaders') refresh(); }, 30000);
}
boot();
