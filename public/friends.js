/* Friends: inbox, practice gifts, friends leagues with invites. Practice money only. */
IC.users = '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>';
IC.gift = '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>';
IC.trophy = '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>';
IC.inbox = '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>';

let FH = null, fTab = 'inbox', fPer = 'week', fCur = {};
const F_PER = [['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time']];

function friendsView(v) {
  v.innerHTML = `<div id="friendsView"><div class="top"><div><h1>Friends</h1><div class="sub">Send practice gifts and compete with friends. Pretend money only.</div></div></div>
    <div class="tabs" id="fTabs" role="tablist">
      <button data-ft="inbox">${icon('inbox')}Inbox<span class="count hidden" id="fInboxN" style="margin-left:4px"></span></button>
      <button data-ft="leagues">${icon('trophy')}Leagues</button>
      <button data-ft="people">${icon('users')}My friends</button></div>
    <div id="fBody"><div class="empty">Loading…</div></div></div>`;
  $$('#fTabs [data-ft]').forEach(b => b.onclick = () => { fTab = b.dataset.ft; paintFriends(); if (fTab === 'inbox') markRead(); });
  loadHub(true);
}

async function loadHub(first) {
  try { FH = await api('/api/friends/hub'); }
  catch (e) { const b = $('#fBody'); if (b) b.innerHTML = `<div class="empty"><h3>Couldn't load</h3>${esc(e.message)}</div>`; return; }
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
  try { FH = await api(path, { body }); if (FH.msg) toast({ title: FH.msg, level: 'ok' }); closeModal(); paintFriends(); paintFBadge(FH.unread); return true; }
  catch (e) { toast({ title: e.message, level: 'warn' }); return false; }
  finally { if (btn) btn.disabled = false; }
}

function paintFriends() {
  const b = $('#fBody'); if (!b || !FH) return;
  $$('#fTabs [data-ft]').forEach(x => x.classList.toggle('on', x.dataset.ft === fTab));
  paintFBadge(FH.unread);
  b.innerHTML = fTab === 'inbox' ? inboxHtml() : fTab === 'leagues' ? leaguesHtml() : peopleHtml();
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
  if (!FH.leagues.length) return head + `<div class="panel"><div class="empty">${icon('trophy')}<h3>No leagues yet</h3>Make a league and invite at least ${FH.min_league - 1} friends. Whoever grows their practice money the most wins the week, month and year.</div></div>`;
  return head + FH.leagues.map(lg => {
    const cur = fCur[lg.code] || lg.cur, bd = lg.boards[cur], rows = bd.rows.slice();
    const k = fPer === 'all' ? 'all' : fPer;
    rows.sort((a, b) => b[k][1] - a[k][1]);
    const champ = (per, l) => bd.champs[per] ? `<span class="fchamp">${icon('trophy')}${l}: <b>${esc(bd.champs[per].name)}</b> <span class="${bd.champs[per].ret >= 0 ? 'up' : 'down'}">${bd.champs[per].ret >= 0 ? '+' : ''}${bd.champs[per].ret.toFixed(2)}%</span></span>` : '';
    const champs = [champ('week', 'Last week'), champ('month', 'Last month'), champ('year', 'Last year')].join('');
    return `<section class="panel fleague"><div class="panel-h"><h2>${esc(lg.name)}</h2><span class="chip">${lg.members} ${lg.members === 1 ? 'person' : 'people'}</span>
      ${lg.active ? '<span class="chip up">Running</span>' : `<span class="chip">Needs ${lg.need} more</span>`}
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><div class="seg" data-lcur="${lg.code}">${['USD', 'INR'].map(c => `<button data-c="${c}" class="${c === cur ? 'on' : ''}">${c === 'USD' ? 'US $' : 'India ₹'}</button>`).join('')}</div>
      <button class="btn sm" data-linv="${lg.code}">${icon('plus')}Invite</button><button class="btn quiet sm" data-lleave="${lg.code}">Leave</button></div></div>
      ${!lg.active ? `<div class="fwait">${icon('users')}<span>A league needs at least ${FH.min_league} people. Invite ${lg.need} more friend${lg.need > 1 ? 's' : ''} to start the competition.${lg.invited.length ? ` Waiting on: ${lg.invited.map(x => esc(x.name)).join(', ')}.` : ''}</span></div>` : ''}
      ${champs ? `<div class="fchamps">${champs}</div>` : ''}
      <table class="ftable"><thead><tr><th>#</th><th>Name</th><th class="r">Gained</th><th class="r">Return</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr class="${r.me ? 'fme' : ''}"><td>${lg.active ? (i === 0 && r[k][1] > 0 ? icon('trophy') : i + 1) : '–'}</td><td>${esc(r.name)}${r.me ? ' <span class="t3">(you)</span>' : ''}${r.owner ? ' <span class="chip">Owner</span>' : ''}</td>
        <td class="r num ${r[k][0] >= 0 ? 'up' : 'down'}">${r[k][0] >= 0 ? '+' : '−'}${money(Math.abs(r[k][0]), 2, cur)}</td><td class="r num ${r[k][1] >= 0 ? 'up' : 'down'}">${r[k][1] >= 0 ? '+' : ''}${r[k][1].toFixed(2)}%</td></tr>`).join('')}
      </tbody></table><div class="t3 small fnote2">Ranked by % return, so gifts and starting amounts don't decide the winner. Code to join from the practice site: <b class="mono">${lg.code}</b></div></section>`;
  }).join('');
}

/* ---------- people */
function peopleHtml() {
  return `<div class="grid2 fgrid"><section class="panel"><div class="panel-h"><h2>Your friend code</h2></div><div class="fpad">
      <div class="fcode mono">${esc(FH.code)}</div><p class="t3 small">Share this code. When a friend enters it, you're both added.</p>
      <button class="btn sm" id="fCopy">${icon('copy')}Copy code</button></div></section>
    <section class="panel"><div class="panel-h"><h2>Add a friend</h2></div><form class="fpad" id="fAdd"><label class="t3 small" for="fAddCode">Their friend code</label>
      <div style="display:flex;gap:8px;margin-top:6px"><input id="fAddCode" name="code" maxlength="6" autocomplete="off" placeholder="6 letters or numbers" style="flex:1;min-width:0"><button class="btn primary">${icon('plus')}Add</button></div></form></section></div>
    <section class="panel" style="margin-top:16px"><div class="panel-h"><h2>My friends</h2><span class="chip">${FH.friends.length}</span></div>
    ${FH.friends.length ? `<div class="flist">${FH.friends.map(f => `<div class="fitem"><span class="avatar">${esc((f.name || '?')[0].toUpperCase())}</span><div class="fmain"><b>${esc(f.name)}</b>
      <div class="t3 small">${f.USD ? `Practice US: ${f.USD.pl_pct >= 0 ? '+' : ''}${f.USD.pl_pct.toFixed(2)}%` : 'No practice trades yet'}${f.INR ? ` · India: ${f.INR.pl_pct >= 0 ? '+' : ''}${f.INR.pl_pct.toFixed(2)}%` : ''}</div></div>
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
  modal(`<h2>Invite to ${esc(lg.name)}</h2><p class="t3 small" style="margin-top:-4px">They'll get an invite in their Friends inbox.</p><form id="iForm">${pickFriends(lg)}
    <div class="acts"><button type="button" class="btn quiet" id="iNo">Cancel</button><button class="btn primary" id="iGo">${icon('mail')}Send invites</button></div></form>`, w => {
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
  const cp = $('#fCopy', b); if (cp) cp.onclick = () => { navigator.clipboard?.writeText(FH.code); toast({ title: 'Friend code copied', level: 'ok' }); };
  const fa = $('#fAdd', b); if (fa) fa.onsubmit = async e => { e.preventDefault(); const c = fa.code.value.trim(); if (!c) return;
    try { await api('/api/friends/add', { body: { code: c } }); toast({ title: 'Friend added', level: 'ok' }); loadHub(); } catch (er) { toast({ title: er.message, level: 'warn' }); } };
}
