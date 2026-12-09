/* StockPulse Portfolio tabs: holdings, savings goals, a dividend calendar and an India tax report,
   plus quick "Ask about my portfolio" questions for the guide. */
'use strict';
IC.receipt = '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>';
IC.chat = '<path d="M21 12a8 8 0 0 1-11.7 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/>';

const PF_TABS = [['hold', 'briefcase', 'Holdings'], ['goals', 'target', 'Goals'], ['divs', 'calendar', 'Dividends'], ['tax', 'receipt', 'Tax (India)']];
const PF_SUB = { holdings: 'hold', goals: 'goals', dividends: 'divs', tax: 'tax' };
const PF_HASH = { hold: '', goals: '/goals', divs: '/dividends', tax: '/tax' };
const PF_QS = [['How am I doing?', 'How is my portfolio doing?'], ['Weakest holding?', 'Which of my holdings is doing worst?'],
  ['Too concentrated?', 'Is my portfolio too concentrated?'], ['Tax if I sold today?', 'How much tax would I pay if I sold my holdings today?'],
  ['Next dividends?', 'When are my next dividends?'], ['On track for my goals?', 'Am I on track for my goals?']];
let pfTab = store.get('sp_pftab', 'hold');
if (!PF_TABS.some(t => t[0] === pfTab)) pfTab = 'hold';

/* dates: the server stores a day as noon in India, so show the Indian date */
const istDay = ts => ts ? new Date(ts * 1000 + 19800e3).toISOString().slice(0, 10) : '';
const dShort = ts => new Date(ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
const monthYear = ts => new Date(ts * 1000).toLocaleDateString([], { month: 'short', year: 'numeric' });
const mtDay = () => new Date().toLocaleDateString('en-CA');
const mtWhen = days => days < 60 ? `${days} day${days === 1 ? '' : 's'}` : days < 730 ? `${Math.round(days / 30.4)} months` : `${(days / 365.25).toFixed(1)} years`;

/* deep links: #/portfolio/goals, #/portfolio/dividends, #/portfolio/tax */
{ const _asr = window.applySubRoute;
  window.applySubRoute = function () {
    _asr();
    const sub = (location.hash.match(/^#\/\w+\/(\w+)/) || [])[1];
    if (route === 'portfolio') { pfTab = PF_SUB[sub] || 'hold'; store.set('sp_pftab', pfTab); }
  }; }

{ const _ps = window.portfolioShell;
  window.portfolioShell = function () {
    return _ps()
      .replace('<div id="pfTotals"></div>', `<div id="pfTotals"></div>
        <div class="tabs pf-tabs" id="pfTabs" role="tablist" aria-label="Portfolio sections">${PF_TABS.map(([k, ic, t]) => `<button data-pt="${k}" role="tab">${icon(ic)}${t}</button>`).join('')}</div>
        <div class="pf-ask" id="pfAsk"><span class="pf-ask-l">${icon('chat')}Ask about it</span>${PF_QS.map(([s, q]) => `<button class="chip" data-pq="${esc(q)}">${esc(s)}</button>`).join('')}</div>
        <div id="pfHold">`)
      .replace('<p class="note">Prices update', '</div><div id="pfMore" class="hidden"></div><p class="note" id="pfNote">Prices update');
  }; }
{ const _bp = window.bindPortfolio;
  window.bindPortfolio = function () {
    _bp();
    const d = $('#pfForm [name=bought]'); if (d) d.max = mtDay();
    $$('#pfTabs [data-pt]').forEach(b => b.onclick = () => {
      pfTab = b.dataset.pt; store.set('sp_pftab', pfTab);
      history.replaceState(null, '', '#/portfolio' + PF_HASH[pfTab]);
      paintPfTab();
    });
    $$('#pfAsk [data-pq]').forEach(b => b.onclick = () => askGuide(b.dataset.pq));
    paintPfTab();
  }; }

function askGuide(q) {
  if (!$('#chat')) toggleChat();
  sendChat(q);
}

function paintPfTab() {
  $$('#pfTabs [data-pt]').forEach(b => { const on = b.dataset.pt === pfTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  const hold = $('#pfHold'), more = $('#pfMore'); if (!hold || !more) return;
  hold.classList.toggle('hidden', pfTab !== 'hold'); more.classList.toggle('hidden', pfTab === 'hold');
  $('#pfNote')?.classList.toggle('hidden', pfTab !== 'hold');
  if (pfTab === 'goals') paintGoals(more); else if (pfTab === 'divs') paintDivs(more); else if (pfTab === 'tax') paintTax(more);
}
const mtLoading = box => { box.innerHTML = '<div class="empty">Loading…</div>'; };

/* ================================================================ GOALS */
let GOALS = null;
async function paintGoals(box) {
  if (!GOALS) mtLoading(box);
  try { GOALS = await api('/api/goals'); } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (pfTab !== 'goals' || !box.isConnected) return;
  const r = GOALS;
  const ST = { reached: ['up', 'Reached'], ahead: ['up', 'Ahead of plan'], on_track: ['', 'On track'], behind: ['signal', 'Behind plan'], new: ['', 'Just started'], missed: ['down', 'Date passed'] };
  const card = g => {
    const c = v => money(v, 0, g.cur), st = ST[g.status] || ['', ''];
    const need = g.status === 'reached' ? `<p class="t2 gl-need">You've done it. Raise the target or set your next goal.</p>`
      : g.status === 'missed' ? `<p class="t2 gl-need">The date has passed. Edit the goal to pick a new one.</p>`
      : `<p class="gl-need">Put away <b class="num">${c(g.monthly)}</b> a month for ${mtWhen(Math.max(1, Math.round(g.months_left * 30.4)))} to get there.${g.status === 'behind' ? ` By now the plan expected about ${c(g.expected_now)}.` : g.status === 'ahead' ? ` You started out needing ${c(g.plan_monthly)} a month.` : ''}</p>`;
    return `<section class="panel gl-card"><div class="panel-b">
      <div class="gl-top"><div style="min-width:0"><h3>${esc(g.name)}</h3><div class="t3 small">${c(g.target)} by ${monthYear(g.by)} · expecting ${g.rate}% a year</div></div><span class="chip ${st[0]}">${st[1]}</span></div>
      <div class="gl-bar" role="progressbar" aria-valuenow="${Math.round(g.pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(g.name)}: ${Math.round(g.pct)}% of the way"><i style="width:${Math.max(1.5, g.pct)}%"></i></div>
      <div class="gl-nums"><span><b class="num">${c(g.have)}</b> <span class="t3">of ${c(g.target)} · ${Math.round(g.pct)}%</span></span>
        <span class="t3 small">${g.link ? `Your ${g.cur === 'INR' ? '₹' : '$'} portfolio${g.saved ? ' + ' + c(g.saved) + ' saved' : ''}` : 'Saved so far'}</span></div>
      ${need}
      <div class="gl-acts"><button class="btn sm" data-gsave="${g.id}">Update amount saved</button><button class="btn quiet sm" data-gedit="${g.id}">Edit</button><button class="btn quiet sm" data-gdel="${g.id}">Delete</button></div>
    </div></section>`;
  };
  const exCur = S.market_code === 'IN' || (PF && PF.totals.some(t => t.currency === 'INR')) ? 'INR' : 'USD';
  const ex = exCur === 'INR'
    ? [['New car', 800000, 3], ['Home down payment', 2000000, 7], ['Emergency fund', 300000, 1]]
    : [['New car', 30000, 3], ['Home down payment', 80000, 7], ['Emergency fund', 15000, 1]];
  box.innerHTML = `<div class="gl-head"><div><h2>Your goals</h2><div class="t3 small">Saving for something? See how much to put away each month and how you're doing.</div></div><div class="spacer"></div>
      <button class="btn primary" id="glNew" ${r.goals.length >= r.max ? 'disabled' : ''}>${icon('plus')}New goal</button></div>
    ${r.goals.length ? `<div class="gl-grid">${r.goals.map(card).join('')}</div>`
      : `<div class="empty"><h3>No goals yet</h3><p>Tell StockPulse what you're saving for, like ${money(ex[0][1], 0, exCur)} for a car in ${ex[0][2]} years, and it works out the monthly amount and tracks your progress.</p>
        <div class="gl-ex">${ex.map(([n, a, y]) => `<button class="chip" data-gx="${esc(n)}|${a}|${y}">${icon('plus')}${esc(n)}</button>`).join('')}</div></div>`}
    ${r.shared.length ? `<p class="note">Your ${r.shared.map(c => c === 'INR' ? '₹' : '$').join(' and ')} portfolio is counted in more than one goal, so the same money shows up twice. Untick “Count my portfolio” on all but one, and use “Saved so far” for the others.</p>` : ''}
    <p class="note">Assumes your money grows by the yearly return you chose. Real returns go up and down, so treat this as a guide, not a promise. You get an alert when a goal passes halfway and when you reach it.</p>`;
  $('#glNew', box).onclick = () => goalForm();
  $$('[data-gx]', box).forEach(b => b.onclick = () => { const [n, a, y] = b.dataset.gx.split('|'); goalForm(null, { name: n, target: +a, years: +y, cur: exCur }); });
  $$('[data-gedit]', box).forEach(b => b.onclick = () => goalForm(r.goals.find(g => g.id === b.dataset.gedit)));
  $$('[data-gdel]', box).forEach(b => b.onclick = async () => {
    if (!confirm('Delete this goal?')) return;
    try { GOALS = await api('/api/goals/delete', { body: { id: b.dataset.gdel } }); paintGoals(box); } catch (e) { toast({ title: e.message, level: 'high' }); }
  });
  $$('[data-gsave]', box).forEach(b => b.onclick = () => {
    const g = r.goals.find(x => x.id === b.dataset.gsave);
    modal(`<h2>${esc(g.name)}</h2><form id="glSaved"><label class="field"><span>Saved so far${g.link ? ', outside your portfolio' : ''} (${g.cur === 'INR' ? '₹' : '$'})</span>
      <input class="input num" name="saved" type="number" min="0" step="any" value="${g.saved || 0}" required></label>
      <div class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button></div></form>`, w => {
      const f = $('#glSaved', w); f.saved.select();
      f.onsubmit = async e => { e.preventDefault();
        try { GOALS = await api('/api/goals', { body: { ...g, by: istDay(g.by), saved: f.saved.value } }); closeModal(); paintGoals(box); }
        catch (err) { toast({ title: err.message, level: 'high' }); } };
    });
  });
}

function goalForm(g, pre = {}) {
  const inYears = y => { const d = new Date(); d.setMonth(d.getMonth() + Math.round(y * 12)); return d.toLocaleDateString('en-CA'); };
  const soonest = (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toLocaleDateString('en-CA'); })();
  const cur0 = g ? g.cur : pre.cur || (S.market_code === 'IN' || (PF && PF.totals.some(t => t.currency === 'INR')) ? 'INR' : 'USD');
  const pfv = c => PF && (PF.totals.find(t => t.currency === c) || {}).value;
  modal(`<h2>${g ? 'Edit goal' : 'New goal'}</h2>
    <form id="glForm" novalidate><div class="formerr hidden" id="glErr" role="alert"></div>
      <label class="field"><span>What it's for</span><input class="input" name="name" maxlength="40" placeholder="e.g. New car, Home down payment" value="${esc(g ? g.name : pre.name || '')}"></label>
      <div class="gl-row"><label class="field"><span>Amount you need</span><input class="input num" name="target" type="number" min="1" step="any" value="${g ? g.target : pre.target || ''}"></label>
        <label class="field"><span>Currency</span><select class="input" name="cur"><option value="INR" ${cur0 === 'INR' ? 'selected' : ''}>₹ Rupees</option><option value="USD" ${cur0 === 'USD' ? 'selected' : ''}>$ Dollars</option></select></label></div>
      <div class="gl-row"><label class="field"><span>Reach it by</span><input class="input" name="by" type="date" min="${soonest}" value="${g ? istDay(g.by) : inYears(pre.years || 5)}"></label>
        <label class="field"><span>Expected yearly return (%)</span><input class="input num" name="rate" type="number" min="0" max="30" step="0.5" value="${g ? g.rate : pre.rate ?? (cur0 === 'INR' ? 12 : 10)}"></label></div>
      <label class="field"><span>Saved so far, outside your portfolio</span><input class="input num" name="saved" type="number" min="0" step="any" value="${g ? g.saved || 0 : pre.saved || 0}"></label>
      <label class="check"><input type="checkbox" name="link" ${g ? (g.link ? 'checked' : '') : (pfv(cur0) ? 'checked' : '')}><span>Count my portfolio towards this goal <span class="t3" id="glPf"></span></span></label>
      <div class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">${g ? 'Save' : 'Create goal'}</button></div></form>`, w => {
    const f = $('#glForm', w), err = $('#glErr', w);
    const showPf = () => { const v = pfv(f.cur.value); $('#glPf', w).textContent = v ? `(now ${money(v, 0, f.cur.value)})` : '(nothing in this currency yet)'; };
    f.cur.onchange = () => { if (!g && (f.rate.value === '12' || f.rate.value === '10')) f.rate.value = f.cur.value === 'INR' ? 12 : 10; showPf(); };
    showPf();
    if (!g && !pre.name) f.name.focus();
    f.onsubmit = async e => {
      e.preventDefault(); err.classList.add('hidden');
      const body = { id: g && g.id, name: f.name.value.trim(), target: f.target.value, cur: f.cur.value, by: f.by.value, rate: f.rate.value, saved: f.saved.value || 0, link: f.link.checked };
      try {
        GOALS = await api('/api/goals', { body }); closeModal();
        if (route === 'portfolio' && pfTab === 'goals' && $('#pfMore')) paintGoals($('#pfMore'));
        else toast({ title: g ? 'Goal saved' : 'Goal created', body: 'See it on Portfolio → Goals.', level: 'info' });
      } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
    };
  });
}
function saveCalcGoal(target, years, rate, saved, cur) { goalForm(null, { target, years, rate, saved, cur }); }

/* ================================================================ DIVIDENDS */
async function paintDivs(box) {
  mtLoading(box);
  let r; try { r = await api('/api/money/dividends'); } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (pfTab !== 'divs' || !box.isConnected) return;
  if (!r.holdings) {
    box.innerHTML = `<div class="empty"><h3>No shares yet</h3><p>Add the US or Indian shares you own on the Holdings tab and this shows when their dividends are due and roughly how much you'll get.</p></div>`;
    return;
  }
  const sumTxt = o => Object.entries(o).filter(([, v]) => v > 0).map(([c, v]) => money(v, v < 100 ? 2 : 0, c)).join(' + ') || money(0, 0, S.market_code === 'IN' ? 'INR' : 'USD');
  const months = {};
  r.events.forEach(e => { const k = monthYear(e.date); (months[k] = months[k] || []).push(e); });
  const row = e => {
    const d = new Date(e.date * 1000);
    return `<div class="dv-row"><div class="dv-date"><b>${d.getDate()}</b><span>${d.toLocaleDateString([], { weekday: 'short' })}</span></div>
      <div class="dv-main"><div><button class="linkbtn" data-open="${esc(e.symbol)}"><b class="mono">${esc(label(e.symbol))}</b></button> <span class="t3 small">${esc(e.name)}</span></div>
        <div class="t3 small"><span class="chip ${e.confirmed ? 'up' : ''}">${e.paying ? 'On its way' : e.confirmed ? 'Announced' : 'Expected'}</span> ${e.paying ? 'payment date: you owned it before the cut-off' : 'ex-dividend date' + (e.pay ? ` · paid ${dShort(e.pay)}` : '')} · ${money(e.per_share, 2, e.currency)} a share × ${num(e.qty, 4)}</div></div>
      <div class="dv-amt num">${money(e.amount, 2, e.currency)}</div></div>`;
  };
  box.innerHTML = `<div class="stats dv-stats">
      <div class="stat"><div class="label">Expected in the next 12 months</div><div class="v num">${sumTxt(r.year)}</div><div class="s t3">Before tax, if payouts stay the same</div></div>
      <div class="stat"><div class="label">Paid to you in the past year</div><div class="v num">${sumTxt(r.received)}</div><div class="s t3">Estimate, from the dates you bought</div></div>
      <div class="stat"><div class="label">Shares that pay dividends</div><div class="v num">${r.payers.length} of ${r.holdings}</div><div class="s t3">${r.none.length ? 'No dividend in the past year: ' + r.none.slice(0, 4).map(label).join(', ') + (r.none.length > 4 ? '…' : '') : 'All of them'}</div></div></div>
    ${r.events.length ? Object.entries(months).map(([m, es]) => `<div class="dv-month"><span>${m}</span><span class="t3 small num">${sumTxt(es.reduce((o, e) => (o[e.currency] = (o[e.currency] || 0) + e.amount, o), {}))}</span></div>
      <div class="panel dv-list">${es.map(row).join('')}</div>`).join('')
      : `<div class="empty"><h3>No dividends expected</h3><p>None of your shares paid a dividend in the past year. Fast-growing companies often keep their profits to grow instead.</p></div>`}
    ${r.unknown.length ? `<p class="note">Couldn't check ${r.unknown.map(label).join(', ')} just now. Try again in a few minutes.</p>` : ''}
    <p class="note">The <b>ex-dividend date</b> is the cut-off: own the shares before that day to get paid. “Expected” dates and amounts repeat last year's pattern; “Announced” ones come from the company via Yahoo Finance. Companies can change or skip a dividend, and tax may be taken off before you're paid.</p>`;
  $$('[data-open]', box).forEach(b => b.onclick = () => openDrawer(b.dataset.open));
}

/* ================================================================ TAX (India) */
async function paintTax(box) {
  mtLoading(box);
  const slab = +store.get('sp_slab', '30');
  let r; try { r = await api('/api/money/tax?slab=' + slab); } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if (pfTab !== 'tax' || !box.isConnected) return;
  const inr = v => money(v, 0, 'INR');
  const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + money(Math.abs(v), 0, 'INR');
  const all = r.sold.concat(r.held), hasFo = all.some(l => l.cat === 'fo'), fyStart = new Date(r.fy_start * 1000).getFullYear();
  const row = (l, sold) => `<tr><td><button class="linkbtn" data-open="${esc(l.symbol)}"><b class="mono">${esc(label(l.symbol))}</b></button><div class="t3 small">${esc(l.cat_label)}</div></td>
      <td class="r num">${num(l.qty, 6)}</td>
      <td>${dShort(l.bought)}${sold ? `<div class="t3 small">sold ${dShort(l.sold)}</div>` : `<div class="t3 small">${mtWhen(l.days)}</div>`}</td>
      <td><span class="chip ${l.term === 'long' ? 'up' : l.term === 'short' ? 'signal' : ''}">${esc(l.term_label)}</span></td>
      <td class="r num ${dir(l.gain_inr)}">${sgn(l.gain_inr)}</td><td class="r num">${l.rate}%</td>
      <td class="small t2">${sold ? `<button class="btn quiet sm" data-unsell="${l.id}">Undo sale</button>` : l.long_on ? `Long-term from ${dShort(l.long_on)}` : ''}</td></tr>`;
  const table = (lots, sold) => `<div class="scroll-x"><table class="tx-table"><thead><tr><th class="label">Holding</th><th class="label r">Qty</th><th class="label">${sold ? 'Bought / sold' : 'Bought'}</th><th class="label">Type</th>
      <th class="label r">Gain or loss</th><th class="label r">Tax rate</th><th class="label"></th></tr></thead><tbody>${lots.map(l => row(l, sold)).join('')}</tbody></table></div>`;
  const B = [['eq_st', 'Indian shares, short-term (20%)'], ['eq_lt', 'Indian shares, long-term (12.5% above ₹1.25 lakh)'], ['fo_st', `Foreign shares, short-term (your slab, ${r.slab}%)`],
    ['fo_lt', 'Foreign shares, long-term (12.5%)'], ['crypto', 'Crypto (30%)']].filter(([k]) => r.if_sold.net[k] || r.realized.net[k]);
  box.innerHTML = `<section class="panel"><div class="panel-h tx-h"><h2>Tax report · FY ${esc(r.fy)}</h2><div class="spacer"></div>
      ${hasFo ? `<label class="tx-slab"><span>Your income-tax slab</span><select class="input" id="txSlab">${[0, 5, 10, 15, 20, 25, 30].map(s => `<option value="${s}" ${s === r.slab ? 'selected' : ''}>${s}%</option>`).join('')}</select></label>` : ''}
      <button class="btn sm" id="txSell">${icon('plus')}Record a sale</button>
      <a class="btn sm" href="/api/export/tax.csv?slab=${r.slab}">${icon('download')}Download</a></div>
    <div class="panel-b">
      <div class="stats tx-stats">
        <div class="stat"><div class="label">Tax on sales this year</div><div class="v num">${inr(r.realized.total)}</div><div class="s t3">${r.sold.length} sale${r.sold.length === 1 ? '' : 's'} since 1 Apr ${fyStart}</div></div>
        <div class="stat"><div class="label">Extra if you sold everything today</div><div class="v num">${inr(r.extra_if_sold)}</div><div class="s t3">On ${r.held.length} holding${r.held.length === 1 ? '' : 's'}</div></div>
        <div class="stat"><div class="label">Tax-free long-term gains left</div><div class="v num">${inr(r.realized.free_left)}</div><div class="s t3">Of ₹1,25,000 a year on Indian shares</div></div></div>
      ${all.length ? '' : `<div class="empty"><h3>Nothing to work out yet</h3><p>Add what you own on the Holdings tab, with the date you bought it. When you sell, tap <b>Record a sale</b> so this year's tax is counted.</p></div>`}
      ${r.sold.length ? `<h3 class="tx-sub">Sold this year</h3>${table(r.sold, true)}` : ''}
      ${r.held.length ? `<h3 class="tx-sub">Still held, as if you sold today</h3>${table(r.held, false)}` : ''}
      ${B.length ? `<details class="tx-more"><summary>How the tax adds up</summary><div class="scroll-x"><table><thead><tr><th class="label"></th><th class="label r">Sold this year</th><th class="label r">If you also sold the rest today</th></tr></thead><tbody>
        ${B.map(([k, t]) => `<tr><td>${t}</td><td class="r num">${sgn(r.realized.net[k])}</td><td class="r num">${sgn(r.if_sold.net[k])}</td></tr>`).join('')}
        <tr><td>Tax-free allowance used</td><td class="r num">${inr(r.realized.free_used)}</td><td class="r num">${inr(r.if_sold.free_used)}</td></tr>
        <tr><td>Tax</td><td class="r num">${inr(r.realized.tax)}</td><td class="r num">${inr(r.if_sold.tax)}</td></tr>
        <tr><td>4% health and education cess</td><td class="r num">${inr(r.realized.cess)}</td><td class="r num">${inr(r.if_sold.cess)}</td></tr>
        <tr class="tx-total"><td>Total</td><td class="r num">${inr(r.realized.total)}</td><td class="r num">${inr(r.if_sold.total)}</td></tr>
        ${r.if_sold.carry_st_loss || r.if_sold.carry_lt_loss ? `<tr><td>Losses you could carry forward (8 years)</td><td class="r num">${inr(r.realized.carry_st_loss + r.realized.carry_lt_loss)}</td><td class="r num">${inr(r.if_sold.carry_st_loss + r.if_sold.carry_lt_loss)}</td></tr>` : ''}
      </tbody></table></div></details>` : ''}
      ${r.skipped.length ? `<p class="t3 small">Not included (no price right now, or not shares or crypto): ${r.skipped.map(label).join(', ')}.</p>` : ''}
    </div></section>
    <p class="note"><b>An estimate to help you plan, not tax advice.</b> Indian shares held over 12 months are long-term: 12.5% on gains above ₹1.25 lakh a year, otherwise 20%. Foreign shares like US stocks are long-term after 24 months (12.5%); before that the gain is added to your income at your slab rate. Crypto is taxed at 30% and its losses can't reduce other gains. Plus 4% cess. Dollar amounts use the USD/INR rate at the end of the month before each date${r.usd_inr ? ` (₹${r.usd_inr.toFixed(2)} for today)` : ''}. Not included: surcharge on very high incomes, brokerage and STT, losses from earlier years, and the special rule for shares bought before 1 February 2018. Check with a chartered accountant before you file.</p>`;
  $$('[data-open]', box).forEach(b => b.onclick = () => openDrawer(b.dataset.open));
  const sl = $('#txSlab', box); if (sl) sl.onchange = () => { store.set('sp_slab', sl.value); paintTax(box); };
  $('#txSell', box).onclick = pickSale;
  $$('[data-unsell]', box).forEach(b => b.onclick = async () => {
    if (!confirm('Undo this sale? The shares go back into your holdings.')) return;
    try { await api('/api/portfolio/unsell', { body: { id: b.dataset.unsell } }); loadPortfolio(); paintTax(box); } catch (e) { toast({ title: e.message, level: 'high' }); }
  });
}

function pickSale() {
  const hs = (PF && PF.holdings) || [];
  if (!hs.length) { toast({ title: 'Nothing to sell yet', body: 'Add what you own on the Holdings tab first.', level: 'info' }); return; }
  modal(`<h2>Record a sale</h2><p class="help" style="margin-top:0">Which holding did you sell?</p>
    <div class="tx-pick">${hs.map(h => `<button class="btn" data-ps="${h.id}"><b class="mono">${esc(label(h.symbol))}</b><span class="t3 small">${num(h.qty, 6)} owned</span></button>`).join('')}</div>
    <div class="acts"><button type="button" class="btn" data-act="close">Cancel</button></div>`, w => {
    $$('[data-ps]', w).forEach(b => b.onclick = () => { closeModal(); saleForm(hs.find(h => h.id === b.dataset.ps)); });
  });
}

function saleForm(h) {
  modal(`<h2>Record a sale: ${esc(label(h.symbol))}</h2><p class="help" style="margin-top:0">For your tax report. StockPulse doesn't sell anything for you; this updates what you own.</p>
    <form id="slForm" novalidate><div class="formerr hidden" id="slErr" role="alert"></div>
      <label class="field"><span>How many you sold (you have ${num(h.qty, 6)})</span><input class="input num" name="qty" type="number" step="any" min="0" max="${h.qty}" value="${h.qty}"></label>
      <label class="field"><span>Price you sold at, each (${h.currency === 'INR' ? '₹' : '$'})</span><input class="input num" name="price" type="number" step="any" min="0" value="${h.price != null ? +(+h.price).toFixed(4) : ''}"></label>
      <label class="field"><span>Date sold</span><input class="input" name="date" type="date" value="${mtDay()}" max="${mtDay()}" min="${istDay(h.bought || h.added)}"></label>
      <div class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save sale</button></div></form>`, w => {
    const f = $('#slForm', w), err = $('#slErr', w);
    f.onsubmit = async e => {
      e.preventDefault(); err.classList.add('hidden');
      try {
        PF = await api('/api/portfolio/sell', { body: { id: h.id, qty: f.qty.value, price: f.price.value, date: f.date.value } });
        closeModal(); paintPortfolio();
        if (pfTab === 'tax' && $('#pfMore')) paintTax($('#pfMore'));
        else toast({ title: 'Sale saved', body: 'It counts in your tax report on Portfolio → Tax (India).', level: 'info' });
      } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); }
    };
  });
}
