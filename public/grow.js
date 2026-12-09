/* StockPulse: "your day at a glance" when the app is opened from the phone's home screen, and, for the owner,
   the sign-up funnel and whether the Android (Play Store) app link is set up. */

/* ---------------------------------------------------------------- your day at a glance */
const LN = { data: {}, fromIcon: new URLSearchParams(location.search).get('source') === 'app' };
const LN_STATUS = { on_track: 'On track', ahead: 'Ahead of plan', behind: 'Behind plan', new: 'Just started' };
function lnDue() {
  if (!(LN.fromIcon || isStandalone())) return false;
  try { return !sessionStorage.getItem('sp_launch'); } catch { return false; }
}
function lnMoney(v, cur, sign) {
  if (v == null || isNaN(v)) return '—';
  return (sign ? (v > 0 ? '+' : v < 0 ? '−' : '') : '') + money(Math.abs(v), Math.abs(v) >= 1000 ? 0 : 2, cur);
}
const lnDate = ts => new Date(ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' });

function lnPaint() {
  const slot = $('#lnSlot'); if (!slot || !S) return;
  const D = LN.data, tiles = [];
  const loading = (title, href) => `<a class="ln-tile" href="${href}" aria-busy="true"><span class="label">${title}</span><span class="ln-load"></span><span class="ln-load sm"></span></a>`;
  // 1. portfolio today
  if (!('pf' in D)) tiles.push(loading('Portfolio today', '#/portfolio'));
  else if (D.pf && D.pf.totals && D.pf.totals.length) tiles.push(`<a class="ln-tile" href="#/portfolio"><span class="label">Portfolio today</span>${D.pf.totals.map(t =>
      `<div class="ln-v"><span class="num ${dir(t.day)}">${lnMoney(t.day, t.currency, true)}</span> <span class="small ${dir(t.day_pct)}">${pct(t.day_pct)}</span></div><div class="t3 small">Worth ${lnMoney(t.value, t.currency)}</div>`).join('')}</a>`);
  else tiles.push(`<a class="ln-tile" href="#/portfolio"><span class="label">Portfolio</span><div class="ln-v">Add what you own</div><div class="t3 small">See your profit or loss every day</div></a>`);
  // 2. watchlist
  const q = (S.quotes || []).filter(x => x.price != null && x.change_pct != null);
  const up = q.filter(x => x.change_pct > 0).length, down = q.filter(x => x.change_pct < 0).length;
  const best = q.length ? q.reduce((a, b) => b.change_pct > a.change_pct ? b : a) : null;
  tiles.push(`<a class="ln-tile" href="#/watchlist" data-ln="list"><span class="label">Your ${esc(S.market_name || '')} watchlist</span>
    <div class="ln-v">${q.length ? `<span class="up">${up} up</span> · <span class="down">${down} down</span>` : 'No stocks yet'}</div>
    <div class="t3 small">${best ? `Best today: <b>${esc(label(best.symbol))}</b> <span class="${dir(best.change_pct)}">${pct(best.change_pct)}</span>` : 'Add stocks to follow them'}</div></a>`);
  // 3. alerts
  const al = D.alerts || [], latest = al.find(a => !a.read) || al[0], unread = S.unread || 0;
  tiles.push(`<a class="ln-tile" href="#/alerts"><span class="label">Alerts</span><div class="ln-v">${unread ? `${unread} unread` : 'All caught up'}</div>
    <div class="t3 small">${latest ? `${esc(latest.title)} · ${ago(latest.ts)}` : 'We’ll tell you when something happens'}</div></a>`);
  // 4. the goal with the nearest date
  const g = ((D.goals && D.goals.goals) || []).filter(x => !['reached', 'missed'].includes(x.status)).sort((a, b) => a.by - b.by)[0];
  if (g) tiles.push(`<a class="ln-tile" href="#/portfolio/goals"><span class="label">Goal: ${esc(g.name)}</span><div class="ln-v">${Math.round(g.pct)}% <span class="small t2">${LN_STATUS[g.status] || ''}</span></div>
    <div class="ln-bar" role="progressbar" aria-label="${esc(g.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(g.pct)}"><i style="width:${Math.min(100, g.pct)}%"></i></div>
    <div class="t3 small">${g.monthly > 0 ? `Put away ${lnMoney(g.monthly, g.cur)} a month` : `${lnMoney(g.have, g.cur)} of ${lnMoney(g.target, g.cur)}`}</div></a>`);
  // 5. the next dividend
  const now = Date.now() / 1000;
  const ev = ((D.divs && D.divs.events) || []).filter(e => e.date >= now - 86400).sort((a, b) => a.date - b.date)[0];
  if (ev) tiles.push(`<a class="ln-tile" href="#/portfolio/dividends"><span class="label">Next payout</span><div class="ln-v">${esc(label(ev.symbol))} · ${lnMoney(ev.amount, ev.currency)}</div>
    <div class="t3 small">${ev.paying ? `${ev.date > now ? 'Pays on' : 'Paid on'} ${lnDate(ev.date)}` : ev.confirmed ? `Announced · own it before ${lnDate(ev.date)}` : `Expected around ${lnDate(ev.date)}`}</div></a>`);
  const mk = S.market && S.market.open ? 'Market open' : 'Market closed';
  slot.innerHTML = `<section class="ln-card" aria-labelledby="lnTitle"><div class="ln-h"><div><div class="label">${new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} · ${mk}</div><h2 id="lnTitle">Your day at a glance</h2></div>
      <button class="btn quiet sm icon" id="lnX" aria-label="Close the summary">${icon('x')}</button></div>
    <div class="ln-grid">${tiles.join('')}</div></section>`;
  $('#lnX').onclick = () => slot.remove();
  const lst = $('[data-ln="list"]', slot);
  if (lst) lst.onclick = e => { e.preventDefault(); slot.remove(); const hg = $('.home-grid'); if (hg) hg.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}
function lnLoad() {
  const got = (k, path) => api(path).then(v => v, () => null).then(v => { LN.data[k] = v; lnPaint(); });
  got('pf', '/api/portfolio'); got('alerts', '/api/alerts'); got('goals', '/api/goals'); got('divs', '/api/money/dividends');
}
function lnTry() {
  if (!lnDue()) return true;
  if (!S || !S.quotes || !$('#annSlot')) return false;
  try { sessionStorage.setItem('sp_launch', '1'); } catch {}
  if (!$('#lnSlot')) $('#annSlot').insertAdjacentHTML('afterend', '<div id="lnSlot"></div>');
  lnPaint(); lnLoad();
  return true;
}
{ const t = setInterval(() => { if (lnTry()) clearInterval(t); }, 700); setTimeout(() => clearInterval(t), 60000); }
setInterval(() => { if ($('#lnSlot') && document.visibilityState === 'visible') lnPaint(); }, 20000);

/* ---------------------------------------------------------------- owner page: sign-up funnel and the Android app link */
let fnDays = +store.get('sp_fndays', 30) || 30;
{ const _la3 = window.loadAdmin;
  window.loadAdmin = async function () {
    await _la3();
    const av = $('#adminView'); if (!av) return;
    if (!$('#admFunnel', av)) {
      const html = `<section class="panel" style="margin-top:16px" id="admFunnel"><div class="panel-h"><h2>${icon('activity')}Sign-up funnel</h2><span class="t3 small" id="fnNote"></span><div class="spacer"></div>
          <div class="fn-period" role="group" aria-label="Period">${[7, 30, 90].map(d => `<button type="button" class="fchip${fnDays === d ? ' on' : ''}" data-fd="${d}" aria-pressed="${fnDays === d}">${d} days</button>`).join('')}</div></div>
        <div class="panel-b" id="fnBody"><div class="empty">Loading…</div></div></section>`;
      const st = $('.stats', av);
      if (st) st.insertAdjacentHTML('afterend', html); else av.insertAdjacentHTML('beforeend', html);
      $$('#admFunnel [data-fd]').forEach(b => b.onclick = () => { fnDays = +b.dataset.fd; store.set('sp_fndays', fnDays);
        $$('#admFunnel [data-fd]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); paintFunnel(); });
    }
    paintFunnel(); paintAndroid();
  }; }

async function paintFunnel() {
  const box = $('#fnBody'); if (!box) return;
  let F; try { F = await api('/api/admin/funnel?days=' + fnDays); } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const b2 = $('#fnBody'); if (!b2) return;
  const n = v => Number(v || 0).toLocaleString('en-IN');
  const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const top = Math.max(F.visitors, F.started, 1);
  const step = (k, title, v, sub) => `<div class="fn-step"><div class="fn-top"><span class="fn-k" aria-hidden="true">${k}</span><b>${title}</b><span class="num fn-n">${n(v)}</span></div>
      <div class="fn-bar" aria-hidden="true"><i style="width:${v ? Math.max(2, Math.min(100, v / top * 100)) : 0}%"></i></div><div class="t2 small">${sub}</div></div>`;
  const wk = ts => new Date(ts * 1000).toLocaleDateString([], { day: 'numeric', month: 'short' });
  b2.innerHTML = `<div class="fn-steps">
      ${step(1, 'Visitors', F.visitors, 'Opened the home, sign-up or invite page · each person counted once a day')}
      ${step(2, 'Tried StockPulse', F.started, `${F.started > F.visitors ? 'More than the visitors counted so far (counting started recently)' : `${pc(F.started, F.visitors)} of visitors`} · ${n(F.accounts)} made a full account, the rest tried it as a guest`)}
      ${step(3, 'Added a stock', F.stock, `${pc(F.stock, F.started)} of the people who tried it`)}
      ${step(4, 'Came back the next week', F.back, F.ripe ? `${pc(F.back, F.ripe)} of the ${n(F.ripe)} who joined at least two weeks ago` : 'Too early to tell: shows once people who joined in this period are two weeks in')}
    </div>
    <div class="fn-cols">
      <div><div class="label">Where visitors came from</div>${F.sources.length ? F.sources.map(([k, v]) => `<div class="strow"><span>${esc(k)}</span><span class="t2 num">${n(v)}</span></div>`).join('') : '<p class="t3 small">No visitors counted yet.</p>'}</div>
      <div><div class="label">By the week people joined</div><div class="scroll-x"><table class="adm-users fn-weeks"><thead><tr><th class="label">Week of</th><th class="label r">Visitors</th><th class="label r">Tried it</th><th class="label r">Added a stock</th><th class="label r">Came back</th></tr></thead>
        <tbody>${F.weeks.slice().reverse().map(w => `<tr><td>${wk(w.start)}</td><td class="r num">${n(w.visitors)}</td><td class="r num">${n(w.started)}</td>
          <td class="r num">${w.started ? `${n(w.stock)} <span class="t3">${pc(w.stock, w.started)}</span>` : '—'}</td>
          <td class="r num">${w.ripe ? `${n(w.back)} <span class="t3">${pc(w.back, w.ripe)}</span>` : w.started ? '<span class="t3">too early</span>' : '—'}</td></tr>`).join('')}</tbody></table></div></div>
    </div>`;
  const note = $('#fnNote');
  if (note) note.textContent = F.counting_since
    ? `last ${F.days} days · visitors counted since ${new Date(F.counting_since * 1000).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}, without cookies`
    : `last ${F.days} days · visitor counting starts with the next visit`;
}

async function paintAndroid() {
  const av = $('#adminView'); if (!av) return;
  const health = [...$$('.panel', av)].find(p => ((($('.panel-h h2', p) || {}).textContent) || '').trim() === 'Health');
  const body = health && health.children[1];
  if (!body || $('#admAndroid', body)) return;
  body.insertAdjacentHTML('beforeend', '<div class="strow" id="admAndroid"><b>Android app link</b><span class="t3">Checking…</span></div>');
  let txt = '<span class="t3">Not set up yet (see PLAY-STORE.md)</span>';
  try {
    const r = await fetch('/.well-known/assetlinks.json', { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); const pkg = j && j[0] && j[0].target && j[0].target.package_name; if (pkg) txt = `<span class="up">Set up for ${esc(pkg)}</span>`; }
  } catch {}
  const row = $('#admAndroid'); if (row && row.lastElementChild) row.lastElementChild.outerHTML = txt;
}
