/* StockPulse batch 4: explain this chart, today in 3 lines, voice + Hindi in the guide chat,
   learning path with levels, spot-the-mistake scenarios and certificates. Loaded after more2.js. */
'use strict';
IC.chart = IC.bars; IC.pulse = IC.activity;
IC.mic = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>';
IC.speaker = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>';
IC.award = '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>';
IC.lock = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>';
IC.spark = '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>';

/* ---------------------------------------------------------------- explain this chart */
{ const _od5 = window.openDrawer;
  window.openDrawer = function (sym) { _od5(sym);
    const d = $('#drawer'); if (!d) return;
    const hb = $('#histBtn', d);
    if (hb && !$('#explBtn', d)) hb.insertAdjacentHTML('afterend', `<button class="tog" id="explBtn" title="What is this chart telling me, in plain words?">${icon('spark')}Explain</button>`);
    const eb = $('#explBtn', d); if (eb) eb.onclick = () => explainChart(sym);
  }; }
async function explainChart(sym) {
  modal(`<h2>${icon('spark')} What this chart says</h2><div id="explBody"><div class="empty">Reading the chart…</div></div><div class="acts"><button class="btn" id="explX">Close</button></div>`, w => { $('#explX', w).onclick = closeModal; });
  let r; try { r = await api('/api/explain/' + encodeURIComponent(sym)); } catch (e) { const b = $('#explBody'); if (b) b.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const b = $('#explBody'); if (!b) return;
  b.innerHTML = `<p class="expl-head">${esc(r.headline)}</p>
    <div class="expl">${r.points.map(p => `<div class="expl-row">${icon(p.icon)}<div><b>${esc(p.title)}</b><p>${esc(p.text)}</p></div></div>`).join('')}</div>
    ${r.note ? `<p class="note">${esc(r.note)} Not financial advice.</p>` : ''}
    ${'speechSynthesis' in window ? `<button class="btn sm" id="explSay">${icon('speaker')}Read it to me</button>` : ''}`;
  const say = $('#explSay'); if (say) say.onclick = () => speak(r.headline + '. ' + r.points.map(p => p.text).join(' '));
}

/* ---------------------------------------------------------------- read aloud */
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
  u.lang = /[ऀ-ॿ]/.test(text) ? 'hi-IN' : 'en-IN'; u.rate = 1;
  speechSynthesis.speak(u);
}

/* ---------------------------------------------------------------- today in 3 lines (inside the briefing card) */
let TODAY3 = { t: 0, r: null, busy: false };
async function paintToday3() {
  const brief = $('#brief .brief'); if (!brief) return;
  if (!TODAY3.r || Date.now() - TODAY3.t > 300000) {
    if (TODAY3.busy) return; TODAY3.busy = true;
    try { TODAY3.r = await api('/api/today'); TODAY3.t = Date.now(); } catch { TODAY3.busy = false; return; }
    TODAY3.busy = false;
  }
  const b2 = $('#brief .brief'); if (!b2 || !TODAY3.r.lines.length) return;
  const html = `<div class="today3" id="today3"><div class="today3-h"><span class="label">Today in 3 lines</span>${'speechSynthesis' in window ? `<button class="btn quiet sm" id="t3Say" title="Read it aloud">${icon('speaker')}Listen</button>` : ''}</div>
    ${TODAY3.r.lines.map(l => `<p>${icon(l.icon)}<span>${esc(l.text)}</span></p>`).join('')}</div>`;
  const old = $('#today3', b2);
  if (old) old.outerHTML = html; else $('.brief-h', b2).insertAdjacentHTML('afterend', html);
  const s = $('#t3Say'); if (s) s.onclick = () => speak(TODAY3.r.lines.map(l => l.text).join(' '));
}
{ const _pb = window.paintBriefing;
  window.paintBriefing = function () { _pb(); paintToday3(); }; }
setInterval(() => { if ($('#brief .brief') && !$('#today3')) paintToday3(); }, 2000);

/* ---------------------------------------------------------------- guide chat: voice questions, Hindi answers, read aloud */
const chatLang = () => store.get('sp_chat_lang', getLang() === 'hi' ? 'hi' : 'en');
{ const _tc = window.toggleChat;
  window.toggleChat = function () { _tc();
    const c = $('#chat'); if (!c) return;
    const x = $('#chatX', c);
    x.insertAdjacentHTML('beforebegin', `<div class="chat-lang" role="group" aria-label="Answer language"><button data-cl="en">EN</button><button data-cl="hi">हिं</button></div>`);
    const paintLang = () => $$('[data-cl]', c).forEach(b => b.classList.toggle('on', b.dataset.cl === chatLang()));
    $$('[data-cl]', c).forEach(b => b.onclick = () => { store.set('sp_chat_lang', b.dataset.cl); paintLang(); $('#chatForm').q.placeholder = b.dataset.cl === 'hi' ? 'हिंदी या अंग्रेज़ी में पूछें…' : 'Ask anything about StockPulse or a stock…'; });
    paintLang();
    if (chatLang() === 'hi') $('#chatForm').q.placeholder = 'हिंदी या अंग्रेज़ी में पूछें…';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const f = $('#chatForm'); f.querySelector('button').insertAdjacentHTML('beforebegin', `<button type="button" class="btn icon" id="chatMic" aria-label="Ask by voice" title="Ask by voice">${icon('mic')}</button>`);
      let rec = null;
      $('#chatMic').onclick = () => {
        if (rec) { rec.stop(); return; }
        rec = new SR(); rec.lang = chatLang() === 'hi' ? 'hi-IN' : 'en-IN'; rec.interimResults = true; rec.maxAlternatives = 1;
        const mic = $('#chatMic'); mic.classList.add('rec'); f.q.placeholder = chatLang() === 'hi' ? 'सुन रहा हूँ…' : 'Listening… speak now';
        let final = '';
        rec.onresult = e => { let t = ''; for (const r of e.results) { t += r[0].transcript; if (r.isFinal) final = t; } f.q.value = t; };
        rec.onerror = e => { if (e.error === 'not-allowed') toast({ title: 'Microphone blocked', body: 'Allow the microphone for this site in your browser to ask by voice.', level: 'warn' }); };
        rec.onend = () => { mic.classList.remove('rec'); rec = null; f.q.placeholder = chatLang() === 'hi' ? 'हिंदी या अंग्रेज़ी में पूछें…' : 'Ask anything about StockPulse or a stock…';
          const v = (final || f.q.value).trim(); if (v) { f.q.value = ''; sendChat(v, true); } };
        try { rec.start(); } catch { mic.classList.remove('rec'); rec = null; }
      };
    }
  }; }
let HI_NOTE = false;
window.sendChat = async function (text, spoken) {
  if (chatBusy) return;
  chatBusy = true; CHAT.push({ role: 'user', content: text }); saveChat(); paintChat(true);
  const lang = chatLang();
  try {
    const r = await api('/api/assistant', { body: { messages: CHAT.slice(-12), lang } });
    let reply = r.reply;
    if (lang === 'hi' && !r.ai && !HI_NOTE) { HI_NOTE = true; reply += '\n\n(हिंदी जवाब AI सहायक चालू होने पर मिलेंगे। अभी जवाब अंग्रेज़ी में है। Hindi answers start once the AI helper is switched on.)'; }
    CHAT.push({ role: 'assistant', content: reply });
    if (spoken) setTimeout(() => speak(r.reply), 50);
  } catch (e) { CHAT.push({ role: 'assistant', content: 'Sorry, I couldn’t answer just now (' + e.message + '). Please try again.' }); }
  chatBusy = false; saveChat(); paintChat();
};
{ const _pc = window.paintChat;
  window.paintChat = function (typing) { _pc(typing);
    if (!('speechSynthesis' in window)) return;
    const log = $('#chatLog'); if (!log) return;
    const bots = $$('.msg.bot:not(.typing)', log);
    bots.slice(1).forEach((m, k) => { const msg = CHAT.filter(x => x.role === 'assistant')[k]; if (!msg) return;
      const b = document.createElement('button'); b.className = 'msg-say'; b.title = 'Read aloud'; b.setAttribute('aria-label', 'Read this answer aloud'); b.innerHTML = icon('speaker');
      b.onclick = () => speak(msg.content); m.append(b); });
  }; }

/* ---------------------------------------------------------------- more lessons */
LESSONS.push(
  { id: 'funds', title: 'Mutual funds and ETFs', sub: 'Let a fund pick for you',
    body: `<p>A <b>mutual fund</b> pools money from lots of people and a manager invests it in many shares or bonds. You own units of the fund, not the shares directly.</p>
      <p>An <b>index fund</b> just copies an index like NIFTY 50 or the S&amp;P 500. No star manager, so fees are low, and over long periods most actively managed funds fail to beat it.</p>
      <p>An <b>ETF</b> (exchange-traded fund) is a fund that trades on the stock exchange like a share, so its price moves all day. SPY and NIFTYBEES are examples.</p>
      <p>Watch the <b>expense ratio</b>: the yearly fee. 0.1% vs 1.5% sounds small, but over 20 years it can eat a big part of your gains.</p><p>Track funds you own in <a href="#/tools/funds">Tools → Mutual funds</a>.</p>`,
    quiz: [{ q: 'An index fund…', o: ['copies an index like NIFTY 50', 'guarantees profit', 'only holds one company'], a: 0, why: 'It simply holds what the index holds.' },
      { q: 'Fund A charges 0.1% a year, fund B 1.5%. Same holdings. Which is better for you?', o: ['A', 'B', 'No difference'], a: 0, why: 'Lower fees mean more of the return stays with you.' }] },
  { id: 'orders', title: 'Order types', sub: 'Market, limit, stop-loss and trailing stop',
    body: `<p>A <b>market order</b> buys or sells right now at whatever the current price is.</p>
      <p>A <b>limit order</b> sets the worst price you’ll accept: “buy only if it drops to ₹500”. It may never fill if the price doesn’t get there.</p>
      <p>A <b>stop-loss order</b> sells automatically if the price falls to a level you set, to cap a loss.</p>
      <p>A <b>trailing stop</b> is a stop-loss that moves up as the price rises, e.g. always 10% below the highest price since you bought. It protects profits without you watching all day.</p>
      <p>Try all four in <a href="/paper">Practice trading</a>.</p>`,
    quiz: [{ q: 'You want to buy only if the price falls to ₹480. Which order?', o: ['Market', 'Limit', 'Trailing stop'], a: 1, why: 'A limit order waits for your price.' },
      { q: 'A 10% trailing stop on a share that rose from ₹100 to ₹150 would sell at about…', o: ['₹90', '₹135', '₹150'], a: 1, why: '10% below the highest price (₹150) is ₹135.' }] },
  { id: 'short', title: 'Short selling', sub: 'Betting that a price will fall',
    body: `<p><b>Shorting</b> means selling a share you don’t own (borrowed from your broker), hoping to buy it back cheaper later. The difference is your profit.</p>
      <p>Example: you short at ₹200 and buy back (“cover”) at ₹150. You make ₹50 a share. If it rises to ₹260 instead, you lose ₹60.</p>
      <p>The danger: a price can only fall to zero, but it can rise without limit. So a short’s possible loss has <b>no ceiling</b>.</p>
      <p>Brokers make you keep extra cash aside (margin) while you’re short. Beginners usually avoid it. You can try it safely in <a href="/paper">Practice trading</a>.</p>`,
    quiz: [{ q: 'You short at ₹300 and cover at ₹240. You…', o: ['make ₹60 a share', 'lose ₹60 a share', 'break even'], a: 0, why: 'Sold high, bought back low: 300 − 240 = 60.' },
      { q: 'Why is shorting riskier than buying?', o: ['Losses can be unlimited', 'It has higher fees', 'It is illegal'], a: 0, why: 'A price can keep rising forever, so the loss has no cap.' }] },
  { id: 'results', title: 'Results day and the news', sub: 'Why prices jump on earnings',
    body: `<p>Every quarter companies publish <b>results</b> (earnings): sales, profit, and what they expect next.</p>
      <p>The price moves on how results compare to <b>what people expected</b>, not on whether profit went up. A company can report record profit and still fall if analysts hoped for more.</p>
      <p>Big news (a new product, a lawsuit, a government rule) works the same way. By the time it’s in the headlines, the price has often already moved.</p>
      <p>See who reports this week on <a href="#/markets/earnings">Markets → Earnings</a>.</p>`,
    quiz: [{ q: 'Profit rose 20%, but experts expected 30%. The price will most likely…', o: ['rise', 'fall', 'not move'], a: 1, why: 'It missed expectations, which is what the price reacts to.' },
      { q: 'When big news hits the headlines, the price has often…', o: ['already moved', 'not reacted yet', 'stopped trading'], a: 0, why: 'Markets react within seconds.' }] }
);

/* learning path: three levels, in order */
const LPATH = [
  { id: 'beg', name: 'Beginner', sub: 'The basics of shares and funds', ids: ['stock', 'index', 'sip', 'dividend', 'funds'] },
  { id: 'mid', name: 'Intermediate', sub: 'Reading charts and prices', ids: ['charts', 'pe', 'rsi', 'ipo', 'orders'] },
  { id: 'adv', name: 'Advanced', sub: 'Risk, shorting and the news', ids: ['diversify', 'risk', 'short', 'results'] },
];
{ const order = LPATH.flatMap(l => l.ids); LESSONS.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99)); }
const learnDone = () => new Set((store.get('sp_learn', '') || '').split(',').filter(Boolean));
const learnScores = () => { try { return JSON.parse(store.get('sp_learn_sc', '{}')) || {}; } catch { return {}; } };
const levelDone = (lv, done) => lv.ids.every(id => done.has(id));
const levelOpen = (k, done) => k === 0 || levelDone(LPATH[k - 1], done);

/* spot-the-mistake scenarios */
const SCENES = [
  { id: 'tip', title: 'The WhatsApp tip', story: 'Ravi gets a message in a stock group: “XYZ will double this week, buy now!” He has never heard of XYZ. He puts half his savings in within ten minutes.',
    o: ['He should have waited for the price to drop first', 'He acted on an unknown tip without checking anything, and bet too much on one stock', 'He should have bought a bit more'], a: 1,
    why: 'Tips promising quick doubles are often “pump and dump” scams. Never put a big part of your savings into one stock you haven’t looked into.' },
  { id: 'average', title: 'Doubling down', story: 'Meera bought a share at ₹500. It fell to ₹350, then ₹250. Each time she bought more “to lower her average”, without checking why it was falling. It’s now 60% of her money.',
    o: ['She should have sold everything at ₹500', 'She kept adding to a falling stock without a reason and let it grow too big', 'Nothing, averaging down always works'], a: 1,
    why: 'Buying more of a loser can work, but only if the reason you bought still holds. Letting one stock become most of your money is the real danger.' },
  { id: 'panic', title: 'The panic sale', story: 'The market drops 8% in a week on scary news. Aman sells all his index funds, which he’d planned to hold for 15 years. Two months later the market is back above where it was.',
    o: ['He sold long-term investments in a short-term panic', 'He should have bought single stocks instead', 'Index funds are always a mistake'], a: 0,
    why: 'Drops like this happen often. If your plan is 15 years, a bad week usually shouldn’t change it. Selling in a panic locks in the loss.' },
  { id: 'nostop', title: 'No exit plan', story: 'Priya buys a share for a quick trade, planning to sell if it falls 5%. It falls 5%, then 10%, then 25%. She keeps thinking “it’ll come back”.',
    o: ['She picked the wrong stock', 'She didn’t stick to her own exit plan (a stop-loss would have done it for her)', 'She should never trade'], a: 1,
    why: 'A plan only helps if you follow it. A stop-loss order sells automatically, so emotions can’t get in the way.' },
  { id: 'fomo', title: 'Chasing the rocket', story: 'A coin has gone up 300% in a month and everyone is talking about it. Karan buys at the top because he doesn’t want to miss out. It falls 50% the next month.',
    o: ['He bought only because the price had already shot up and everyone was excited (FOMO)', 'He should have bought a different coin', 'He should have bought with borrowed money'], a: 0,
    why: 'By the time everyone is talking about something, much of the rise has usually happened. Fear of missing out is one of the most expensive feelings in investing.' },
  { id: 'fees', title: 'Death by a thousand trades', story: 'Sam trades 30 times a day, buying and selling the same few stocks for tiny gains. At the end of the month his trades made ₹2,000, but he paid ₹3,500 in brokerage and taxes.',
    o: ['He picked bad stocks', 'His costs were bigger than his gains because he traded far too often', 'He should trade 60 times a day'], a: 1,
    why: 'Every trade has costs. Very frequent trading needs big wins just to break even.' },
  { id: 'loan', title: 'Borrowed money', story: 'Neha takes a personal loan at 14% interest to buy shares because “the market always goes up”. The market goes sideways for a year.',
    o: ['She invested borrowed money at a high interest rate', 'She should have picked better shares', 'She should have borrowed more'], a: 0,
    why: 'Shares can go nowhere or fall for years, while the loan interest is certain. Only invest money you won’t need and didn’t borrow.' },
  { id: 'onestock', title: 'All in on one company', story: 'Vikram works at a big company and puts all his savings into its shares. He also gets his salary from it. The company has a bad year: the shares halve and there are layoffs.',
    o: ['Nothing, he knows the company well', 'His savings and his job depended on the same company', 'He should have sold his house too'], a: 1,
    why: 'If one company is both your job and your savings, a single bad year hits you twice. Spread your money out.' },
];
const scenesDone = () => new Set((store.get('sp_scenes', '') || '').split(',').filter(Boolean));

{ const _rl = window.renderLearn;
  window.renderLearn = function (body, openId) {
    if (openId) {
      _rl(body, openId);
      const l = LESSONS.find(x => x.id === openId);
      const lv = LPATH.find(v => v.ids.includes(openId));
      if (lv) { const lab = $('.lessonbody .label', body); if (lab) lab.textContent = `${lv.name} · lesson ${lv.ids.indexOf(openId) + 1} of ${lv.ids.length}`; }
      $$('.qopt', body).forEach(b => b.addEventListener('click', () => {
        if ($$('.qopt:disabled', body).length !== $$('.qopt', body).length) return;
        const right = $$('.qq', body).filter(q => !$('.qopt.wrong', q)).length;
        const sc = learnScores(); sc[l.id] = [right, l.quiz.length]; store.set('sp_learn_sc', JSON.stringify(sc));
        if (lv && levelDone(lv, learnDone())) setTimeout(() => toast({ title: `${lv.name} level complete!`, body: 'Your certificate is ready on the Learn page.', level: 'info' }), 600);
      }));
      return;
    }
    const done = learnDone(), sc = learnScores(), sd = scenesDone();
    const nextL = LESSONS.find((l, i) => !done.has(l.id) && levelOpen(LPATH.findIndex(v => v.ids.includes(l.id)), done));
    const allLv = LPATH.every(v => levelDone(v, done));
    body.innerHTML = `<div class="lpath-top"><div style="flex:1;min-width:0"><p class="t2" style="margin:0 0 8px">Short lessons, about 3 minutes each, with a quick quiz. Finish a level to unlock the next one and earn a certificate.</p>
        <div class="lbar"><i style="width:${done.size / LESSONS.length * 100}%"></i></div><div class="t3 small" style="margin-top:6px">${done.size} of ${LESSONS.length} lessons done</div></div>
        ${nextL ? `<button class="btn primary" id="lNextUp">${done.size ? 'Continue' : 'Start'}: ${esc(nextL.title)}</button>` : allLv ? `<button class="btn primary" data-cert="all">${icon('award')}Full course certificate</button>` : ''}</div>
      ${LPATH.map((lv, k) => { const open = levelOpen(k, done), n = lv.ids.filter(id => done.has(id)).length, fin = levelDone(lv, done);
        return `<section class="lp-lvl ${open ? '' : 'locked'}"><div class="lp-h"><div><h3>${k + 1}. ${lv.name}</h3><span class="t3 small">${lv.sub} · ${n} of ${lv.ids.length} done</span></div>
          ${fin ? `<button class="btn sm" data-cert="${lv.id}">${icon('award')}Certificate</button>` : open ? '' : `<span class="t3 small lp-lock">${icon('lock')}Finish ${LPATH[k - 1].name} first</span>`}</div>
          <div class="lessons">${lv.ids.map((id, i) => { const l = LESSONS.find(x => x.id === id); if (!l) return ''; const can = open || done.has(id), s = sc[id];
            return `<button class="lesson ${done.has(id) ? 'done' : ''}" data-l="${id}" ${can ? '' : 'disabled'}><span class="ln">${done.has(id) ? icon('check') : can ? i + 1 : icon('lock')}</span><span><b>${esc(l.title)}</b><span class="t3 small">${esc(l.sub)}${s ? ` · quiz ${s[0]}/${s[1]}` : ''}</span></span></button>`; }).join('')}</div></section>`; }).join('')}
      <section class="lp-lvl"><div class="lp-h"><div><h3>${icon('eye')} Spot the mistake</h3><span class="t3 small">Real-life money stories. Can you spot what went wrong? ${sd.size} of ${SCENES.length} solved</span></div></div>
        <div class="lessons">${SCENES.map(s => `<button class="lesson ${sd.has(s.id) ? 'done' : ''}" data-sc="${s.id}"><span class="ln">${sd.has(s.id) ? icon('check') : '?'}</span><span><b>${esc(s.title)}</b><span class="t3 small">${esc(s.story.slice(0, 60))}…</span></span></button>`).join('')}</div></section>`;
    $$('[data-l]', body).forEach(b => b.onclick = () => renderLearn(body, b.dataset.l));
    $$('[data-sc]', body).forEach(b => b.onclick = () => openScene(b.dataset.sc, body));
    $$('[data-cert]', body).forEach(b => b.onclick = () => certificate(b.dataset.cert));
    if ($('#lNextUp')) $('#lNextUp').onclick = () => renderLearn(body, nextL.id);
  }; }

function openScene(id, body) {
  const s = SCENES.find(x => x.id === id), i = SCENES.indexOf(s);
  modal(`<div class="label">Spot the mistake · ${i + 1} of ${SCENES.length}</div><h2>${esc(s.title)}</h2><p>${esc(s.story)}</p><p><b>What went wrong?</b></p>
    <div class="scene-opts">${s.o.map((o, k) => `<button class="btn qopt" data-k="${k}">${esc(o)}</button>`).join('')}</div><p class="qwhy hidden" id="scWhy"></p>
    <div class="acts"><button class="btn quiet" id="scX">Close</button>${SCENES[i + 1] ? '<button class="btn primary hidden" id="scNext">Next story</button>' : ''}</div>`, w => {
    $('#scX', w).onclick = () => { closeModal(); renderLearn(body); };
    $$('[data-k]', w).forEach(b => b.onclick = () => {
      const ok = +b.dataset.k === s.a;
      $$('[data-k]', w).forEach(x => { x.disabled = true; if (+x.dataset.k === s.a) x.classList.add('right'); });
      if (!ok) b.classList.add('wrong');
      const why = $('#scWhy', w); why.textContent = (ok ? 'Spot on! ' : 'Not quite. ') + s.why; why.classList.remove('hidden');
      const d = scenesDone(); d.add(s.id); store.set('sp_scenes', [...d].join(','));
      if ($('#scNext', w)) { $('#scNext', w).classList.remove('hidden'); $('#scNext', w).onclick = () => openScene(SCENES[i + 1].id, body); }
    });
  });
}

/* certificates: drawn on a canvas, downloaded as a picture */
function certificate(which) {
  const lv = LPATH.find(v => v.id === which), sc = learnScores();
  const ids = lv ? lv.ids : LPATH.flatMap(v => v.ids);
  const got = ids.reduce((t, id) => t + ((sc[id] || [0])[0]), 0), tot = ids.reduce((t, id) => t + ((sc[id] || [0, 0])[1]), 0);
  const title = lv ? `${lv.name} level` : 'StockPulse investing course';
  const nm0 = ME && !ME.guest ? ME.name : store.get('sp_cert_name', '');
  modal(`<h2>${icon('award')} Your certificate</h2><label class="field"><span>Name on the certificate</span><input class="input" id="cName" maxlength="40" value="${esc(nm0)}" placeholder="Your name"></label>
    <canvas id="cCv" class="cert-cv" width="1200" height="850"></canvas>
    <div class="acts"><button class="btn quiet" id="cX">Close</button><button class="btn primary" id="cDl">${icon('download')}Download</button></div>`, w => {
    const cv = $('#cCv', w), inp = $('#cName', w);
    const draw = () => {
      const g = cv.getContext('2d'), W = 1200, H = 850, nm = inp.value.trim() || 'Your name';
      g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#1F6FEB'; g.lineWidth = 10; g.strokeRect(30, 30, W - 60, H - 60);
      g.strokeStyle = '#C9A227'; g.lineWidth = 2; g.strokeRect(52, 52, W - 104, H - 104);
      g.textAlign = 'center'; g.fillStyle = '#1F6FEB'; g.font = '700 30px system-ui, sans-serif'; g.fillText('STOCKPULSE LEARN', W / 2, 140);
      g.fillStyle = '#111'; g.font = '700 64px Georgia, serif'; g.fillText('Certificate of completion', W / 2, 240);
      g.fillStyle = '#555'; g.font = '28px system-ui, sans-serif'; g.fillText('This certifies that', W / 2, 320);
      g.fillStyle = '#111'; let fs = 72; do { g.font = `italic 700 ${fs}px Georgia, serif`; fs -= 4; } while (g.measureText(nm).width > W - 240 && fs > 30);
      g.fillText(nm, W / 2, 420);
      g.strokeStyle = '#C9A227'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 300, 445); g.lineTo(W / 2 + 300, 445); g.stroke();
      g.fillStyle = '#333'; g.font = '30px system-ui, sans-serif'; g.fillText(`has completed the ${title}`, W / 2, 510);
      g.font = '24px system-ui, sans-serif'; g.fillStyle = '#555';
      g.fillText(`${ids.length} lessons${tot && ids.every(id => sc[id]) ? ` · quiz score ${got} of ${tot} (${Math.round(got / tot * 100)}%)` : ''}`, W / 2, 560);
      g.fillText(new Date().toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 700);
      g.fillStyle = '#C9A227'; g.beginPath(); g.arc(W - 190, H - 200, 56, 0, 7); g.fill();
      const seal = lv ? lv.name.toUpperCase() : 'COMPLETE'; let sf = 22; g.fillStyle = '#fff';
      do { g.font = `700 ${sf}px system-ui, sans-serif`; sf--; } while (g.measureText(seal).width > 96 && sf > 10);
      g.fillText(seal, W - 190, H - 193);
      g.fillStyle = '#999'; g.font = '16px system-ui, sans-serif'; g.fillText('For learning only. This is not a professional qualification.', W / 2, H - 80);
    };
    draw(); inp.oninput = () => { store.set('sp_cert_name', inp.value.trim()); draw(); };
    $('#cX', w).onclick = closeModal;
    $('#cDl', w).onclick = () => { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = `StockPulse-certificate-${which}.png`; a.click(); };
  });
}
