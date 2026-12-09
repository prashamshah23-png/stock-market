/* Keyboard and screen-reader help, shared by StockPulse and Practice trading.
   Pages are drawn by many small templates, so instead of patching each one, this file:
   - lets the keyboard reach and press clickable cards, rows and sort headers (Tab, then Enter or Space),
   - keeps Tab inside an open dialog, names the dialog after its heading, and puts focus back where it was,
   - after moving to another page, puts focus on that page's heading so screen readers announce it,
   - adds a "Skip to content" link, labels boxes that only had hint text, and describes charts,
   - tells screen readers which tab, filter or menu item is selected. */
(function () {
  const CLICKABLE = '[data-open]:not(button):not(a), .alert[data-sym], .alert[data-link], [data-sort]:not(button), th[data-k]';
  const INNER = 'a[href],button,input,select,textarea';
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const TOGGLES = '.seg button, .pp-side button, .chat-lang button, .fchip';
  const NAVS = 'nav a, .pp-nav a, .pp-tabbar a, .pp-moremenu a';
  const shown = el => !!(el && el.getClientRects().length);
  const pageKey = () => location.pathname + '#' + ((location.hash.match(/^#\/(\w+)/) || [])[1] || '');

  function prep(root) {
    if (!root || !root.querySelectorAll) return;
    const found = [...root.querySelectorAll(CLICKABLE)];
    if (root.matches && root.matches(CLICKABLE)) found.push(root);
    for (const el of found) {
      if (el.hasAttribute('tabindex')) continue;
      el.tabIndex = 0;
      if (!el.querySelector(INNER)) el.setAttribute('role', 'button');   // cards with their own buttons stay plain, but can still be reached
    }
    root.querySelectorAll('input[placeholder]:not([type=hidden]):not([aria-label]), textarea[placeholder]:not([aria-label])').forEach(i => {
      if (!(i.labels && i.labels.length) && !i.getAttribute('aria-labelledby')) i.setAttribute('aria-label', i.placeholder);
    });
    root.querySelectorAll('canvas:not([role])').forEach(c => {
      c.setAttribute('role', 'img');
      if (!c.getAttribute('aria-label')) {
        const h = c.closest('section,.panel,.modal')?.querySelector('h1,h2,h3');
        const T = s => (window.spT ? window.spT(s) : s);
        c.setAttribute('aria-label', h ? h.textContent.trim() + ' ' + T('(chart)') : T('Chart'));
      }
    });
    root.querySelectorAll('[role=tablist] > button:not([role])').forEach(b => b.setAttribute('role', 'tab'));
  }

  function syncState() {
    document.querySelectorAll('[role=tab]').forEach(b => { const v = String(b.classList.contains('on')); if (b.getAttribute('aria-selected') !== v) b.setAttribute('aria-selected', v); });
    document.querySelectorAll(TOGGLES).forEach(b => { if (b.getAttribute('role') === 'tab') return; const v = String(b.classList.contains('on')); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); });
    document.querySelectorAll(NAVS).forEach(a => { if (a.classList.contains('on')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.querySelectorAll('th[data-k]').forEach(th => { const t = th.textContent; th.setAttribute('aria-sort', /▲/.test(t) ? 'ascending' : /▼/.test(t) ? 'descending' : 'none'); });
  }

  // Enter or Space presses a clickable card, row or header, like a button
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target;
    if (!(el instanceof Element) || !el.matches(CLICKABLE)) return;
    if (e.key === 'Enter' && el.onkeydown) return;   // that one already handles Enter itself
    e.preventDefault();
    el.click();
  });

  // dialogs: Tab stays inside, the dialog is named after its heading, focus goes back afterwards
  const openDialog = () => [...document.querySelectorAll('[aria-modal="true"]')].filter(shown).pop();
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const d = openDialog(); if (!d) return;
    const f = [...d.querySelectorAll(FOCUSABLE)].filter(shown);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (!d.contains(a)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && (a === first || a === d)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });
  let lastOutside = null, dialogOpen = null;
  document.addEventListener('focusin', e => { if (e.target instanceof Element && !e.target.closest('[aria-modal="true"]')) lastOutside = e.target; });
  function checkDialog() {
    const d = openDialog();
    if (d && d !== dialogOpen) {
      dialogOpen = d;
      if (!d.getAttribute('aria-label') && !d.getAttribute('aria-labelledby')) {
        const h = d.querySelector('h1,h2,h3');
        if (h) { if (!h.id) h.id = 'dlgT' + Math.random().toString(36).slice(2, 8); d.setAttribute('aria-labelledby', h.id); }
      }
      if (!d.contains(document.activeElement)) { const f = [...d.querySelectorAll(FOCUSABLE)].find(shown); if (f) f.focus(); else { d.tabIndex = -1; d.focus(); } }
    } else if (!d && dialogOpen) {
      dialogOpen = null;
      const a = document.activeElement;
      if (!a || a === document.body) {
        if (lastOutside && lastOutside.isConnected && shown(lastOutside)) lastOutside.focus({ preventScroll: true });
        else focusHeading(true);
      }
    }
  }

  // after moving to another page, announce it by focusing its heading (not while someone is typing)
  function focusHeading(quiet) {
    const h = document.querySelector('main h1') || document.querySelector('main');
    if (!h || openDialog()) return;
    if (!h.hasAttribute('tabindex')) h.tabIndex = -1;
    h.focus({ preventScroll: !!quiet });
  }
  let lastPage = pageKey();
  addEventListener('hashchange', () => {
    const p = pageKey(); if (p === lastPage) return; lastPage = p;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    setTimeout(() => focusHeading(true), 40);
    setTimeout(syncState, 60);
  });

  const skip = document.createElement('a');
  skip.className = 'skip-link'; skip.href = '#'; skip.textContent = 'Skip to content';
  skip.addEventListener('click', e => { e.preventDefault(); focusHeading(false); });

  let pending = new Set(), queued = false;
  function flush() {
    queued = false;
    const items = pending; pending = new Set();
    items.forEach(n => { if (n.isConnected) prep(n); });
    syncState(); checkDialog();
    if (!skip.isConnected && document.body) document.body.prepend(skip);
  }
  function start() {
    prep(document.body); syncState();
    document.body.prepend(skip);
    new MutationObserver(muts => {
      let any = false;
      for (const m of muts) {
        m.addedNodes.forEach(n => { if (n.nodeType === 1) { pending.add(n); any = true; } });
        m.removedNodes.forEach(n => { if (n.nodeType === 1) any = true; });
      }
      if (any && !queued) { queued = true; setTimeout(flush, 30); }
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', () => setTimeout(syncState, 50), true);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
