/* Feature pop-ups for both sites (a different feature each time someone opens the site),
   and the "Ask me" guide chat on the practice-trading site. Loaded after app.js / paper.js. */
(() => {
  const PAPER = location.pathname.startsWith('/paper');
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = n => (typeof icon === 'function' ? icon(n) : '');
  const get = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // ---------------------------------------------------------------- the features to show off, one per visit
  const MAIN_TIPS = [
    { id: 'paper', special: 'paper' },
    { id: 'install', special: 'install' },
    { id: 'alert', icon: 'bell', title: 'Get told the moment a price moves', text: 'Open any stock and set a price alert. StockPulse watches it all day and tells you on your phone, by Telegram or by email.', go: '#/watchlist', btn: 'Set an alert' },
    { id: 'ideas', icon: 'zap', title: 'See today’s buy ideas', text: 'Ideas scores stocks on trend, momentum, news and analysts every day and shows the best-rated ones, with the reasons.', go: '#/opportunities', btn: 'Show me the ideas' },
    { id: 'friends', icon: 'user', title: 'Compete with your friends', text: 'Make a private league, invite friends with a code, and see who grows their practice money the most each week.', go: '#/friends', btn: 'Open Friends' },
    { id: 'compare', icon: 'bars', title: 'Compare stocks side by side', text: 'Put up to 4 stocks next to each other: price moves, how bumpy they are, valuation and dividends.', go: '#/tools/compare', btn: 'Compare stocks' },
    { id: 'screener', icon: 'search', title: 'Find stocks with the screener', text: 'Filter by P/E, RSI, size, dividend and how far below the high a stock is, then sort the results.', go: '#/tools/screener', btn: 'Open the screener' },
    { id: 'earnings', icon: 'calendar', title: 'Never miss results day', text: 'The earnings calendar shows when the companies you follow report, and can remind you the day before.', go: '#/markets/earnings', btn: 'See the calendar' },
    { id: 'goals', icon: 'target', title: 'Set a money goal', text: 'Tell StockPulse what you are saving for and by when. It works out how much to put away each month.', go: '#/portfolio/goals', btn: 'Set a goal' },
    { id: 'sip', icon: 'gauge', title: 'Try the SIP calculator', text: 'See what a monthly SIP could grow to over 5, 10 or 20 years, and how much of it is growth.', go: '#/tools/calc', btn: 'Open the calculator' },
    { id: 'learn', icon: 'book', title: 'Learn investing in 10 short lessons', text: 'From “what is a share?” to stop-losses and diversification, with quick quizzes and real-life examples.', go: '#/tools/learn', btn: 'Start learning' },
    { id: 'guide', icon: 'activity', title: 'Ask the guide anything', text: 'The “Ask me” button in the corner answers questions about stocks, prices and how to use StockPulse.', act: 'chat', btn: 'Ask a question' },
    { id: 'hindi', icon: 'globe', title: 'StockPulse in Hindi', text: 'The whole site now works in Hindi too. Switch language any time in Settings.', go: '#/settings', btn: 'Open Settings' },
  ];
  const PAPER_TIPS = [
    { id: 'options', icon: 'chart', title: 'Try options with pretend money', text: 'Buy calls and puts on US stocks and see how options really behave, without risking anything.', go: '#/options', btn: 'Try options' },
    { id: 'stop', icon: 'shield', title: 'Protect a trade with a stop-loss', text: 'A stop-loss or trailing stop sells for you automatically if the price falls too far. A bracket order adds a profit target too.', go: '#/trade', btn: 'Place an order' },
    { id: 'challenge', icon: 'trophy', title: 'Enter this week’s challenge', text: 'Make at least one trade this week to join. The best % return from Monday to Sunday wins.', go: '#/leaders', btn: 'See the leaderboard' },
    { id: 'league', icon: 'medal', title: 'Start a league with friends', text: 'Invite friends with a code and compete every week. You can even send each other practice money as gifts.', go: '#/friends', btn: 'Open Friends' },
    { id: 'replay', icon: 'clock', title: 'Trade through a real crash', text: 'Replay lets you trade through famous market crashes day by day, at the real prices of the time.', go: '#/replay', btn: 'Start a replay' },
    { id: 'journal', icon: 'book', title: 'Keep a trading diary', text: 'Write down why you bought. Later you can check which reasons actually worked.', go: '#/journal', btn: 'Open the diary' },
    { id: 'report', icon: 'target', title: 'Get your trade review', text: 'After a few closed trades, the report shows your win rate, best and worst trades, and tips to improve.', go: '#/report', btn: 'See my report' },
    { id: 'india', icon: 'globe', title: 'Practise with Indian stocks', text: 'Switch to the India account for ₹1,00,000 of practice money to trade NSE and BSE stocks.', act: 'india', btn: 'Switch to India' },
    { id: 'guide', icon: 'help', title: 'Ask the guide while you trade', text: 'Not sure what a limit order or P/E is? The “Ask me” button in the corner explains it.', act: 'chat', btn: 'Ask a question' },
  ];

  // ---------------------------------------------------------------- show one when the site is opened
  const ready = () => {
    try {
      if (document.visibilityState !== 'visible' || $('#modal') || $('#tour') || $('#drawer') || $('#chat')) return false;
      if (PAPER) return typeof ME !== 'undefined' && ME && typeof P !== 'undefined' && P && !$('.pp-auth');
      return typeof ME !== 'undefined' && ME && typeof S !== 'undefined' && S && get('sp_tour_done', '') === '1' && (typeof promoBusy === 'undefined' || !promoBusy);
    } catch { return false; }
  };
  function close() { $('#modal')?.remove(); if (!PAPER && typeof promoBusy !== 'undefined') promoBusy = false; }
  function showTip(t) {
    const w = document.createElement('div'); w.className = 'modal-wrap'; w.id = 'modal';
    w.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="tipH"><div class="promo">
      <div class="promo-art tip-art">${ico(t.icon)}<div><b>${PAPER ? 'New in practice trading' : 'Try something new'}</b><span>${PAPER ? 'StockPulse Paper' : 'StockPulse'}</span></div></div>
      <h2 id="tipH">${esc(t.title)}</h2><p class="t2">${esc(t.text)}</p>
      <div class="acts"><button class="btn primary big" id="tipGo">${esc(t.btn)}</button><button class="btn quiet" id="tipNo">Not now</button></div></div></div>`;
    w.onclick = e => { if (e.target === w) close(); };
    document.body.append(w);
    $('#tipNo', w).onclick = close;
    $('#tipGo', w).onclick = () => {
      close();
      if (t.act === 'chat') return PAPER ? openChat() : (typeof toggleChat === 'function' && !$('#chat') && toggleChat());
      if (t.act === 'india') { const b = [...document.querySelectorAll('button')].find(x => /₹/.test(x.textContent) && /India|भारत/.test(x.textContent)); location.hash = '#/home'; setTimeout(() => b && b.click(), 300); return; }
      location.hash = t.go;
    };
    $('#tipGo', w).focus();
  }
  function pickAndShow() {
    const key = PAPER ? 'sp_tip_paper' : 'sp_tip_main';
    let list = PAPER ? PAPER_TIPS : MAIN_TIPS;
    list = list.filter(t => !(t.special === 'install' && standalone()) && !(t.act === 'chat' && $('#chatFab')?.classList.contains('hidden')));
    let i = (+get(key, '0') || 0) % list.length;
    set(key, String(i + 1));                 // next visit shows the next feature
    const t = list[i];
    if (t.special === 'install' && typeof showInstallPromo === 'function') return showInstallPromo();
    if (t.special === 'paper' && typeof showPaperPromo === 'function') return showPaperPromo();
    if (!t.special) showTip(t);
  }
  const SHOWN = PAPER ? 'sp_tip_shown_paper' : 'sp_tip_shown_main';
  let tries = 0, sawTour = false;
  const tick = setInterval(() => {
    if (++tries > 60) return clearInterval(tick);          // give up after about 2 minutes
    try { if (sessionStorage.getItem(SHOWN)) return clearInterval(tick); } catch {}
    if ($('#tour')) sawTour = true;
    if (sawTour && !$('#tour')) { clearInterval(tick); return; }   // brand-new visitors just had the welcome tour: that's enough for one visit
    if (tries < 2 || !ready()) return;                     // let the page settle first
    clearInterval(tick);
    try { sessionStorage.setItem(SHOWN, '1'); } catch {}   // once per visit, not on every reload
    if (!PAPER && typeof promoBusy !== 'undefined') promoBusy = true;
    pickAndShow();
  }, 2000);

  if (!PAPER) return;

  // ---------------------------------------------------------------- guide chat on the practice-trading site
  const IMG = '/guide-suit.webp';
  let CHAT = (() => { try { return JSON.parse(sessionStorage.getItem('sp_chat') || '[]'); } catch { return []; } })();
  const save = () => { try { sessionStorage.setItem('sp_chat', JSON.stringify(CHAT.slice(-30))); } catch {} };
  let busy = false;
  function mount() {
    if ($('#chatFab') || typeof ME === 'undefined' || !ME || $('.pp-auth')) return;
    const fab = document.createElement('button');
    fab.id = 'chatFab'; fab.className = 'chat-fab'; fab.setAttribute('aria-label', 'Ask the StockPulse guide');
    fab.innerHTML = `<img src="${IMG}" alt=""><span>Ask me</span>`;
    fab.onclick = () => ($('#chat') ? $('#chat').remove() : openChat());
    document.body.append(fab);
  }
  setInterval(() => { mount(); if ($('.pp-auth')) { $('#chatFab')?.remove(); $('#chat')?.remove(); } }, 1500);
  function openChat() {
    if ($('#chat')) return;
    const c = document.createElement('section'); c.id = 'chat'; c.className = 'chat'; c.setAttribute('aria-label', 'Chat with the StockPulse guide');
    const sugg = ['What is a stop-loss?', 'What is a limit order?', 'How do options work?', 'How does the weekly challenge work?', 'Price of Apple', 'What is P/E?'];
    c.innerHTML = `<header><img src="${IMG}" alt="" class="guide-face"><div style="flex:1;min-width:0"><b>StockPulse guide</b><div class="t3 small">Trading words, prices and how practice trading works</div></div>
        <button class="btn quiet sm icon" id="chatX" aria-label="Close chat">${ico('x')}</button></header>
      <div class="chat-log" id="chatLog" aria-live="polite"></div>
      <div class="chat-sugg" id="chatSugg">${sugg.map(q => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <form id="chatForm"><input class="input" name="q" placeholder="Ask about a stock or how to trade…" autocomplete="off" maxlength="500" aria-label="Your question"><button class="btn primary icon" aria-label="Send"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></form>
      <p class="chat-note">Practice money only. Not financial advice. The guide never trades for you.</p>`;
    document.body.append(c);
    $('#chatX').onclick = () => c.remove();
    c.querySelectorAll('#chatSugg [data-q]').forEach(b => b.onclick = () => send(b.dataset.q));
    $('#chatForm').onsubmit = e => { e.preventDefault(); const v = e.target.q.value.trim(); if (v) { e.target.q.value = ''; send(v); } };
    paint();
    $('#chatForm').q.focus();
  }
  // replies: **bold**, "- " bullets, and links to StockPulse pages ("#/x" means the main app here)
  function fmt(s) {
    const inline = t => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/\[([^\]]{1,60})\]\(((?:#\/|\/paper)[A-Za-z0-9\/#,._=^-]{0,80})\)/g, (_, txt, href) => `<a href="${href.startsWith('#') ? '/' + href : href}" class="chatlink">${txt}</a>`);
    let out = '', list = false;
    for (const l of String(s || '').split('\n')) {
      const b = l.match(/^\s*[-•]\s+(.*)$/);
      if (b) { if (!list) { out += '<ul>'; list = true; } out += `<li>${inline(b[1])}</li>`; continue; }
      if (list) { out += '</ul>'; list = false; }
      out += (out && !out.endsWith('</ul>') ? '<br>' : '') + inline(l);
    }
    return out + (list ? '</ul>' : '');
  }
  function paint(typing) {
    const log = $('#chatLog'); if (!log) return;
    const name = ME && !ME.guest && ME.name ? ' ' + esc(String(ME.name).split(' ')[0]) : '';
    log.innerHTML = `<div class="msg bot">Hi${name}! I can explain trading words, look up prices and show you how practice trading works. What would you like to know?</div>`
      + CHAT.map(m => `<div class="msg ${m.role === 'user' ? 'me' : 'bot'}">${m.role === 'user' ? esc(m.content) : fmt(m.content)}</div>`).join('')
      + (typing ? '<div class="msg bot typing"><i></i><i></i><i></i></div>' : '');
    $('#chatSugg')?.classList.toggle('hidden', CHAT.length > 0);
    log.scrollTop = log.scrollHeight;
  }
  async function send(text) {
    if (busy) return;
    busy = true; CHAT.push({ role: 'user', content: text }); save(); paint(true);
    try {
      const r = await fetch('/api/assistant', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-StockPulse': '1' },
        body: JSON.stringify({ messages: CHAT.slice(-12), lang: get('sp_lang', 'en') === 'hi' ? 'hi' : 'en', where: 'paper' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Something went wrong');
      CHAT.push({ role: 'assistant', content: j.reply });
    } catch (e) { CHAT.push({ role: 'assistant', content: 'Sorry, I couldn’t answer just now (' + e.message + '). Please try again.' }); }
    busy = false; save(); paint();
  }
})();
