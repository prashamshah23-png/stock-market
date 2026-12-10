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
  if (!$('#admMoney')) box.insertAdjacentHTML('beforebegin', `<form class="panel-b adm-money" id="admMoney" autocomplete="off">
      <div class="t2 small" style="grid-column:1/-1"><b>Change someone's practice money.</b> Pretend money only. Leave "keep it fair" on so it counts as starting money and doesn't inflate their % return on the leaderboards.</div>
      <label class="field"><span>Their email</span><input class="input" name="email" type="email" required placeholder="name@example.com"></label>
      <label class="field"><span>Account</span><select class="input" name="account"><option value="USD">US ($)</option><option value="INR">India (₹)</option></select></label>
      <label class="field"><span>What to do</span><select class="input" name="mode"><option value="add">Add</option><option value="set">Set cash to</option></select></label>
      <label class="field"><span>Amount</span><input class="input num" name="amount" type="number" min="0" step="any" required placeholder="e.g. 1000000000"></label>
      <label class="check" style="margin:0"><input type="checkbox" name="fair" checked> Keep it fair</label>
      <button class="btn primary">Save</button></form>`) || $('#admMoney').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = $('button', f);
      const amt = +f.amount.value, cur = f.account.value;
      if (!confirm(`${f.mode.value === 'add' ? 'Add' : 'Set cash to'} ${money(amt, 2, cur)} in the ${cur === 'INR' ? 'India' : 'US'} practice account of ${f.email.value}?`)) return;
      b.disabled = true;
      try { const r = await api('/api/admin/paper/money', { body: { email: f.email.value, account: cur, mode: f.mode.value, amount: amt, fair: f.fair.checked } });
        toast({ title: `Done: ${r.name} now has ${money(r.cash, 2, cur)} cash`, body: `Starting money is ${money(r.start, 0, cur)}.`, level: 'info' }); f.reset(); loadAdminPaper(); }
      catch (x) { toast({ title: 'Not changed', body: x.message, level: 'high' }); }
      b.disabled = false; });
  if (!$('#admGift')) {
    $('#admMoney').insertAdjacentHTML('beforebegin', `<form class="panel-b adm-money adm-gift" id="admGift" autocomplete="off">
      <div style="grid-column:1/-1"><b>${icon('gift')}Gift, take or reset practice money</b><div class="t2 small">They’ll see a message from <b>the founder</b> (with your note) the next time they open Practice trading, and they get an alert.</div></div>
      <label class="field"><span>Who</span><select class="input" name="to"><option value="one">One person</option><option value="top10">Top 10 on the leaderboard</option><option value="all">Everyone</option></select></label>
      <label class="field"><span>What to do</span><select class="input" name="kind"><option value="gift">Gift money (add)</option><option value="take">Take money away</option><option value="reset">Reset account to start</option></select></label>
      <label class="field" id="admGiftEmail"><span>Their email</span><input class="input" name="email" type="email" required placeholder="name@example.com"></label>
      <label class="field"><span>Account</span><select class="input" name="account"><option value="USD">US ($)</option><option value="INR">India (₹)</option></select></label>
      <label class="field" id="admGiftAmt"><span>Amount</span><input class="input num" name="amount" type="number" min="0" step="any" required placeholder="e.g. 50000"></label>
      <label class="field" style="grid-column:1/-1"><span>Note to them <span class="t3">(optional, up to 300 letters)</span></span><textarea class="input" name="note" rows="2" maxlength="300" placeholder="e.g. Congrats on winning this week's challenge!"></textarea></label>
      <label class="check" style="margin:0"><input type="checkbox" name="fair" checked> Keep it fair</label>
      <button class="btn primary" id="admGiftBtn">${icon('gift')}Send gift</button>
      <div id="admGiftLog" class="t2 small" style="grid-column:1/-1"></div></form>`);
    const giftKind = () => { const f = $('#admGift'), one = f.to.value === 'one';
      $('#admGiftEmail').hidden = !one; f.email.required = one;
      [...f.kind.options].forEach(o => { if (o.value === 'reset') o.disabled = !one; }); if (!one && f.kind.value === 'reset') f.kind.value = 'gift';
      const k = f.kind.value;
      $('#admGiftAmt').hidden = k === 'reset'; f.amount.required = k !== 'reset';
      f.fair.closest('label').hidden = k === 'reset';
      $('#admGiftBtn').innerHTML = icon('gift') + ({ gift: 'Send gift', take: 'Take money', reset: 'Reset account' })[k]; };
    $('#admGift').kind.addEventListener('change', giftKind); $('#admGift').to.addEventListener('change', giftKind);
    $('#admGift').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = $('#admGiftBtn');
      const amt = +f.amount.value, cur = f.account.value, k = f.kind.value, to = f.to.value;
      const who = to === 'all' ? 'EVERYONE on StockPulse' : to === 'top10' ? 'the top 10 on the leaderboard' : f.email.value;
      if (k !== 'reset' && !(amt > 0)) { toast({ title: 'Enter an amount above zero', level: 'high' }); return; }
      const q = { gift: `Gift ${money(amt, 2, cur)} of practice money to ${who}?`,
        take: `Take ${money(amt, 2, cur)} of practice money from ${who}?${to === 'one' ? '' : ' People with less cash than that are skipped.'}`,
        reset: `Reset ${f.email.value}’s ${cur === 'INR' ? 'India (₹)' : 'US ($)'} practice account? Their holdings, orders and trade history in it are wiped and they go back to ${money(cur === 'INR' ? 100000 : 10000, 0, cur)}. This can’t be undone.` }[k];
      if (!confirm(q)) return;
      b.disabled = true;
      try { const r = await api('/api/admin/paper/gift', { body: { to, kind: k, email: f.email.value, account: cur, amount: amt, note: f.note.value, fair: f.fair.checked } });
        if (to !== 'one') { toast({ title: `Done for ${r.count} people`, body: r.failed && r.failed.length ? `Skipped some: ${r.failed.slice(0, 3).join('; ')}` : 'They will all see your message.', level: 'info' }); f.reset(); giftKind(); loadAdminPaper(); b.disabled = false; return; }
        toast({ title: ({ gift: `Gift sent to ${r.name}`, take: `Money taken from ${r.name}`, reset: `${r.name}’s account was reset` })[k], body: `They now have ${money(r.cash, 2, cur)} cash and will see your message.`, level: 'info' }); f.reset(); giftKind(); loadAdminPaper(); }
      catch (x) { toast({ title: 'That didn’t work', body: x.message, level: 'high' }); }
      b.disabled = false; });
  }
  if (!$('#admAnn')) {
    $('#admGift').insertAdjacentHTML('beforebegin', `<form class="panel-b adm-money adm-gift" id="admAnn" autocomplete="off">
      <div style="grid-column:1/-1"><b>${icon('bell')}Announcement for everyone</b><div class="t2 small">Shows as a banner at the top of StockPulse and Practice trading until it ends or you clear it. Each person can close it.</div></div>
      <label class="field" style="grid-column:1/-1"><span>Message <span class="t3">(up to 280 letters, leave empty to clear)</span></span><textarea class="input" name="text" rows="2" maxlength="280" placeholder="e.g. New: Friends leagues! Invite two friends and compete every week."></textarea></label>
      <label class="field"><span>Style</span><select class="input" name="level"><option value="info">Normal</option><option value="good">Good news (green)</option><option value="warn">Warning (orange)</option></select></label>
      <label class="field"><span>Show on</span><select class="input" name="where"><option value="all">StockPulse and Practice trading</option><option value="app">StockPulse only</option><option value="paper">Practice trading only</option></select></label>
      <label class="field"><span>Show for</span><select class="input" name="days"><option value="0">Until I clear it</option><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>1 week</option><option value="14">2 weeks</option><option value="30">30 days</option></select></label>
      <label class="field"><span>Link <span class="t3">(optional)</span></span><input class="input" name="link" maxlength="300" placeholder="/#/friends or https://…" spellcheck="false"></label>
      <label class="field"><span>Button text</span><input class="input" name="link_text" maxlength="30" placeholder="Learn more"></label>
      <button class="btn primary">Post announcement</button>
      <div id="admAnnPrev" style="grid-column:1/-1"></div>
      <div id="admAnnNow" class="t2 small" style="grid-column:1/-1"></div></form>`);
    const annPrev = () => { const f = $('#admAnn'), el = $('#admAnnPrev'); if (!f || !el) return;
      const text = f.text.value.trim();
      el.innerHTML = text ? `<div class="label" style="margin-bottom:6px">Preview</div>${annBanner({ text, level: f.level.value, link: f.link.value.trim(), link_text: f.link_text.value.trim() })}` : ''; };
    $('#admAnn').addEventListener('input', annPrev);
    $('#admAnn').addEventListener('change', annPrev);
    $('#admAnn').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, text = f.text.value.trim();
      const where = { all: 'everyone', app: 'everyone on StockPulse', paper: 'everyone on Practice trading' }[f.where.value];
      if (!text && !confirm('Clear the current announcement?')) return;
      if (text && !confirm(`Show this message to ${where}?`)) return;
      try { await api('/api/admin/announce', { body: { text: f.text.value, level: f.level.value, where: f.where.value, days: +f.days.value, link: f.link.value.trim(), link_text: f.link_text.value.trim() } });
        toast({ title: text ? 'Announcement posted' : 'Announcement cleared', level: 'info' }); f.reset(); annPrev(); loadAdminPaper(); }
      catch (x) { toast({ title: 'That didn’t work', body: x.message, level: 'high' }); } });
  }
  api('/api/admin/paper/announce').then(a => { const el = $('#admAnnNow'); if (!el) return;
    if (!a || !a.text) { el.textContent = 'No announcement showing.'; return; }
    const where = { app: 'on StockPulse only', paper: 'on Practice trading only' }[a.where] || 'on StockPulse and Practice trading';
    const until = a.until ? `, until ${new Date(a.until * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ', until you clear it';
    el.innerHTML = `Showing now ${where}${until}: <b>${esc(a.text)}</b> <button type="button" class="btn quiet sm" id="admAnnClear">Clear it</button>`;
    $('#admAnnClear').onclick = async () => { if (!confirm('Clear the current announcement?')) return;
      try { await api('/api/admin/announce', { body: { text: '' } }); toast({ title: 'Announcement cleared', level: 'info' }); loadAdminPaper(); }
      catch (x) { toast({ title: 'That didn’t work', body: x.message, level: 'high' }); } };
  }).catch(() => {});
  api('/api/admin/paper/gifts').then(g => { const el = $('#admGiftLog'); if (!el) return;
    el.innerHTML = g.length ? `<div class="label" style="margin:4px 0">Recent gifts, takes and resets</div>${g.slice(0, 5).map(x => `<div>${new Date(x.ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' })} · <b>${esc(x.name || x.email)}</b> · ${({ take: 'took ', reset: 'reset to ' })[x.kind] || 'gave '}<span class="num">${money(x.amount, 0, x.currency)}</span>${x.note ? ` · <span class="t3">"${esc(x.note)}"</span>` : ''}</div>`).join('')}` : ''; }).catch(() => {});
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
      ${a.positions.length ? `<table><thead><tr><th class="label">Holding</th><th class="label r">Qty</th><th class="label r">Avg cost</th><th class="label r">Now</th><th class="label r">Profit / loss</th></tr></thead><tbody>${a.positions.map(p => `<tr><td class="mono">${esc(p.symbol)}</td><td class="r num">${+p.qty.toFixed(6)}</td><td class="r num">${money(p.avg, 2, c)}</td><td class="r num">${money(p.price, 2, c)}</td><td class="r num ${dir(p.pl)}">${p.pl < 0 ? '−' : ''}${money(Math.abs(p.pl), 2, c)} (${pct(p.pl_pct)})</td></tr>`).join('')}</tbody></table>` : '<p class="t3 small">No holdings right now.</p>'}
      ${a.orders.length ? `<p class="small t2">${a.orders.length} waiting order${a.orders.length > 1 ? 's' : ''}: ${a.orders.map(o => `${o.type === 'stop' ? 'stop-loss' : o.side} ${+o.qty} ${esc(o.symbol)} @ ${money(o.price, 2, c)}`).join(', ')}</p>` : ''}
      <div class="label" style="margin-top:8px">Last trades</div>${a.trades.slice(0, 8).map(t => `<div class="small t2">${new Date(t.ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · ${({ buy: 'bought', sell: 'sold', short: 'shorted', cover: 'covered' })[t.side] || esc(t.side)} ${+t.qty.toFixed(6)} <span class="mono">${esc(t.symbol)}</span> at ${money(t.price, 2, c)}${t.pl != null ? ` · <span class="${dir(t.pl)}">${t.pl < 0 ? '−' : ''}${money(Math.abs(t.pl), 2, c)}</span>` : ''}${t.note ? ` · "${esc(t.note)}"` : ''}</div>`).join('')}</div>`; };
  el.innerHTML = `${part('USD')}${part('INR')}<div class="small t2" style="margin-top:8px">Badges: ${d.badges.filter(b => b.earned).map(b => esc(b.name)).join(', ') || 'none yet'}${d.streak ? ` · ${d.streak}-day streak` : ''}</div>`;
}


/* ================================================================ Ideas → Top 10 picks */
let ideasTab = store.get('sp_ideas_tab', 'picks'), PICKS = {}, picksBusy = {};
const riskLabel = r => r <= 3 ? ['Low risk', 'up'] : r <= 6 ? ['Medium risk', 'signal'] : ['High risk', 'down'];
const pickRating = p => p.rating || (p.score >= 8.5 && p.risk <= 6 ? 'Strong buy' : p.score >= 6.5 ? 'Buy' : 'Watch');
const rateBadge = r => `<span class="rbadge ${r === 'Strong buy' ? 'sb' : r === 'Buy' ? 'b' : 'w'}">${r === 'Watch' ? '' : icon('up')}${esc(r)}</span>`;
function picksHtml() {
  const mk = S.market_code, d = PICKS[mk];
  if (mk === 'FX') return `<div class="empty">Top picks cover stocks, crypto and commodities. Switch market above.</div>`;
  if (!d) return `<div class="empty">Loading…</div>`;
  if (!d.building && !d.picks.length) return `<div class="empty"><h3>No buy ratings in ${esc(S.market_name)} right now</h3><p>None of the ${d.checked} checked reach 5 out of 10, so there's nothing to rate until things improve. Checked ${ago(d.built)}.</p></div>`;
  if (d.building) return `<div class="empty"><h3>Analysing ${esc(S.market_name)}…</h3><p>Checking a year of prices, trends, risk and recent news for every stock. This takes a minute or two the first time.</p></div>`;
  const inWl = new Set(S.watchlist.map(w => w.symbol));
  const nb = d.picks.filter(p => pickRating(p) !== 'Watch').length;
  return `<div class="picks-head"><div><b>${nb ? `${nb} buy rating${nb > 1 ? 's' : ''} in ${esc(S.market_name)}` : `Best rated in ${esc(S.market_name)}`}</b><span class="t3 small">Updated ${ago(d.built)} · ${d.open === false ? 'market closed · next update after it opens' : 'next update ' + new Date(d.next * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${d.checked} checked</span></div>
      <button class="linkbtn small" id="howScore">How ratings work</button></div>
    ${d.picks.length < 10 ? `<p class="t2 small" style="margin-top:0">Only ${d.picks.length} of ${d.checked} score 5 or more out of 10 right now, so the list is shorter than 10.</p>` : ''}<div class="picks">${d.picks.map(p => { const [rl, rc] = riskLabel(p.risk);
      const mv = p.prev_rank == null ? '<span class="chip up">New</span>' : p.prev_rank > p.rank ? `<span class="up small">▲ ${p.prev_rank - p.rank}</span>` : p.prev_rank < p.rank ? `<span class="down small">▼ ${p.rank - p.prev_rank}</span>` : '';
      return `<article class="pick"><div class="pick-rank">${p.rank}</div>
        <div class="pick-main"><div class="pick-top">${rateBadge(pickRating(p))}<button class="linkbtn" data-open="${esc(p.symbol)}"><b class="mono">${esc(label(p.symbol))}</b></button><span class="t3 small">${esc(p.name)}</span>${mv}</div>
          <div class="pick-nums"><span class="num">${money(p.price, 2, p.currency)}</span><span class="${dir(p.r1y)} small">1 yr ${pct(p.r1y)}</span><span class="${dir(p.r1m)} small">1 mo ${pct(p.r1m)}</span></div>
          <ul class="pick-why">${p.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul>
          <div class="pick-inv">${icon('briefcase')}<span>${esc(p.invest.note)}</span></div></div>
        <div class="pick-scores"><div class="pscore" style="--p:${p.score * 10}%"><b class="num">${p.score.toFixed(1)}</b><span>/10</span></div><div class="small t2">${pickRating(p)}</div>
          <div class="prisk ${rc}"><span>${rl}</span><b class="num">${p.risk}/10</b></div>
          <div class="pick-acts">${inWl.has(p.symbol) ? '<span class="t3 small">Watching</span>' : `<button class="btn sm" data-add="${esc(p.symbol)}">${icon('plus')}Watch</button>`}${S.market_code !== 'COMMOD' ? `<a class="btn sm quiet" href="/paper#/trade/${encodeURIComponent(p.symbol)}">Practice</a>` : ''}</div></div></article>`; }).join('')}</div>
    ${d.dropped && d.dropped.length ? `<p class="note">Dropped out since last time: ${d.dropped.map(s => esc(label(s))).join(', ')}.</p>` : ''}
    <p class="note"><b>Automated rating, not personal advice.</b> Ratings come from a fixed formula applied to past prices, trends, risk and headlines, the same for everyone. They can be wrong and any stock can fall, so check the risk score and invest only what you can afford to lose. StockPulse isn't a SEBI-registered adviser. <a href="/disclaimer">Disclaimer</a></p>`;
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
  modal(`<h2>How buy ratings work</h2><p class="t2">Every hour while the market is open, StockPulse re-checks every big stock in the market against the same rules, using the latest prices and headlines, and gives each a score out of 10:</p>
    <ul class="t2" style="line-height:1.7;padding-left:18px"><li><b>Trend (up to 3 points):</b> is the price above its 50- and 200-day averages?</li><li><b>Growth (up to 2.5):</b> how much it rose over 6 months and a year.</li>
    <li><b>Steadiness (up to 1.5):</b> growth compared with how much the price swings.</li><li><b>Entry point (±1):</b> a calm dip in an uptrend scores higher; a very fast rise scores lower.</li>
    <li><b>News (±1):</b> positive vs negative recent headlines.</li><li><b>Extras:</b> analysts' average view (+0.5), very high P/E or losses (−0.5), very jumpy or big recent falls (down to −1.5).</li></ul>
    <p class="t2"><b>Rating:</b> ${rateBadge('Strong buy')} 8.5 or more with a risk of 6 or less · ${rateBadge('Buy')} 6.5 or more · ${rateBadge('Watch')} 5 to 6.4. Stocks below 5 aren't listed.</p>
    <p class="t2"><b>Risk (1–10)</b> comes from how much the price swung and how far it fell from a peak over the past year. 1–3 is low, 4–6 medium, 7–10 high. A Strong buy with high risk can still swing a lot.</p>
    <p class="t3 small">It's a formula, not a person, and it can't see the future or your situation. Automated rating, not personal advice.</p>
    <div class="acts"><button class="btn primary" data-act="close">Got it</button></div>`);
}
{ const _ov = window.opportunitiesView, _bo = window.bindOpps;
  window.opportunitiesView = function () {
    const base = _ov(), mk = S.market_code;
    const closed = S.market && !S.market.open ? `<div class="banner">${icon('calendar')}<span>The ${esc(S.market_name)} market is closed${S.market.next_change ? ` until ${new Date(S.market.next_change * 1000).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}, so prices and patterns won't change until it opens. Patterns use daily closing prices, so they mostly change once a day.</span></div>` : '';
    const tabs = `<div class="tabs" id="iTabs"><button data-it="picks" class="${ideasTab === 'picks' ? 'on' : ''}">${icon('target')}Buy ratings</button><button data-it="patterns" class="${ideasTab === 'patterns' ? 'on' : ''}">${icon('activity')}Today's buy signals</button></div>`;
    if (ideasTab === 'picks') {
      const head = base.split('<section class="panel">')[0].replace(/<div class="sub">[\s\S]*?<\/div><\/div>/, `<div class="sub">The stocks StockPulse rates as a buy right now, scored out of 10 every hour. Automated rating, not personal advice.</div></div>`);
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


/* ================================================================ watchlist heat map */
IC.upload = '<path d="M12 20V8M6 13l6-6 6 6M4 4h16"/>';
IC.gift = '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-3-5-3.5-5-1.2C7 7 9.5 7 12 7zm0 0c1.5-3 5-3.5 5-1.2C17 7 14.5 7 12 7z"/>';
let wlView = store.get('sp_wlview', 'list'), wlHeatP = store.get('sp_heatp', 'day');
{ const _pw = window.paintWatchlist;
  window.paintWatchlist = function () { _pw(); paintHeat(); }; }
function paintHeat() {
  const panel = $('#wlPanel'); if (!panel) return;
  if (!$('#wlMode', panel)) {
    $('.panel-h .spacer', panel).insertAdjacentHTML('afterend', `<div class="seg wlmode" id="wlMode" aria-label="Watchlist view"><button data-wv="list">${icon('list')}List</button><button data-wv="heat">${icon('grid')}Heat map</button></div>`);
    $$('#wlMode button').forEach(b => b.onclick = () => { wlView = b.dataset.wv; store.set('sp_wlview', wlView); paintHeat(); });
  }
  $$('#wlMode button').forEach(b => b.classList.toggle('on', b.dataset.wv === wlView));
  const on = wlView === 'heat' && S.quotes.length > 0;
  panel.classList.toggle('heatmode', on);
  let box = $('#wlHeat');
  if (!box) { $('#wl').insertAdjacentHTML('afterend', '<div id="wlHeat" class="wlheat"></div>'); box = $('#wlHeat'); }
  if (!on) { box.innerHTML = ''; return; }
  const key = wlHeatP === 'day' ? 'change_pct' : 'chg_1m', cap = wlHeatP === 'day' ? 3 : 12;
  const qs = S.quotes.filter(q => q.price != null && (typeof inFolder !== 'function' || inFolder(q))).sort((a, b) => (b[key] ?? -1e9) - (a[key] ?? -1e9));
  const up = qs.filter(q => q[key] > 0).length, down = qs.filter(q => q[key] < 0).length;
  const avg = qs.length ? qs.reduce((t, q) => t + (q[key] || 0), 0) / qs.length : 0;
  box.innerHTML = `<div class="heat-bar"><div class="seg" id="heatP"><button data-hp="day">Today</button><button data-hp="1m">1 month</button></div>
      <span class="t2 small"><b class="up">${up} up</b> · <b class="down">${down} down</b> · average <b class="num ${dir(avg)}">${pct(avg)}</b></span><div class="spacer"></div>
      <span class="heat-key t3 small" aria-hidden="true">−${cap}%<i></i>+${cap}%</span></div>
    ${qs.length ? `<div class="heat-grid">${qs.map(q => {
      const v = q[key], k = v == null ? 0 : Math.min(1, Math.abs(v) / cap);
      return `<button class="heat-t${k > 0.5 ? ' strong' : ''}" data-hopen="${esc(q.symbol)}" style="--hc:${v >= 0 ? 'var(--up)' : 'var(--down)'};--hk:${Math.round(8 + k * 82)}%" title="${esc(q.name || q.symbol)}">
        <b class="mono">${esc(COMMOD_NAMES[q.symbol] || label(q.symbol))}</b><span class="num">${pct(v)}</span><small class="num">${money(q.price)}</small></button>`; }).join('')}</div>`
      : '<div class="empty" style="padding:24px">Nothing in this folder yet.</div>'}
    <p class="t3 small" style="margin:10px 0 0">The stronger the colour, the bigger the move. Tap a tile for the chart and details.</p>`;
  $$('#heatP button').forEach(b => { b.classList.toggle('on', b.dataset.hp === wlHeatP); b.onclick = () => { wlHeatP = b.dataset.hp; store.set('sp_heatp', wlHeatP); paintHeat(); }; });
  $$('[data-hopen]', box).forEach(b => b.onclick = () => openDrawer(b.dataset.hopen));
}

/* ================================================================ compare stocks side by side */
let CMP_SYMS = (store.get('sp_cmp', '') || '').split(',').filter(Boolean), CMP_ROWS = null;
const CMP_SETS = [['US big tech', 'AAPL,MSFT,GOOGL,AMZN'], ['Indian IT', 'TCS.NS,INFY.NS,WIPRO.NS,HCLTECH.NS'], ['Indian banks', 'HDFCBANK.NS,ICICIBANK.NS,SBIN.NS,KOTAKBANK.NS'],
  ['Chip makers', 'NVDA,AMD,INTC,AVGO'], ['Crypto', 'BTC-USD,ETH-USD,SOL-USD'], ['Gold vs stocks vs Bitcoin', 'GC=F,SPY,BTC-USD']];
{ const _pt3 = window.paintTools;
  window.paintTools = function () {
    const tabs = $('#tTabs');
    if (tabs && !tabs.querySelector('[data-t="compare"]')) {
      tabs.querySelector('[data-t="screener"]').insertAdjacentHTML('afterend', `<button data-t="compare">${icon('updown')}Compare</button>`);
      tabs.querySelector('[data-t="compare"]').onclick = () => { toolTab = 'compare'; store.set('sp_tool', 'compare'); window.paintTools(); };
    }
    if (toolTab === 'compare') {
      $$('#tTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === 'compare'));
      const body = $('#tBody'); if (!body) return;
      body.innerHTML = compareShell(); bindCompare(); return;
    }
    return _pt3();
  }; }
function compareShell() {
  if (!CMP_SYMS.length) CMP_SYMS = S.watchlist.slice(0, 2).map(w => w.symbol);
  return `<section class="panel"><div class="panel-b">
    <p class="t2" style="margin-top:0">Pick 2 to 4 stocks, coins or funds and see their returns, how bumpy the ride was, and the company numbers next to each other.</p>
    <form id="cmpForm" class="cmpform" autocomplete="off">${[0, 1, 2, 3].map(i => `<label class="field"><span>${i < 2 ? 'Stock ' + (i + 1) : 'Stock ' + (i + 1) + ' <span class="t3">(optional)</span>'}</span>
      <input class="input" name="s${i}" value="${esc(CMP_SYMS[i] || '')}" placeholder="${['e.g. AAPL', 'e.g. MSFT', 'e.g. TCS.NS', 'e.g. Bitcoin'][i]}"></label>`).join('')}
      <button class="btn primary">${icon('updown')}Compare</button></form>
    <div class="chips-row" style="margin-top:12px"><span class="t3 small">Try:</span>${CMP_SETS.map(([l, s]) => `<button class="tog" data-cset="${s}">${l}</button>`).join('')}</div></div></section>
    <div id="cmpOut"></div>`;
}
function bindCompare() {
  const f = $('#cmpForm');
  [0, 1, 2, 3].forEach(i => symPicker(f['s' + i]));
  f.onsubmit = e => { e.preventDefault(); runCompare([0, 1, 2, 3].map(i => f['s' + i].value.trim().toUpperCase()).filter(Boolean)); };
  $$('[data-cset]').forEach(b => b.onclick = () => { const s = b.dataset.cset.split(','); [0, 1, 2, 3].forEach(i => f['s' + i].value = s[i] || ''); runCompare(s); });
  if (CMP_SYMS.length >= 2) runCompare(CMP_SYMS);
}
const CMPT_COLORS = () => [css('--primary'), css('--signal'), css('--violet') || '#B48CFF', '#14B8A6'];
async function runCompare(syms) {
  syms = [...new Set(syms)].slice(0, 4);
  const out = $('#cmpOut'); if (!out) return;
  if (syms.length < 2) { out.innerHTML = '<div class="empty">Pick at least 2 to compare.</div>'; return; }
  CMP_SYMS = syms; store.set('sp_cmp', syms.join(','));
  out.innerHTML = '<div class="empty">Comparing… (first time can take a few seconds)</div>';
  let rows; try { rows = await api('/api/compare?s=' + encodeURIComponent(syms.join(','))); } catch (e) { out.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (!$('#cmpOut')) return;
  CMP_ROWS = rows; paintCompare();
}
function paintCompare() {
  const out = $('#cmpOut'), rows = CMP_ROWS || [], ok = rows.filter(r => !r.error), col = CMPT_COLORS();
  if (!out) return;
  if (ok.length < 2) { out.innerHTML = `<div class="empty"><h3>Couldn't compare</h3><p>${rows.filter(r => r.error).map(r => `${esc(r.symbol)}: ${esc(r.error)}`).join('<br>') || 'Try other symbols.'}</p></div>`; return; }
  const M = (v, c) => v == null ? '—' : csym(c) + big(v), P1 = v => v == null ? '—' : v.toFixed(1) + '%';
  const rate = { strong_buy: 'Strong buy', buy: 'Buy', hold: 'Hold', underperform: 'Underperform', sell: 'Sell', none: '—' };
  const METRICS = [
    ['Returns', null],
    ['Today', r => r.change_pct, pct, 'hi'], ['1 month', r => r.r1m, pct, 'hi'], ['6 months', r => r.r6m, pct, 'hi'], ['1 year', r => r.r1y, pct, 'hi'], ['2 years', r => r.r2y, pct, 'hi'],
    ['Risk', null],
    ['How much it swings (per year)', r => r.vol, P1, 'lo', 'Volatility: how much the price jumps around. Lower means a calmer ride.'],
    ['Worst fall in the past year', r => r.drawdown, pct, 'hi', 'The biggest drop from a high point to a later low.'],
    ['Beta', r => r.beta, v => v == null ? '—' : v.toFixed(2), null, 'Over 1 means it usually moves more than the whole market.'],
    ['Company numbers', null],
    ['Company size', r => r.market_cap, (v, r) => M(v, r.currency), null],
    ['P/E', r => r.pe > 0 ? r.pe : null, v => v == null ? '—' : v.toFixed(1), 'lo', 'Price ÷ yearly profit per share. Lower can mean cheaper, but check why.'],
    ['Revenue growth', r => r.revenue_growth, P1, 'hi', 'Sales compared with a year ago.'],
    ['Profit margin', r => r.profit_margin, P1, 'hi', 'How much of each sale is profit.'],
    ['Return on equity', r => r.roe, P1, 'hi', 'Profit made from shareholders\' money.'],
    ['Debt to equity', r => r.debt_to_equity, v => v == null ? '—' : v.toFixed(0) + '%', 'lo', 'How much it borrows compared with what it owns. Lower is safer.'],
    ['Dividend yield', r => r.div_yield, v => v == null ? '—' : v.toFixed(2) + '%', 'hi'],
    ['Analysts say', r => r.rating, v => v ? (rate[v] || v) : '—', null],
    ['Analysts\' average target', r => r.target_mean && r.price ? (r.target_mean / r.price - 1) * 100 : null, v => v == null ? '—' : pct(v) + ' from now', 'hi', 'Analysts are often wrong. Treat as one opinion.'],
    ['Sector', r => r.sector, v => esc(v || '—'), null],
  ];
  const vis = METRICS.filter(m => !m[1] || ok.some(r => m[1](r) != null));
  const best = m => { if (!m[3]) return null; const vs = ok.map(r => m[1](r)).filter(v => v != null && typeof v === 'number'); if (vs.length < 2) return null; return m[3] === 'hi' ? Math.max(...vs) : Math.min(...vs); };
  const top = [...ok].filter(r => r.r1y != null).sort((a, b) => b.r1y - a.r1y)[0], calm = [...ok].sort((a, b) => a.vol - b.vol)[0], wild = [...ok].sort((a, b) => b.vol - a.vol)[0];
  const cheap = [...ok].filter(r => r.pe > 0).sort((a, b) => a.pe - b.pe)[0];
  const L = r => `<b>${esc(label(r.symbol))}</b>`;
  out.innerHTML = `<section class="panel" style="margin-top:20px"><div class="panel-h"><h2>Past year, everyone starting at 100</h2></div><div class="panel-b">
      <div class="cmp-legend">${ok.map((r, i) => `<span><i style="background:${col[i]}"></i><b class="mono">${esc(label(r.symbol))}</b> <span class="num ${dir(r.r1y)}">${pct(r.r1y)}</span></span>`).join('')}</div>
      <canvas id="cmpChart" class="cmp-chart"></canvas>
      <ul class="cmp-sum">${top ? `<li>${top.r1y < 0 ? "Fell the least over the past year" : "Best over the past year"}: ${L(top)} (${pct(top.r1y)}).</li>` : ''}
        <li>Calmest ride: ${L(calm)} (swings about ${calm.vol.toFixed(0)}% a year)${wild !== calm ? `; bumpiest: ${L(wild)} (about ${wild.vol.toFixed(0)}%)` : ''}.</li>
        ${cheap && ok.filter(r => r.pe > 0).length > 1 ? `<li>Lowest P/E: ${L(cheap)} (${cheap.pe.toFixed(1)}). Cheaper isn't always better: check why.</li>` : ''}</ul></div></section>
    <section class="panel" style="margin-top:20px"><div class="scroll-x"><table class="cmp-t"><thead><tr><th></th>${ok.map((r, i) => `<th class="r"><button class="linkbtn" data-open="${esc(r.symbol)}"><i class="cmp-dot" style="background:${col[i]}"></i><b class="mono">${esc(label(r.symbol))}</b></button><div class="t3 small cmp-nm">${esc(r.name)}</div></th>`).join('')}</tr></thead><tbody>
      <tr><td class="t2">Price now</td>${ok.map(r => `<td class="r num"><b>${money(r.price, 2, r.currency)}</b></td>`).join('')}</tr>
      ${vis.map(m => !m[1] ? `<tr class="cmp-sec"><td colspan="${ok.length + 1}">${m[0]}</td></tr>` : (() => { const b = best(m);
        return `<tr><td class="t2"${m[4] ? ` title="${esc(m[4])}"` : ''}>${m[0]}${m[4] ? ' <span class="t3">ⓘ</span>' : ''}</td>${ok.map(r => { const v = m[1](r);
          const cls = (m[2] === pct || m[0].startsWith('Worst') || m[0].startsWith('Analysts\' average')) && typeof v === 'number' ? dir(v) : '';
          return `<td class="r num ${cls}${b != null && v === b ? ' best' : ''}">${m[2](v, r)}</td>`; }).join('')}</tr>`; })()).join('')}
    </tbody></table></div></section>
    ${rows.some(r => r.error) ? `<p class="note">${rows.filter(r => r.error).map(r => `${esc(r.symbol)}: ${esc(r.error)}`).join(' · ')}</p>` : ''}
    <p class="note">Highlighted = best in that row. Past returns don't tell you what happens next, and the numbers come from Yahoo Finance, so a few can be missing or out of date. This is information, not advice.</p>`;
  $$('#cmpOut [data-open]').forEach(b => b.onclick = () => openDrawer(b.dataset.open));
  drawCmpTable();
}
function drawCmpTable() {
  const cv = $('#cmpChart'); if (!cv || !CMP_ROWS) return;
  const ok = CMP_ROWS.filter(r => !r.error), col = CMPT_COLORS();
  const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const all = ok.flatMap(r => r.series), lo = Math.min(...all, 100), hi = Math.max(...all, 100);
  const pad = { l: 8, r: 56, t: 10, b: 24 }, x = f => pad.l + f * (W - pad.l - pad.r), y = v => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
  g.font = '12px "IBM Plex Mono", monospace'; g.fillStyle = css('--text-3'); g.strokeStyle = css('--line'); g.lineWidth = 1;
  const step = Math.pow(10, Math.floor(Math.log10((hi - lo) / 3 || 1))) * ([1, 2, 5].find(m => (hi - lo) / (Math.pow(10, Math.floor(Math.log10((hi - lo) / 3 || 1))) * m) <= 6) || 10);
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { g.beginPath(); g.moveTo(pad.l, y(v)); g.lineTo(W - pad.r, y(v)); g.stroke(); g.fillText(Math.round(v), W - pad.r + 8, y(v) + 4); }
  g.setLineDash([4, 4]); g.strokeStyle = css('--text-3'); g.beginPath(); g.moveTo(pad.l, y(100)); g.lineTo(W - pad.r, y(100)); g.stroke(); g.setLineDash([]);
  const d = ok[0].dates || [], fmt = s => s ? new Date(s + 'T00:00:00').toLocaleDateString([], { month: 'short', year: '2-digit' }) : '';
  g.fillText(fmt(d[0]), pad.l, H - 6); const lt = fmt(d[d.length - 1]); g.fillText(lt, W - pad.r - g.measureText(lt).width, H - 6);
  ok.forEach((r, i) => { const s = r.series; g.beginPath(); s.forEach((v, j) => { const px = x(j / (s.length - 1)), py = y(v); j ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.strokeStyle = col[i]; g.lineWidth = 2; g.stroke(); });
}
addEventListener('resize', () => { if (route === 'tools' && toolTab === 'compare') drawCmpTable(); });

/* ================================================================ similar stocks in the stock panel */
{ const _od2 = window.openDrawer;
  window.openDrawer = function (sym) { _od2(sym); addSimilar(sym); }; }
async function addSimilar(sym) {
  const fw = $('#drawer .fundwrap'); if (!fw || !sym || /=X$|^\^/.test(sym)) return;
  fw.insertAdjacentHTML('afterend', `<div class="simwrap"><div class="sec">${icon('activity')}<h2 style="margin:0;font-size:16px">Similar stocks</h2><div class="spacer"></div><button class="btn sm hidden" id="simCmp">${icon('updown')}Compare them</button></div><div id="simList"><div class="help">Loading…</div></div></div>`);
  let r; try { r = await api('/api/similar?s=' + encodeURIComponent(sym)); } catch { if (openSym === sym && $('#simList')) $('#simList').innerHTML = '<div class="help">Not available right now.</div>'; return; }
  const box = $('#simList'); if (openSym !== sym || !box) return;
  if (!r.items.length) { box.closest('.simwrap').remove(); return; }
  const same = r.items.filter(x => x.same || x.same_sector).length;
  box.innerHTML = `<p class="t3 small" style="margin:0 0 8px">${same && r.industry ? `Companies in the same line of business (${esc(r.industry)}) first, then other stocks people often look at alongside ${esc(label(sym))}.` : `Stocks people often look at alongside ${esc(label(sym))}.`}</p>
    ${r.items.map(x => `<button class="simrow" data-sim="${esc(x.symbol)}"><span class="simn"><b class="mono">${esc(COMMOD_NAMES[x.symbol] || label(x.symbol))}</b><small class="t3">${esc(x.name)}${x.industry ? ' · ' + esc(x.industry) : ''}</small></span>
      ${x.same ? '<span class="chip">Same industry</span>' : x.same_sector ? '<span class="chip">Same sector</span>' : '<span></span>'}
      <span class="r"><b class="num">${money(x.price, 2, x.currency)}</b><span class="small num ${dir(x.change_pct)}" style="display:block">${pct(x.change_pct)}</span></span></button>`).join('')}`;
  $$('[data-sim]', box).forEach(b => b.onclick = () => openDrawer(b.dataset.sim));
  const cb = $('#simCmp'); cb.classList.remove('hidden');
  cb.onclick = () => { CMP_SYMS = [sym, ...r.items.slice(0, 3).map(x => x.symbol)]; store.set('sp_cmp', CMP_SYMS.join(',')); toolTab = 'compare'; store.set('sp_tool', 'compare'); closeDrawer();
    if (location.hash === '#/tools/compare') renderView(true); else location.hash = '#/tools/compare'; };
}

/* ================================================================ import holdings from a broker file */
{ const _ps = window.portfolioShell;
  window.portfolioShell = function () { return _ps().replace('<a class="btn" href="/api/export/portfolio.csv">', `<button class="btn" id="pfImport">${icon('upload')}Import from broker</button><a class="btn" href="/api/export/portfolio.csv">`); }; }
{ const _bp = window.bindPortfolio;
  window.bindPortfolio = function () { _bp(); const b = $('#pfImport'); if (b) b.onclick = openImport; }; }
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  const sep = (text.split('\n')[0].match(/\t/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? '\t' : (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.map(r => r.map(x => x.replace(/^\uFEFF/, '').trim())).filter(r => r.some(Boolean));
}
function readHoldings(text) {
  const rows = parseCSV(text);
  const isSym = h => /symbol|instrument|scrip|ticker|stock|company|security|^name$|share name/.test(h) && !/isin|code$|type|exchange|series|sector/.test(h);
  const isQty = h => /^(qty|quantity|shares|units|net qty|total qty|holding|holdings qty|available qty|quantity available|qty\.?)\b|qty|quantity|shares|units/.test(h) && !/pledg|t1|t\+1|collateral|discrep|short|used|blocked|value|price|lock/.test(h);
  const isAvg = h => /avg|average|cost price|buy price|purchase price|price paid|cost basis per|cost\/share|cost per share|unit cost|buy rate/.test(h) && !/value|total|ltp|current|close|market|amount|invested/.test(h);
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const h = rows[i].map(x => x.toLowerCase().replace(/[^a-z0-9 .\/+]/g, ' ').replace(/\s+/g, ' ').trim());
    const s = h.findIndex(isSym), qn = h.findIndex(isQty), a = h.findIndex(isAvg), ii = h.findIndex(x => /isin/.test(x));
    if (s < 0 || qn < 0) continue;
    const n = v => { const x = parseFloat(String(v || '').replace(/[^0-9.\-]/g, '')); return isNaN(x) ? null : x; };
    const out = rows.slice(i + 1).map(r => ({ symbol: (r[s] || '').trim(), qty: n(r[qn]), cost: a >= 0 ? n(r[a]) : null, isin: ii >= 0 ? (r[ii] || '').trim() : '' }))
      .filter(r => r.symbol && !/^(total|grand total|net total)$/i.test(r.symbol) && r.qty > 0);
    return { cols: [rows[i][s], rows[i][qn], a >= 0 ? rows[i][a] : null], rows: out };
  }
  return null;
}
function openImport() {
  modal(`<h2>Import from your broker</h2>
    <p class="t2" style="margin-top:0">Download your holdings from your broker as a CSV file and choose it below. The file is read on this device; only each stock, how many you own and the average price you paid are saved. Nothing is connected to your broker account.</p>
    <details class="imp-help"><summary>Where do I find the file?</summary><ul>
      <li><b>Zerodha:</b> in Console, open Portfolio → Holdings and use the download option (CSV).</li>
      <li><b>Groww:</b> open your stock holdings and download the holdings report. If it's an Excel file, open it and choose Save As → CSV.</li>
      <li><b>Upstox, Angel One, ICICI Direct, Kotak and others:</b> look for Holdings → Download or Export.</li>
      <li><b>US brokers (Robinhood, Schwab, Fidelity, Vanguard…):</b> export your positions as CSV.</li>
      <li>Your own spreadsheet works too: columns called <b>Symbol</b>, <b>Quantity</b> and <b>Average price</b>.</li></ul></details>
    <label class="field"><span>Where are these shares listed?</span><select class="input" id="impMk"><option value="IN">India (NSE / BSE)</option><option value="US">US, crypto and everything else</option></select></label>
    <label class="field"><span>Holdings file (.csv)</span><input class="input" type="file" id="impFile" accept=".csv,.txt,text/csv"></label>
    <div id="impPrev"></div>
    <label class="check"><input type="checkbox" id="impReplace"> Replace the holdings I already have here</label>
    <div class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button type="button" class="btn primary" id="impGo" disabled>Import</button></div>`, w => {
    let parsed = null;
    $('#impMk', w).value = S.market_code === 'IN' ? 'IN' : 'US';
    $('#impFile', w).onchange = async e => {
      const file = e.target.files[0]; parsed = null; $('#impGo', w).disabled = true;
      const pv = $('#impPrev', w); if (!file) { pv.innerHTML = ''; return; }
      if (/\.xlsx?$/i.test(file.name)) { pv.innerHTML = '<div class="formerr">That\'s an Excel file. Open it in Excel or Google Sheets, choose Save As / Download → CSV, then pick the CSV here.</div>'; return; }
      if (file.size > 2e6) { pv.innerHTML = '<div class="formerr">That file is too big. Holdings files are usually small; check you picked the right one.</div>'; return; }
      const text = await file.text(); const r = readHoldings(text);
      if (!r || !r.rows.length) { pv.innerHTML = `<div class="formerr">Couldn't find the holdings in this file. It needs a header row with the stock name or symbol and the quantity, like <b>Symbol, Quantity, Average price</b>.</div>`; return; }
      if (/\bINE[0-9A-Z]{9}\b/.test(text) || /NSE|BSE/.test(text)) $('#impMk', w).value = 'IN';
      parsed = r.rows.slice(0, 100);
      pv.innerHTML = `<div class="imp-prev"><div class="t2 small">Found <b>${r.rows.length}</b> holding${r.rows.length > 1 ? 's' : ''} using the columns <b>${esc(r.cols[0])}</b>, <b>${esc(r.cols[1])}</b>${r.cols[2] ? ` and <b>${esc(r.cols[2])}</b>` : ' (no average price column: today\'s price will be used)'}.${r.rows.length > 100 ? ' Only the first 100 will be imported.' : ''}</div>
        <div class="scroll-x"><table><thead><tr><th class="label">Stock</th><th class="label r">Quantity</th><th class="label r">Average price</th></tr></thead><tbody>
        ${parsed.slice(0, 8).map(x => `<tr><td class="mono">${esc(x.symbol)}</td><td class="r num">${num(x.qty, 6)}</td><td class="r num">${x.cost != null ? num(x.cost, 4) : '—'}</td></tr>`).join('')}
        ${parsed.length > 8 ? `<tr><td colspan="3" class="t3 small">…and ${parsed.length - 8} more</td></tr>` : ''}</tbody></table></div></div>`;
      $('#impGo', w).disabled = false; $('#impGo', w).textContent = `Import ${parsed.length} holding${parsed.length > 1 ? 's' : ''}`;
    };
    $('#impGo', w).onclick = async () => {
      if (!parsed) return;
      const replace = $('#impReplace', w).checked;
      if (replace && PF && PF.holdings.length && !confirm(`Replace your ${PF.holdings.length} current holdings with the ones in this file?`)) return;
      const b = $('#impGo', w); b.disabled = true; b.textContent = 'Importing… (checking each stock)';
      try {
        const r = await api('/api/portfolio/import', { body: { rows: parsed, market: $('#impMk', w).value, replace } });
        PF = r; closeModal(); paintPortfolio();
        const im = r.imported;
        toast({ title: `Imported ${im.added + im.merged} holding${im.added + im.merged === 1 ? '' : 's'}`, body: `${im.added} new${im.merged ? `, ${im.merged} added to ones you had` : ''}${im.skipped.length ? `, ${im.skipped.length} skipped` : ''}.`, level: 'info' });
        if (im.skipped.length) modal(`<h2>${im.skipped.length} couldn't be imported</h2><div class="scroll-x"><table><tbody>${im.skipped.map(s => `<tr><td class="mono">${esc(s.symbol || '(blank)')}</td><td class="t2">${esc(s.why)}</td></tr>`).join('')}</tbody></table></div>
          <p class="t2 small">Add these by hand with the "Add a holding" form. For Indian stocks, the NSE symbol (like TCS or HDFCBANK) works best.</p><div class="acts"><button class="btn primary" data-act="close">OK</button></div>`);
      } catch (e) { b.disabled = false; b.textContent = 'Try again'; toast({ title: 'Import failed', body: e.message, level: 'high' }); }
    };
  });
}

/* price for stocks opened from Compare, Similar stocks, the stock finder etc. that aren't on the watchlist */
window.EXTRA_Q = {};
{ const _od3 = window.openDrawer;
  window.openDrawer = function (sym) { _od3(sym);
    if (!sym || S.quotes.some(x => x.symbol === sym) || (S.indexes || []).some(x => x.symbol === sym)) return;
    api('/api/quote?s=' + encodeURIComponent(sym)).then(q => { EXTRA_Q[sym] = q; if (openSym === sym) paintDrawerHead(); }).catch(() => {}); }; }

/* ---------------------------------------------------------------- batch 1: text size, announcements, delayed prices, word of the day, quiet hours, snooze */
IC.clock = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
function applySize() { document.documentElement.dataset.size = store.get('sp_size', '') === 'big' ? 'big' : ''; const b = $('#textBtn'); if (b) b.classList.toggle('on', document.documentElement.dataset.size === 'big'); }
applySize();

// the owner's announcement banner; also used on the owner page as a preview
function annBanner(a, closeId) {
  const ext = /^https:/.test(a.link || '');
  return `<div class="ann ${esc(a.level || 'info')}" role="status">${icon('bell')}<div class="ann-t"><p>${esc(a.text)}</p><div class="who">From the founder</div>
      ${a.link ? `<a class="btn sm ann-go" href="${esc(a.link)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(a.link_text || 'Learn more')}</a>` : ''}</div>
    ${closeId ? `<button class="btn quiet sm icon" id="${closeId}" aria-label="Close announcement">${icon('x')}</button>` : ''}</div>`;
}
function paintAnnounce() {
  const el = $('#annSlot'); if (!el || !S) return;
  const a = S.announce;
  if (!a || !a.text || store.get('sp_ann_x', '') === a.id || a.where === 'paper' || (a.until && Date.now() / 1000 > a.until)) { el.innerHTML = ''; el.dataset.id = ''; return; }
  if (el.dataset.id === a.id && el.innerHTML) return;
  el.dataset.id = a.id;
  el.innerHTML = annBanner(a, 'annX');
  $('#annX').onclick = () => { store.set('sp_ann_x', a.id); el.innerHTML = ''; };
}

function paintDelayed() {
  const lab = $('#mlabel'); if (!lab || !S || !S.market) return;
  const late = S.market.open && S.last_poll && S.now && S.now - S.last_poll > 300;
  let b = $('#delayedB');
  if (late && !b) { lab.insertAdjacentHTML('afterend', '<span class="delayed" id="delayedB" title="Our price source is slow right now, so prices may be a few minutes old. They update again as soon as it answers.">Prices delayed</span>'); }
  else if (!late && b) b.remove();
}

let WOTD = null;
async function paintWotd() {
  const el = $('#wotd'); if (!el) return;
  if (store.get('sp_wotd_x', '') === todayISO()) { el.innerHTML = ''; return; }
  const wl = store.get('sp_lang', 'en') === 'hi' ? 'hi' : 'en';
  try { if (!WOTD || WOTD.lang !== wl) { WOTD = await api('/api/word' + (wl === 'hi' ? '?lang=hi' : '')); WOTD.lang = wl; } } catch { return; }
  if (!$('#wotd') || el.innerHTML) return;
  const html = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(((?:#|\/)[^)\s]*)\)/g, '<a href="$2">$1</a>');
  el.innerHTML = `<div class="wotd">${icon('book')}<div style="flex:1"><div class="label">Money word of the day</div><div class="w">${esc(WOTD.word)}</div><div class="d">${html(WOTD.text)}</div></div><button class="btn quiet sm icon" id="wotdX" aria-label="Hide until tomorrow">${icon('x')}</button></div>`;
  $('#wotdX').onclick = () => { store.set('sp_wotd_x', todayISO()); el.innerHTML = ''; };
}
setInterval(() => { if ($('#wotd') && !$('#wotd').innerHTML) paintWotd(); if ($('#annSlot')) paintAnnounce(); }, 1500);

function quietRow() {
  const s = S.settings, hrs = [...Array(24).keys()];
  const lab = h => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });
  return `<div class="set"><div><div class="t">${icon('moon', 'class="i ti"')}Quiet hours</div><div class="h">No pop-ups or phone alerts during these hours, except important ones (your price targets, rules and big drops). Everything still saves to your Alerts page.</div></div>
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
      <select class="input" style="width:auto" data-s="quiet_from" aria-label="Quiet from"><option value="-1">Off</option>${hrs.map(h => `<option value="${h}">${lab(h)}</option>`).join('')}</select>
      <span class="t3">to</span><select class="input" style="width:auto" data-s="quiet_to" aria-label="Quiet until">${hrs.map(h => `<option value="${h}">${lab(h)}</option>`).join('')}</select></div></div>`;
}
// keep the server's idea of this person's time zone right, for quiet hours
setInterval(() => { if (S && S.settings && ME && S.settings.tz_min !== new Date().getTimezoneOffset() && !window._tzSent) { window._tzSent = 1; api('/api/settings', { body: { tz_min: new Date().getTimezoneOffset() } }).catch(() => {}); } }, 3000);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-snz]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const id = b.dataset.snz, t9 = new Date(); t9.setDate(t9.getDate() + 1); t9.setHours(9, 0, 0, 0);
  const opts = [[60, 'In 1 hour'], [180, 'In 3 hours'], [Math.round((t9 - Date.now()) / 60000), 'Tomorrow at 9 AM'], [7 * 1440, 'Next week']];
  modal(`<h2>${icon('clock')}Remind me later</h2><p class="t2">We’ll send this alert again as a reminder.</p>
    <div style="display:grid;gap:8px;margin-top:12px">${opts.map(([m, l]) => `<button class="btn" data-snzm="${m}">${l}</button>`).join('')}</div>
    <div class="acts"><button class="btn quiet" id="snzNo">Cancel</button></div>`, w => {
    $('#snzNo', w).onclick = closeModal;
    $$('[data-snzm]', w).forEach(x => x.onclick = async () => {
      try { await api('/api/alerts/snooze', { body: { id, minutes: +x.dataset.snzm } }); closeModal(); toast({ title: 'Reminder set', body: x.textContent + '.', level: 'info' }); const a = ALERTS.find(a => a.id === id); if (a) a.read = 1; if (route === 'alerts') paintAlerts(); }
      catch (er) { toast({ title: 'Could not set reminder', body: er.message, level: 'high' }); }
    });
  });
}, true);

/* ---------------------------------------------------------------- batch 3: health check, price history player, earnings, sectors, currency converter */
IC.play = '<path d="M7 5v14l11-7z"/>'; IC.pause = '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>';
{ const _od4 = window.openDrawer;
  window.openDrawer = function (sym) { _od4(sym);
    const d = $('#drawer'); if (!d) return;
    const tg = $('#ctogs', d); if (tg && !$('#histBtn', d)) tg.querySelector('.spacer').insertAdjacentHTML('beforebegin', `<button class="tog" id="histBtn" title="Play the price history and see when your alerts went off">${icon('play')}History player</button>`);
    const hb = $('#histBtn', d); if (hb) hb.onclick = () => historyPlayer(sym);
    const fw = $('.fundwrap', d);
    if (fw && !$('#healthWrap', d)) { fw.insertAdjacentHTML('beforebegin', `<div id="healthWrap"></div><div id="secWrap"></div>`); paintHealth(sym); paintSectorMembers(sym); }
  }; }

async function paintHealth(sym) {
  const el = $('#healthWrap'); if (!el) return;
  let f; try { f = await api('/api/fundamentals/' + encodeURIComponent(sym)); } catch { return; }
  if (openSym !== sym || !f || [f.profit_margin, f.revenue_growth, f.debt_to_equity, f.roe].filter(v => v != null).length < 2) return;   // funds and coins don't have company numbers
  const L = (v, good, bad, hi) => v == null ? 'n' : hi ? (v >= good ? 'g' : v <= bad ? 'r' : 'y') : (v <= good ? 'g' : v >= bad ? 'r' : 'y');
  const items = [
    ['Profit', f.profit_margin, L(f.profit_margin, 15, 0, true), v => `${v.toFixed(1)}% margin`, { g: 'Keeps a healthy share of each sale as profit', y: 'Makes a thin profit', r: 'Losing money right now', n: 'Not known' }],
    ['Growth', f.revenue_growth, L(f.revenue_growth, 10, 0, true), v => `${v >= 0 ? '+' : ''}${v.toFixed(1)}% sales`, { g: 'Sales growing fast', y: 'Sales growing slowly', r: 'Sales shrinking', n: 'Not known' }],
    ['Debt', f.debt_to_equity, L(f.debt_to_equity, 50, 150, false), v => `${(v / 100).toFixed(2)}× its equity`, { g: 'Borrows little', y: 'Some debt', r: 'Lots of debt', n: 'Not known' }],
    ['Price vs profit', f.pe, f.pe == null ? 'n' : f.pe < 0 ? 'r' : L(f.pe, 20, 40, false), v => `P/E ${v.toFixed(1)}`, { g: 'Price looks reasonable for its profit', y: 'Priced for growth', r: 'Expensive, or no profit', n: 'Not known' }],
    ['Return on equity', f.roe, L(f.roe, 15, 5, true), v => `${v.toFixed(1)}%`, { g: 'Uses shareholders’ money well', y: 'Average use of money', r: 'Weak return on money', n: 'Not known' }],
  ];
  el.innerHTML = `<div class="sec">${icon('shield')}<h2 style="margin:0;font-size:16px">Health check</h2></div>
    <div class="health">${items.map(([l, v, c, fm, w]) => `<div class="h1"><div class="l">${l}</div><div class="v"><i class="dot3 ${c}"></i>${v == null ? '—' : fm(v)}</div><div class="w">${w[c]}</div></div>`).join('')}</div>
    <p class="help" style="margin:4px 0 14px">Green is a good sign, orange is so-so, red is a warning. A quick guide from the company’s latest numbers, not advice.</p>`;
}

async function paintSectorMembers(sym) {
  const el = $('#secWrap'); if (!el) return;
  let r; try { r = await api('/api/sector/' + encodeURIComponent(sym)); } catch { return; }
  if (openSym !== sym || !r.members || !r.members.length) return;
  el.innerHTML = `<div class="sec">${icon('grid')}<h2 style="margin:0;font-size:16px">Biggest companies in this sector</h2></div>
    <div class="secm">${[...r.members].sort((a, b) => (b.change_pct ?? -99) - (a.change_pct ?? -99)).map(m => `<button data-sopen="${esc(m.symbol)}" title="${esc(m.name)}"><span><b class="mono">${esc(m.symbol.replace('.NS', ''))}</b></span><span class="num ${dir(m.change_pct)}">${pct(m.change_pct)}</span></button>`).join('')}</div>`;
  $$('[data-sopen]', el).forEach(b => b.onclick = () => openDrawer(b.dataset.sopen));
}

async function historyPlayer(sym) {
  modal(`<h2>${icon('play')}${esc(sym)} price history</h2>
    <p class="t2" style="margin-top:0">Watch how the price moved, day by day. Dots show when StockPulse sent you an alert about it.</p>
    <canvas class="hist-cv" id="hcv"></canvas>
    <div class="hist-ctl"><button class="btn primary sm" id="hPlay">${icon('play')}Play</button>
      <span class="hist-date" id="hDate">—</span><span class="num" id="hPx"></span><div class="spacer"></div>
      <label class="t3 small">From <select class="input" id="hRange" style="width:auto"><option value="1y">1 year ago</option><option value="2y">2 years ago</option><option value="5y" selected>5 years ago</option><option value="max">The start</option></select></label>
      <label class="t3 small">Speed <select class="input" id="hSpeed" style="width:auto"><option value="1">Slow</option><option value="3" selected>Normal</option><option value="8">Fast</option></select></label></div>
    <input type="range" id="hSlider" min="0" max="1" value="0" style="width:100%;margin-top:10px" aria-label="Move through time">
    <div class="acts"><button class="btn" data-act="close">Close</button></div>`, async w => {
    const cv = $('#hcv', w); let H = null, i = 0, timer = 0;
    const marks = (typeof ALERTS !== 'undefined' ? ALERTS : []).filter(a => a.symbol === sym).map(a => a.ts * 1000);
    const draw = () => {
      if (!H) return; const n = Math.max(2, i + 1), c = H.c.slice(0, n), t = H.t.slice(0, n);
      const dpr = devicePixelRatio || 1, W = cv.clientWidth, Ht = cv.clientHeight; cv.width = W * dpr; cv.height = Ht * dpr;
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      const all = H.c.filter(v => v != null), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.08 || 1;
      const X = k => 6 + k / (H.c.length - 1) * (W - 12), Y = v => Ht - 10 - (v - lo + pad) / (hi - lo + 2 * pad) * (Ht - 20);
      const up = c[c.length - 1] >= c[0], col = getComputedStyle(document.documentElement).getPropertyValue(up ? '--up' : '--down').trim() || '#30A46C';
      g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-3').trim() || '#999'; g.globalAlpha = .35; g.lineWidth = 1.5; g.beginPath(); let st0 = false;   // faint full line so the chart never looks empty
      H.c.forEach((v, k) => { if (v == null) return; if (!st0) { g.moveTo(X(k), Y(v)); st0 = true; } else g.lineTo(X(k), Y(v)); }); g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); let st = false;
      c.forEach((v, k) => { if (v == null) return; if (!st) { g.moveTo(X(k), Y(v)); st = true; } else g.lineTo(X(k), Y(v)); }); g.stroke();
      g.fillStyle = '#F5A524'; marks.forEach(ms => { let k = H.t.findIndex(tt => tt >= ms); if (k < 0 || k > i) return; const v = H.c[k]; if (v == null) return; g.beginPath(); g.arc(X(k), Y(v), 4.5, 0, 7); g.fill(); });
      const last = c.length - 1; $('#hDate', w).textContent = new Date(t[last]).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
      const p0 = c.find(v => v != null); $('#hPx', w).innerHTML = c[last] != null ? `${money(c[last], 2, H.cur)} <span class="${dir(c[last] - p0)}">${pct((c[last] / p0 - 1) * 100)}</span>` : '';
      $('#hSlider', w).value = i;
    };
    const load = async () => {
      stop(); try { const h = await api(`/api/history/${encodeURIComponent(sym)}?range=${$('#hRange', w).value}`);
        H = { c: h.c, t: h.t.map(x => x > 1e12 ? x : x * 1000), cur: h.currency || (/\.(NS|BO)$/.test(sym) ? 'INR' : 'USD') }; } catch (e) { $('#hDate', w).textContent = 'No history available'; return; }
      i = 1; $('#hSlider', w).max = H.c.length - 1; draw();
    };
    const stop = () => { clearInterval(timer); timer = 0; const b = $('#hPlay', w); if (b) b.innerHTML = icon('play') + 'Play'; };
    $('#hPlay', w).onclick = () => { if (!H) return; if (timer) { stop(); return; } if (i >= H.c.length - 1) i = 1;
      $('#hPlay', w).innerHTML = icon('pause') + 'Pause';
      timer = setInterval(() => { if (!document.body.contains(cv)) { clearInterval(timer); return; } i = Math.min(H.c.length - 1, i + +$('#hSpeed', w).value); draw(); if (i >= H.c.length - 1) stop(); }, 60); };
    $('#hSlider', w).oninput = e => { stop(); i = +e.target.value; draw(); };
    $('#hRange', w).onchange = load;
    await load();
  });
}

/* earnings calendar tab */
{ const _pme2 = window.paintMarketsExtra;
  window.paintMarketsExtra = async function (tab) {
    if (tab !== 'earnings') return _pme2(tab);
    const b = $('#mBody'); if (!b) return;
    b.innerHTML = '<div class="help">Loading earnings dates…</div>';
    let r; try { r = await api('/api/earnings?market=' + encodeURIComponent(S.market_code)); } catch (e) { b.innerHTML = `<div class="formerr">${esc(e.message)}</div>`; return; }
    if (mktTab !== 'earnings' || !$('#mBody')) return;
    const days = {}; r.items.forEach(x => (days[x.date] = days[x.date] || []).push(x));
    const mine = r.items.filter(x => x.watching);
    b.innerHTML = `<p class="t2" style="margin-top:0">When companies report their results in the next 10 days. Prices often jump on these days. ${mine.length ? `<b>${mine.length} of your stocks</b> report soon.` : ''}</p>
      ${Object.keys(days).length ? Object.entries(days).map(([d, xs]) => `<div class="earn-day">${fday(d)}${daysTo(d) === 0 ? ' · today' : daysTo(d) === 1 ? ' · tomorrow' : ''}</div>
        <div class="panel">${xs.map(x => `<div class="earn-row" data-eopen="${esc(x.symbol)}"><b class="mono">${esc(x.symbol.replace('.NS', ''))}</b>${x.watching ? '<span class="chip up">You watch this</span>' : ''}<span class="spacer"></span><span class="t3 small">${x.eps_est != null ? `Expected profit per share ${(+x.eps_est).toFixed(2)}` : ''}${x.estimate ? ' · date estimated' : ''}</span></div>`).join('')}</div>`).join('')
      : `<div class="empty"><h3>No earnings found</h3><p>${S.market_code === 'US' || S.market_code === 'IN' ? 'Nothing scheduled for the biggest companies in the next 10 days yet.' : 'Earnings only apply to company shares. Switch to US or India.'}</p></div>`}
      <p class="note">Shows the biggest companies in this market plus everything on your watchlist. Dates come from Yahoo Finance; “estimated” dates aren’t confirmed by the company yet.</p>`;
    $$('[data-eopen]', b).forEach(x => x.onclick = () => openDrawer(x.dataset.eopen));
  }; }

/* currency converter tool */
const FX = [['USD', 'US dollar'], ['INR', 'Indian rupee'], ['EUR', 'Euro'], ['GBP', 'British pound'], ['JPY', 'Japanese yen'], ['AED', 'UAE dirham'], ['SGD', 'Singapore dollar'], ['AUD', 'Australian dollar'], ['CAD', 'Canadian dollar'], ['CHF', 'Swiss franc'], ['CNY', 'Chinese yuan']];
{ const _pt5 = window.paintTools;
  window.paintTools = function () {
    const tabs = $('#tTabs');
    if (tabs && !tabs.querySelector('[data-t="fx"]')) { tabs.insertAdjacentHTML('beforeend', `<button data-t="fx">${icon('updown')}Currency</button>`); tabs.lastElementChild.onclick = () => { toolTab = 'fx'; store.set('sp_tool', 'fx'); window.paintTools(); }; }
    if (toolTab === 'fx') { toolTab = 'calc'; _pt5(); toolTab = 'fx';   // let the other tools add their tabs first
      $$('#tTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === 'fx')); const body = $('#tBody'); if (body) fxTool(body); return; }
    return _pt5();
  }; }
function fxTool(body) {
  const opt = sel => FX.map(([c, n]) => `<option value="${c}" ${c === sel ? 'selected' : ''}>${c} · ${n}</option>`).join('');
  body.innerHTML = `<section class="panel"><div class="panel-b"><p class="t2" style="margin-top:0">Convert money at today’s exchange rate. Handy for seeing what a US stock costs in rupees.</p>
    <label class="field" style="max-width:320px"><span>Amount</span><input class="input num" id="fxA" type="number" min="0" step="any" value="${store.get('sp_fxa', '100')}"></label>
    <div class="fx-grid"><label class="field"><span>From</span><select class="input" id="fxF">${opt(store.get('sp_fxf', 'USD'))}</select></label>
      <button class="btn icon" id="fxSw" title="Swap" aria-label="Swap currencies" style="margin-bottom:4px">${icon('updown')}</button>
      <label class="field"><span>Into</span><select class="input" id="fxT">${opt(store.get('sp_fxt', 'INR'))}</select></label></div>
    <div class="fx-out num" id="fxOut">…</div><div class="t3 small" id="fxRate"></div></div></section>
    <p class="note">Rates from Yahoo Finance, delayed a few minutes. Banks and card companies add their own fee on top.</p>`;
  let t = 0;
  const run = async () => {
    const a = +$('#fxA').value || 0, f = $('#fxF').value, to = $('#fxT').value;
    store.set('sp_fxa', $('#fxA').value); store.set('sp_fxf', f); store.set('sp_fxt', to);
    if (f === to) { $('#fxOut').textContent = a.toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' ' + to; $('#fxRate').textContent = ''; return; }
    try { const q = await api('/api/quote?s=' + encodeURIComponent(f + to + '=X')); const r = q.price;
      $('#fxOut').textContent = (a * r).toLocaleString(to === 'INR' ? 'en-IN' : undefined, { maximumFractionDigits: r * a > 100 ? 2 : 4 }) + ' ' + to;
      $('#fxRate').textContent = `1 ${f} = ${r.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${to}${q.change_pct != null ? ` (${q.change_pct >= 0 ? '+' : ''}${(+q.change_pct).toFixed(2)}% today)` : ''}`; }
    catch { $('#fxOut').textContent = 'Rate not available right now'; $('#fxRate').textContent = ''; }
  };
  $('#fxA').oninput = () => { clearTimeout(t); t = setTimeout(run, 300); };
  $('#fxF').onchange = run; $('#fxT').onchange = run;
  $('#fxSw').onclick = () => { const f = $('#fxF').value; $('#fxF').value = $('#fxT').value; $('#fxT').value = f; run(); };
  run();
}
