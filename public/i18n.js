/* Language options. Hindi shows the whole app in Hindi: these menu words load at once, the rest come from hi.js. Stock names and numbers stay as they are. */
const HI = {
  'Watchlist': 'वॉचलिस्ट', 'Portfolio': 'पोर्टफोलियो', 'Markets': 'बाज़ार', 'Ideas': 'आइडिया', 'Alerts': 'अलर्ट', 'Tools': 'टूल्स', 'Settings': 'सेटिंग्स',
  'Account': 'खाता', 'More': 'और', 'Practice trading': 'प्रैक्टिस ट्रेडिंग', 'Sectors': 'सेक्टर', 'Upcoming IPOs': 'आने वाले IPO', 'Calendar': 'कैलेंडर',
  'Big investors': 'बड़े निवेशक', 'Most watched': 'सबसे ज़्यादा देखे गए', 'Stock finder': 'स्टॉक खोजें', 'Calculators': 'कैलकुलेटर', 'Learn': 'सीखें',
  'Weekly report': 'साप्ताहिक रिपोर्ट', 'Notifications': 'सूचनाएँ', 'Off': 'बंद', 'Only important': 'सिर्फ़ ज़रूरी', 'Everything': 'सब कुछ', 'Sound': 'आवाज़',
  'Profile': 'प्रोफ़ाइल', 'Name': 'नाम', 'Email': 'ईमेल', 'Password': 'पासवर्ड', 'Save profile': 'प्रोफ़ाइल सेव करें', 'Change password': 'पासवर्ड बदलें',
  'Current password': 'मौजूदा पासवर्ड', 'New password': 'नया पासवर्ड', 'Update password': 'पासवर्ड अपडेट करें', 'Sessions': 'सेशन', 'Sign out': 'साइन आउट',
  'Sign out of all devices': 'सभी डिवाइस से साइन आउट', 'Delete account': 'खाता हटाएँ', 'Delete my account': 'मेरा खाता हटाएँ', 'Take the tour again': 'टूर फिर से देखें',
  'Two-step sign-in': 'दो-चरण साइन-इन', 'Download your data': 'अपना डेटा डाउनलोड करें', 'Turn on': 'चालू करें', 'Confirm': 'पुष्टि करें',
  'Add': 'जोड़ें', 'Edit': 'बदलें', 'Save': 'सेव करें', 'Cancel': 'रद्द करें', 'Remove': 'हटाएँ', 'Watch': 'देखें', 'Watching': 'देख रहे हैं', 'View': 'देखें',
  'Scan now': 'अभी स्कैन करें', 'Search': 'खोजें', 'Price': 'भाव', 'Today': 'आज', '1 month': '1 महीना', 'Score': 'स्कोर', 'Stock': 'स्टॉक',
  'Why it showed up': 'क्यों दिखा', 'All': 'सभी', 'Summaries': 'सारांश', 'Urgent': 'ज़रूरी', 'Opportunities': 'अवसर', 'My targets': 'मेरे टारगेट',
  'My rules': 'मेरे नियम', 'Price moves': 'भाव में बदलाव', 'Sudden moves': 'अचानक बदलाव', 'Earnings': 'नतीजे', 'News': 'ख़बरें', 'Weekly reports': 'साप्ताहिक रिपोर्ट',
  'Economic news': 'आर्थिक ख़बरें', 'Practice trades': 'प्रैक्टिस ट्रेड', 'Mark all read': 'सब पढ़ा हुआ करें', 'Clear': 'साफ़ करें',
  'Add a holding': 'होल्डिंग जोड़ें', 'Holdings': 'होल्डिंग्स', 'Holding': 'होल्डिंग', 'Owned': 'मात्रा', 'Paid': 'ख़रीद भाव', 'Price now': 'अभी का भाव',
  'Worth': 'मूल्य', 'Gain / loss': 'लाभ / हानि', 'Total gain / loss': 'कुल लाभ / हानि', 'Share of total': 'कुल में हिस्सा', 'How many you own': 'आपके पास कितने हैं',
  'Price you paid (each)': 'ख़रीद भाव (प्रति शेयर)', 'Stock, coin or fund': 'स्टॉक, कॉइन या फ़ंड', 'No holdings yet': 'अभी कोई होल्डिंग नहीं',
  'Monthly SIP': 'मासिक SIP', 'Goal planner': 'लक्ष्य योजना', 'One-time investment': 'एकमुश्त निवेश', 'Quick quiz': 'छोटा क्विज़', 'Next lesson': 'अगला पाठ',
  '← All lessons': '← सभी पाठ', 'What should I watch for?': 'मुझे किस पर नज़र रखनी है?', 'How big a price move counts?': 'कितना बदलाव मायने रखता है?',
  'Advanced settings': 'एडवांस्ड सेटिंग्स', 'Technical signals': 'तकनीकी संकेत', 'Other ways to be told': 'सूचना के और तरीके', 'Telegram alerts': 'टेलीग्राम अलर्ट',
  'Reports and language': 'रिपोर्ट और भाषा', 'Connect Telegram': 'टेलीग्राम जोड़ें', 'Disconnect': 'हटाएँ', 'Send a test': 'टेस्ट भेजें',
  'Earnings days': 'नतीजों के दिन', 'Dividends and splits': 'डिविडेंड और स्प्लिट', 'New IPOs': 'नए IPO', 'New ideas': 'नए आइडिया',
  'Big investor moves': 'बड़े निवेशकों की चाल', 'Fewer alerts': 'कम अलर्ट', 'Normal': 'सामान्य', 'More alerts': 'ज़्यादा अलर्ट',
  'Send a test notification': 'टेस्ट सूचना भेजें', 'Sign in': 'साइन इन', 'Create account': 'खाता बनाएँ', 'Create your account': 'अपना खाता बनाएँ',
  'Welcome back': 'फिर से स्वागत है', 'Continue as guest': 'मेहमान के रूप में जारी रखें', 'Forgot password?': 'पासवर्ड भूल गए?',
  'My alerts for': 'मेरे अलर्ट', 'Save alerts': 'अलर्ट सेव करें', 'Remove from watchlist': 'वॉचलिस्ट से हटाएँ', 'Add to watchlist': 'वॉचलिस्ट में जोड़ें',
  'Custom alert rules': 'अपने अलर्ट नियम', 'Journal': 'डायरी', 'Add entry': 'जोड़ें', 'Latest news': 'ताज़ा ख़बरें', 'Company facts': 'कंपनी की जानकारी',
  'Analysts say': 'विश्लेषकों की राय', 'Company size': 'कंपनी का आकार', 'Revenue (yearly)': 'आय (सालाना)', 'Profit margin': 'मुनाफ़ा मार्जिन', 'Debt': 'कर्ज़',
  'Cash': 'नकद', 'Dividend yield': 'डिविडेंड यील्ड', '1-year range': '1 साल की रेंज', 'Line': 'लाइन', 'Candles': 'कैंडल', 'Volume': 'वॉल्यूम', 'Compare': 'तुलना',
  'Reset': 'रीसेट', 'Remind me': 'याद दिलाएँ', 'Reminder set': 'रिमाइंडर लगा', 'US and India': 'अमेरिका और भारत', 'All big economies': 'सभी बड़ी अर्थव्यवस्थाएँ',
  'Who': 'कौन', 'Did': 'क्या किया', 'Shares': 'शेयर', 'Value': 'मूल्य', 'Date': 'तारीख़', 'Bought': 'ख़रीदा', 'Sold': 'बेचा', 'Watched by': 'देखने वाले',
  'India': 'भारत', 'Crypto': 'क्रिप्टो', 'Commodities': 'कमोडिटी', 'Currencies': 'मुद्राएँ', 'Language / भाषा': 'भाषा / Language', 'Service status': 'सेवा की स्थिति',
  'Auto': 'ऑटो', 'Dark': 'डार्क', 'Light': 'लाइट', 'Everything saves automatically.': 'सब कुछ अपने आप सेव होता है।', 'Excel': 'एक्सेल',
};
/* Simple English: same app, fewer finance words. Whole labels are swapped, and jargon inside sentences is rewritten. */
const SIMPLE = {
  'Watchlist': 'My stocks', 'Ideas': 'Stocks to look at', 'Ideas to look at': 'Stocks to look at', 'Markets': 'Market overview', 'Portfolio': 'What I own',
  'RSI': 'Speed', 'Signals': 'What we noticed', 'Today at a glance': 'Today in short', 'Up / down today': 'Up or down today',
  'Biggest mover': 'Moved the most', 'Unread alerts': 'New alerts', 'Latest alerts': 'New alerts', 'Sectors': 'Industries',
  'Long-term up': 'Rising for months', 'Long-term down': 'Falling for months', 'Oversold': 'Fell fast', 'Overbought': 'Rose fast',
  '52-week high': 'Highest in a year', '52-week low': 'Lowest in a year', 'Golden cross': 'Trend turning up', 'Death cross': 'Trend turning down',
  'High volume': 'Lots of trading', 'Volume': 'Amount traded', 'Candles': 'Daily bars', '50-day': '50-day average', '200-day': '200-day average',
  'Levels': 'Price floors & ceilings', 'P/E': 'Price ÷ profit', 'Forward P/E': 'Price ÷ next year\'s profit', 'Beta': 'How jumpy',
  'Return on equity': 'Profit on owners\' money', 'Dividend yield': 'Yearly payout %', 'Company size': 'Company value', 'Revenue (yearly)': 'Sales (yearly)',
  'Revenue growth': 'Sales growth', 'Profit margin': 'Profit per ₹100 / $100 of sales', 'Market cap': 'Company value', 'Analysts say': 'Experts say',
  'Big investors': 'Big buyers & sellers', 'Economic calendar': 'Big news dates', 'Calendar': 'Big news dates', 'Stock finder': 'Find stocks',
  'Custom alert rules': 'My own alert rules', 'Technical signals': 'Chart signals', 'Monthly SIP': 'Monthly investing', 'Upcoming IPOs': 'New companies listing',
  'Opportunities': 'Stocks to look at', 'Earnings': 'Results days', 'Earnings days': 'Results days', 'Dividends and splits': 'Payouts and share splits',
  'Score': 'Strength', 'Why it showed up': 'Why we picked it', 'From high': 'Below its top', 'Dividend': 'Payout',
};
const SIMPLE_WORDS = [
  [/\bRSI\b/g, 'speed score'], [/\boversold\b/gi, 'fell fast'], [/\boverbought\b/gi, 'rose fast'], [/\bvolatility\b/gi, 'how jumpy'],
  [/\bmarket cap(italisation|italization)?\b/gi, 'company value'], [/\bP\/E\b/g, 'price ÷ profit'], [/\bEPS\b/g, 'profit per share'],
  [/\bearnings\b/gi, 'results'], [/\bdividends?\b/gi, m => /s$/i.test(m) ? 'payouts' : 'payout'], [/\bvolume\b/gi, 'amount traded'],
  [/\b52-week\b/gi, '1-year'], [/\bgolden cross\b/gi, 'trend turning up'], [/\bdeath cross\b/gi, 'trend turning down'],
  [/\b(50|200)-day (moving )?average\b/gi, '$1-day average price'], [/\bmoving average\b/gi, 'average price'], [/\bsupport\b/gi, 'price floor'],
  [/\bresistance\b/gi, 'price ceiling'], [/\bbullish\b/gi, 'hopeful'], [/\bbearish\b/gi, 'worried'], [/\bsetups?\b/gi, m => /s$/i.test(m) ? 'patterns' : 'pattern'],
  [/\bbreak(ing)? out\b/gi, 'climbing to new highs'], [/\bpullback\b/gi, 'small dip'], [/\buptrend\b/gi, 'rising trend'], [/\bdowntrend\b/gi, 'falling trend'],
  [/\binsiders?\b/gi, m => /s$/i.test(m) ? 'company bosses' : 'company boss'], [/\bliquidity\b/gi, 'ease of buying and selling'],
];

const getLang = () => { try { return localStorage.getItem('sp_lang') || 'en'; } catch { return 'en'; } };

/* Hindi engine. The full word list (hi.js) is downloaded only when Hindi is chosen and merged into HI.
   Text is matched whole; text with live values in it ("Opens in 3 days") is matched by the patterns in hi.js. */
const HAS_DEV = /[\u0900-\u097F]/, HAS_LAT = /[A-Za-z]/;
// Already Hindi? Mostly-Devanagari text is left alone; an English sentence with a Hindi date inside still gets translated
const isHindi = t => { const d = (t.match(/[\u0900-\u097F]/g) || []).length; return d > 0 && d >= (t.match(/[A-Za-z]/g) || []).length; };
const normT = s => s.replace(/\s+/g, ' ').trim();
const tidyT = s => s.replace(/ {2,}/g, ' ').replace(/ ([!?।,:)])/g, '$1').replace(/\( /g, '(').trim();
let hiPats = null;
function getPats() {
  if (!hiPats) { hiPats = []; for (const [src, to] of (window.SP_HI_PAT || [])) { try { hiPats.push([new RegExp(src), to]); } catch {} } }
  return hiPats;
}
function trHi(t, depth = 0) {
  if (!t || !HAS_LAT.test(t)) return null;
  if (Object.prototype.hasOwnProperty.call(HI, t)) return HI[t];
  if (depth > 2) return null;
  for (const [re, to] of getPats()) {
    const m = re.exec(t); if (!m) continue;
    return tidyT(to.replace(/\{(\d)\}/g, (_, i) => { const g = (m[+i] || '').trim(); if (!g) return ''; const x = trHi(g, depth + 1); return x != null ? x : g; }));
  }
  if (t.includes(' · ')) {
    let any = false;
    const parts = t.split(' · ').map(p => { const x = trHi(p, depth + 1); if (x != null) { any = true; return x; } return p; });
    if (any) return parts.join(' · ');
  }
  return null;
}
/* For scripts that build text outside the page (chart labels, dialogs): the Hindi for s, or s itself. */
window.spT = s => { if (getLang() !== 'hi' || typeof s !== 'string') return s; const x = trHi(normT(s)); return x != null ? x : s; };
const trMsg = m => typeof m !== 'string' ? m : m.split(/(\n+)/).map(p => !p.trim() ? p : (trHi(normT(p)) ?? p)).join('');
const HI_ATTRS = ['title', 'aria-label', 'placeholder'];
function hiAttrs(el) {
  for (const a of HI_ATTRS) { const v = el.getAttribute(a); if (v && !HAS_DEV.test(v)) { const x = trHi(normT(v)); if (x != null) el.setAttribute(a, x); } }
}
function hiTitle() { const t = document.title; if (t && !HAS_DEV.test(t)) { const x = trHi(normT(t)); if (x != null) document.title = x; } }

function translateTree(rootEl, dict, words) {
  const hi = dict === HI;
  const skip = words ? 'script,style,.mono,.num,input,textarea,select,.nm,code,[translate=no]' : 'script,style,.mono,.num,input,textarea,.nm,[translate=no]';
  const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && !n.parentElement.closest(skip) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    const raw = n.nodeValue, t = raw.trim();
    if (!t) continue;
    if (hi) {
      if (isHindi(t)) continue;
      const v = trHi(normT(t));
      if (v != null) n.nodeValue = raw.slice(0, raw.length - raw.trimStart().length) + v + raw.slice(raw.trimEnd().length);
      continue;
    }
    if (dict[t]) { n.nodeValue = n.nodeValue.replace(t, dict[t]); continue; }
    if (words && t.length > 3) { let v = n.nodeValue; for (const [re, to] of words) v = v.replace(re, to); if (v !== n.nodeValue) n.nodeValue = v; }
  }
  if (rootEl.nodeType !== 1) return;
  if (hi) {
    if (rootEl.matches('[title],[aria-label],[placeholder]') && !rootEl.closest('.mono,.num,.nm')) hiAttrs(rootEl);
    rootEl.querySelectorAll('[title],[aria-label],[placeholder]').forEach(el => { if (!el.closest('.mono,.num,.nm')) hiAttrs(el); });
  } else rootEl.querySelectorAll('input[placeholder]').forEach(i => { if (dict[i.placeholder]) i.placeholder = dict[i.placeholder]; });
}

/* Dates written with the browser's own language ([] or no locale) come out in Hindi too. */
function hiDates() {
  if (Date.prototype.__spHi) return;
  for (const fn of ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString']) {
    const orig = Date.prototype[fn];
    Date.prototype[fn] = function (loc, opt) { return orig.call(this, loc == null || (Array.isArray(loc) && !loc.length) ? 'hi-IN' : loc, opt); };
  }
  Date.prototype.__spHi = 1;
}
/* Confirm, alert and prompt boxes say their message in Hindi too. */
function hiDialogs() {
  if (window.__spDlg) return; window.__spDlg = 1;
  const C = window.confirm.bind(window), A = window.alert.bind(window), P = window.prompt.bind(window);
  window.confirm = m => C(trMsg(m)); window.alert = m => A(trMsg(m)); window.prompt = (m, d) => P(trMsg(m), d);
}
let hiLoading = null, hiFull = false;
function loadHi() {
  if (!hiLoading) hiLoading = window.SP_HI ? Promise.resolve() : new Promise(res => {
    const s = document.createElement('script'); s.src = '/hi.js?v=4'; s.onload = s.onerror = () => res(); document.head.appendChild(s);
  });
  return hiLoading.then(() => { if (window.SP_HI && !hiFull) { Object.assign(HI, window.SP_HI); hiFull = true; hiPats = null; } });
}
if (getLang() === 'hi') { hiDates(); hiDialogs(); loadHi(); }

let i18nObs = null;
let appliedLang = 'en';
function applyLang() {
  const lang = getLang(), hi = lang === 'hi', simple = lang === 'simple';
  document.documentElement.lang = hi ? 'hi' : 'en';
  if (i18nObs) { i18nObs.disconnect(); i18nObs = null; }
  if (appliedLang !== 'en' && appliedLang !== lang) { appliedLang = lang; try { sessionStorage.setItem('sp_relang', '1'); } catch {} location.reload(); return; }
  appliedLang = lang;
  if (lang === 'en') return;
  const dict = hi ? HI : SIMPLE, words = simple ? SIMPLE_WORDS : null;
  if (hi) { hiDates(); hiDialogs(); }
  const all = () => { translateTree(document.body, dict, words); if (hi) hiTitle(); };
  all();
  if (hi && !hiFull) loadHi().then(all);
  let busy = false;
  i18nObs = new MutationObserver(muts => {
    if (busy) return; busy = true;
    for (const m of muts) m.addedNodes.forEach(n => { if (n.nodeType === 1) translateTree(n, dict, words); else if (n.nodeType === 3 && n.parentElement) translateTree(n.parentElement, dict, words); });
    if (hi) hiTitle();
    i18nObs.takeRecords(); busy = false;
  });
  i18nObs.observe(document.body, { childList: true, subtree: true });
}
function setLang(l) { try { localStorage.setItem('sp_lang', l); } catch {} applyLang(); }
document.addEventListener('DOMContentLoaded', applyLang);
if (document.readyState !== 'loading') applyLang();
