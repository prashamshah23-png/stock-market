/* Hindi option: swaps menu, button and heading text after each render. Stock names, numbers and alerts stay as they are. */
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
const getLang = () => { try { return localStorage.getItem('sp_lang') || 'en'; } catch { return 'en'; } };
const REV = Object.fromEntries(Object.entries(HI).map(([k, v]) => [v, k]));
function translateTree(rootEl, dict) {
  const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && !n.parentElement.closest('script,style,.mono,.num,input,textarea,.nm,.alert') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const t = n.nodeValue.trim(); if (t && dict[t]) n.nodeValue = n.nodeValue.replace(t, dict[t]); }
  rootEl.querySelectorAll?.('input[placeholder]').forEach(i => { if (dict[i.placeholder]) i.placeholder = dict[i.placeholder]; });
}
let i18nObs = null;
function applyLang() {
  const hi = getLang() === 'hi';
  document.documentElement.lang = hi ? 'hi' : 'en';
  if (i18nObs) { i18nObs.disconnect(); i18nObs = null; }
  translateTree(document.body, hi ? HI : REV);
  if (!hi) return;
  let busy = false;
  i18nObs = new MutationObserver(muts => {
    if (busy) return; busy = true;
    for (const m of muts) m.addedNodes.forEach(n => { if (n.nodeType === 1) translateTree(n, HI); else if (n.nodeType === 3 && n.parentElement) translateTree(n.parentElement, HI); });
    i18nObs.takeRecords(); busy = false;
  });
  i18nObs.observe(document.body, { childList: true, subtree: true });
}
function setLang(l) { try { localStorage.setItem('sp_lang', l); } catch {} applyLang(); }
document.addEventListener('DOMContentLoaded', applyLang);
if (document.readyState !== 'loading') applyLang();
