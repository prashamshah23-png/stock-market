/* StockPulse extra pages: Portfolio, Tools (screener, calculators, learn), More, and add-ons to Markets, Settings, Account and the stock drawer. */
'use strict';
Object.assign(KIND_ICON, { security: 'shield', portfolio: 'briefcase', paper: 'gauge', weekly: 'calendar', deal: 'briefcase', econ: 'calendar' });
FILTERS.push(['security', 'Security'], ['weekly', 'Weekly reports'], ['deal', 'Big investors'], ['econ', 'Economic news'], ['portfolio', 'Portfolio'], ['paper', 'Practice trades']);
const FX_NAMES = { 'INR=X': 'USD/INR', 'EURUSD=X': 'EUR/USD', 'GBPUSD=X': 'GBP/USD', 'JPY=X': 'USD/JPY', 'EURINR=X': 'EUR/INR', 'GBPINR=X': 'GBP/INR', 'AUDUSD=X': 'AUD/USD', 'CNY=X': 'USD/CNY', 'AEDINR=X': 'AED/INR', 'SGDINR=X': 'SGD/INR', 'CAD=X': 'USD/CAD', 'CHF=X': 'USD/CHF' };
Object.assign(COMMOD_NAMES, FX_NAMES);
POPULAR.FX = ['INR=X', 'EURUSD=X', 'GBPUSD=X', 'JPY=X', 'EURINR=X', 'AEDINR=X'];
const label = s => COMMOD_NAMES[s] || String(s).replace(/\.NS$|-USD$/, '');
const num = (v, d = 2) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: d });
const curOfSym = s => /\.(NS|BO)$/.test(s) ? 'INR' : 'USD';

function symPicker(inp, onPick) {
  let t = 0, box = document.createElement('div');
  box.className = 'suggest hidden'; inp.parentElement.style.position = 'relative'; inp.parentElement.append(box);
  inp.setAttribute('autocomplete', 'off');
  inp.addEventListener('input', () => {
    clearTimeout(t); const v = inp.value.trim();
    if (v.length < 1) { box.classList.add('hidden'); return; }
    t = setTimeout(async () => {
      try {
        const r = await api('/api/search?q=' + encodeURIComponent(v));
        box.innerHTML = r.slice(0, 7).map(x => `<button type="button" data-s="${esc(x.symbol)}"><b class="mono">${esc(x.symbol)}</b><span>${esc(x.name)}</span><i>${esc(x.exch)}</i></button>`).join('') || '<div class="help" style="padding:10px">No matches</div>';
        box.classList.remove('hidden');
        $$('[data-s]', box).forEach(b => b.onmousedown = e => { e.preventDefault(); inp.value = b.dataset.s; box.classList.add('hidden'); onPick && onPick(b.dataset.s); });
      } catch {}
    }, 220);
  });
  inp.addEventListener('blur', () => setTimeout(() => box.classList.add('hidden'), 150));
}

/* ================================================================ PORTFOLIO */
let PF = null;
function portfolioShell() {
  return `<div id="pfView"><div class="top"><div><h1>Portfolio</h1><div class="sub">Shares you actually own: what they're worth now and your profit or loss.</div></div><div class="spacer"></div>
    <a class="btn" href="/api/export/portfolio.csv">${icon('download')}Excel</a><a class="btn" href="/paper">${icon('gauge')}Practice trading</a></div>
    <div id="pfTotals"></div>
    <section class="panel"><div class="panel-h"><h2>Add a holding</h2></div><form class="panel-b pfform" id="pfForm" autocomplete="off">
      <label class="field"><span>Stock, coin or fund</span><input class="input" name="symbol" placeholder="e.g. AAPL, TCS.NS, Bitcoin" required></label>
      <label class="field"><span>How many you own</span><input class="input num" name="qty" type="number" step="any" min="0" placeholder="e.g. 10" required></label>
      <label class="field"><span>Price you paid (each)</span><input class="input num" name="cost" type="number" step="any" min="0" placeholder="e.g. 150" required></label>
      <label class="field"><span>Date bought <span class="t3">(optional)</span></span><input class="input" name="bought" type="date" aria-describedby="pfBoughtHelp"></label>
      <button class="btn primary">${icon('plus')}Add</button><small class="help pf-help" id="pfBoughtHelp">The date is used for the tax report. Bought the same stock on different dates? Add each purchase separately.</small></form></section>
    <section class="panel" style="margin-top:24px"><div class="panel-h"><h2>Holdings</h2><div class="spacer"></div><span class="t3 small" id="pfUpd"></span></div><div id="pfList"><div class="empty">Loading…</div></div></section>
    <section class="panel" style="margin-top:24px"><div class="panel-b">
      <div class="set"><div><div class="t">Warn me if my whole portfolio drops this much in one day (%)</div><div class="h">An urgent alert. Set 0 to turn it off.</div></div>
      <input class="input num" type="number" step="0.5" min="0" id="pfDrop" style="width:110px" aria-label="Portfolio drop alert"></div></div></section>
    <p class="note">Prices update about every minute. Indian holdings are shown in ₹, everything else in $. Your holdings are private to your account.</p></div>`;
}
async function loadPortfolio() {
  try { PF = await api('/api/portfolio'); } catch (e) { $('#pfList').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (route !== 'portfolio') return;
  paintPortfolio();
}
function paintPortfolio() {
  if (!PF || !$('#pfList')) return;
  $('#pfUpd').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dropEl = $('#pfDrop'); if (dropEl && document.activeElement !== dropEl) dropEl.value = PF.drop_pct;
  $('#pfTotals').innerHTML = PF.totals.length ? `<div class="stats pfstats">${PF.totals.map(t => `
      <div class="stat"><div class="label">Worth now (${t.currency})</div><div class="v num">${money(t.value, 2, t.currency)}</div><div class="s t3">Paid ${money(t.cost, 2, t.currency)}</div></div>
      <div class="stat"><div class="label">Total gain / loss</div><div class="v num ${dir(t.pl)}">${t.pl >= 0 ? '+' : '−'}${money(Math.abs(t.pl), 2, t.currency)}</div><div class="s ${dir(t.pl)}">${pct(t.pl_pct)}</div></div>
      <div class="stat"><div class="label">Today</div><div class="v num ${dir(t.day)}">${t.day >= 0 ? '+' : '−'}${money(Math.abs(t.day), 2, t.currency)}</div><div class="s ${dir(t.day)}">${pct(t.day_pct)}</div></div>`).join('')}</div>` : '';
  $('#pfList').innerHTML = PF.holdings.length ? `<div class="scroll-x"><table><thead><tr><th class="label">Holding</th><th class="label r">Owned</th><th class="label r">Paid</th><th class="label r">Price now</th><th class="label r">Today</th><th class="label r">Worth</th><th class="label r">Gain / loss</th><th class="label r">Share of total</th><th></th></tr></thead><tbody>
    ${PF.holdings.map(h => `<tr><td><button class="linkbtn" data-open="${esc(h.symbol)}"><b class="mono">${esc(label(h.symbol))}</b></button><div class="t3" style="font-size:12px">${esc(h.name)}</div></td>
      <td class="r num">${num(h.qty, 6)}</td><td class="r num">${money(h.cost, 2, h.currency)}</td><td class="r num">${money(h.price, 2, h.currency)}</td>
      <td class="r num ${dir(h.change_pct)}">${pct(h.change_pct)}</td><td class="r num">${money(h.value, 2, h.currency)}</td>
      <td class="r num ${dir(h.pl)}">${h.pl == null ? '—' : (h.pl >= 0 ? '+' : '−') + money(Math.abs(h.pl), 2, h.currency)}<div class="small">${pct(h.pl_pct)}</div></td>
      <td class="r num">${num(h.weight, 1)}%<div class="wbar"><i style="width:${Math.min(100, h.weight)}%"></i></div></td>
      <td class="r" style="white-space:nowrap"><button class="btn quiet sm" data-edit="${h.id}">Edit</button><button class="btn quiet sm icon" data-del="${h.id}" aria-label="Remove">${icon('x')}</button></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty"><h3>No holdings yet</h3><p>Add the shares, coins or funds you own above, and StockPulse shows what they're worth and how much you've made or lost.</p><p>Don't own any yet? <a href="/paper">Practise with pretend money</a> or <a href="#/tools/learn">learn the basics</a>.</p></div>`;
  $$('#pfList [data-open]').forEach(b => b.onclick = () => openDrawer(b.dataset.open));
  $$('#pfList [data-del]').forEach(b => b.onclick = async () => { if (!confirm('Remove this holding?')) return; PF = await api('/api/portfolio/delete', { body: { id: b.dataset.del } }); paintPortfolio(); });
  $$('#pfList [data-edit]').forEach(b => b.onclick = () => {
    const h = PF.holdings.find(x => x.id === b.dataset.edit);
    modal(`<h2>Edit ${esc(label(h.symbol))}</h2><form id="pfEdit"><label class="field"><span>How many you own</span><input class="input num" name="qty" type="number" step="any" value="${h.qty}"></label>
      <label class="field"><span>Average price paid</span><input class="input num" name="cost" type="number" step="any" value="${h.cost}"></label>
      <label class="field"><span>Date bought</span><input class="input" name="bought" type="date" max="${new Date().toLocaleDateString('en-CA')}" value="${istDay(h.bought || h.added)}"><small class="help">For the tax report: Indian shares held over 12 months (foreign shares, 24) count as long-term.</small></label>
      <div class="acts"><button type="button" class="btn quiet pf-sold" id="pfSold">Record a sale</button><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button></div></form>`, w => {
      $('#pfSold', w).onclick = () => { closeModal(); saleForm(h); };
      $('#pfEdit', w).onsubmit = async e => { e.preventDefault(); try { PF = await api('/api/portfolio/edit', { body: { id: h.id, qty: e.target.qty.value, cost: e.target.cost.value, bought: e.target.bought.value } }); closeModal(); paintPortfolio(); } catch (err) { toast({ title: err.message, level: 'high' }); } };
    });
  });
}
function bindPortfolio() {
  const f = $('#pfForm');
  symPicker(f.symbol);
  f.onsubmit = async e => {
    e.preventDefault(); const btn = $('button.primary', f); btn.disabled = true;
    try { PF = await api('/api/portfolio', { body: { symbol: f.symbol.value.trim().toUpperCase(), qty: f.qty.value, cost: f.cost.value, bought: f.bought ? f.bought.value : '' } }); f.reset(); paintPortfolio(); toast({ title: 'Holding added', level: 'info' }); }
    catch (err) { toast({ title: 'Could not add', body: err.message, level: 'high' }); }
    btn.disabled = false;
  };
  $('#pfDrop').onchange = async e => { try { S = await api('/api/settings', { body: { portfolio_drop_pct: e.target.value } }); toast({ title: 'Saved', level: 'info' }); } catch {} };
  loadPortfolio();
}
setInterval(() => { if (route === 'portfolio' && document.visibilityState === 'visible') loadPortfolio(); }, 60000);

/* ================================================================ TOOLS: screener, calculators, learn */
let toolTab = store.get('sp_tool', 'screener'), SCR = null, scrSort = ['market_cap', -1], scrPreset = 'all';
const SCR_PRESETS = [
  ['all', 'Everything', () => true],
  ['cheap', 'Low P/E (under 15)', r => r.pe != null && r.pe > 0 && r.pe < 15],
  ['oversold', 'Oversold (RSI under 35)', r => r.rsi != null && r.rsi < 35],
  ['nearhigh', 'Near 1-year high', r => r.from_high != null && r.from_high > -3],
  ['farhigh', 'Down 20%+ from high', r => r.from_high != null && r.from_high < -20],
  ['fallers', 'Down 2%+ today', r => (r.change_pct || 0) <= -2],
  ['risers', 'Up 2%+ today', r => (r.change_pct || 0) >= 2],
  ['uptrend', 'Long-term uptrend', r => r.trend === 'up'],
  ['dividend', 'Pays 2%+ dividend', r => (r.div_yield || 0) >= 2],
];
function toolsShell() {
  return `<div id="toolsView"><div class="top"><div><h1>Tools</h1><div class="sub">Find stocks, plan your investing, and learn the basics.</div></div></div>
    <div class="tabs" id="tTabs" role="tablist"><button data-t="screener">${icon('search')}Stock finder</button><button data-t="calc">${icon('gauge')}Calculators</button><button data-t="learn">${icon('book')}Learn</button><button data-t="weekly">${icon('calendar')}Weekly report</button></div>
    <div id="tBody"></div></div>`;
}
function bindTools() {
  $$('#tTabs button').forEach(b => b.onclick = () => { toolTab = b.dataset.t; store.set('sp_tool', toolTab); paintTools(); });
  paintTools();
}
function paintTools() {
  $$('#tTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === toolTab));
  const body = $('#tBody'); if (!body) return;
  if (toolTab === 'screener') { body.innerHTML = screenerShell(); bindMkt(); loadScreener(); }
  else if (toolTab === 'calc') { body.innerHTML = calcShell(); bindCalc(); }
  else if (toolTab === 'learn') { renderLearn(body); }
  else { body.innerHTML = '<div class="empty">Putting your report together…</div>'; api('/api/weekly').then(r => { body.innerHTML = `<section class="panel"><div class="panel-h"><h2>${esc(r.title)}</h2></div><div class="panel-b"><div class="weekly">${esc(r.body)}</div><p class="note">This report is also sent to you every Sunday morning (turn it off in <a href="#/settings">Settings</a>). It covers your watchlist, your portfolio, and what's coming up next week.</p></div></section>`; }).catch(e => body.innerHTML = `<div class="empty">${esc(e.message)}</div>`); }
}
function screenerShell() {
  return `<div class="top" style="margin-bottom:12px">${mktToggle()}</div>
    <div class="chips-row" id="scrP">${SCR_PRESETS.map(([k, l]) => `<button class="tog ${k === scrPreset ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
    <div class="scrf"><label class="field"><span>Today at least (%)</span><input class="input num" id="fChg" type="number" step="0.5" placeholder="any"></label>
      <label class="field"><span>P/E at most</span><input class="input num" id="fPe" type="number" step="1" placeholder="any"></label>
      <label class="field"><span>RSI between</span><div style="display:flex;gap:6px"><input class="input num" id="fR1" type="number" placeholder="0"><input class="input num" id="fR2" type="number" placeholder="100"></div></label>
      <label class="field"><span>Name contains</span><input class="input" id="fName" placeholder="e.g. bank"></label></div>
    <section class="panel"><div id="scrList"><div class="empty">Loading ${esc(S.market_name)} stocks… (first time takes a few seconds)</div></div></section>
    <p class="note">P/E = price ÷ yearly profit per share (lower can mean cheaper, but check why). RSI under 30 means it fell fast recently; over 70 means it rose fast. "From high" is how far below its highest price of the past year it is. This is a filter, not advice.</p>`;
}
async function loadScreener() {
  const mk = S.market_code;
  try { SCR = { mk, rows: await api('/api/screener?market=' + mk) }; }
  catch (e) { if (!$('#scrList')) return; $('#scrList').innerHTML = `<div class="empty"><h3>The stock finder is busy</h3><p>Our price provider is getting a lot of requests right now. Try again in a minute.</p><button class="btn" id="scrRetry">${icon('refresh')}Try again</button></div>`; $('#scrRetry').onclick = loadScreener; return; }
  if (!$('#scrList')) return;   // user moved to another tab while it loaded
  paintScreener();
  $$('#scrP [data-p]').forEach(b => b.onclick = () => { scrPreset = b.dataset.p; $$('#scrP [data-p]').forEach(x => x.classList.toggle('on', x === b)); paintScreener(); });
  ['fChg', 'fPe', 'fR1', 'fR2', 'fName'].forEach(id => $('#' + id).oninput = paintScreener);
}
function paintScreener() {
  if (!SCR || !$('#scrList')) return;
  const v = id => $('#' + id).value, n = id => v(id) === '' ? null : +v(id);
  const pf = SCR_PRESETS.find(p => p[0] === scrPreset)[2];
  let rows = SCR.rows.filter(pf).filter(r => (n('fChg') == null || (r.change_pct || 0) >= n('fChg')) && (n('fPe') == null || (r.pe != null && r.pe <= n('fPe')))
    && (n('fR1') == null || (r.rsi != null && r.rsi >= n('fR1'))) && (n('fR2') == null || (r.rsi != null && r.rsi <= n('fR2')))
    && (!v('fName') || (r.name + ' ' + r.symbol).toLowerCase().includes(v('fName').toLowerCase())));
  const [k, d] = scrSort;
  rows.sort((a, b) => ((a[k] ?? -1e18) > (b[k] ?? -1e18) ? 1 : -1) * d);
  const inWl = new Set(S.watchlist.map(w => w.symbol));
  const th = (key, l, r = true) => `<th class="label ${r ? 'r' : ''} sortable" data-k="${key}">${l}${k === key ? (d > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  $('#scrList').innerHTML = `<div class="panel-h"><h2>${rows.length} of ${SCR.rows.length} match</h2>${SCR.rows.some(r => r.pe != null) ? '' : '<span class="t3 small">P/E and company size are briefly unavailable; prices and everything else are live.</span>'}</div><div class="scroll-x"><table><thead><tr>${th('symbol', 'Stock', false)}${th('price', 'Price')}${th('change_pct', 'Today')}${th('chg_1m', '1 month')}${th('pe', 'P/E')}${th('market_cap', 'Size')}${th('rsi', 'RSI')}${th('from_high', 'From high')}${th('div_yield', 'Dividend')}<th class="label">Analysts</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><button class="linkbtn" data-open="${esc(r.symbol)}"><b class="mono">${esc(label(r.symbol))}</b></button><div class="t3" style="font-size:12px">${esc(r.name)}</div></td>
      <td class="r num">${money(r.price, 2, r.currency)}</td><td class="r num ${dir(r.change_pct)}">${pct(r.change_pct)}</td><td class="r num ${dir(r.chg_1m)}">${pct(r.chg_1m)}</td>
      <td class="r num">${r.pe ? r.pe.toFixed(1) : '—'}</td><td class="r num">${r.market_cap ? big(r.market_cap) : '—'}</td><td class="r num">${r.rsi != null ? r.rsi.toFixed(0) : '—'}</td>
      <td class="r num ${dir(r.from_high)}">${pct(r.from_high)}</td><td class="r num">${r.div_yield ? r.div_yield.toFixed(1) + '%' : '—'}</td><td class="small">${esc((r.rating || '—').replace(/^[\d.]+ - /, ''))}</td>
      <td class="r">${inWl.has(r.symbol) ? '<span class="t3 small">Watching</span>' : `<button class="btn sm" data-add="${esc(r.symbol)}">${icon('plus')}Watch</button>`}</td></tr>`).join('') || '<tr><td colspan="11"><div class="empty">Nothing matches. Loosen a filter.</div></td></tr>'}</tbody></table></div>`;
  $$('#scrList [data-k]').forEach(t => t.onclick = () => { scrSort = [t.dataset.k, scrSort[0] === t.dataset.k ? -scrSort[1] : -1]; paintScreener(); });
  $$('#scrList [data-open]').forEach(b => b.onclick = () => openDrawer(b.dataset.open));
  $$('#scrList [data-add]').forEach(b => b.onclick = async () => { b.disabled = true; try { S = await api('/api/watchlist', { body: { symbol: b.dataset.add } }); b.outerHTML = '<span class="t3 small">Watching</span>'; } catch (e) { b.disabled = false; toast({ title: e.message, level: 'high' }); } });
}

/* ---- calculators */
let calcTab = 'sip';
function calcShell() {
  const cur = S.market_code === 'IN' ? '₹' : '$';
  const F = (id, l, val, step = 'any') => `<label class="field"><span>${l}</span><input class="input num" id="${id}" type="number" step="${step}" value="${val}"></label>`;
  return `<div class="seg" id="cTabs" style="margin-bottom:16px"><button data-c="sip">Monthly SIP</button><button data-c="goal">Goal planner</button><button data-c="lump">One-time investment</button></div>
    <div class="grid2"><section class="panel"><div class="panel-b" id="cForm">
      <div data-show="sip">${F('sAmt', `Invest every month (${cur})`, cur === '₹' ? 5000 : 200)}${F('sYrs', 'For how many years', 10, 1)}${F('sRate', 'Expected yearly return (%)', 12, 0.5)}${F('sStep', 'Increase the amount each year by (%)', 0, 1)}</div>
      <div data-show="goal">${F('gAmt', `Money you want (${cur})`, cur === '₹' ? 1000000 : 50000)}${F('gYrs', 'In how many years', 10, 1)}${F('gRate', 'Expected yearly return (%)', 12, 0.5)}${F('gHave', `Already saved (${cur})`, 0)}</div>
      <div data-show="lump">${F('lAmt', `Invest once (${cur})`, cur === '₹' ? 100000 : 5000)}${F('lYrs', 'For how many years', 10, 1)}${F('lRate', 'Expected yearly return (%)', 12, 0.5)}${F('lInf', 'Inflation per year (%)', cur === '₹' ? 5 : 3, 0.5)}</div>
    </div></section><section class="panel"><div class="panel-b" id="cOut"></div></section></div>
    <p class="note">Returns are never guaranteed. Indian equity funds have averaged roughly 10-14% a year over long periods and the US S&amp;P 500 roughly 10%, with big ups and downs along the way. Use these numbers to plan, not as a promise.</p>`;
}
function bindCalc() {
  const cur = S.market_code === 'IN' ? 'INR' : 'USD';
  const m = v => money(v, 0, cur);
  const g = id => +$('#' + id).value || 0;
  const bar = (a, b) => `<div class="cbar"><i style="width:${(a / (a + b) * 100).toFixed(1)}%"></i></div><div class="clegend"><span><i class="k1"></i>You put in ${m(a)}</span><span><i class="k2"></i>Growth ${m(b)}</span></div>`;
  const calc = () => {
    $$('#cTabs button').forEach(b => b.classList.toggle('on', b.dataset.c === calcTab));
    $$('#cForm [data-show]').forEach(d => d.classList.toggle('hidden', d.dataset.show !== calcTab));
    let html = '';
    if (calcTab === 'sip') {
      const r = g('sRate') / 1200; let bal = 0, put = 0, amt = g('sAmt');
      for (let y = 0; y < g('sYrs'); y++) { for (let k = 0; k < 12; k++) { bal = (bal + amt) * (1 + r); put += amt; } amt *= 1 + g('sStep') / 100; }
      html = `<div class="label">After ${g('sYrs')} years you could have</div><div class="bigres num">${m(bal)}</div>${bar(put, Math.max(0, bal - put))}`;
    } else if (calcTab === 'goal') {
      const r = g('gRate') / 1200, n = g('gYrs') * 12, fvHave = g('gHave') * Math.pow(1 + r, n), need = Math.max(0, g('gAmt') - fvHave);
      const pm = r ? need * r / ((Math.pow(1 + r, n) - 1) * (1 + r)) : need / n;
      html = `<div class="label">Invest this much every month</div><div class="bigres num">${m(pm)}</div><p class="t2">to reach ${m(g('gAmt'))} in ${g('gYrs')} years${g('gHave') ? `, counting the ${m(g('gHave'))} you already have` : ''}.</p>${bar(pm * n + g('gHave'), Math.max(0, g('gAmt') - pm * n - g('gHave')))}
        <button class="btn sm calc-goal" id="cSaveGoal">${icon('target')}Save as a goal and track it</button>`;
    } else {
      const fv = g('lAmt') * Math.pow(1 + g('lRate') / 100, g('lYrs')), real = fv / Math.pow(1 + g('lInf') / 100, g('lYrs'));
      html = `<div class="label">After ${g('lYrs')} years it could grow to</div><div class="bigres num">${m(fv)}</div><p class="t2">That's worth about <b>${m(real)}</b> in today's money after inflation. Your money ${(fv / g('lAmt') || 0).toFixed(1)}× over.</p>${bar(g('lAmt'), Math.max(0, fv - g('lAmt')))}`;
    }
    $('#cOut').innerHTML = html;
    const sg = $('#cSaveGoal'); if (sg) sg.onclick = () => saveCalcGoal(g('gAmt'), g('gYrs'), g('gRate'), g('gHave'), cur);
  };
  $$('#cTabs button').forEach(b => b.onclick = () => { calcTab = b.dataset.c; calc(); });
  $$('#cForm input').forEach(i => i.oninput = calc);
  calc();
}

/* ---- learn (lessons live in learn.js) */
function renderLearn(body, openId) {
  const done = new Set((store.get('sp_learn', '') || '').split(',').filter(Boolean));
  if (!openId) {
    body.innerHTML = `<p class="t2" style="margin-top:0">Short lessons, about 3 minutes each, with a quick quiz at the end. ${done.size} of ${LESSONS.length} done.</p>
      <div class="lessons">${LESSONS.map((l, i) => `<button class="lesson ${done.has(l.id) ? 'done' : ''}" data-l="${l.id}"><span class="ln">${done.has(l.id) ? icon('check') : i + 1}</span><span><b>${esc(l.title)}</b><span class="t3 small">${esc(l.sub)}</span></span></button>`).join('')}</div>`;
    $$('[data-l]', body).forEach(b => b.onclick = () => renderLearn(body, b.dataset.l));
    return;
  }
  const l = LESSONS.find(x => x.id === openId), idx = LESSONS.indexOf(l);
  body.innerHTML = `<button class="btn quiet sm" id="lBack">← All lessons</button><article class="panel lessonbody"><div class="panel-b"><div class="label">Lesson ${idx + 1} of ${LESSONS.length}</div><h2>${esc(l.title)}</h2>${l.body}
    <p class="t2 small">Ready to try it for real, without real money? <a href="/paper">Open Practice trading</a>.</p><h3>Quick quiz</h3><div id="quiz">${l.quiz.map((q, qi) => `<div class="qq" data-q="${qi}"><p><b>${esc(q.q)}</b></p>${q.o.map((o, oi) => `<button class="btn sm qopt" data-o="${oi}">${esc(o)}</button>`).join('')}<p class="qwhy hidden"></p></div>`).join('')}</div>
    <div style="display:flex;gap:8px;margin-top:16px">${LESSONS[idx + 1] ? `<button class="btn primary" id="lNext">Next lesson</button>` : ''}</div></div></article>`;
  $('#lBack').onclick = () => renderLearn(body);
  if ($('#lNext')) $('#lNext').onclick = () => renderLearn(body, LESSONS[idx + 1].id);
  let right = 0;
  $$('.qq', body).forEach(box => $$('.qopt', box).forEach(b => b.onclick = () => {
    const q = l.quiz[+box.dataset.q], ok = +b.dataset.o === q.a;
    $$('.qopt', box).forEach(x => { x.disabled = true; if (+x.dataset.o === q.a) x.classList.add('right'); });
    if (!ok) b.classList.add('wrong'); else right++;
    const w = $('.qwhy', box); w.textContent = (ok ? 'Correct! ' : 'Not quite. ') + q.why; w.classList.remove('hidden');
    if ($$('.qopt:disabled', body).length === $$('.qopt', body).length) { done.add(l.id); store.set('sp_learn', [...done].join(',')); toast({ title: `Lesson done: ${right}/${l.quiz.length} right`, level: 'info' }); }
  }));
}

/* ================================================================ MORE (phone menu) */
function moreView() {
  const L = (h, i, t, s, ext) => `<a class="morelink" href="${h}" ${ext ? 'target="_blank" rel="noopener"' : ''}>${icon(i)}<span><b>${t}</b><span class="t3 small">${s}</span></span></a>`;
  return `<div id="moreView"><div class="top"><div><h1>More</h1></div></div><div class="morelist">
    ${L('#/opportunities', 'target', 'Ideas', 'Stocks showing interesting patterns')}
    ${L('#/friends', 'users', 'Friends', 'Inbox, gifts and leagues with your friends')}
    ${L('#/tools', 'search', 'Tools', 'Stock finder, calculators, lessons, weekly report')}
    ${L('/paper', 'gauge', 'Practice trading', 'Buy and sell with pretend money. A separate site.')}
    ${L('#/settings', 'sliders', 'Settings', 'Notifications, Telegram, language')}
    ${L('#/account', 'user', 'Account', 'Profile, password, two-step sign-in, downloads')}
    ${L('/about', 'book', 'About and contact', 'Where our data comes from, how ratings work, send us a message')}
    ${L('/privacy', 'shield', 'Privacy, terms and disclaimer', 'How your data is used and the rules for using StockPulse')}
    ${L('/status', 'activity', 'Service status', 'Is everything working?', true)}</div></div>`;
}

/* ================================================================ MARKETS: calendar, big investors, most watched */
let ECON = null, DEALS = null, dealMk = null;
const flag = { US: '🇺🇸', IN: '🇮🇳', EU: '🇪🇺', GB: '🇬🇧', CN: '🇨🇳', JP: '🇯🇵', DE: '🇩🇪' };
async function paintMarketsExtra(tab) {
  const b = $('#mBody'); if (!b) return;
  if (tab === 'econ') {
    b.innerHTML = '<div class="empty">Loading the calendar…</div>';
    try { ECON = await api('/api/econ'); } catch (e) { b.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const show = new Set(['US', 'IN']); let only = store.get('sp_econ_all', '0') === '1';
    const draw = () => {
      const rem = new Set(ECON.reminders), now = Date.now() / 1000;
      const evs = ECON.events.filter(e => e.ts > now - 86400 && (only || show.has(e.country)));
      let lastDay = '';
      b.innerHTML = `<div class="chips-row"><button class="tog ${only ? '' : 'on'}" data-a="0">US and India</button><button class="tog ${only ? 'on' : ''}" data-a="1">All big economies</button></div>
        <section class="panel">${evs.length ? evs.map(e => { const d = new Date(e.ts * 1000), day = d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
          const hd = day !== lastDay ? `<div class="dayhd">${day}</div>` : ''; lastDay = day;
          return hd + `<div class="econ ${e.ts < now ? 'past' : ''}"><span class="et num">${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span><span class="ef"><span class="cc">${esc(e.country)}</span></span>
            <div class="em"><b>${esc(e.event)}</b>${e.period ? ` <span class="t3">(${esc(e.period)})</span>` : ''}<div class="t3 small">${e.actual ? `Actual <b class="t2">${esc(e.actual)}</b> · ` : ''}Expected ${esc(e.expected || '—')} · Last ${esc(e.prior || '—')}</div></div>
            ${e.ts > now ? `<button class="btn sm ${rem.has(e.id) ? 'primary' : ''}" data-rem="${esc(e.id)}">${icon('bell')}${rem.has(e.id) ? 'Reminder set' : 'Remind me'}</button>` : ''}</div>`; }).join('') : '<div class="empty">No big events in the next 3 weeks.</div>'}</section>
        <p class="note">Interest-rate decisions (the US Fed, India's RBI), inflation (CPI), jobs and growth (GDP) numbers can move the whole market. A reminder pings you an hour before. Times are in your local time.</p>`;
      $$('[data-a]', b).forEach(x => x.onclick = () => { only = x.dataset.a === '1'; store.set('sp_econ_all', only ? '1' : '0'); draw(); });
      $$('[data-rem]', b).forEach(x => x.onclick = async () => { const on = !rem.has(x.dataset.rem); try { const r = await api('/api/econ/remind', { body: { id: x.dataset.rem, on } }); ECON.reminders = r.reminders; draw(); if (on) toast({ title: 'Reminder set', body: "We'll ping you an hour before.", level: 'info' }); } catch (e) { toast({ title: e.message, level: 'high' }); } });
    };
    draw();
  } else if (tab === 'deals') {
    b.innerHTML = '<div class="empty">Loading…</div>';
    try { DEALS = await api('/api/deals'); } catch (e) { b.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    dealMk = dealMk || (S.market_code === 'IN' ? 'IN' : 'US');
    const draw = () => {
      const rows = DEALS[dealMk] || [];
      b.innerHTML = `<div class="chips-row"><button class="tog ${dealMk === 'US' ? 'on' : ''}" data-dm="US">US: company insiders</button><button class="tog ${dealMk === 'IN' ? 'on' : ''}" data-dm="IN">India: bulk &amp; block deals</button></div>
        <section class="panel"><div class="scroll-x"><table><thead><tr><th class="label">Stock</th><th class="label">Who</th><th class="label">Did</th><th class="label r">Shares</th><th class="label r">Value</th><th class="label">Date</th></tr></thead><tbody>
        ${rows.slice(0, 120).map(d => `<tr><td><button class="linkbtn" data-open="${esc(d.symbol)}"><b class="mono">${esc(label(d.symbol))}</b></button>${d.name ? `<div class="t3" style="font-size:12px">${esc(d.name)}</div>` : ''}</td><td class="small">${esc(d.who)}<div class="t3">${esc(d.kind)}</div></td>
          <td><span class="chip ${d.side === 'buy' ? 'up' : 'down'}">${d.side === 'buy' ? 'Bought' : 'Sold'}</span></td><td class="r num">${num(d.qty, 0)}</td><td class="r num">${money(d.value, 0, d.currency)}</td><td class="small t2">${esc(d.date || '')}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Nothing yet. This list refreshes every few hours.</div></td></tr>'}</tbody></table></div></section>
        <p class="note">${dealMk === 'US' ? 'Insiders are a company\'s own bosses and directors; they must report when they trade its shares. Insider buying is often seen as confidence. Selling is common (taxes, planned sales) and means less. Shows the stocks people watch on StockPulse plus a few big names.' : 'Bulk deals: one buyer or seller trading more than 0.5% of a company\'s shares in a day. Block deals: big trades of at least ₹10 crore done in a special window. From NSE, updated daily.'} You'll get an alert when this happens in a stock you watch (turn off in <a href="#/settings">Settings</a>).</p>`;
      $$('[data-dm]', b).forEach(x => x.onclick = () => { dealMk = x.dataset.dm; draw(); });
      $$('[data-open]', b).forEach(x => x.onclick = () => openDrawer(x.dataset.open));
    };
    draw();
  } else if (tab === 'popular') {
    b.innerHTML = '<div class="empty">Loading…</div>';
    let rows; try { rows = await api('/api/popular?market=' + S.market_code); } catch (e) { b.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const inWl = new Set(S.watchlist.map(w => w.symbol));
    b.innerHTML = `<section class="panel">${rows.length ? `<div class="scroll-x"><table><thead><tr><th class="label">#</th><th class="label">Stock</th><th class="label r">Price</th><th class="label r">Today</th><th class="label r">Watched by</th><th></th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td class="t3 num">${i + 1}</td><td><button class="linkbtn" data-open="${esc(r.symbol)}"><b class="mono">${esc(label(r.symbol))}</b></button><div class="t3" style="font-size:12px">${esc(r.name)}</div></td>
        <td class="r num">${money(r.price, 2, r.currency)}</td><td class="r num ${dir(r.change_pct)}">${pct(r.change_pct)}</td><td class="r num">${r.watchers} ${r.watchers === 1 ? 'person' : 'people'}</td>
        <td class="r">${inWl.has(r.symbol) ? '<span class="t3 small">Watching</span>' : `<button class="btn sm" data-add="${esc(r.symbol)}">${icon('plus')}Watch</button>`}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">Nobody is watching anything in ${esc(S.market_name)} yet.</div>`}</section>
      <p class="note">What StockPulse members watch most in ${esc(S.market_name)}. Anonymous: no names, just counts. Popular doesn't mean good.</p>`;
    $$('[data-open]', b).forEach(x => x.onclick = () => openDrawer(x.dataset.open));
    $$('[data-add]', b).forEach(x => x.onclick = async () => { x.disabled = true; try { S = await api('/api/watchlist', { body: { symbol: x.dataset.add } }); x.outerHTML = '<span class="t3 small">Watching</span>'; } catch (e) { x.disabled = false; } });
  }
}

/* ================================================================ SETTINGS + ACCOUNT add-ons */
function extraSettings() {
  return `<div class="grid2" style="margin-top:24px">
    <section class="panel"><div class="panel-h"><h2>${icon('phone')}Telegram alerts</h2></div><div class="panel-b" id="tgBox"><div class="help">Loading…</div></div></section>
    <section class="panel"><div class="panel-h"><h2>Reports and language</h2></div><div class="panel-b" style="padding-top:4px">
      ${SW('weekly_report', 'Weekly report', 'Every Sunday morning: how your stocks did this week, plus earnings, IPOs and big economic news coming up.')}
      ${SW('deal_alerts', 'Big investor moves', 'When an insider or a big investor buys or sells a lot of a stock you watch.')}
      ${NUM('portfolio_drop_pct', 'Portfolio drop warning (%)', 'Urgent alert if your whole portfolio falls this much in a day. 0 = off.', '0.5')}
      <div class="set"><div><div class="t">Language / भाषा</div><div class="h"><b>Simple English</b> swaps finance words for everyday ones ("RSI" becomes "speed score", "oversold" becomes "fell fast"). Hindi shows the whole app in Hindi; stock names and numbers stay as they are.</div></div>
        <select class="input" id="langSel" style="width:auto;min-width:170px" aria-label="Language"><option value="en">English</option><option value="simple">Simple English (easier)</option><option value="hi">हिन्दी (Hindi)</option></select></div>
    </div></section></div>`;
}
async function bindExtraSettings() {
  const ls = $('#langSel'); if (ls) { ls.value = getLang(); ls.onchange = () => setLang(ls.value); }
  const box = $('#tgBox'); if (!box) return;
  let t; try { t = await api('/api/telegram'); } catch { return; }
  if (!t.available) { box.innerHTML = `<p class="help" style="margin-top:0">Get alerts as Telegram messages: free, instant, and they arrive even when StockPulse is closed.</p><p class="help">The site owner hasn't switched this on yet.${ME.admin ? ' <b>You are the owner:</b> create a bot with @BotFather in Telegram, then add its token on Render as <span class="mono">TELEGRAM_BOT_TOKEN</span>.' : ''}</p>`; return; }
  box.innerHTML = t.linked
    ? `<p class="help" style="margin-top:0">${icon('check')} Connected to <b>@${esc(t.bot)}</b>. Alerts follow your Notifications choice above${S.settings.notify_level === 'off' ? ' (currently <b>Off</b>, so nothing is sent)' : ''}.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="tgTest">${icon('bell')}Send a test</button><button class="btn quiet danger" id="tgOff">Disconnect</button></div>`
    : `<p class="help" style="margin-top:0">Get alerts as Telegram messages: free, instant, and they arrive even when StockPulse is closed.</p><ol class="help steps"><li>Tap <b>Connect Telegram</b>. Telegram opens.</li><li>Tap <b>Start</b> in the chat with @${esc(t.bot)}.</li><li>Done. Come back here and press refresh.</li></ol><button class="btn primary" id="tgOn">Connect Telegram</button>`;
  if ($('#tgOn')) $('#tgOn').onclick = async () => { try { const r = await api('/api/telegram/link', { body: {} }); if (S.settings.notify_level === 'off') S = await api('/api/settings', { body: { notify_level: 'important' } }); window.open(r.url, '_blank', 'noopener'); box.insertAdjacentHTML('beforeend', '<p class="help">After tapping Start in Telegram, <a href="#/settings" data-act="rerender">refresh this section</a>.</p>'); } catch (e) { toast({ title: e.message, level: 'high' }); } };
  if ($('#tgTest')) $('#tgTest').onclick = () => api('/api/telegram/test', { body: {} }).then(() => toast({ title: 'Test sent to Telegram', level: 'info' }));
  if ($('#tgOff')) $('#tgOff').onclick = async () => { await api('/api/telegram/unlink', { body: {} }); renderView(true); };
}
function extraAccount() {
  return `<section class="panel"><div class="panel-h"><h2>${icon('monitor')}Where you're signed in</h2></div><div class="panel-b" id="devBox"><div class="help">Loading…</div></div></section>
    <section class="panel"><div class="panel-h"><h2>${icon('shield')}Two-step sign-in</h2></div><div class="panel-b" id="tfaBox"><div class="help">Loading…</div></div></section>
    <section class="panel"><div class="panel-h"><h2>${icon('download')}Download your data</h2></div><div class="panel-b">
      <p class="help" style="margin-top:0">Spreadsheet files (CSV) that open in Excel, Google Sheets or Numbers.</p>
      <div class="dlgrid">${[['watchlist', 'Watchlist'], ['portfolio', 'Portfolio'], ['alerts', 'Alert history'], ['journal', 'Journal'], ['paper', 'Practice trades']].map(([k, l]) => `<a class="btn" href="/api/export/${k}.csv">${icon('download')}${l}</a>`).join('')}</div></div></section>`;
}
async function paintDevices() {
  const box = $('#devBox'); if (!box) return;
  let list; try { list = await api('/api/sessions'); } catch { return; }
  box.innerHTML = `<p class="help" style="margin-top:0">Every device signed in to your account. Don't recognise one? Sign it out, then change your password.</p>
    ${list.map(s => `<div class="devrow"><span>${icon(/iPhone|Android|iPad/.test(s.device) ? 'phone' : 'monitor')}<b>${esc(s.device)}</b>${s.current ? ' <span class="chip">This device</span>' : ''}<span class="t3 small">signed in ${ago(s.since)}</span></span>
      ${s.current ? '' : `<button class="btn sm" data-revoke="${esc(s.id)}">Sign out</button>`}</div>`).join('')}`;
  $$('[data-revoke]', box).forEach(b => b.onclick = async () => { try { await api('/api/sessions/revoke', { body: { id: b.dataset.revoke } }); toast({ title: 'Device signed out', level: 'info' }); paintDevices(); } catch (e) { toast({ title: e.message, level: 'high' }); } });
}
async function bindExtraAccount() {
  paintDevices();
  const box = $('#tfaBox'); if (!box) return;
  if (ME.guest) { box.innerHTML = '<p class="help" style="margin:0">Save your guest account first, then you can turn this on.</p>'; return; }
  let t; try { t = await api('/api/2fa'); } catch { return; }
  if (t.on) {
    box.innerHTML = `<p class="help" style="margin-top:0">${icon('check')} <b>On.</b> Signing in needs your password and a 6-digit code from your authenticator app. ${t.backup_left} backup codes left.</p>
      <form id="tfaOff"><label class="field"><span>To turn off, enter your password</span><input class="input" name="password" type="password" autocomplete="current-password"></label><button class="btn danger">Turn off two-step sign-in</button></form>`;
    $('#tfaOff').onsubmit = async e => { e.preventDefault(); try { await api('/api/2fa/disable', { body: { password: e.target.password.value } }); toast({ title: 'Two-step sign-in is off', level: 'info' }); bindExtraAccount(); } catch (err) { toast({ title: err.message, level: 'high' }); } };
    return;
  }
  box.innerHTML = `<p class="help" style="margin-top:0">Extra safety: even if someone learns your password, they can't sign in without the code on your phone. Use a free app like Google Authenticator or Microsoft Authenticator.</p><button class="btn primary" id="tfaStart">Turn on</button>`;
  $('#tfaStart').onclick = async () => {
    let s; try { s = await api('/api/2fa/setup', { body: {} }); } catch (e) { return toast({ title: e.message, level: 'high' }); }
    box.innerHTML = `<ol class="help steps"><li>Open your authenticator app and tap <b>+</b> → <b>Enter a setup key</b>.${/Android|iPhone|iPad/i.test(navigator.userAgent) ? ` Or <a href="${esc(s.uri)}">tap here to add it</a>.` : ''}</li>
      <li>Account name: <b>StockPulse</b>. Key:<div class="keybox mono">${esc(s.secret)}</div><button class="btn sm" id="tfaCopy">${icon('copy')}Copy key</button></li>
      <li>Type the 6-digit code the app shows:</li></ol>
      <form id="tfaOn" style="display:flex;gap:8px"><input class="input num" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456" style="max-width:160px"><button class="btn primary">Confirm</button></form>`;
    $('#tfaCopy').onclick = e => copyText(s.secret.replace(/ /g, ''), e.currentTarget);
    $('#tfaOn').onsubmit = async e => {
      e.preventDefault();
      try {
        const r = await api('/api/2fa/enable', { body: { code: e.target.code.value } });
        modal(`<h2>Two-step sign-in is on</h2><p class="t2">Save these backup codes somewhere safe (a note, a photo, paper). Each one works once if you lose your phone.</p><div class="codes mono">${r.backup_codes.map(c => `<span>${c}</span>`).join('')}</div>
          <div class="acts"><button class="btn" id="cpCodes">${icon('copy')}Copy</button><button class="btn primary" data-act="close">I saved them</button></div>`, w => { $('#cpCodes', w).onclick = ev => copyText(r.backup_codes.join('\n'), ev.currentTarget); });
        bindExtraAccount();
      } catch (err) { toast({ title: err.message, level: 'high' }); }
    };
  };
}
function show2FA(ticket) {
  const f = $('#authForm');
  f.innerHTML = `<h1>Enter your code</h1><p class="lead">Open your authenticator app and type the 6-digit code for StockPulse. Lost your phone? Use one of your backup codes.</p>
    <div class="formerr hidden" id="formErr" role="alert"></div>
    <label class="field"><span>Code</span><input class="input num" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required style="font-size:20px;letter-spacing:.2em"></label>
    <button class="btn primary" style="width:100%;height:44px" id="authBtn">Sign in</button>
    <p class="switchline"><button type="button" class="linkbtn" data-act="authback">Back</button></p>`;
  f.code.focus();
  f.onsubmit = async e => {
    e.preventDefault(); const btn = $('#authBtn'); btn.disabled = true;
    try { const r = await api('/api/auth/login2', { body: { ticket, code: f.code.value } }); ME = r.user; if (r.backup_left != null && r.backup_left < 3) setTimeout(() => toast({ title: `Only ${r.backup_left} backup codes left`, body: 'Turn two-step sign-in off and on again in Account to get new ones.', level: 'high' }), 1500); if (location.pathname === '/admin') renderAdminPage(); else startApp(); }
    catch (err) { btn.disabled = false; $('#formErr').textContent = err.message; $('#formErr').classList.remove('hidden'); f.code.select(); }
  };
}

/* ================================================================ DRAWER: company facts */
async function loadFund(sym) {
  const el = $('#fund'); if (!el) return;
  if (/=[FX]$|-USD$|^\^/.test(sym)) { el.closest('.fundwrap')?.remove(); return; }
  let f; try { f = await api('/api/fundamentals/' + encodeURIComponent(sym)); } catch { el.innerHTML = '<div class="help">Company facts are not available for this one.</div>'; return; }
  if (openSym !== sym) return;
  const c = f.currency, M = v => v == null ? '—' : csym(c) + big(v), P = v => v == null ? '—' : v.toFixed(1) + '%', N = (v, d = 1) => v == null ? '—' : v.toFixed(d);
  const votes = f.votes ? Object.values(f.votes).reduce((a, b) => a + b, 0) : 0;
  const rate = { strong_buy: 'Strong buy', buy: 'Buy', hold: 'Hold', underperform: 'Underperform', sell: 'Sell', none: '—' }[f.rating] || '—';
  const cell = (l, v, h) => `<div title="${esc(h || '')}"><div class="label">${l}</div><div class="num">${v}</div></div>`;
  el.innerHTML = `${f.sector ? `<div class="t2 small" style="margin-bottom:8px">${esc(f.sector)} · ${esc(f.industry || '')}${f.employees ? ` · ${num(f.employees, 0)} employees` : ''}</div>` : ''}
    <div class="kv">${cell('Company size', M(f.market_cap), 'Market cap: share price × number of shares')}${cell('P/E', N(f.pe), 'Price ÷ yearly profit per share. Lower can mean cheaper.')}${cell('Forward P/E', N(f.fwd_pe), 'Using next year\'s expected profit')}
      ${cell('Revenue (yearly)', M(f.revenue), 'Total sales')}${cell('Revenue growth', P(f.revenue_growth), 'Compared with a year ago')}${cell('Profit margin', P(f.profit_margin), 'How much of each sale is profit')}
      ${cell('Debt', M(f.debt))}${cell('Cash', M(f.cash))}${cell('Return on equity', P(f.roe), 'Profit made from shareholders\' money')}
      ${cell('Dividend yield', f.div_yield ? f.div_yield.toFixed(2) + '%' : '—')}${cell('Beta', N(f.beta, 2), 'Over 1 = swings more than the market')}${cell('1-year range', f.low52 ? `${money(f.low52, 2, c)} – ${money(f.high52, 2, c)}` : '—')}</div>
    ${f.analysts ? `<div class="analyst"><div><div class="label">Analysts say</div><b>${rate}</b> <span class="t3 small">(${f.analysts} analysts)</span></div>
      ${f.target_mean ? `<div><div class="label">Their average price target</div><b class="num">${money(f.target_mean, 2, c)}</b> <span class="t3 small">range ${money(f.target_low, 2, c)} – ${money(f.target_high, 2, c)}</span></div>` : ''}
      ${votes ? `<div class="votes" title="Strong buy / Buy / Hold / Sell / Strong sell">${Object.entries(f.votes).map(([k, v], i) => `<i class="v${i}" style="flex:${v || 0.001}"></i>`).join('')}</div>` : ''}</div>` : ''}
    ${f.about ? `<details class="about"><summary>About ${esc(f.name)}</summary><p class="t2 small">${esc(f.about)}${f.about.length >= 700 ? '…' : ''}</p></details>` : ''}
    <p class="note" style="margin-top:8px">Analyst ratings are opinions and are often wrong. Use them as one input, not a decision.</p>`;
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.dataset.act === 'close') closeModal();
  else if (a.dataset.act === 'rerender') { e.preventDefault(); renderView(true); }
  else if (a.dataset.act === 'authback') renderAuth('login');
});

/* ================================================================ LINKS between pages */
// deep links like #/markets/econ or #/tools/calc open the right tab
function applySubRoute() {
  const sub = (location.hash.match(/^#\/\w+\/(\w+)/) || [])[1];
  if (!sub) return;
  if (route === 'markets' && ['sectors', 'ipos', 'econ', 'deals', 'popular', 'news', 'earnings'].includes(sub)) { mktTab = sub; store.set('sp_mtab', sub); }
  if (route === 'tools' && ['screener', 'compare', 'calc', 'learn', 'weekly', 'funds', 'fx'].includes(sub)) { toolTab = sub; store.set('sp_tool', sub); }
}
const jumpLinks = () => `<nav class="jump" aria-label="Quick links"><span class="t3 small">Jump to:</span>
  <a href="#/portfolio">${icon('briefcase')}My portfolio</a><a href="#/markets/ipos">${icon('rocket')}IPOs</a><a href="#/markets/econ">${icon('calendar')}Economic calendar</a>
  <a href="#/opportunities">${icon('target')}Ideas</a><a href="#/tools/screener">${icon('search')}Stock finder</a><a href="#/tools/calc">${icon('gauge')}SIP calculator</a>
  <a href="#/tools/learn">${icon('book')}Learn the basics</a><a href="/paper" class="hl">${icon('activity')}Practice trading</a></nav>`;

const shortcutsCard = () => `<section class="panel"><div class="panel-h"><h2>Shortcuts</h2></div><nav class="shortcuts" aria-label="Shortcuts">
  <a href="/paper" class="hl">${icon('activity')}<span><b>Practice trading</b><small>Pretend money, real prices</small></span></a>
  <a href="#/portfolio">${icon('briefcase')}<span><b>My portfolio</b><small>What your shares are worth</small></span></a>
  <a href="#/markets/ipos">${icon('rocket')}<span><b>Upcoming IPOs</b><small>Set reminders</small></span></a>
  <a href="#/markets/econ">${icon('calendar')}<span><b>Economic calendar</b><small>Rate decisions, inflation…</small></span></a>
  <a href="#/tools/screener">${icon('search')}<span><b>Stock finder</b><small>Filter by P/E, RSI, moves</small></span></a>
  <a href="#/tools/calc">${icon('gauge')}<span><b>SIP calculator</b><small>Plan monthly investing</small></span></a>
  <a href="#/markets/news">${icon('news')}<span><b>News feed</b><small>All news for your stocks</small></span></a>
  <a href="#/tools/funds">${icon('briefcase')}<span><b>Mutual funds</b><small>Track your SIPs (India)</small></span></a>
  <a href="#/tools/learn">${icon('book')}<span><b>Learn the basics</b><small>10 short lessons</small></span></a></nav></section>`;

/* ================================================================ POP-UPS: install the app, try practice trading */
const promoAge = k => Date.now() - (+store.get(k, '0') || 0);
const DAY = 864e5;
let promoBusy = false;
function promoReady() {
  return ME && S && !promoBusy && !$('#tour') && !$('#modal') && !$('#drawer') && store.get('sp_tour_done', '') === '1' && document.visibilityState === 'visible';
}
function showInstallPromo() {
  promoBusy = true; store.set('sp_install_seen', Date.now());
  const ios = isIOS(), android = /android/i.test(navigator.userAgent);
  const how = installEvt ? '' : ios
    ? `<ol class="promo-steps"><li>Tap the <b>Share</b> button at the bottom of Safari <span class="t3">(square with an arrow)</span></li><li>Scroll down and tap <b>Add to Home Screen</b></li><li>Tap <b>Add</b>. StockPulse is now on your home screen.</li></ol>`
    : android ? `<ol class="promo-steps"><li>Tap the <b>⋮</b> menu at the top right of Chrome</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b></li><li>Tap <b>Install</b></li></ol>`
    : `<ol class="promo-steps"><li>In Chrome or Edge, click the <b>install icon</b> at the right end of the address bar <span class="t3">(a screen with a down arrow)</span></li><li>Or open the browser menu and choose <b>Install StockPulse</b></li></ol>`;
  modal(`<div class="promo"><div class="promo-art"><img src="/icon-192.png" alt=""><div><b>StockPulse</b><span>Free · no app store needed</span></div></div>
    <h2>Install the StockPulse app</h2>
    <p class="t2">Get it on your ${ios || android ? 'home screen' : 'computer'} in seconds. It opens like a normal app, loads faster, and can send alerts to your ${ios || android ? 'phone' : 'device'} even when it's closed.</p>
    ${how}
    <div class="acts">${installEvt ? `<button class="btn primary big" id="prInstall">${icon('download')}Install now</button>` : `<button class="btn primary big" data-act="close">Got it</button>`}<button class="btn quiet" id="prLater">Maybe later</button></div></div>`, w => {
    const done = () => { closeModal(); promoBusy = false; };
    $('#prLater', w).onclick = done;
    if ($('#prInstall', w)) $('#prInstall', w).onclick = async () => { installEvt.prompt(); const c = await installEvt.userChoice; installEvt = null; done(); if (c.outcome === 'accepted') toast({ title: 'StockPulse installed', body: 'Open it from your home screen or app list.', level: 'info' }); };
    w.addEventListener('click', e => { if (e.target === w || e.target.dataset.act === 'close') promoBusy = false; });
  });
}
function showPaperPromo() {
  promoBusy = true; store.set('sp_paper_seen', Date.now());
  modal(`<div class="promo"><div class="promo-hero">${icon('activity')}<span>$10,000 + ₹1,00,000<small>practice money</small></span></div>
    <h2>Want to try paper trading?</h2>
    <p class="t2">Buy and sell real stocks, crypto and gold with <b>pretend money</b> at real live prices. Learn how trading works without risking a rupee. It uses your StockPulse account, so you can start right away.</p>
    <div class="acts"><a class="btn primary big" href="/paper" id="prGo">${icon('activity')}Yes, take me there</a><button class="btn quiet" id="prNo">Not now</button></div></div>`, w => {
    $('#prNo', w).onclick = () => { closeModal(); promoBusy = false; };
    w.addEventListener('click', e => { if (e.target === w) promoBusy = false; });
  });
}
let promoTick = 0, installShownThisVisit = false;
setInterval(() => {
  promoTick++;
  if (!promoReady()) return;
  // every time the site is opened in a browser (not from the installed app), ask once to install it
  if (!isStandalone() && !installShownThisVisit) { installShownThisVisit = true; return showInstallPromo(); }
  if (promoAge('sp_paper_seen') > 7 * DAY && promoAge('sp_install_seen') > 40000) return showPaperPromo();
}, 5000);
