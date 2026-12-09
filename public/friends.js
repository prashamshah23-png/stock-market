/* Friends: inbox, practice gifts, friends leagues with invites. Practice money only.
   The same page runs on StockPulse (#/friends) and on Practice trading (/paper#/friends). */
(function () {
const PAPER = location.pathname.startsWith('/paper');
const ICONS = typeof IC !== 'undefined' ? IC : I;   // each site has its own icon set
const ADD = {
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
};
for (const k in ADD) ICONS[k] = ICONS[k] || ADD[k];
// the two sites' helpers differ a little; these keep the code below the same for both
const toast = a => PAPER ? window.toast(a.title, a.body || '', a.level === 'warn' ? 'high' : 'info') : window.toast(a);
const closeModal = () => { const m = $('#modal'); if (m) m.remove(); };
const modal = PAPER ? (html, onMount) => {
  closeModal();
  const w = document.createElement('div'); w.className = 'modal-wrap'; w.id = 'modal';
  w.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  w.onclick = e => { if (e.target === w) closeModal(); };
  document.body.append(w);
  if (onMount) onMount(w);
  ($('input,button', w) || {}).focus?.();
} : window.modal;
if (PAPER) document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal')) closeModal(); });
const money = (v, d, cur) => v == null || isNaN(v) ? '—' : (cur === 'INR' ? '₹' : '$') + Number(v).toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const fPct = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(+v).toFixed(2) + '%';
const goFriends = () => { if (PAPER) location.hash = '#/friends'; else go('friends'); };

let FH = null, fTab = store.get('sp_ftab', 'inbox'), fPer = 'week', fCur = {};
if (!['inbox', 'leagues', 'people', 'trophies'].includes(fTab)) fTab = 'inbox';
const F_PER = [['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time']];

function friendsView(v) {
  const head = PAPER ? `<div class="pp-head"><div><h1>Friends</h1><p class="t2">Send practice gifts and compete with friends in leagues. Pretend money only.</p></div></div>`
    : `<div class="top"><div><h1>Friends</h1><div class="sub">Send practice gifts and compete with friends. Pretend money only. Also on <a href="/paper#/friends">Practice trading</a>.</div></div></div>`;
  v.innerHTML = `<div id="friendsView">${head}
    <div class="tabs" id="fTabs" role="tablist">
      <button data-ft="inbox">${icon('inbox')}Inbox<span class="count hidden" id="fInboxN" style="margin-left:4px"></span></button>
      <button data-ft="leagues">${icon('trophy')}Leagues</button>
      <button data-ft="people">${icon('users')}My friends</button>
      <button data-ft="trophies">${icon('award')}Trophies</button></div>
    <div id="fBody"><div class="empty">Loading…</div></div></div>`;
  $$('#fTabs [data-ft]').forEach(b => b.onclick = () => { fTab = b.dataset.ft; store.set('sp_ftab', fTab); paintFriends(); if (fTab === 'inbox') markRead(); });
  loadHub(true);
}

async function loadHub(first) {
  try { FH = await api('/api/friends/hub'); }
  catch (e) { const b = $('#fBody'); if (b) b.innerHTML = `<div class="empty"><h3>Couldn't load</h3>${esc(e.message)}</div>`; return; }
  const lj = store.get('sp_lgjoin', '');
  if (first && lj) {
    store.set('sp_lgjoin', '');
    if (!FH.leagues.some(l => l.code === lj) && confirm(`Join the friends league with code ${lj}?`)) {
      fTab = 'leagues'; store.set('sp_ftab', fTab);
      try { await api('/api/paper/league/join', { body: { code: lj } }); toast({ title: 'You joined the league', body: 'Your practice returns now count on its leaderboard.', level: 'ok' }); return loadHub(); }
      catch (e) { toast({ title: e.message, level: 'warn' }); }
    }
  }
  paintFriends(); paintFBadge(FH.unread);
  if (first && fTab === 'inbox' && FH.unread) setTimeout(markRead, 1500);
}
async function markRead() { if (!FH || !FH.unread) return; try { await api('/api/friends/inbox/read', { body: {} }); FH.unread = 0; paintFBadge(0); } catch {} }
function paintFBadge(n) {
  $$('[data-funread]').forEach(el => { el.textContent = n; el.classList.toggle('hidden', !n); });
  const t = $('#fInboxN'); if (t) { t.textContent = n; t.classList.toggle('hidden', !n); }
}
async function pollFBadge() { if (!ME) return; try { const r = await api('/api/friends/unread'); paintFBadge(r.unread); } catch {} }
setInterval(pollFBadge, 90000); setTimeout(pollFBadge, 2500);

async function fAct(path, body, btn) {
  if (btn) btn.disabled = true;
  try { FH = await api(path, { body }); if (FH.msg) toast({ title: FH.msg, level: 'ok' }); closeModal(); paintFriends(); paintFBadge(FH.unread);
    if (PAPER && typeof refresh === 'function') refresh();
    return true; }
  catch (e) { toast({ title: e.message, level: 'warn' }); return false; }
  finally { if (btn) btn.disabled = false; }
}

function paintFriends() {
  const b = $('#fBody'); if (!b || !FH) return;
  $$('#fTabs [data-ft]').forEach(x => x.classList.toggle('on', x.dataset.ft === fTab));
  paintFBadge(FH.unread);
  b.innerHTML = fTab === 'inbox' ? inboxHtml() : fTab === 'leagues' ? leaguesHtml() : fTab === 'trophies' ? trophiesHtml() : peopleHtml();
  bindFriends(b);
}

/* ---------- inbox */
const ST = { claimed: 'Claimed', declined: 'Sent back', joined: 'Joined', gone: 'League closed', claiming: 'Adding…', joining: 'Joining…' };
function inboxHtml() {
  if (!FH.inbox.length) return `<div class="panel"><div class="empty">${icon('inbox')}<h3>Nothing here yet</h3>Gifts and league invites from friends show up here.<div style="margin-top:14px"><button class="btn primary" data-goft="people">${icon('users')}Add a friend</button></div></div></div>`;
  return `<div class="panel"><div class="flist">${FH.inbox.map(i => {
    const when = fAgo(i.ts);
    let ic = 'gift', t = '', sub = '';
    if (i.kind === 'gift_cash') { t = `<b>${esc(i.from_name)}</b> sent you <b>${money(i.amount, 2, i.cur)}</b> practice money`; }
    else if (i.kind === 'gift_stock') { t = `<b>${esc(i.from_name)}</b> sent you <b>${+i.qty} ${esc(i.symbol)}</b> practice shares`; sub = `Worth about ${money(i.value, 2, i.cur)} when sent`; }
    else if (i.kind === 'invite') { ic = 'trophy'; t = `<b>${esc(i.from_name)}</b> invited you to the league <b>${esc(i.league_name)}</b>`; sub = `Compete on practice-trading returns each week, month and year`; }
    const acts = i.status === 'new'
      ? (i.kind === 'invite'
        ? `<button class="btn primary sm" data-claim="${i.id}">${icon('check')}Join</button><button class="btn quiet sm" data-decl="${i.id}">No thanks</button>`
        : `<button class="btn primary sm" data-claim="${i.id}">${icon('check')}Claim</button><button class="btn quiet sm" data-decl="${i.id}">Send back</button>`)
      : `<span class="chip">${ST[i.status] || esc(i.status)}</span>`;
    return `<div class="fitem${i.seen ? '' : ' unseen'}"><span class="fic">${icon(ic)}</span><div class="fmain"><div>${t}</div>
      ${i.note ? `<div class="fnote">“${esc(i.note)}”</div>` : ''}<div class="t3 small">${sub ? sub + ' · ' : ''}${when}</div></div><div class="facts">${acts}</div></div>`;
  }).join('')}</div></div>`;
}
function fAgo(ts) { const s = Date.now() / 1000 - ts; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; }

/* ---------- leagues */
function leaguesHtml() {
  const head = `<div class="fbar"><div class="seg" id="fPer">${F_PER.map(([k, l]) => `<button data-per="${k}" class="${k === fPer ? 'on' : ''}">${l}</button>`).join('')}</div>
    <button class="btn primary" id="fNewL">${icon('plus')}New league</button></div>`;
  const join = `<form class="panel fjoin" id="fJoin"><label for="fJoinCode"><b>Got a league code?</b> <span class="t3 small">Join a friend's league with the code they sent you.</span></label>
    <div class="fjoin-row"><input class="input mono" id="fJoinCode" name="code" maxlength="8" autocomplete="off" spellcheck="false" placeholder="League code"><button class="btn">Join</button></div></form>`;
  if (!FH.leagues.length) return head + `<div class="panel"><div class="empty">${icon('trophy')}<h3>No leagues yet</h3>Make a league and invite at least ${FH.min_league - 1} friends. Whoever grows their practice money the most wins the week, month and year.</div></div>` + join;
  return head + FH.leagues.map(lg => {
    const cur = fCur[lg.code] || lg.cur, bd = lg.boards[cur], rows = bd.rows.slice();
    const k = fPer === 'all' ? 'all' : fPer;
    rows.sort((a, b) => b[k][1] - a[k][1]);
    const champ = (per, l) => bd.champs[per] ? `<span class="fchamp">${icon('trophy')}${l}: <b>${esc(bd.champs[per].name)}</b> <span class="${bd.champs[per].ret >= 0 ? 'up' : 'down'}">${fPct(bd.champs[per].ret)}</span></span>` : '';
    const champs = [champ('week', 'Last week'), champ('month', 'Last month'), champ('year', 'Last year')].join('');
    return `<section class="panel fleague"><div class="panel-h"><h2>${esc(lg.name)}</h2><span class="chip">${lg.members} ${lg.members === 1 ? 'person' : 'people'}</span>
      ${lg.active ? '<span class="chip up">Running</span>' : `<span class="chip">Needs ${lg.need} more</span>`}
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><div class="seg" data-lcur="${lg.code}">${['USD', 'INR'].map(c => `<button data-c="${c}" class="${c === cur ? 'on' : ''}">${c === 'USD' ? 'US $' : 'India ₹'}</button>`).join('')}</div>
      <button class="btn sm" data-linv="${lg.code}">${icon('plus')}Invite</button><button class="btn quiet sm" data-lleave="${lg.code}">Leave</button></div></div>
      ${!lg.active ? `<div class="fwait">${icon('users')}<span>A league needs at least ${FH.min_league} people. Invite ${lg.need} more friend${lg.need > 1 ? 's' : ''} to start the competition.${lg.invited.length ? ` Waiting on: ${lg.invited.map(x => esc(x.name)).join(', ')}.` : ''}</span></div>` : ''}
      ${lg.season ? `<div class="fseason t3 small">${icon('calendar')}<span>Season: <b>${esc(lg.season.label)}</b> · ends in ${seasonLeft(lg.season.ends)}. Weekly results arrive every Monday morning.</span></div>` : ''}
      ${champs ? `<div class="fchamps">${champs}</div>` : ''}
      <table class="ftable"><thead><tr><th>#</th><th>Name</th><th class="r">Gained</th><th class="r">Return</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr class="${r.me ? 'fme' : ''}"><td>${lg.active ? (i === 0 && r[k][1] > 0 ? icon('trophy') : i + 1) : '–'}</td><td>${esc(r.name)}${r.me ? ' <span class="t3">(you)</span>' : ''}${r.owner ? ' <span class="chip">Owner</span>' : ''}</td>
        <td class="r num ${r[k][0] >= 0 ? 'up' : 'down'}">${r[k][0] >= 0 ? '+' : '−'}${money(Math.abs(r[k][0]), 2, cur)}</td><td class="r num ${r[k][1] >= 0 ? 'up' : 'down'}">${fPct(r[k][1])}</td></tr>`).join('')}
      </tbody></table>${histHtml(lg)}<div class="t3 small fnote2">Ranked by % return, so gifts and starting amounts don't decide the winner. League code: <b class="mono">${lg.code}</b> (friends can join with it under Leagues).</div></section>`;
  }).join('') + join;
}

/* ---------- people */
function peopleHtml() {
  return `<div class="grid2 fgrid"><section class="panel"><div class="panel-h"><h2>Your friend code</h2></div><div class="fpad">
      <div class="fcode mono">${esc(FH.code)}</div><p class="t3 small">Share this code. When a friend enters it, you're both added.</p>
      <button class="btn sm" id="fCopy">${icon('copy')}Copy code</button>
      <p class="t3 small" style="margin:16px 0 6px">Friend not on StockPulse yet? Send them your invite link. When they sign up, you're friends straight away.</p>
      ${linkBox(joinUrl(), `Join me on StockPulse: stock alerts and practice trading with friends. ${joinUrl()}`)}</div></section>
    <section class="panel"><div class="panel-h"><h2>Add a friend</h2></div><form class="fpad" id="fAdd"><label class="t3 small" for="fAddCode">Their friend code</label>
      <div style="display:flex;gap:8px;margin-top:6px"><input id="fAddCode" name="code" maxlength="6" autocomplete="off" placeholder="6 letters or numbers" style="flex:1;min-width:0"><button class="btn primary">${icon('plus')}Add</button></div></form></section></div>
    <section class="panel" style="margin-top:16px"><div class="panel-h"><h2>My friends</h2><span class="chip">${FH.friends.length}</span></div>
    ${FH.friends.length ? `<div class="flist">${FH.friends.map(f => `<div class="fitem"><span class="avatar">${esc((f.name || '?')[0].toUpperCase())}</span><div class="fmain"><b>${esc(f.name)}</b>
      <div class="t3 small">${f.USD ? `Practice US: ${fPct(f.USD.pl_pct)}` : 'No practice trades yet'}${f.INR ? ` · India: ${fPct(f.INR.pl_pct)}` : ''}</div></div>
      <div class="facts"><button class="btn primary sm" data-gift="${f.id}">${icon('gift')}Send gift</button><button class="btn quiet sm" data-unf="${f.id}" title="Remove friend">${icon('x')}</button></div></div>`).join('')}</div>`
      : `<div class="empty">No friends yet. Add someone with their code, or share yours.</div>`}</section>`;
}

/* ---------- dialogs */
function giftDialog(fid) {
  const f = FH.friends.find(x => x.id === fid); if (!f) return;
  let kind = 'cash';
  const holdOpts = cur => FH.holdings[cur].map(h => `<option value="${esc(h.symbol)}" data-max="${h.qty}">${esc(h.symbol)} · you have ${+h.qty}</option>`).join('');
  modal(`<h2>Send a gift to ${esc(f.name)}</h2><p class="t3 small" style="margin-top:-4px">Practice money only. It leaves your practice account now and waits in their inbox until they claim it. If they send it back, you get it back.</p>
    <div class="seg" id="gKind" style="margin:10px 0 14px"><button data-k="cash" class="on">${icon('gift')}Money</button><button data-k="stock">${icon('briefcase')}Shares</button></div>
    <form id="gForm">
      <div id="gCash"><label class="t3 small">Account</label><select name="cur" style="width:100%;margin:4px 0 10px">${['USD', 'INR'].map(c => `<option value="${c}">${c === 'USD' ? 'US $' : 'India ₹'} · ${money(FH.cash[c], 2, c)} to spend</option>`).join('')}</select>
        <label class="t3 small">Amount</label><input name="amount" type="number" min="1" step="any" inputmode="decimal" placeholder="e.g. 500" style="width:100%;margin:4px 0 4px">
        <div class="t3 small" id="gCap"></div></div>
      <div id="gStock" class="hidden">${FH.holdings.USD.length + FH.holdings.INR.length ? `<label class="t3 small">Shares you own</label><select name="symbol" style="width:100%;margin:4px 0 10px">${holdOpts('USD')}${holdOpts('INR')}</select>
        <label class="t3 small">How many</label><input name="qty" type="number" min="0" step="any" inputmode="decimal" placeholder="e.g. 2" style="width:100%;margin-top:4px">` : `<div class="t3">You don't own any practice shares yet. Buy some on the practice site first.</div>`}</div>
      <label class="t3 small" style="display:block;margin-top:12px">Note (optional)</label><input name="note" maxlength="120" placeholder="Happy birthday!" style="width:100%;margin-top:4px">
      <div class="acts"><button type="button" class="btn quiet" id="gNo">Cancel</button><button class="btn primary" id="gGo">${icon('gift')}Send gift</button></div></form>`, w => {
    const cap = () => { const c = $('[name=cur]', w).value; $('#gCap', w).textContent = `Up to ${money(Math.min(FH.max_gift[c], Math.max(0, FH.cash[c])), 2, c)} per gift`; };
    cap(); $('[name=cur]', w).onchange = cap;
    $$('#gKind button', w).forEach(b => b.onclick = () => { kind = b.dataset.k; $$('#gKind button', w).forEach(x => x.classList.toggle('on', x === b)); $('#gCash', w).classList.toggle('hidden', kind !== 'cash'); $('#gStock', w).classList.toggle('hidden', kind !== 'stock'); });
    $('#gNo', w).onclick = closeModal;
    $('#gForm', w).onsubmit = e => {
      e.preventDefault(); const fm = e.target;
      const body = { to: fid, kind, note: fm.note.value.trim() };
      if (kind === 'cash') { body.cur = fm.cur.value; body.amount = fm.amount.value; }
      else { if (!fm.symbol) return; body.symbol = fm.symbol.value; body.qty = fm.qty.value; }
      fAct('/api/friends/gift', body, $('#gGo', w));
    };
  });
}

function pickFriends(lg) {
  const inL = new Set(lg ? lg.boards.USD.rows.map(r => r.id).concat(lg.invited.map(x => x.id)) : []);
  const list = FH.friends.filter(f => !inL.has(f.id));
  return list.length ? `<div class="fpick">${list.map(f => `<label class="check"><input type="checkbox" name="inv" value="${f.id}">${esc(f.name)}</label>`).join('')}</div>`
    : `<div class="t3 small">${FH.friends.length ? 'All your friends are already in or invited.' : 'Add friends first (My friends tab), then invite them.'}</div>`;
}

function newLeagueDialog() {
  modal(`<h2>New league</h2><p class="t3 small" style="margin-top:-4px">Needs at least ${FH.min_league} people (you plus ${FH.min_league - 1} friends). Everyone is ranked by how much their practice money grew this week, month, year and all time.</p>
    <form id="lForm"><label class="t3 small">League name</label><input name="name" maxlength="40" placeholder="e.g. Office traders" style="width:100%;margin:4px 0 10px" required>
    <label class="t3 small">Main account</label><select name="cur" style="width:100%;margin:4px 0 12px"><option value="USD">US $ practice account</option><option value="INR">India ₹ practice account</option></select>
    <label class="t3 small">Invite friends</label>${pickFriends(null)}
    <div class="acts"><button type="button" class="btn quiet" id="lNo">Cancel</button><button class="btn primary" id="lGo">${icon('trophy')}Make league</button></div></form>`, w => {
    $('#lNo', w).onclick = closeModal;
    $('#lForm', w).onsubmit = e => { e.preventDefault(); const fm = e.target;
      fAct('/api/friends/league/create', { name: fm.name.value, cur: fm.cur.value, invite: $$('[name=inv]:checked', w).map(x => +x.value) }, $('#lGo', w)); };
  });
}

function inviteDialog(code) {
  const lg = FH.leagues.find(l => l.code === code); if (!lg) return;
  const url = joinUrl(lg.code);
  modal(`<h2>Invite to ${esc(lg.name)}</h2><p class="t3 small" style="margin-top:-4px">They'll get an invite in their Friends inbox.</p><form id="iForm">${pickFriends(lg)}
    <div class="acts"><button type="button" class="btn quiet" id="iNo">Cancel</button><button class="btn primary" id="iGo">${icon('mail')}Send invites</button></div></form>
    <div class="flink-wrap"><p class="t3 small" style="margin:0 0 6px">Or send a link, even to people who aren't on StockPulse yet. It makes you friends and puts them in this league.</p>
    ${linkBox(url, `Join my practice-trading league "${lg.name}" on StockPulse and let's see who grows their pretend money the most: ${url}`)}</div>`, w => {
    bindLinks(w);
    $('#iNo', w).onclick = closeModal;
    $('#iForm', w).onsubmit = e => { e.preventDefault(); fAct('/api/friends/league/invite', { code, to: $$('[name=inv]:checked', w).map(x => +x.value) }, $('#iGo', w)); };
  });
}

function bindFriends(b) {
  $$('[data-goft]', b).forEach(x => x.onclick = () => { fTab = x.dataset.goft; paintFriends(); });
  $$('[data-claim]', b).forEach(x => x.onclick = () => fAct('/api/friends/claim', { id: x.dataset.claim }, x));
  $$('[data-decl]', b).forEach(x => x.onclick = () => fAct('/api/friends/decline', { id: x.dataset.decl }, x));
  $$('[data-gift]', b).forEach(x => x.onclick = () => giftDialog(+x.dataset.gift));
  $$('[data-unf]', b).forEach(x => x.onclick = async () => { if (!confirm('Remove this friend?')) return; try { await api('/api/friends/remove', { body: { id: +x.dataset.unf } }); loadHub(); } catch (e) { toast({ title: e.message, level: 'warn' }); } });
  $$('#fPer button', b).forEach(x => x.onclick = () => { fPer = x.dataset.per; paintFriends(); });
  $$('[data-lcur] button', b).forEach(x => x.onclick = () => { fCur[x.closest('[data-lcur]').dataset.lcur] = x.dataset.c; paintFriends(); });
  $$('[data-linv]', b).forEach(x => x.onclick = () => inviteDialog(x.dataset.linv));
  $$('[data-lleave]', b).forEach(x => x.onclick = () => { if (confirm('Leave this league?')) fAct('/api/friends/league/leave', { code: x.dataset.lleave }, x); });
  const nl = $('#fNewL', b); if (nl) nl.onclick = newLeagueDialog;
  const fj = $('#fJoin', b); if (fj) fj.onsubmit = async e => { e.preventDefault(); const code = fj.code.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!code) return;
    const btn = $('button', fj); btn.disabled = true;
    try { await api('/api/paper/league/join', { body: { code } }); toast({ title: 'You joined the league', body: 'Your practice returns now count on its leaderboard.', level: 'ok' }); loadHub(); }
    catch (er) { toast({ title: er.message, level: 'warn' }); }
    finally { btn.disabled = false; } };
  const cp = $('#fCopy', b); if (cp) cp.onclick = () => { navigator.clipboard?.writeText(FH.code); toast({ title: 'Friend code copied', level: 'ok' }); };
  bindLinks(b);
  const fa = $('#fAdd', b); if (fa) fa.onsubmit = async e => { e.preventDefault(); const c = fa.code.value.trim(); if (!c) return;
    try { await api('/api/friends/add', { body: { code: c } }); toast({ title: 'Friend added', level: 'ok' }); loadHub(); } catch (er) { toast({ title: er.message, level: 'warn' }); } };
}

/* ---------- invite links: /join/FRIENDCODE or /join/FRIENDCODE/LEAGUECODE */
const joinUrl = lcode => `${location.origin}/join/${FH.code}${lcode ? '/' + lcode : ''}`;
function linkBox(url, msg) {
  return `<div class="flink"><input class="input mono" readonly value="${esc(url)}" aria-label="Invite link">
    <button type="button" class="btn sm" data-copylink="${esc(url)}">${icon('copy')}Copy link</button>
    ${navigator.share ? `<button type="button" class="btn sm" data-sharelink="${esc(url)}" data-msg="${esc(msg)}">${icon('share')}Share</button>` : ''}
    <a class="btn sm" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener noreferrer">WhatsApp</a></div>`;
}
function bindLinks(root) {
  $$('[data-copylink]', root).forEach(x => x.onclick = async () => { try { await navigator.clipboard.writeText(x.dataset.copylink); toast({ title: 'Invite link copied', body: 'Paste it in a message to your friend.', level: 'ok' }); } catch { const i = x.parentElement.querySelector('input'); i.select(); toast({ title: 'Press Ctrl+C to copy the link' }); } });
  $$('[data-sharelink]', root).forEach(x => x.onclick = () => navigator.share({ title: 'StockPulse', text: x.dataset.msg }).catch(() => {}));
  $$('.flink input', root).forEach(i => i.onfocus = () => i.select());
}
(function () {
  const m = location.pathname.match(/^\/join\/([A-Za-z0-9]{6})(?:\/([A-Za-z0-9]{4,8}))?\/?$/);
  if (m) store.set('sp_join', JSON.stringify({ code: m[1].toUpperCase(), league: (m[2] || '').toUpperCase(), at: Date.now() }));
})();
function pendingJoin() { try { const j = JSON.parse(store.get('sp_join', '') || 'null'); return j && Date.now() - j.at < 7 * 86400e3 ? j : null; } catch { return null; } }
let JOIN_INFO = null;
async function joinInfo(j) {
  if (JOIN_INFO && JOIN_INFO.code === j.code) return JOIN_INFO;
  try { const r = await fetch(`/api/join/${j.code}${j.league ? '/' + j.league : ''}`); JOIN_INFO = r.ok ? await r.json() : null; } catch { JOIN_INFO = null; }
  return JOIN_INFO;
}
if (!PAPER) { const _ra = window.renderAuth;
  window.renderAuth = function (mode) {
    const r = _ra.apply(this, arguments);
    const j = pendingJoin();
    if (j) joinInfo(j).then(info => {
      const f = $('#authForm'); if (!f || $('#joinBanner', f)) return;
      if (!info) { store.set('sp_join', ''); return; }
      (($('.lead', f)) || $('h1', f)).insertAdjacentHTML('afterend', `<div class="banner" id="joinBanner" style="margin-bottom:14px">${icon('users')}<span style="flex:1"><b>${esc(info.name)}</b> invited you${info.league ? ` to their league <b>${esc(info.league.name)}</b>` : ''}. ${mode === 'signup' ? 'Create a free account' : 'Sign in'} and you'll be friends straight away.</span></div>`);
    });
    return r;
  }; }
if (!PAPER) { const _sa = window.startApp;
  window.startApp = function () {
    const r = _sa.apply(this, arguments);
    const j = pendingJoin();
    if (j) { store.set('sp_join', ''); setTimeout(() => acceptJoin(j), 300); }
    return r;
  }; }
async function acceptJoin(j) {
  let r; try { r = await api('/api/join/accept', { body: { code: j.code, league: j.league } }); }
  catch (e) { toast({ title: e.message, level: 'warn' }); return; }
  if (r.own) { toast({ title: "That's your own invite link", body: 'Send it to a friend so they can join you.' }); return; }
  const lines = [];
  if (r.added) lines.push(`You and ${r.name} are now friends.`); else if (r.already) lines.push(`You and ${r.name} are already friends.`);
  if (r.league) lines.push(`You're in the league ${r.league}.`);
  const errs = [r.friend_error, r.league_error].filter(Boolean);
  toast({ title: lines[0] || errs[0] || 'Invite opened', body: lines.slice(1).concat(lines.length ? errs : errs.slice(1)).join(' '), level: errs.length ? 'warn' : 'ok' });
  fTab = r.league ? 'leagues' : 'people'; store.set('sp_ftab', fTab); goFriends();
}

/* ---------- seasons, past winners and the trophy cabinet */
const MEDAL = ['', 'gold', 'silver', 'bronze'], PLACE_NAME = ['', 'Gold', 'Silver', 'Bronze'];
function seasonLeft(ends) { const d = Math.ceil((ends - Date.now() / 1000) / 86400); return d <= 1 ? 'less than a day' : `${d} days`; }
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function histHtml(lg) {
  if (!lg.hist || !lg.hist.length) return '';
  return `<details class="fhist"><summary>${icon('award')}Past winners</summary>${lg.hist.map(h => `<div class="fh-row"><span class="t3 small fh-when">${h.kind === 'month' ? 'Season ' + esc(h.label) : h.kind === 'year' ? 'Year ' + esc(h.label) : esc(cap(h.label))}</span>
    <span class="fh-pod">${h.podium.map((p, i) => `<span class="fh-p"><span class="medal sm ${MEDAL[i + 1]}" aria-label="${PLACE_NAME[i + 1]}">${i + 1}</span>${esc(p.name)} <span class="${p.ret >= 0 ? 'up' : 'down'} small num">${fPct(p.ret)}</span></span>`).join('')}</span></div>`).join('')}</details>`;
}
function trophiesHtml() {
  const t = FH.trophies || { items: [], counts: {} }, c = t.counts || {};
  const head = `<section class="panel"><div class="tcab">${[1, 2, 3].map(n => `<div class="tcount"><span class="medal ${MEDAL[n]}">${icon('award')}</span><div><b class="num">${c[MEDAL[n]] || 0}</b><div class="t3 small">${PLACE_NAME[n]}</div></div></div>`).join('')}</div></section>`;
  if (!t.items.length) return head + `<section class="panel" style="margin-top:16px"><div class="empty">${icon('award')}<h3>Your trophy cabinet is empty</h3>Finish in the top 3 of a league for a week, a month (a season) or a year to win gold, silver or bronze. League results are worked out every Monday morning and at the start of each month.</div></section>`;
  return head + `<section class="panel" style="margin-top:16px"><div class="panel-h"><h2>${icon('award')}Your trophies</h2><span class="chip">${t.items.length}</span></div><div class="tlist">${t.items.map(x => `<div class="titem">
    <span class="medal ${MEDAL[x.place] || 'gold'}" aria-hidden="true">${icon('award')}</span>
    <div class="tmain"><b>${PLACE_NAME[x.place] || 'Gold'} · ${esc(x.league_name || 'League')}</b><div class="t3 small">${x.kind === 'month' ? 'Season ' + esc(x.label) : x.kind === 'year' ? 'Year ' + esc(x.label) : esc(cap(x.label))}${x.n ? ` · ${x.n} people` : ''}${x.cur === 'INR' ? ' · India account' : ''}</div></div>
    ${x.ret != null ? `<span class="num ${x.ret >= 0 ? 'up' : 'down'}">${fPct(x.ret)}</span>` : ''}</div>`).join('')}</div></section>`;
}

window.friendsView = friendsView;
})();
