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
    const html = `<section class="panel" style="margin-top:16px" id="admBackup"><div class="panel-h"><h2>${icon('db')}Backups and email</h2><span class="t3 small">keep a copy of everything, and check email works</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>
      <section class="panel" style="margin-top:16px" id="admLog"><div class="panel-h"><h2>${icon('history')}Owner activity</h2><span class="t3 small">every change made from this page</span></div><div class="panel-b"><div class="help">Loading…</div></div></section>`;
    const sec = [...$$('.panel', av)].find(p => /^Security/.test((($('.panel-h h2', p) || {}).textContent || '').trim()));
    if (sec) sec.insertAdjacentHTML('beforebegin', html); else av.insertAdjacentHTML('beforeend', html);
    paintBackup(); paintAdminLog();
  }; }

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
