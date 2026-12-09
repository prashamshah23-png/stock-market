/* Owner tools (backups, email, activity log), data labels, and the later "professional" batches. */
IC.db = '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/>';
IC.history = '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>';
IC.upload = '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>';

function fmtWhen(ts) { return ts ? new Date(ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'; }
function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }

/* ---------------------------------------------------------------- admin: backups, email, owner activity */
{ const _la2 = window.loadAdmin;
  window.loadAdmin = async function () {
    await _la2();
    const av = $('#adminView'); if (!av || $('#admBackup', av)) return;
    const html = `<section class="panel" style="margin-top:16px" id="admMsgs"><div class="panel-h"><h2>${icon('mail')}Messages</h2><span class="t3 small">from the contact form on the About page</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>
      <section class="panel" style="margin-top:16px" id="admBackup"><div class="panel-h"><h2>${icon('db')}Backups and email</h2><span class="t3 small">keep a copy of everything, and check email works</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>
      <section class="panel" style="margin-top:16px" id="admLog"><div class="panel-h"><h2>${icon('history')}Owner activity</h2><span class="t3 small">every change made from this page</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>`;
    const sec = [...$$('.panel', av)].find(p => /^Security/.test((($('.panel-h h2', p) || {}).textContent || '').trim()));
    if (sec) sec.insertAdjacentHTML('beforebegin', html); else av.insertAdjacentHTML('beforeend', html);
    paintMessages(); paintBackup(); paintAdminLog();
  }; }

let MSG_ALL = false;
async function paintMessages() {
  const box = $('#admMsgs .panel-b'); if (!box) return;
  let r; try { r = await api('/api/admin/messages'); } catch (e) { box.innerHTML = `<div class="help">${esc(e.message)}</div>`; return; }
  const h = $('#admMsgs .panel-h .t3'); if (h) h.textContent = r.open ? `${r.open} waiting for a reply` : 'from the contact form on the About page';
  const list = r.items.filter(i => MSG_ALL || !i.done);
  box.innerHTML = (list.length ? `<div class="cm-list">${list.slice(0, 30).map(i => `<article class="cm${i.done ? ' done' : ''}">
      <div class="cm-h"><b>${esc(i.name)}</b><span class="chip">${esc(r.topics[i.topic] || i.topic)}</span>${i.uid ? `<span class="t3 small">account #${i.uid}</span>` : ''}<span class="t3 small num" style="margin-left:auto">${fmtWhen(i.ts)}</span></div>
      <p class="cm-t">${esc(i.text)}</p>
      <div class="cm-a"><a class="btn sm" href="mailto:${encodeURIComponent(i.email)}?subject=${encodeURIComponent('Re: your message to StockPulse')}">${icon('mail')}Reply to ${esc(i.email)}</a>
        <button class="btn quiet sm" data-mdone="${esc(i.id)}" data-v="${i.done ? 0 : 1}">${i.done ? 'Mark as not done' : `${icon('check')}Mark as done`}</button></div></article>`).join('')}</div>`
    : `<div class="help">${r.items.length ? 'No messages waiting. ' : 'No messages yet. '}When someone uses the contact form, it shows up here and you get an alert.</div>`)
    + (r.items.some(i => i.done) ? `<button class="linkbtn" id="msgAll" style="margin-top:10px">${MSG_ALL ? 'Hide finished messages' : 'Show finished messages too'}</button>` : '');
  $$('[data-mdone]', box).forEach(b => b.onclick = async () => { b.disabled = true; try { await api('/api/admin/messages/done', { body: { id: b.dataset.mdone, done: b.dataset.v === '1' } }); } catch (e) { toast({ title: e.message, level: 'high' }); } paintMessages(); });
  const all = $('#msgAll', box); if (all) all.onclick = () => { MSG_ALL = !MSG_ALL; paintMessages(); };
}

async function paintBackup() {
  const box = $('#admBackup .panel-b'); if (!box) return;
  let b; try { b = await api('/api/admin/backup/status'); } catch (e) { box.innerHTML = `<div class="help">${esc(e.message)}</div>`; return; }
  const last = b.last ? `Last backup: <b>${fmtWhen(b.last.ts)}</b> (${b.last.how === 'email' ? `emailed to you${b.last.sent ? '' : ' — failed'}` : 'downloaded'}, ${fmtSize(b.last.size || 0)})` : 'No backup made yet.';
  box.innerHTML = `<div class="bk-grid">
    <div><div class="label">Backups</div><p class="t2 small" style="margin:6px 0 10px">${last}<br>${b.email_on ? 'A copy is emailed to you every day (without passwords).' : 'Turn on email (below) and a copy is emailed to you every day.'}
      ${b.counts.users} accounts, ${b.counts.alerts} alerts saved.</p>
      <div class="bk-acts"><a class="btn primary sm" href="/api/admin/backup" download>${icon('download')}Download full backup</a>
      <button class="btn sm" id="bkMail" ${b.email_on ? '' : 'disabled'}>${icon('mail')}Email me one now</button>
      <button class="btn quiet sm" id="bkRestore">${icon('upload')}Restore from a backup</button></div></div>
    <div><div class="label">Email</div><p class="t2 small" style="margin:6px 0 10px">${b.email_on ? '<span class="chip up">On</span> Password resets, welcome emails, alerts and backups are sent by email.' : '<span class="chip">Off</span> Not set up yet. Add <b class="mono">BREVO_API_KEY</b> and <b class="mono">EMAIL_FROM</b> in Render (Environment). Until then, password reset by email doesn\'t work.'}</p>
      <button class="btn sm" id="bkTest" ${b.email_on ? '' : 'disabled'}>${icon('mail')}Send me a test email</button></div></div>`;
  $('#bkMail').onclick = async e => { e.target.disabled = true; try { const r = await api('/api/admin/backup/email', { body: {} }); toast({ title: 'Backup emailed', body: `${fmtSize(r.size)} sent to your email.`, level: 'info' }); paintBackup(); paintAdminLog(); } catch (er) { toast({ title: 'Could not email the backup', body: er.message, level: 'high' }); e.target.disabled = false; } };
  $('#bkTest').onclick = async e => { e.target.disabled = true; try { const r = await api('/api/admin/email/test', { body: {} }); toast({ title: 'Test email sent', body: 'Check the inbox of ' + r.to + ' (and the spam folder).', level: 'info' }); paintAdminLog(); } catch (er) { toast({ title: 'Email did not send', body: er.message, level: 'high' }); } e.target.disabled = false; };
  $('#bkRestore').onclick = restoreDialog;
  setTimeout(() => { const a = $('#admBackup a[download]'); if (a) a.onclick = () => setTimeout(() => { paintBackup(); paintAdminLog(); }, 2500); }, 0);
}

function restoreDialog() {
  modal(`<h2>${icon('upload')}Restore from a backup</h2>
    <p class="t2">This <b>replaces everything</b> on the site with what's in the backup file: accounts, watchlists, alerts and practice accounts. Changes made after the backup was taken are lost. Everyone is signed out.</p>
    <p class="t2 small">If the backup came by email it has no passwords in it, so people sign in again with “Forgot password”.</p>
    <form id="rsForm"><input type="file" name="f" accept=".gz,.json,application/gzip,application/json" required style="margin:8px 0 12px">
      <label class="t3 small" for="rsTxt">Type RESTORE to confirm</label><input class="input" id="rsTxt" name="c" autocomplete="off" style="margin-top:4px">
      <div class="acts"><button type="button" class="btn quiet" id="rsNo">Cancel</button><button class="btn danger" id="rsGo">Restore now</button></div></form>`, w => {
    $('#rsNo', w).onclick = closeModal;
    $('#rsForm', w).onsubmit = e => {
      e.preventDefault(); const f = e.target.f.files[0]; if (!f) return;
      if (e.target.c.value.trim().toUpperCase() !== 'RESTORE') { toast({ title: 'Type RESTORE to confirm', level: 'warn' }); return; }
      const btn = $('#rsGo', w); btn.disabled = true; btn.textContent = 'Restoring…';
      const rd = new FileReader();
      rd.onload = async () => {
        try {
          const r = await api('/api/admin/restore', { body: { file: String(rd.result).split(',')[1] || '', confirm: 'RESTORE' } });
          closeModal();
          modal(`<h2>Restored</h2><p class="t2">${r.users} accounts were restored from the backup made ${fmtWhen(r.made)}. The site restarts now: wait a minute, then sign in again.</p><div class="acts"><button class="btn primary" onclick="location.reload()">Reload</button></div>`);
        } catch (er) { toast({ title: 'Restore failed', body: er.message, level: 'high' }); btn.disabled = false; btn.textContent = 'Restore now'; }
      };
      rd.readAsDataURL(f);
    };
  });
}

async function paintAdminLog() {
  const box = $('#admLog .panel-b'); if (!box) return;
  let r; try { r = await api('/api/admin/log'); } catch (e) { box.innerHTML = `<div class="help">${esc(e.message)}</div>`; return; }
  box.innerHTML = r.items.length ? `<div class="alog">${r.items.slice(0, 40).map(i => `<div class="alog-i"><span class="t3 small num">${fmtWhen(i.ts)}</span><span>${esc(i.what)}</span><span class="t3 small">${esc(i.who)}</span></div>`).join('')}</div>`
    : '<div class="help">Nothing yet. Suspensions, switches, announcements, gifts, backups and restores will be listed here.</div>';
}

/* ---------------------------------------------------------------- where prices come from */
{ const _pdh = window.paintDrawerHead;
  window.paintDrawerHead = function () {
    _pdh();
    const kv = $('#dkv'); if (!kv || !openSym) return;
    const q = (S.quotes || []).find(x => x.symbol === openSym) || (S.indexes || []).find(x => x.symbol === openSym) || (window.EXTRA_Q || {})[openSym] || {};
    let el = $('#dsrc'); if (!el) { kv.insertAdjacentHTML('afterend', '<div class="dsrc t3 small" id="dsrc"></div>'); el = $('#dsrc'); }
    const t = q.ptime ? new Date(q.ptime * 1000).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : null;
    el.innerHTML = `${icon('clock')}${t ? `Last price ${t}` : 'Latest price'} · from Yahoo Finance · may be up to 15 minutes late · <a href="/about#data">About our data</a>`;
  }; }

/* ---------------------------------------------------------------- getting-started checklist */
const START_GO = {
  save: () => typeof showUpgrade === 'function' && showUpgrade(),
  watch: () => { const i = $('#addInput'); if (i) { i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus(); } },
  alert: () => { const s = S && S.watchlist && S.watchlist.find(w => !w.symbol.startsWith('^')); if (s) openDrawer(s.symbol); else START_GO.watch(); },
  notify: () => go('settings'),
  paper: () => { location.href = '/paper'; },
  friend: () => go('friends'),
};
const START_BTN = { save: 'Save account', watch: 'Add stocks', alert: 'Set an alert', notify: 'Turn on', paper: 'Try it', friend: 'Find friends' };
async function paintStart(slot) {
  let r; try { r = await api('/api/start'); } catch (e) { return; }
  if (!r.show || !document.body.contains(slot)) { slot.innerHTML = ''; return; }
  const next = r.steps.find(s => !s.done);
  slot.innerHTML = `<section class="panel start" aria-labelledby="startH"><div class="start-h">
      <div><h2 id="startH">Get started with StockPulse</h2><div class="t3 small">${r.done} of ${r.total} done</div></div>
      <div class="start-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${r.total}" aria-valuenow="${r.done}" aria-label="Steps done"><i style="width:${Math.round(r.done / r.total * 100)}%"></i></div>
      <button class="btn quiet sm" id="startHide">Hide</button></div>
    <ol class="start-l">${r.steps.map(s => `<li class="${s.done ? 'done' : ''}${s === next ? ' next' : ''}">
      <span class="start-c" aria-hidden="true">${s.done ? icon('check') : ''}</span>
      <div class="start-t"><b>${esc(s.title)}</b>${s.done ? '<span class="sr-only"> (done)</span>' : `<span class="t3 small">${esc(s.text)}</span>
        <button class="btn ${s === next ? 'primary' : ''} sm" data-start="${s.key}">${START_BTN[s.key] || 'Go'}</button>`}</div></li>`).join('')}</ol></section>`;
  $$('[data-start]', slot).forEach(b => b.onclick = () => (START_GO[b.dataset.start] || (() => {}))());
  $('#startHide', slot).onclick = async () => { slot.innerHTML = ''; try { await api('/api/start/hide', { body: {} }); } catch (e) {} toast({ title: 'Checklist hidden', body: 'Everything on it is still in the menu.' }); };
}
{ const _pw = window.paintWatchlist;
  window.paintWatchlist = function () {
    const r = _pw.apply(this, arguments);
    const slot = $('#startSlot');
    if (slot && !slot.dataset.on) { slot.dataset.on = '1'; paintStart(slot); }
    return r;
  }; }

/* ---------------------------------------------------------------- loading shimmer instead of "Loading…" */
const SKEL_HTML = n => `<div class="skel-list" aria-hidden="true">${Array.from({ length: n }, () => '<div class="skel-row"><i class="skel sk-a"></i><i class="skel sk-b"></i></div>').join('')}</div><span class="sr-only">Loading</span>`;
function skelify(node) {
  const els = node.matches && node.matches('.empty,.help') ? [node] : [];
  if (node.querySelectorAll) els.push(...node.querySelectorAll('.empty,.help'));
  for (const el of els) if (!el.childElementCount && /^(Loading…|लोड हो रहा है…)$/.test(el.textContent.trim())) { el.classList.add('skel-host'); el.setAttribute('role', 'status'); el.innerHTML = SKEL_HTML(el.classList.contains('help') ? 2 : 3); }
}
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) skelify(n); }).observe(document.documentElement, { childList: true, subtree: true });
