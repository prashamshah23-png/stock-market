/* Public pages: "try it as a guest", the contact form and the language switch. */
(function () {
  const langBtns = document.querySelectorAll('[data-lang]');
  const markLang = () => { const l = (typeof getLang === 'function' && getLang() === 'hi') ? 'hi' : 'en'; langBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l))); };
  langBtns.forEach(b => b.onclick = () => { if (typeof setLang === 'function') setLang(b.dataset.lang); markLang(); });
  markLang();

  const T = s => (window.spT ? window.spT(s) : s);
  let ft = null, ftAt = 0;
  const cfg = () => fetch('/api/auth/config').then(r => r.json()).then(c => { ft = c.ft; ftAt = Date.now(); }).catch(() => {});
  cfg();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const ready = async () => { if (!ft) await cfg(); const left = 2300 - (Date.now() - ftAt); if (left > 0) await wait(left); };
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-StockPulse': '1' }, body: JSON.stringify(body), credentials: 'same-origin' })
    .then(async r => { let j = {}; try { j = await r.json(); } catch (e) {} if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j; });

  const g = document.getElementById('tryGuest');
  if (g) g.onclick = async () => {
    g.disabled = true; const t = g.textContent; g.textContent = T('Opening…');
    try { await ready(); await post('/api/auth/guest', { ft, website: '' }); location.href = '/login#/watchlist'; }
    catch (e) { const m = document.getElementById('guestMsg'); if (m) m.textContent = e.message; g.disabled = false; g.textContent = t; }
  };

  const f = document.getElementById('contactForm');
  if (f) {
    const msg = document.getElementById('contactMsg'), btn = document.getElementById('contactBtn');
    const show = (cls, text) => { msg.className = 's-msg ' + cls; msg.textContent = text; };
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(j => { if (j && j.user && !j.user.guest) { if (!f.name.value) f.name.value = j.user.name || ''; if (!f.email.value) f.email.value = j.user.email || ''; } }).catch(() => {});
    f.onsubmit = async e => {
      e.preventDefault();
      if (!f.name.value.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim()) || f.text.value.trim().length < 5) { show('err', T('Please fill in your name, a valid email and a message.')); return; }
      btn.disabled = true; btn.textContent = T('Sending…');
      try {
        await ready();
        await post('/api/contact', { name: f.name.value.trim(), email: f.email.value.trim(), topic: f.topic.value, text: f.text.value.trim(), website: f.website.value, ft });
        f.reset(); show('ok', T('Thanks, your message was sent. We usually reply within a couple of days.'));
        cfg();
      } catch (er) { show('err', er.message); }
      btn.disabled = false; btn.textContent = T('Send message');
    };
  }
})();
