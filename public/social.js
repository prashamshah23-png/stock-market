/* StockPulse batch 5 (main site): stock discussions, feature switches, and admin tools:
   growth charts, suspend/ban, discussion moderation, practice-trading charts per user. Loaded after coach.js. */
'use strict';
IC.msg = '<path d="M4 5h16v11H9l-5 4z"/>';
IC.flag = '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>';
IC.trash = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>';
IC.ban = '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>';
IC.toggle = '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/>';
const featOn = k => !(S && S.features && S.features[k] === false);

/* ---------------------------------------------------------------- feature switches in the app */
setInterval(() => {
  const fab = $('#chatFab'); if (fab) fab.classList.toggle('hidden', !featOn('guide'));
  if (!featOn('guide') && $('#chat')) $('#chat').remove();
  $$('.paperlink, a[href="/paper"]').forEach(a => a.classList.toggle('hidden', !featOn('paper')));
}, 1500);

/* ---------------------------------------------------------------- discussions under each stock */
{ const _od6 = window.openDrawer;
  window.openDrawer = function (sym) { _od6(sym);
    const d = $('#drawer'); if (!d || $('#cmtWrap', d)) return;
    const fw = $('.fundwrap', d); if (!fw) return;
    fw.parentElement.insertAdjacentHTML('beforeend', `<div id="cmtWrap" class="cmt-wrap"></div>`);
    loadComments(sym);
  }; }
async function loadComments(sym) {
  const box = $('#cmtWrap'); if (!box) return;
  let r; try { r = await api('/api/comments/' + encodeURIComponent(sym)); } catch { box.innerHTML = ''; return; }
  paintComments(sym, r);
}
function paintComments(sym, r) {
  const box = $('#cmtWrap'); if (!box) return;
  if (!r.on) { box.innerHTML = ''; return; }
  const guest = ME && ME.guest;
  box.innerHTML = `<div class="sec">${icon('msg')}<h2 style="margin:0;font-size:16px">Discussion</h2><span class="t3 small">${r.comments.length ? r.comments.length + (r.comments.length === 1 ? ' comment' : ' comments') : ''}</span></div>
    ${guest ? `<p class="help">Save your account (free) to join the discussion. <button class="btn sm" data-upgrade>Save my account</button></p>`
      : `<form id="cmtForm" class="cmt-form"><textarea class="input" name="text" rows="2" maxlength="500" placeholder="What do you think about ${esc(label(sym))}? Be kind, no tips or links." aria-label="Write a comment"></textarea><button class="btn primary sm">Post</button></form>`}
    <div class="cmt-list">${r.comments.length ? r.comments.map(c => `<div class="cmt ${c.hidden ? 'held' : ''}"><div class="cmt-h"><b>${esc(c.name)}</b><span class="t3 small">${ago(c.ts)}</span>${c.hidden ? '<span class="chip">Hidden, waiting for review</span>' : ''}<span class="spacer"></span>
        ${c.mine || ME.admin ? `<button class="btn quiet sm icon" data-cdel="${c.id}" title="Delete" aria-label="Delete comment">${icon('trash')}</button>` : ''}
        ${!c.mine ? `<button class="btn quiet sm icon" data-crep="${c.id}" title="${c.reported ? 'You reported this' : 'Report'}" aria-label="Report comment" ${c.reported ? 'disabled' : ''}>${icon('flag')}</button>` : ''}</div>
        <p>${esc(c.text)}</p></div>`).join('') : '<p class="help">No comments yet. Start the conversation.</p>'}</div>
    <p class="note">Comments are other users’ opinions, not advice. Posts with links, phone numbers or “guaranteed profit” claims are blocked to keep out scams.</p>`;
  bindGuest(box);
  const f = $('#cmtForm', box);
  if (f) f.onsubmit = async e => { e.preventDefault(); const t = f.text.value.trim(); if (!t) return; const b = f.querySelector('button'); b.disabled = true;
    try { paintComments(sym, await api('/api/comments/add', { body: { symbol: sym, text: t } })); } catch (x) { toast({ title: 'Not posted', body: x.message, level: 'warn' }); b.disabled = false; } };
  $$('[data-cdel]', box).forEach(b => b.onclick = async () => { if (!confirm('Delete this comment?')) return; try { paintComments(sym, await api('/api/comments/delete', { body: { symbol: sym, id: b.dataset.cdel } })); } catch (x) { toast({ title: x.message, level: 'warn' }); } });
  $$('[data-crep]', box).forEach(b => b.onclick = async () => { if (!confirm('Report this comment to the site owner? It is hidden after 3 reports.')) return; try { paintComments(sym, await api('/api/comments/report', { body: { symbol: sym, id: b.dataset.crep } })); toast({ title: 'Thanks, reported', level: 'info' }); } catch (x) { toast({ title: x.message, level: 'warn' }); } });
}

/* ---------------------------------------------------------------- small charts */
function miniChart(vals, { bars = false, color = 'var(--primary)', h = 70 } = {}) {
  const n = vals.length; if (!n) return '';
  const W = 300, max = Math.max(1, ...vals), min = bars ? 0 : Math.min(...vals), span = max - min || 1;
  const X = i => n === 1 ? W / 2 : i / (n - 1) * W, Y = v => h - 4 - (v - min) / span * (h - 8);
  if (bars) { const bw = W / n; return `<svg viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" class="mchart" aria-hidden="true">${vals.map((v, i) => `<rect x="${i * bw + bw * .15}" y="${Y(v)}" width="${bw * .7}" height="${Math.max(0, h - 4 - Y(v))}" rx="1" fill="${color}" opacity="${v ? 1 : .2}"/>`).join('')}</svg>`; }
  return `<svg viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" class="mchart" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" points="${vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/></svg>`;
}

/* ---------------------------------------------------------------- admin: growth, switches, suspended accounts, discussions */
{ const _la = window.loadAdmin;
  window.loadAdmin = async function () {
    await _la();
    const av = $('#adminView'); if (!av || !$('.stats', av)) return;
    $('.stats', av).insertAdjacentHTML('afterend', `<section class="panel" style="margin-top:16px" id="admGrowth"><div class="panel-h"><h2>${icon('activity')}Growth</h2><span class="t3 small">last 60 days</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>
      <section class="panel" style="margin-top:16px" id="admFeat"><div class="panel-h"><h2>${icon('toggle')}Switches</h2><span class="t3 small">turn parts of StockPulse off and on for everyone</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>`);
    const acc = [...$$('.panel', av)].find(p => /Accounts/.test(($('.panel-h h2', p) || {}).textContent || ''));
    if (acc) {
      acc.insertAdjacentHTML('afterend', `<section class="panel" style="margin-top:16px" id="admBans"></section><section class="panel" style="margin-top:16px" id="admCmts"></section>`);
      const head = $('thead tr', acc); if (head && !$('.adm-act', head)) head.insertAdjacentHTML('beforeend', '<th class="label adm-act"></th>');
      $$('tbody tr[data-uid]', acc).forEach(tr => tr.insertAdjacentHTML('beforeend', `<td class="r"><button class="btn sm quiet" data-ban="${tr.dataset.uid}" title="Suspend this account">${icon('ban')}Suspend</button></td>`));
      $$('[data-ban]', acc).forEach(b => b.onclick = () => banDialog(+b.dataset.ban, b.closest('tr').children[0].textContent.replace(/New$/, '').trim()));
    }
    paintGrowth(); paintFeat(); paintBans(); paintAdminComments();
  }; }
async function paintGrowth() {
  const box = $('#admGrowth .panel-b'); if (!box) return;
  let g; try { g = await api('/api/admin/growth'); } catch (e) { box.innerHTML = `<div class="help">${esc(e.message)}</div>`; return; }
  if (!$('#admGrowth')) return;
  const sum = a => a.reduce((t, v) => t + v, 0), last7 = a => sum(a.slice(-7));
  const card = (t, big, sub, ch) => `<div class="gcard"><div class="label">${t}</div><div class="v num">${big}</div><div class="t3 small">${sub}</div>${ch}</div>`;
  box.innerHTML = `<div class="ggrid">
    ${card('Total accounts', g.total_users[g.total_users.length - 1], `+${sum(g.new_users)} in 60 days`, miniChart(g.total_users))}
    ${card('New accounts a day', last7(g.new_users), `this week · ${last7(g.new_saved)} saved (not guests)`, miniChart(g.new_users, { bars: true }))}
    ${card('People signing in a day', g.active[g.active.length - 1], `today · busiest day ${Math.max(...g.active)}`, miniChart(g.active, { bars: true, color: 'var(--up)' }))}
    ${card('Alerts sent a day', last7(g.alerts), 'this week', miniChart(g.alerts, { bars: true, color: '#F5A524' }))}</div>
    <div class="t3 small" style="margin-top:8px">${new Date(g.days[0]).toLocaleDateString([], { day: 'numeric', month: 'short' })} → today</div>`;
}
async function paintFeat() {
  const box = $('#admFeat .panel-b'); if (!box) return;
  let f; try { f = await api('/api/admin/features'); } catch (e) { box.innerHTML = `<div class="help">${esc(e.message)}</div>`; return; }
  if (!$('#admFeat')) return;
  box.innerHTML = f.map(x => `<div class="set"><div><div class="t">${esc(x.name)}</div><div class="h">${esc(x.desc)}</div></div><label class="switch"><input type="checkbox" data-feat="${x.id}" ${x.on ? 'checked' : ''}><i></i></label></div>`).join('');
  $$('[data-feat]', box).forEach(c => c.onchange = async () => {
    if (!c.checked && !confirm(`Turn off “${f.find(x => x.id === c.dataset.feat).name}” for everyone?`)) { c.checked = true; return; }
    try { await api('/api/admin/feature', { body: { id: c.dataset.feat, on: c.checked } }); toast({ title: c.checked ? 'Switched on' : 'Switched off', body: 'Everyone sees the change within a minute.', level: 'info' }); }
    catch (e) { c.checked = !c.checked; toast({ title: e.message, level: 'warn' }); }
  });
}
function banDialog(id, name) {
  modal(`<h2>${icon('ban')} Suspend ${esc(name)}</h2><p class="help" style="margin-top:0">They're signed out straight away and can't sign in until the suspension ends. Their data is kept.</p>
    <form id="banF"><label class="field"><span>For how long</span><select class="input" name="days"><option value="1">1 day</option><option value="7" selected>7 days</option><option value="30">30 days</option><option value="0">For good (until you lift it)</option></select></label>
    <label class="field"><span>Reason (they'll see this)</span><input class="input" name="reason" maxlength="200" placeholder="e.g. Posting spam in discussions"></label>
    <div class="acts"><button type="button" class="btn quiet" id="banNo">Cancel</button><button class="btn danger">Suspend</button></div></form>`, w => {
    $('#banNo', w).onclick = closeModal;
    $('#banF', w).onsubmit = async e => { e.preventDefault(); try { await api('/api/admin/ban', { body: { id, days: +e.target.days.value, reason: e.target.reason.value } }); closeModal(); toast({ title: `${name} is suspended`, level: 'info' }); paintBans(); } catch (x) { toast({ title: x.message, level: 'warn' }); } };
  });
}
async function paintBans() {
  const box = $('#admBans'); if (!box) return;
  let b; try { b = await api('/api/admin/bans'); } catch { return; }
  if (!$('#admBans')) return;
  if (!b.length) { box.innerHTML = `<div class="panel-h"><h2>${icon('ban')}Suspended accounts</h2><span class="t3 small">none</span></div>`; return; }
  box.innerHTML = `<div class="panel-h"><h2>${icon('ban')}Suspended accounts</h2><span class="t3 small">${b.length}</span></div><div class="scroll-x"><table class="adm-users"><tbody>
    ${b.map(x => `<tr><td>${esc(x.name)}</td><td class="t2">${esc(x.email)}</td><td class="t2">${x.until ? 'until ' + new Date(x.until * 1000).toLocaleDateString() : 'for good'}</td><td class="t2">${esc(x.reason || '')}</td><td class="r"><button class="btn sm" data-unban="${x.id}">Lift</button></td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-unban]', box).forEach(btn => btn.onclick = async () => { await api('/api/admin/ban', { body: { id: +btn.dataset.unban, days: -1 } }); toast({ title: 'Suspension lifted', level: 'info' }); paintBans(); });
}
async function paintAdminComments() {
  const box = $('#admCmts'); if (!box) return;
  let c; try { c = await api('/api/admin/comments'); } catch { return; }
  if (!$('#admCmts')) return;
  const held = c.filter(x => x.hidden).length;
  box.innerHTML = `<div class="panel-h"><h2>${icon('msg')}Discussions</h2><span class="t3 small">${c.length ? `${c.length} recent${held ? ` · <b class="down">${held} hidden after reports</b>` : ''}` : 'no comments yet'}</span></div>
    ${c.length ? `<div class="scroll-x"><table class="adm-users"><tbody>${c.slice(0, 40).map(x => `<tr class="${x.hidden ? 'adm-held' : ''}"><td class="t2 small" style="white-space:nowrap">${ago(x.ts)}</td><td class="mono">${esc(label(x.symbol))}</td><td><b>${esc(x.name)}</b></td><td class="cmt-cell">${esc(x.text)}</td>
      <td class="t2 small">${x.reports ? x.reports + ' report' + (x.reports > 1 ? 's' : '') : ''}</td><td class="r" style="white-space:nowrap">${x.hidden ? `<button class="btn sm" data-cok="${x.symbol}|${x.id}">Allow</button>` : ''}<button class="btn sm quiet" data-cx="${x.symbol}|${x.id}">${icon('trash')}Delete</button><button class="btn sm quiet" data-cban="${x.uid}" data-cname="${esc(x.name)}">${icon('ban')}</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
  const act = (sel, path) => $$(sel, box).forEach(b => b.onclick = async () => { const [symbol, id] = b.dataset[sel === '[data-cok]' ? 'cok' : 'cx'].split('|'); try { await api(path, { body: { symbol, id } }); paintAdminComments(); } catch (x) { toast({ title: x.message, level: 'warn' }); } });
  act('[data-cok]', '/api/comments/approve'); act('[data-cx]', '/api/comments/delete');
  $$('[data-cban]', box).forEach(b => b.onclick = () => banDialog(+b.dataset.cban, b.dataset.cname));
}

/* ---------------------------------------------------------------- admin: each user's practice money over time */
{ const _lpu = window.loadAdminPaperUser;
  window.loadAdminPaperUser = async function (id) {
    await _lpu(id);
    const el = $('#admPP'); if (!el) return;
    let d; try { d = await api('/api/admin/paper/' + id); } catch { return; }
    $$('.adm-pp-acct', el).forEach((box, k) => {
      const cur = $$('.adm-pp-acct', el).length === 2 ? ['USD', 'INR'][k] : (d.accounts.USD && d.accounts.USD.trades.length ? 'USD' : 'INR');
      const ac = d.accounts[cur] || {}, daily = (ac.equity || []).length >= 2;
      const eq = (daily ? ac.equity : ac.intraday || []).map(p => p[1]);
      if (eq.length < 2 || $('.mchart', box)) return;
      const up = eq[eq.length - 1] >= eq[0];
      $('h3', box).insertAdjacentHTML('afterend', `<div class="adm-eq">${miniChart(eq, { color: up ? 'var(--up)' : 'var(--down)', h: 80 })}<div class="t3 small">${daily ? `${eq.length} days of value history` : 'Value over the last few days'}</div></div>`);
    });
  }; }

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

// signing out: also clear what this device saved for offline use
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-logout], #logout, .logout'); if (t && navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage('clear-data'); }, true);
