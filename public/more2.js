/* StockPulse v10: morning briefing, watchlist folders, quick alerts, practice trade from the stock panel,
   gold & silver in ₹ per gram, news feed, mutual fund tracker. Loaded after app.js and more.js. */
'use strict';
const todayISO = () => new Date().toISOString().slice(0, 10);
const qOf = sym => (S.quotes || []).find(x => x.symbol === sym) || (S.indexes || []).find(x => x.symbol === sym) || {};

/* ================================================================ gold & silver in rupees */
const GRAMS = { 'GC=F': [10, '10 g'], 'SI=F': [1000, 'kg'], 'PL=F': [10, '10 g'], 'PA=F': [10, '10 g'] };
function goldInr(sym, usdPerOz, long) {
  const g = GRAMS[sym], fx = S && S.world && S.world['INR=X'] && S.world['INR=X'].price;
  if (!g || !usdPerOz || !fx) return '';
  const v = usdPerOz * fx / 31.1035 * g[0];
  return long ? `₹${Math.round(v).toLocaleString('en-IN')} per ${g[1]} <span class="t3">(world price in rupees, before Indian taxes and duty)</span>`
    : `<div class="nm gold-inr">≈ ₹${Math.round(v).toLocaleString('en-IN')} / ${g[1]}</div>`;
}

/* ================================================================ morning briefing */
let BRIEF = { ipos: null, econ: null, at: 0 };
async function loadBriefData() {
  if (Date.now() - BRIEF.at < 600000) return;
  BRIEF.at = Date.now();
  try { BRIEF.ipos = (await api('/api/ipos')).ipos; } catch {}
  try { BRIEF.econ = (await api('/api/econ')).events; } catch {}
  paintBriefing();
}
function paintBriefing() {
  const el = $('#brief'); if (!el || !S) return;
  if (store.get('sp_brief_hide', '') === todayISO()) { el.innerHTML = ''; return; }
  const W = S.world || {}, today = todayISO();
  const chip = (sym, name, extra = '') => { const w = W[sym]; return w && w.price != null ? `<span class="bchip"><b>${name}</b> <span class="${dir(w.change_pct)}">${pct(w.change_pct)}</span>${extra}</span>` : ''; };
  const gold = W['GC=F'] ? goldInr('GC=F', W['GC=F'].price) : '';
  const fx = W['INR=X'] ? `<span class="bchip"><b>$1 =</b> ₹${W['INR=X'].price.toFixed(2)}</span>` : '';
  const q = (S.quotes || []).filter(x => x.price != null && x.change_pct != null);
  const up = q.filter(x => x.change_pct > 0).length;
  const movers = [...q].sort((a, b) => Math.abs(b.change_pct) - Math.abs(a.change_pct)).slice(0, 3);
  const items = [];
  (BRIEF.ipos || []).filter(i => i.market === S.market_code).forEach(i => {
    if (i.open_date === today) items.push(`${icon('rocket')}<span><b>${esc(i.name)}</b> IPO opens today</span>`);
    else if (i.close_date === today) items.push(`${icon('rocket')}<span><b>${esc(i.name)}</b> IPO closes today: last day to apply</span>`);
    else if (i.list_date === today) items.push(`${icon('rocket')}<span><b>${esc(i.name)}</b> lists on the market today</span>`);
  });
  q.filter(x => x.earnings && x.earnings.date === today).forEach(x => items.push(`${icon('calendar')}<span><b>${esc(label(x.symbol))}</b> reports results today. Prices can jump.</span>`));
  const now = Date.now() / 1000, eod = new Date(); eod.setHours(23, 59, 59);
  (BRIEF.econ || []).filter(e => e.ts > now - 3600 && e.ts * 1000 < eod.getTime() && ['US', 'IN'].includes(e.country)).slice(0, 4)
    .forEach(e => items.push(`${icon('calendar')}<span><b>${esc(e.event)}</b> (${e.country === 'IN' ? 'India' : 'US'}) at ${new Date(e.ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>`));
  el.innerHTML = `<section class="brief"><div class="brief-h"><div><div class="label">${new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</div><h2>Your briefing</h2></div>
      <button class="btn quiet sm icon" id="briefX" title="Hide until tomorrow" aria-label="Hide briefing until tomorrow">${icon('x')}</button></div>
    <div class="brief-row">${chip('SPY', 'US market')}${chip('^NSEI', 'NIFTY 50')}${chip('BTC-USD', 'Bitcoin')}${chip('GC=F', 'Gold', gold ? ` <span class="t3">${gold.replace(/<[^>]+>/g, '')}</span>` : '')}${fx}</div>
    <div class="brief-cols">
      <div><div class="label">Your ${esc(S.market_name)} watchlist</div>${q.length ? `<p><b class="up">${up} up</b>, <b class="down">${q.length - up} down</b> today.</p>
        <div class="brief-movers">${movers.map(m => `<button class="bmover" data-open="${esc(m.symbol)}"><b class="mono">${esc(label(m.symbol))}</b><span class="${dir(m.change_pct)}">${pct(m.change_pct)}</span></button>`).join('')}</div>`
        : `<p class="t2">Add stocks to see how they're doing here.</p>`}</div>
      <div><div class="label">Today</div>${items.length ? `<ul class="brief-today">${items.slice(0, 6).map(i => `<li>${i}</li>`).join('')}</ul>` : `<p class="t2">Nothing big scheduled today for ${esc(S.market_name)}. <a href="#/markets/econ">See the calendar</a></p>`}</div>
    </div></section>`;
  $('#briefX').onclick = () => { store.set('sp_brief_hide', todayISO()); el.innerHTML = ''; toast({ title: 'Briefing hidden until tomorrow', level: 'info' }); };
  $$('[data-open]', el).forEach(b => b.onclick = () => openDrawer(b.dataset.open));
}

/* ================================================================ watchlist folders */
let curFolder = store.get('sp_folder', '');
const foldersOf = () => [...new Set((S.watchlist || []).map(w => w.folder).filter(Boolean))].sort();
function inFolder(q) { if (!curFolder) return true; const w = S.watchlist.find(x => x.symbol === q.symbol); return w && w.folder === curFolder; }
function paintFolders() {
  const el = $('#folders'); if (!el) return;
  const fs = foldersOf();
  if (curFolder && !fs.includes(curFolder)) { curFolder = ''; store.set('sp_folder', ''); }
  const inMk = (S.quotes || []).map(q => q.symbol);
  const n = f => (S.watchlist || []).filter(w => w.folder === f && inMk.includes(w.symbol)).length;
  el.innerHTML = `<button class="fchip ${!curFolder ? 'on' : ''}" data-f="">All <span>${inMk.length}</span></button>${fs.map(f => `<button class="fchip ${curFolder === f ? 'on' : ''}" data-f="${esc(f)}">${icon('list')}${esc(f)} <span>${n(f)}</span></button>`).join('')}
    <button class="fchip add" id="newFolder">${icon('plus')}New folder</button>`;
  $$('[data-f]', el).forEach(b => b.onclick = () => { curFolder = b.dataset.f; store.set('sp_folder', curFolder); paintWatchlist(); });
  $('#newFolder').onclick = () => folderModal();
  if (curFolder && !(S.quotes || []).some(inFolder)) $('#wl').innerHTML = `<div class="empty"><h3>Nothing in "${esc(curFolder)}" for ${esc(S.market_name)}</h3><p>Open a stock and pick this folder, or <button class="linkbtn" id="fillFolder">choose stocks for it</button>.</p></div>`;
  if ($('#fillFolder')) $('#fillFolder').onclick = () => folderModal(curFolder);
}
function folderModal(name = '') {
  const qs = S.quotes || [];
  modal(`<h2>${name ? `Stocks in "${esc(name)}"` : 'New folder'}</h2><p class="t2">Group your stocks, for example "Long term", "Just watching" or "Tech".</p>
    <form id="fForm"><label class="field"><span>Folder name</span><input class="input" name="name" maxlength="30" value="${esc(name)}" placeholder="e.g. Long term" required></label>
    <div class="label" style="margin-bottom:6px">Put these stocks in it</div>
    <div class="fpick">${qs.length ? qs.map(q => { const w = S.watchlist.find(x => x.symbol === q.symbol) || {};
      return `<label class="check"><input type="checkbox" value="${esc(q.symbol)}" ${name && w.folder === name ? 'checked' : ''}><b class="mono">${esc(label(q.symbol))}</b> <span class="t3">${esc(w.folder && w.folder !== name ? 'now in ' + w.folder : (q.name || ''))}</span></label>`; }).join('') : '<p class="t3">Add stocks to your watchlist first.</p>'}</div>
    <div class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save folder</button></div></form>`, w => {
    $('#fForm', w).onsubmit = async e => {
      e.preventDefault();
      const nm = e.target.name.value.trim(); if (!nm) return;
      const picked = $$('input[type=checkbox]', w);
      try {
        for (const c of picked) {
          const cur = (S.watchlist.find(x => x.symbol === c.value) || {}).folder || '';
          if (c.checked && cur !== nm) S = await api('/api/watchlist/' + encodeURIComponent(c.value), { body: { folder: nm } });
          else if (!c.checked && cur === nm) S = await api('/api/watchlist/' + encodeURIComponent(c.value), { body: { folder: '' } });
        }
        closeModal(); curFolder = picked.some(c => c.checked) ? nm : ''; store.set('sp_folder', curFolder); renderView(true);
      } catch (err) { toast({ title: 'Could not save', body: err.message, level: 'high' }); }
    };
  });
}

/* ================================================================ stock panel add-ons: quick alerts, folder, practice trade */
const quickAlertsHtml = sym => `<div class="sec">${icon('bell')}<h2 style="margin:0;font-size:16px">Quick alerts</h2></div>
  <div class="qalerts" id="qal">
    <div class="qa"><span>Tell me if it <b class="down">falls</b></span><input class="input num" id="qaDown" type="number" step="0.5" min="0.5" value="5"><span>% from today's price</span><button class="btn sm" data-qa-set="down">Set</button></div>
    <div class="qa"><span>Tell me if it <b class="up">rises</b></span><input class="input num" id="qaUp" type="number" step="0.5" min="0.5" value="10"><span>% from today's price</span><button class="btn sm" data-qa-set="up">Set</button></div>
    <div class="qa"><span>Sold it? Tell me when it's back to</span><input class="input num" id="qaSold" type="number" step="any" placeholder="price"><button class="btn sm" data-qa-set="sold">Set</button></div>
    <div class="qa-old" id="qaOld"><span class="t3 small">Or pick an old price:</span></div>
    <div class="qa"><span>Folder</span><select class="input" id="qaFolder" style="max-width:220px"></select></div>
  </div>`;
async function bindQuickAlerts(sym) {
  const box = $('#qal'); if (!box) return;
  const w = S.watchlist.find(x => x.symbol === sym); if (!w) return;
  const fs = foldersOf();
  $('#qaFolder').innerHTML = `<option value="">No folder</option>${fs.map(f => `<option ${w.folder === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}<option value="__new">New folder…</option>`;
  $('#qaFolder').onchange = async e => {
    let v = e.target.value;
    if (v === '__new') { v = (prompt('Name the new folder (e.g. Long term)') || '').trim(); if (!v) { e.target.value = w.folder || ''; return; } }
    try { S = await api('/api/watchlist/' + encodeURIComponent(sym), { body: { folder: v } }); toast({ title: v ? `Moved to "${v}"` : 'Removed from folder', level: 'info' }); bindQuickAlerts(sym); } catch (err) { toast({ title: err.message, level: 'high' }); }
  };
  const price = () => qOf(sym).price;
  const cur = () => qOf(sym).currency || (/\.(NS|BO)$/.test(sym) ? 'INR' : 'USD');
  const addRule = async rule => {
    const rules = [...(w.rules || []), rule];
    if (rules.length > 10) return toast({ title: 'Up to 10 rules per stock', body: 'Delete one under Custom alert rules first.', level: 'high' });
    try { S = await api('/api/watchlist/' + encodeURIComponent(sym), { body: { rules } }); toast({ title: 'Alert set', body: rule.label, level: 'info' }); const y = $('#drawer .bd')?.scrollTop; openDrawer(sym); setTimeout(() => { const b = $('#drawer .bd'); if (b && y) b.scrollTop = y; }, 50); }
    catch (err) { toast({ title: 'Could not save', body: err.message, level: 'high' }); }
  };
  $$('[data-qa-set]', box).forEach(b => b.onclick = () => {
    const p = price(); const k = b.dataset.qaSet;
    if (!p) return toast({ title: 'Waiting for a price', body: 'Try again in a few seconds.', level: 'high' });
    if (k === 'sold') {
      const v = +$('#qaSold').value; if (!(v > 0)) return toast({ title: 'Enter the price', level: 'high' });
      return addRule({ metric: 'price', op: p > v ? 'below' : 'above', value: v, label: `back to ${money(v, 2, cur())}, the price you picked`, repeat: 'once' });
    }
    const n = Math.abs(+(k === 'down' ? $('#qaDown').value : $('#qaUp').value)); if (!(n > 0)) return;
    addRule({ metric: 'pct_from_ref', op: k === 'down' ? 'below' : 'above', value: k === 'down' ? -n : n, ref: p, repeat: 'once',
      label: `${k === 'down' ? 'fell' : 'rose'} ${n}% from ${money(p, 2, cur())}` });
  });
  try {
    const h = await api(`/api/history/${encodeURIComponent(sym)}?range=1y`); if (openSym !== sym || !h.c) return;
    const c = h.c, t = h.t, at = days => { const cut = Date.now() / 1000 - days * 86400; let i = t.findIndex(x => x >= cut); return c[Math.max(0, i)]; };
    const opts = [['1 week ago', at(7)], ['1 month ago', at(30)], ['3 months ago', at(91)], ['6 months ago', at(182)], ['1-year high', Math.max(...h.h.filter(x => x != null))], ['1-year low', Math.min(...h.l.filter(x => x != null))]];
    $('#qaOld').insertAdjacentHTML('beforeend', opts.filter(o => o[1]).map(([l, v]) => `<button class="chip" data-old="${v}">${l}: ${money(v, 2, cur())}</button>`).join(''));
    $$('[data-old]', box).forEach(b => b.onclick = () => { $('#qaSold').value = (+b.dataset.old).toFixed(2); $('#qaSold').focus(); });
  } catch {}
}

async function bindPracticeTrade(sym) {
  const el = $('#ptrade'); if (!el) return;
  if (/=X$|^\^/.test(sym)) { el.innerHTML = ''; return; }
  const acct = /\.(NS|BO)$/.test(sym) ? 'INR' : 'USD', whole = !/(-USD|=F)$/.test(sym);
  let P; try { P = await api('/api/paper'); } catch { return; }
  if (openSym !== sym) return;
  let side = 'buy';
  const paint = () => {
    const a = P.accounts[acct], pos = a.positions.find(p => p.symbol === sym), px = qOf(sym).price || pos?.price;
    el.innerHTML = `<section class="ptrade"><div class="ptrade-h"><div><b>${icon('activity')}Practice trade</b><span class="t3 small">Pretend money, real price. Nothing real is bought.</span></div><a class="btn quiet sm" href="/paper#/trade/${encodeURIComponent(sym)}">Open practice site ${icon('ext')}</a></div>
      <div class="ptrade-b"><div class="seg"><button type="button" data-ps="buy" class="${side === 'buy' ? 'on' : ''}">Buy</button><button type="button" data-ps="sell" class="${side === 'sell' ? 'on' : ''}">Sell</button></div>
      <input class="input num" id="ptQty" type="number" min="0" step="${whole ? 1 : 'any'}" placeholder="${whole ? 'How many shares' : 'How many'}">
      <button class="btn primary" id="ptGo" disabled>${side === 'buy' ? 'Buy' : 'Sell'}</button></div>
      <div class="t3 small" id="ptEst">You have ${money(a.cash, 2, acct)} practice cash${pos ? ` and own ${+pos.qty.toFixed(6)} (${money(pos.value, 2, acct)})` : ''}.</div></section>`;
    $$('[data-ps]', el).forEach(b => b.onclick = () => { side = b.dataset.ps; paint(); });
    const q = $('#ptQty'), go = $('#ptGo');
    q.oninput = () => { const n = +q.value, tot = n * (px || 0);
      const bad = !n || (whole && n % 1) || (side === 'buy' ? tot > a.cash : n > (pos?.qty || 0));
      go.disabled = !!bad; $('#ptEst').textContent = n ? `${side === 'buy' ? 'Costs' : 'You get'} about ${money(tot, 2, acct)}. ${side === 'buy' && tot > a.cash ? 'Not enough practice cash.' : side === 'sell' && n > (pos?.qty || 0) ? `You only own ${pos ? +pos.qty.toFixed(6) : 0}.` : ''}` : ''; };
    go.onclick = async () => { go.disabled = true;
      try { const r = await api('/api/paper/order', { body: { symbol: sym, side, qty: +q.value } }); P = r; toast({ title: r.message, body: 'Practice trade, not real money.', level: 'info' }); paint(); }
      catch (e) { toast({ title: 'Not placed', body: e.message, level: 'high' }); go.disabled = false; } };
  };
  paint();
}

{ const _open = window.openDrawer;
  window.openDrawer = function (sym) { _open(sym); bindQuickAlerts(sym); bindPracticeTrade(sym); }; }

/* ================================================================ news feed (Markets → News) */
let NEWS = null, newsTone = 'all', newsSym = '';
async function paintNews(b) {
  b.innerHTML = '<div class="empty">Collecting the latest news…</div>';
  try { NEWS = await api('/api/newsfeed?market=' + S.market_code); } catch (e) { b.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const draw = () => {
    const items = NEWS.items.filter(n => (newsTone === 'all' || n.tone === newsTone) && (!newsSym || n.symbol === newsSym));
    const tone = { good: ['Good', 'up'], bad: ['Bad', 'down'], neutral: ['Neutral', 't3'] };
    b.innerHTML = `<div class="chips-row">${[['all', 'All news'], ['good', 'Good news'], ['bad', 'Bad news'], ['neutral', 'Neutral']].map(([k, l]) => `<button class="tog ${newsTone === k ? 'on' : ''}" data-tone="${k}">${l}</button>`).join('')}
        <span class="sep"></span>${['', ...NEWS.symbols].map(s => `<button class="tog ${newsSym === s ? 'on' : ''}" data-ns="${esc(s)}">${s ? esc(label(s)) : 'All stocks'}</button>`).join('')}</div>
      ${NEWS.mine ? '' : `<div class="banner">${icon('news')}<span>Showing news for popular ${esc(S.market_name)} stocks. Add stocks to your watchlist to see news about yours.</span></div>`}
      <section class="panel">${items.length ? items.map(n => `<a class="newsrow" href="${esc(n.link)}" target="_blank" rel="noopener noreferrer">
        <span class="tone ${tone[n.tone][1]}" title="${tone[n.tone][0]} news (a quick guess from the headline)">${n.tone === 'good' ? '▲' : n.tone === 'bad' ? '▼' : '•'}</span>
        <span class="nt"><b>${esc(n.title)}</b><span class="t3 small">${esc(n.publisher || '')} · ${ago(n.ts)} · <span class="mono">${esc(label(n.symbol))}</span></span></span>${icon('ext')}</a>`).join('')
        : '<div class="empty">No news matches.</div>'}</section>
      <p class="note">Good / bad is a quick guess from words in the headline (like "beats", "upgrade" or "plunges"), not advice. Always read the story.</p>`;
    $$('[data-tone]', b).forEach(x => x.onclick = () => { newsTone = x.dataset.tone; draw(); });
    $$('[data-ns]', b).forEach(x => x.onclick = () => { newsSym = x.dataset.ns; draw(); });
  };
  draw();
}
{ const _pme = window.paintMarketsExtra;
  window.paintMarketsExtra = function (tab) { if (tab === 'news') { const b = $('#mBody'); if (b) paintNews(b); return; } return _pme(tab); }; }

/* ================================================================ mutual funds (Tools → Mutual funds) */
let MF = null, mfPick = null, mfMode = 'sip';
function miniLine(cv, vals) {
  if (!cv || vals.length < 2) return;
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const lo = Math.min(...vals), hi = Math.max(...vals), y = v => H - 6 - (v - lo) / ((hi - lo) || 1) * (H - 12), x = i => 2 + i / (vals.length - 1) * (W - 4);
  g.strokeStyle = css(vals[vals.length - 1] >= vals[0] ? '--up' : '--down'); g.lineWidth = 2; g.beginPath();
  vals.forEach((v, i) => i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))); g.stroke();
}
function mfShell() {
  return `<div class="grid2"><section class="panel"><div class="panel-h"><h2>Add a fund</h2></div><div class="panel-b">
      <div class="search" style="position:relative;max-width:none">${icon('search')}<input class="input" id="mfQ" placeholder="Search Indian mutual funds, e.g. Parag Parikh Flexi Cap" autocomplete="off"><div class="suggest hidden" id="mfSug"></div></div>
      <div id="mfPick"><p class="t3 small" style="margin:12px 0 0">Prices (NAV) come from AMFI via mfapi.in and update once a day, in the evening.</p></div></div></section>
    <section class="panel"><div class="panel-h"><h2>My mutual funds</h2><div class="spacer"></div><span class="t3 small" id="mfTot"></span></div><div id="mfList"><div class="empty">Loading…</div></div></section></div>
    <p class="note">"Direct" plans have lower fees than "Regular" ones. "Growth" means profits stay invested; "IDCW" pays them out. A SIP here is replayed on real past prices, buying on the same date each month, so you see what it's worth today.</p>`;
}
const R = v => v == null ? '—' : `<span class="${dir(v)}">${pct(v)}</span>`;
async function bindMF() {
  const q = $('#mfQ'), sug = $('#mfSug'); let t = 0;
  q.oninput = () => { clearTimeout(t); const v = q.value.trim(); if (v.length < 3) { sug.classList.add('hidden'); return; }
    t = setTimeout(async () => { try { const r = await api('/api/mf/search?q=' + encodeURIComponent(v));
      sug.innerHTML = r.slice(0, 10).map(f => `<button type="button" data-code="${f.code}"><span style="white-space:normal">${esc(f.name)}</span></button>`).join('') || '<div class="help" style="padding:10px">No funds found</div>';
      sug.classList.remove('hidden'); $$('[data-code]', sug).forEach(b => b.onmousedown = e => { e.preventDefault(); sug.classList.add('hidden'); q.value = b.textContent; showFund(b.dataset.code); }); } catch {} }, 250); };
  q.onblur = () => setTimeout(() => sug.classList.add('hidden'), 150);
  loadMyFunds();
}
async function showFund(code) {
  const box = $('#mfPick'); box.innerHTML = '<div class="help" style="padding:12px 0">Loading the fund…</div>';
  let f; try { f = await api('/api/mf/fund/' + code); } catch (e) { box.innerHTML = `<div class="formerr">${esc(e.message)}</div>`; return; }
  mfPick = f;
  box.innerHTML = `<div class="mfcard"><div class="mfh"><div><b>${esc(f.name)}</b><div class="t3 small">${esc(f.house || '')} · ${esc(f.category || '')}</div></div><div class="r"><div class="num" style="font-size:20px;font-weight:700">₹${f.nav.toFixed(2)}</div><div class="small">${R(f.day_pct)} · ${new Date(f.date).toLocaleDateString([], { day: 'numeric', month: 'short' })}</div></div></div>
    <canvas class="mfchart" id="mfC"></canvas>
    <div class="mfret">${[['1 month', '1m'], ['3 months', '3m'], ['1 year', '1y'], ['3 yrs / yr', '3y'], ['5 yrs / yr', '5y']].map(([l, k]) => `<div><div class="label">${l}</div><b class="num">${R(f.returns[k])}</b></div>`).join('')}</div>
    ${f.nifty_1y != null && f.returns['1y'] != null ? `<p class="small t2">Over 1 year this fund did <b class="${f.returns['1y'] >= f.nifty_1y ? 'up' : 'down'}">${f.returns['1y'] >= f.nifty_1y ? 'better' : 'worse'}</b> than the NIFTY 50 (${pct(f.returns['1y'])} vs ${pct(f.nifty_1y)}).</p>` : ''}
    <div class="seg" id="mfMode" style="margin:8px 0 12px"><button type="button" data-m="sip" class="${mfMode === 'sip' ? 'on' : ''}">I invest monthly (SIP)</button><button type="button" data-m="units" class="${mfMode === 'units' ? 'on' : ''}">I own units</button></div>
    <form id="mfAdd" class="f2">${mfMode === 'sip'
      ? `<label class="field"><span>Monthly amount (₹)</span><input class="input num" name="sip" type="number" min="100" step="100" value="5000" required></label><label class="field"><span>Started on</span><input class="input" name="start" type="date" max="${todayISO()}" required></label>`
      : `<label class="field"><span>Units owned</span><input class="input num" name="units" type="number" min="0" step="any" required></label><label class="field"><span>Total invested (₹)</span><input class="input num" name="invested" type="number" min="0" step="any"></label>`}
      <button class="btn primary" style="grid-column:1/-1">${icon('plus')}Track this fund</button></form></div>`;
  miniLine($('#mfC'), f.series.map(p => p[1]));
  $$('[data-m]', box).forEach(b => b.onclick = () => { mfMode = b.dataset.m; showFund(code); });
  $('#mfAdd').onsubmit = async e => { e.preventDefault(); const fd = Object.fromEntries(new FormData(e.target));
    try { MF = await api('/api/mf', { body: { code: f.code, ...fd } }); paintMyFunds(); toast({ title: 'Fund added', level: 'info' }); box.innerHTML = ''; $('#mfQ').value = ''; } catch (err) { toast({ title: 'Could not add', body: err.message, level: 'high' }); } };
}
async function loadMyFunds() { try { MF = await api('/api/mf'); } catch (e) { $('#mfList').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; } paintMyFunds(); }
function paintMyFunds() {
  const el = $('#mfList'); if (!el || !MF) return;
  $('#mfTot').innerHTML = MF.invested ? `Worth <b>₹${Math.round(MF.value).toLocaleString('en-IN')}</b> · ${R(MF.gain_pct)}` : '';
  el.innerHTML = MF.funds.length ? MF.funds.map(f => f.error ? `<div class="mfrow"><span>${esc(f.name || f.code)}</span><span class="t3 small">${esc(f.error)}</span></div>` : `
    <div class="mfrow" data-fund="${f.code}"><div class="mfn"><b>${esc(f.name)}</b><span class="t3 small">${f.sip ? `SIP ₹${f.sip.toLocaleString('en-IN')}/month since ${new Date(f.start).toLocaleDateString([], { month: 'short', year: 'numeric' })} · ${f.installments} payments` : `${(+f.units).toFixed(3)} units`} · NAV ₹${f.nav.toFixed(2)} ${R(f.day_pct)}</span></div>
      <div class="r"><b class="num">₹${Math.round(f.value).toLocaleString('en-IN')}</b><div class="small">${f.invested ? `put in ₹${Math.round(f.invested).toLocaleString('en-IN')} · ${R(f.gain_pct)}` : ''}</div><div class="small t3">1y ${pct(f.returns['1y'])} · 3y ${f.returns['3y'] != null ? pct(f.returns['3y']) + '/yr' : '—'}</div></div>
      <button class="btn quiet sm icon" data-mfdel="${f.code}" aria-label="Stop tracking">${icon('x')}</button></div>`).join('')
    : `<div class="empty"><h3>No funds yet</h3><p>Search for a fund you invest in and add your SIP or units to see what it's worth today.</p></div>`;
  $$('[data-mfdel]', el).forEach(b => b.onclick = async e => { e.stopPropagation(); if (!confirm('Stop tracking this fund?')) return; MF = await api('/api/mf/delete', { body: { code: b.dataset.mfdel } }); paintMyFunds(); });
  $$('[data-fund]', el).forEach(r => r.onclick = () => { showFund(r.dataset.fund); $('#mfPick').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
{ const _pt = window.paintTools;
  window.paintTools = function () {
    const tabs = $('#tTabs');
    if (tabs && !tabs.querySelector('[data-t="funds"]')) { tabs.insertAdjacentHTML('beforeend', `<button data-t="funds">${icon('briefcase')}Mutual funds</button>`); tabs.lastElementChild.onclick = () => { toolTab = 'funds'; store.set('sp_tool', 'funds'); window.paintTools(); }; }
    if (toolTab === 'funds') { $$('#tTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === 'funds')); const body = $('#tBody'); body.innerHTML = mfShell(); bindMF(); return; }
    return _pt();
  }; }


/* ================================================================ admin: everyone's practice trading */
let ADM_PAPER_OPEN = null;
async function loadAdminPaper() {
  const box = $('#admPaper'); if (!box) return;
  let rows; try { rows = await api('/api/admin/paper'); } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const sum = $('#admPaperSum');
  const traders = rows.length, trades = rows.reduce((t, r) => t + r.trades, 0), week = rows.filter(r => Date.now() / 1000 - r.last_trade < 7 * 86400).length;
  if (sum) sum.textContent = `${traders} people · ${trades} trades · ${week} traded this week`;
  const acc = (r, c) => { const a = r.accounts[c]; return a && a.trades ? `<b class="num">${money(a.value, 0, c)}</b> <span class="${dir(a.pl_pct)} small">${pct(a.pl_pct)}</span><div class="t3 small">${a.holdings} holdings · ${a.trades} trades${a.closed ? ` · ${a.wins}/${a.closed} sales won` : ''}</div>` : '<span class="t3">—</span>'; };
  box.innerHTML = rows.length ? `<div class="scroll-x"><table class="adm-users"><thead><tr><th class="label">Person</th><th class="label">US account ($10,000 start)</th><th class="label">India account (₹1,00,000 start)</th><th class="label r">Badges</th><th class="label">Last trade</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${esc(r.name)}</b>${r.guest ? ' <span class="chip">Guest</span>' : `<div class="t3 small">${esc(r.email)}</div>`}${r.public ? '' : '<div class="t3 small">hidden from leaderboard</div>'}</td>
      <td>${acc(r, 'USD')}</td><td>${acc(r, 'INR')}</td><td class="r num">${r.badges}${r.streak ? ` <span class="small t3" title="days in a row with a trade">· ${r.streak}-day streak</span>` : ''}</td>
      <td class="t2 small">${r.last_trade ? ago(r.last_trade) : '—'}</td><td class="r"><button class="btn sm" data-pp="${r.id}">${ADM_PAPER_OPEN === r.id ? 'Hide' : 'Details'}</button></td></tr>
      ${ADM_PAPER_OPEN === r.id ? `<tr><td colspan="6"><div id="admPP" class="adm-pp"><div class="help">Loading live prices…</div></div></td></tr>` : ''}`).join('')}</tbody></table></div>`
    : '<div class="empty">Nobody has made a practice trade yet.</div>';
  $$('[data-pp]', box).forEach(b => b.onclick = () => { ADM_PAPER_OPEN = ADM_PAPER_OPEN === +b.dataset.pp ? null : +b.dataset.pp; loadAdminPaper(); });
  if (ADM_PAPER_OPEN) loadAdminPaperUser(ADM_PAPER_OPEN);
}
async function loadAdminPaperUser(id) {
  const el = $('#admPP'); if (!el) return;
  let d; try { d = await api('/api/admin/paper/' + id); } catch (e) { el.innerHTML = `<div class="help">${esc(e.message)}</div>`; return; }
  const part = c => { const a = d.accounts[c]; if (!a || !a.trades.length) return '';
    return `<div class="adm-pp-acct"><h3>${c === 'USD' ? 'US account' : 'India account'} · <span class="num">${money(a.value, 2, c)}</span> <span class="${dir(a.pl_pct)}">${pct(a.pl_pct)}</span> <span class="t3 small">cash ${money(a.cash, 0, c)} · today ${a.day_pl >= 0 ? '+' : '−'}${money(Math.abs(a.day_pl), 2, c)}</span></h3>
      ${a.positions.length ? `<table><thead><tr><th class="label">Holding</th><th class="label r">Qty</th><th class="label r">Avg cost</th><th class="label r">Now</th><th class="label r">Profit / loss</th></tr></thead><tbody>${a.positions.map(p => `<tr><td class="mono">${esc(p.symbol)}</td><td class="r num">${+p.qty.toFixed(6)}</td><td class="r num">${money(p.avg, 2, c)}</td><td class="r num">${money(p.price, 2, c)}</td><td class="r num ${dir(p.pl)}">${money(p.pl, 2, c)} (${pct(p.pl_pct)})</td></tr>`).join('')}</tbody></table>` : '<p class="t3 small">No holdings right now.</p>'}
      ${a.orders.length ? `<p class="small t2">${a.orders.length} waiting order${a.orders.length > 1 ? 's' : ''}: ${a.orders.map(o => `${o.type === 'stop' ? 'stop-loss' : o.side} ${+o.qty} ${esc(o.symbol)} @ ${money(o.price, 2, c)}`).join(', ')}</p>` : ''}
      <div class="label" style="margin-top:8px">Last trades</div>${a.trades.slice(0, 8).map(t => `<div class="small t2">${new Date(t.ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · ${t.side === 'buy' ? 'bought' : 'sold'} ${+t.qty.toFixed(6)} <span class="mono">${esc(t.symbol)}</span> at ${money(t.price, 2, c)}${t.pl != null ? ` · <span class="${dir(t.pl)}">${money(t.pl, 2, c)}</span>` : ''}${t.note ? ` · "${esc(t.note)}"` : ''}</div>`).join('')}</div>`; };
  el.innerHTML = `${part('USD')}${part('INR')}<div class="small t2" style="margin-top:8px">Badges: ${d.badges.filter(b => b.earned).map(b => esc(b.name)).join(', ') || 'none yet'}${d.streak ? ` · ${d.streak}-day streak` : ''}</div>`;
}


/* ================================================================ Ideas → Top 10 picks */
let ideasTab = store.get('sp_ideas_tab', 'picks'), PICKS = {}, picksBusy = {};
const riskLabel = r => r <= 3 ? ['Low risk', 'up'] : r <= 6 ? ['Medium risk', 'signal'] : ['High risk', 'down'];
const scoreLabel = s => s >= 8 ? 'Strong signals' : s >= 6.5 ? 'Mostly positive' : s >= 5 ? 'Mixed' : 'Weak';
function picksHtml() {
  const mk = S.market_code, d = PICKS[mk];
  if (mk === 'FX') return `<div class="empty">Top picks cover stocks, crypto and commodities. Switch market above.</div>`;
  if (!d) return `<div class="empty">Loading…</div>`;
  if (!d.building && !d.picks.length) return `<div class="empty"><h3>Nothing scores well in ${esc(S.market_name)} right now</h3><p>None of the ${d.checked} checked reach 5 out of 10, so there's no list until things improve. Checked ${ago(d.built)}.</p></div>`;
  if (d.building) return `<div class="empty"><h3>Analysing ${esc(S.market_name)}…</h3><p>Checking a year of prices, trends, risk and recent news for every stock. This takes a minute or two the first time.</p></div>`;
  const inWl = new Set(S.watchlist.map(w => w.symbol));
  return `<div class="picks-head"><div><b>Top 10 for ${esc(S.market_name)}</b><span class="t3 small">Updated ${ago(d.built)} · ${d.open === false ? 'market closed · next update after it opens' : 'next update ' + new Date(d.next * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${d.checked} checked</span></div>
      <button class="linkbtn small" id="howScore">How the score works</button></div>
    ${d.picks.length < 10 ? `<p class="t2 small" style="margin-top:0">Only ${d.picks.length} of ${d.checked} score 5 or more out of 10 right now, so the list is shorter than 10.</p>` : ''}<div class="picks">${d.picks.map(p => { const [rl, rc] = riskLabel(p.risk);
      const mv = p.prev_rank == null ? '<span class="chip up">New</span>' : p.prev_rank > p.rank ? `<span class="up small">▲ ${p.prev_rank - p.rank}</span>` : p.prev_rank < p.rank ? `<span class="down small">▼ ${p.rank - p.prev_rank}</span>` : '';
      return `<article class="pick"><div class="pick-rank">${p.rank}</div>
        <div class="pick-main"><div class="pick-top"><button class="linkbtn" data-open="${esc(p.symbol)}"><b class="mono">${esc(label(p.symbol))}</b></button><span class="t3 small">${esc(p.name)}</span>${mv}</div>
          <div class="pick-nums"><span class="num">${money(p.price, 2, p.currency)}</span><span class="${dir(p.r1y)} small">1 yr ${pct(p.r1y)}</span><span class="${dir(p.r1m)} small">1 mo ${pct(p.r1m)}</span></div>
          <ul class="pick-why">${p.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
          <div class="pick-inv">${icon('briefcase')}<span>${esc(p.invest.note)}</span></div></div>
        <div class="pick-scores"><div class="pscore" style="--p:${p.score * 10}%"><b class="num">${p.score.toFixed(1)}</b><span>/10</span></div><div class="small t2">${scoreLabel(p.score)}</div>
          <div class="prisk ${rc}"><span>${rl}</span><b class="num">${p.risk}/10</b></div>
          <div class="pick-acts">${inWl.has(p.symbol) ? '<span class="t3 small">Watching</span>' : `<button class="btn sm" data-add="${esc(p.symbol)}">${icon('plus')}Watch</button>`}${S.market_code !== 'COMMOD' ? `<a class="btn sm quiet" href="/paper#/trade/${encodeURIComponent(p.symbol)}">Practice</a>` : ''}</div></div></article>`; }).join('')}</div>
    ${d.dropped && d.dropped.length ? `<p class="note">Dropped out since last time: ${d.dropped.map(s => esc(label(s))).join(', ')}.</p>` : ''}
    <p class="note"><b>Not financial advice.</b> These lists are made automatically by a fixed scoring formula from past prices, trends, risk and headlines. Past performance doesn't predict the future, and any of these can fall. Do your own research, and consider practising first in Practice trading.</p>`;
}
async function loadPicks(force) {
  const mk = S.market_code; if (mk === 'FX' || picksBusy[mk]) return;
  if (PICKS[mk] && !PICKS[mk].building && !force) return;
  picksBusy[mk] = true;
  try { PICKS[mk] = await api('/api/picks?market=' + mk); } catch (e) { PICKS[mk] = { picks: [], building: true }; }
  picksBusy[mk] = false;
  if (route === 'opportunities' && ideasTab === 'picks') renderView(true);
  if (PICKS[mk] && PICKS[mk].building) setTimeout(() => route === 'opportunities' && loadPicks(true), 20000);
}
function scoreHelp() {
  modal(`<h2>How the Top 10 is chosen</h2><p class="t2">Every hour while the market is open, StockPulse re-checks every big stock in the market against the same rules, using the latest prices and headlines:</p>
    <ul class="t2" style="line-height:1.7;padding-left:18px"><li><b>Trend (up to 3 points):</b> is the price above its 50- and 200-day averages?</li><li><b>Growth (up to 2.5):</b> how much it rose over 6 months and a year.</li>
    <li><b>Steadiness (up to 1.5):</b> growth compared with how much the price swings.</li><li><b>Entry point (±1):</b> a calm dip in an uptrend scores higher; a very fast rise scores lower.</li>
    <li><b>News (±1):</b> positive vs negative recent headlines.</li><li><b>Extras:</b> analysts' average view (+0.5), very high P/E or losses (−0.5), very jumpy or big recent falls (down to −1.5).</li></ul>
    <p class="t2"><b>Risk (1–10)</b> comes from how much the price swung and how far it fell from a peak over the past year. 1–3 is low, 4–6 medium, 7–10 high.</p>
    <p class="t3 small">It's a formula, not a person, and it can't see the future. Use it to find stocks worth researching, not as a reason to buy.</p>
    <div class="acts"><button class="btn primary" data-act="close">Got it</button></div>`);
}
{ const _ov = window.opportunitiesView, _bo = window.bindOpps;
  window.opportunitiesView = function () {
    const base = _ov(), mk = S.market_code;
    const closed = S.market && !S.market.open ? `<div class="banner">${icon('calendar')}<span>The ${esc(S.market_name)} market is closed${S.market.next_change ? ` until ${new Date(S.market.next_change * 1000).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}, so prices and patterns won't change until it opens. Patterns use daily closing prices, so they mostly change once a day.</span></div>` : '';
    const tabs = `<div class="tabs" id="iTabs"><button data-it="picks" class="${ideasTab === 'picks' ? 'on' : ''}">${icon('target')}Top 10 picks</button><button data-it="patterns" class="${ideasTab === 'patterns' ? 'on' : ''}">${icon('activity')}Today's patterns</button></div>`;
    if (ideasTab === 'picks') {
      const head = base.split('<section class="panel">')[0];
      return head + tabs + picksHtml();
    }
    return base.replace('<section class="panel">', tabs + closed + '<section class="panel">');
  };
  window.bindOpps = function () {
    _bo();
    $$('#iTabs [data-it]').forEach(b => b.onclick = () => { ideasTab = b.dataset.it; store.set('sp_ideas_tab', ideasTab); renderView(true); });
    if ($('#howScore')) $('#howScore').onclick = scoreHelp;
    if (ideasTab === 'picks') { loadPicks(); const sb = $('#scanBtn'); if (sb) sb.classList.add('hidden'); }
  };
}


/* ================================================================ in-app news reader */
async function openArticle(n) {
  modal(`<div class="reader"><div class="reader-top"><span class="t3 small">${esc(n.publisher || '')}${n.ts ? ' · ' + ago(n.ts) : ''}</span><button class="btn quiet sm icon" data-act="close" aria-label="Close">${icon('x')}</button></div>
    <h2 class="reader-title">${esc(n.title || '')}</h2><div id="rdBody"><div class="help">Loading the story…</div></div></div>`, w => w.querySelector('.modal').classList.add('reader-modal'));
  let a;
  try { a = await api('/api/article?url=' + encodeURIComponent(n.link)); }
  catch (e) { a = null; }
  const box = $('#rdBody'); if (!box) return;
  const tone = n.tone ? `<span class="chip ${n.tone === 'good' ? 'up' : n.tone === 'bad' ? 'down' : ''}">${n.tone === 'good' ? 'Sounds positive' : n.tone === 'bad' ? 'Sounds negative' : 'Neutral'}</span>` : '';
  const stocks = (n.related || []).concat(n.symbol ? [n.symbol] : []).filter((s, i, arr) => s && arr.indexOf(s) === i).slice(0, 6);
  const foot = `<div class="reader-foot">${stocks.length ? `<div class="reader-stocks"><span class="t3 small">Stocks in this story:</span>${stocks.map(s => `<button class="chip" data-rs="${esc(s)}">${esc(label(s))}</button>`).join('')}</div>` : ''}
    <a class="btn primary" href="${esc((a && a.url) || n.link)}" target="_blank" rel="noopener noreferrer">${icon('ext')}Read the full story${a && a.provider ? ' on ' + esc(a.provider) : ''}</a></div>`;
  if (!a || (!a.preview.length && !a.summary)) {
    box.innerHTML = `<p class="t2">This publisher doesn't let other sites show their stories, so tap below to read it on their website.</p>${tone}${foot}`;
  } else {
    box.innerHTML = `${a.image ? `<img class="reader-img" src="${esc(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
      <div class="reader-meta">${a.author ? `By <b>${esc(a.author)}</b>` : ''}${a.provider ? ` · ${esc(a.provider)}` : ''}${a.published ? ` · ${new Date(a.published).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''} ${tone}</div>
      ${a.summary ? `<p class="reader-sum">${esc(a.summary)}</p>` : ''}
      <div class="reader-text">${a.preview.map(b => b.h ? `<h3>${esc(b.t)}</h3>` : `<p>${esc(b.t)}</p>`).join('')}</div>
      ${a.more ? `<div class="reader-fade">The rest of this story is on ${esc(a.provider || 'the publisher')}'s site.</div>` : ''}${foot}`;
  }
  $$('[data-rs]', box).forEach(b => b.onclick = () => { closeModal(); openDrawer(b.dataset.rs); });
}
// news feed: open stories inside the app instead of a new tab
document.addEventListener('click', e => {
  const a = e.target.closest('a.newsrow, #news a');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const item = (NEWS && NEWS.items || []).find(x => x.link === a.getAttribute('href')) || { link: a.getAttribute('href'), title: a.querySelector('b')?.textContent || a.firstChild?.textContent || '', publisher: a.querySelector('small')?.textContent || '', symbol: openSym };
  openArticle(item);
}, true);

// news alerts (Alerts page, home "Latest alerts", pop-ups): open the story in the reader instead of the stock
document.addEventListener('click', e => {
  const el = e.target.closest('.alert[data-link]');
  if (!el) return;
  e.preventDefault(); e.stopPropagation();
  const body = el.querySelector('.bb')?.textContent || '', m = body.match(/^(.*)\s\(([^()]*)\)$/);
  openArticle({ link: el.dataset.link, title: m ? m[1] : body, publisher: m ? m[2] : '', symbol: el.dataset.sym });
}, true);

setInterval(() => { if (route === 'opportunities' && ideasTab === 'picks' && document.visibilityState === 'visible') { const d = PICKS[S.market_code]; if (d && Date.now() / 1000 > d.next) loadPicks(true); } }, 120000);
