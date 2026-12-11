"""Hindi for text the server writes (errors, getting-started steps, chart explanations, trade review, alerts).
Writes hd_srv.txt (English|Hindi) and hd_srvdyn.txt (re:<regex>TAB<Hindi>)."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))

STATIC = """
Save your account|अपना खाता सेव करें
Add an email and password so you don't lose your watchlist.|ईमेल और पासवर्ड जोड़ें ताकि आपकी वॉचलिस्ट न खोए।
Add 3 stocks you care about|अपनी पसंद के 3 स्टॉक जोड़ें
Set your first price alert|अपना पहला भाव अलर्ट लगाएँ
Open a stock and pick a price you want to hear about.|कोई स्टॉक खोलें और वह भाव चुनें जिस पर आप ख़बर चाहते हैं।
Get alerts on your phone|अपने फ़ोन पर अलर्ट पाएँ
Turn on notifications, Telegram or email alerts.|सूचनाएँ, Telegram या ईमेल अलर्ट चालू करें।
Make a practice trade|एक प्रैक्टिस ट्रेड करें
Buy a stock with pretend money to see how it works.|नकली पैसे से एक स्टॉक ख़रीदें और देखें यह कैसे काम करता है।
Add a friend|एक दोस्त जोड़ें
Compete in a league and send each other gifts.|लीग में मुक़ाबला करें और एक-दूसरे को तोहफ़े भेजें।
A bracket order starts with a buy|ब्रैकेट ऑर्डर की शुरुआत ख़रीद से होती है
Add some stocks to your watchlist first|पहले अपनी वॉचलिस्ट में कुछ स्टॉक जोड़ें
Add some stocks to your watchlist first.|पहले अपनी वॉचलिस्ट में कुछ स्टॉक जोड़ें।
An account with this email already exists|इस ईमेल से पहले से एक खाता है
An account with this email already exists. Sign in instead.|इस ईमेल से पहले से एक खाता है। इसके बजाय साइन इन करें।
Ask a question first|पहले कोई सवाल पूछें
Bad request|ग़लत अनुरोध
Buy between 1 and 100 contracts|1 से 100 कॉन्ट्रैक्ट के बीच ख़रीदें
Check the SIP amount and start date, or the units|SIP की रक़म और शुरुआत की तारीख़, या यूनिट जाँचें
Check the details|विवरण जाँचें
Check the order details|ऑर्डर का विवरण जाँचें
Connect Telegram first|पहले Telegram जोड़ें
Couldn't find that symbol|वह सिंबल नहीं मिला
Couldn't find this stock|यह स्टॉक नहीं मिला
Couldn't send the backup email. Check the email settings.|बैकअप ईमेल नहीं भेजा जा सका। ईमेल सेटिंग्स जाँचें।
Currencies can't be paper-traded yet. Try stocks, crypto or commodities.|मुद्राओं में अभी प्रैक्टिस ट्रेडिंग नहीं हो सकती। स्टॉक, क्रिप्टो या कमोडिटी आज़माएँ।
Current password is incorrect|मौजूदा पासवर्ड ग़लत है
Email isn't set up yet, so backups can't be emailed. You can still download one.|ईमेल अभी सेट नहीं है, इसलिए बैकअप ईमेल नहीं हो सकते। आप फिर भी एक डाउनलोड कर सकते हैं।
Email isn't set up yet. Add the email settings in Render first.|ईमेल अभी सेट नहीं है। पहले Render में ईमेल सेटिंग्स जोड़ें।
Email or password is incorrect|ईमेल या पासवर्ड ग़लत है
Enter a date after 1980|1980 के बाद की तारीख़ डालें
Enter a price and quantity above zero|शून्य से ज़्यादा भाव और मात्रा डालें
Enter a quantity|मात्रा डालें
Enter a target price and a stop-loss price|टारगेट भाव और स्टॉप-लॉस भाव डालें
Enter a valid symbol|सही सिंबल डालें
Enter an amount between 0 and 10 trillion|0 से 10 ट्रिलियन के बीच की रक़म डालें
Enter an amount of at least 1|कम से कम 1 की रक़म डालें
Enter how far below the top it should sell (%)|डालें कि शिखर से कितना नीचे आने पर बिके (%)
Enter how many shares|डालें कि कितने शेयर
Enter how many you own and the price you paid|डालें कि आपके पास कितने हैं और आपने क्या भाव दिया
Enter how many you sold and the price you got|डालें कि आपने कितने बेचे और क्या भाव मिला
Enter how much you've saved so far (0 is fine)|डालें कि अब तक कितना बचाया (0 भी ठीक है)
Enter numbers|संख्याएँ डालें
Enter numbers for the amounts|रक़म के लिए संख्याएँ डालें
Enter the amount you want to reach|वह रक़म डालें जहाँ तक पहुँचना है
Enter the date you bought it|ख़रीद की तारीख़ डालें
Enter the date you sold|बिक्री की तारीख़ डालें
Enter the trigger price|ट्रिगर भाव डालें
Enter your password or a current code to turn this off|इसे बंद करने के लिए अपना पासवर्ड या अभी का कोड डालें
Expected yearly return must be between 0% and 30%|अनुमानित सालाना रिटर्न 0% से 30% के बीच होना चाहिए
Give the account a name|खाते को एक नाम दें
Give your league a name|अपनी लीग को एक नाम दें
Holding not found|होल्डिंग नहीं मिली
Invalid symbol|ग़लत सिंबल
Keep it under 500 characters|500 अक्षरों से कम रखें
Links, phone numbers, group invites and “guaranteed profit” claims aren’t allowed, to keep everyone safe from scams.|सबको ठगी से बचाने के लिए लिंक, फ़ोन नंबर, ग्रुप के न्योते और “पक्का मुनाफ़ा” जैसे दावे मना हैं।
Main can't be deleted|मुख्य खाता हटाया नहीं जा सकता
Missing quantity or price|मात्रा या भाव नहीं है
Name can't be empty|नाम ख़ाली नहीं हो सकता
No account uses that email|उस ईमेल से कोई खाता नहीं है
No account with that name|उस नाम का कोई खाता नहीं
No holdings found in the file|फ़ाइल में कोई होल्डिंग नहीं मिली
No league has that code. Check it and try again.|उस कोड की कोई लीग नहीं है। जाँचकर फिर कोशिश करें।
No one has that friend code. Check it and try again.|उस दोस्त कोड वाला कोई नहीं है। जाँचकर फिर कोशिश करें।
No price history|भाव का इतिहास नहीं है
No price right now|अभी कोई भाव नहीं
No prices for this fund|इस फ़ंड के भाव नहीं हैं
No such user|ऐसा कोई यूज़र नहीं
Nobody is on the leaderboard yet|लीडरबोर्ड पर अभी कोई नहीं है
Nobody to send to yet|अभी भेजने के लिए कोई नहीं
Not found|नहीं मिला
Notes can't have links, phone numbers or rude words|नोट में लिंक, फ़ोन नंबर या अभद्र शब्द नहीं हो सकते
Nothing to report yet|अभी बताने को कुछ नहीं
Nothing to sell|बेचने को कुछ नहीं
Only the site owner can do this|यह सिर्फ़ साइट का मालिक कर सकता है
Only the site owner can see this|इसे सिर्फ़ साइट का मालिक देख सकता है
Password is incorrect|पासवर्ड ग़लत है
Password reset by email isn't set up on this site yet. Ask the site owner for help.|इस साइट पर ईमेल से पासवर्ड रीसेट अभी सेट नहीं है। मदद के लिए साइट के मालिक से पूछें।
Pick 2 to 4 stocks|2 से 4 स्टॉक चुनें
Pick a date at least a month from now|आज से कम से कम एक महीने बाद की तारीख़ चुनें
Pick a date within 50 years|50 साल के अंदर की तारीख़ चुनें
Pick a different name|कोई दूसरा नाम चुनें
Pick a friend|एक दोस्त चुनें
Pick a fund from the search list|सर्च सूची से एक फ़ंड चुनें
Pick a new name|नया नाम चुनें
Pick a stock and a date|एक स्टॉक और तारीख़ चुनें
Pick a stock and how often|एक स्टॉक चुनें, और कितनी बार
Pick a time|समय चुनें
Pick a trailing distance between 0.5% and 50%|0.5% से 50% के बीच ट्रेलिंग दूरी चुनें
Pick friends to invite|बुलाने के लिए दोस्त चुनें
Pick gift, take or reset|तोहफ़ा, लेना या रीसेट चुनें
Pick money or shares|पैसा या शेयर चुनें
Pick one of the listed expiry dates|सूची में दी गई एक्सपायरी तारीख़ों में से एक चुनें
Pick the account|खाता चुनें
Pick the account and whether to add or set|खाता चुनें, और जोड़ना है या तय करना है
Please keep it polite.|कृपया शालीन रहें।
Please reload the page and try again.|कृपया पेज फिर से लोड करें और दोबारा कोशिश करें।
Please use a permanent email address|कृपया कोई स्थायी ईमेल पता इस्तेमाल करें
Please wait a few seconds before posting again|दोबारा पोस्ट करने से पहले कुछ सेकंड रुकें
Practice options are for US stocks and funds only|प्रैक्टिस ऑप्शंस सिर्फ़ अमेरिकी स्टॉक और फ़ंड के लिए हैं
Practice options are for US stocks and funds only, like AAPL or SPY.|प्रैक्टिस ऑप्शंस सिर्फ़ अमेरिकी स्टॉक और फ़ंड के लिए हैं, जैसे AAPL या SPY।
Push notifications aren't available|पुश सूचनाएँ उपलब्ध नहीं हैं
Quantity and price must be more than zero|मात्रा और भाव शून्य से ज़्यादा होने चाहिए
Quantity isn't a number|मात्रा संख्या नहीं है
Replay is too big to save|रीप्ले सेव करने के लिए बहुत बड़ा है
Reset works on one person at a time|रीसेट एक बार में एक व्यक्ति पर होता है
Sale not found|बिक्री नहीं मिली
Save your account first (Account page) to send gifts.|तोहफ़े भेजने के लिए पहले अपना खाता सेव करें (खाता पेज)।
Short sales and covers are market orders (they happen straight away)|शॉर्ट बिक्री और कवर मार्केट ऑर्डर होते हैं (ये तुरंत होते हैं)
Start the setup again|सेटअप फिर से शुरू करें
Stocks are bought in whole shares. Enter at least 1.|स्टॉक पूरे शेयरों में ख़रीदे जाते हैं। कम से कम 1 डालें।
Stop orders are for selling (stop-loss)|स्टॉप ऑर्डर बेचने के लिए होते हैं (स्टॉप-लॉस)
Switch to another account first|पहले किसी दूसरे खाते पर जाएँ
Telegram alerts aren't set up on this site yet|इस साइट पर Telegram अलर्ट अभी सेट नहीं हैं
That IPO isn't in the calendar any more|वह IPO अब कैलेंडर में नहीं है
That alert is gone|वह अलर्ट अब नहीं है
That code isn't right. Check your authenticator app and try again.|वह कोड सही नहीं है। अपना ऑथेंटिकेटर ऐप जाँचकर फिर कोशिश करें।
That code isn't right. Use the 6 digits your app shows now.|वह कोड सही नहीं है। आपका ऐप अभी जो 6 अंक दिखा रहा है, वे डालें।
That comment is gone|वह टिप्पणी अब नहीं है
That date is before the date you bought it. Fix the date bought first (Edit).|यह तारीख़ ख़रीद की तारीख़ से पहले की है। पहले ख़रीद की तारीख़ ठीक करें (बदलें)।
That device is already signed out|वह डिवाइस पहले से साइन आउट है
That event isn't in the calendar any more|वह घटना अब कैलेंडर में नहीं है
That file isn't a StockPulse backup|वह फ़ाइल StockPulse बैकअप नहीं है
That invite code isn't right|वह न्योता कोड सही नहीं है
That invite link isn't valid any more.|वह न्योता लिंक अब मान्य नहीं है।
That invite link isn't valid any more. Ask your friend for a new one.|वह न्योता लिंक अब मान्य नहीं है। अपने दोस्त से नया माँगें।
That item isn't in your inbox|वह चीज़ आपके इनबॉक्स में नहीं है
That item isn't waiting any more|वह चीज़ अब इंतज़ार में नहीं है
That league is full (50 people)|वह लीग भर चुकी है (50 लोग)
That league no longer exists|वह लीग अब नहीं है
That took too long. Sign in again.|बहुत देर हो गई। फिर से साइन इन करें।
That's 20 comments today. Come back tomorrow.|आज 20 टिप्पणियाँ हो गईं। कल फिर आएँ।
That's an owner account|वह मालिक का खाता है
That's your own code|वह आपका अपना कोड है
The Android app isn't set up yet|Android ऐप अभी सेट नहीं है
The date bought can't be in the future|ख़रीद की तारीख़ भविष्य की नहीं हो सकती
The quantity and price must be more than zero|मात्रा और भाव शून्य से ज़्यादा होने चाहिए
The sale date can't be in the future|बिक्री की तारीख़ भविष्य की नहीं हो सकती
There's no owner email to send it to|भेजने के लिए मालिक का कोई ईमेल नहीं है
They're already in it or already invited|वे पहले से इसमें हैं या बुलाए जा चुके हैं
This gift was already handled|यह तोहफ़ा पहले ही निपटाया जा चुका है
This invite was already handled|यह न्योता पहले ही निपटाया जा चुका है
This reset link has expired or was already used. Ask for a new one.|यह रीसेट लिंक पुराना हो गया है या पहले इस्तेमाल हो चुका है। नया माँगें।
This shared watchlist doesn't exist or was removed|यह शेयर की गई वॉचलिस्ट मौजूद नहीं है या हटा दी गई
This story can only be read on the publisher's website|यह ख़बर सिर्फ़ प्रकाशक की वेबसाइट पर पढ़ी जा सकती है
Too many attempts. Try again in 10 minutes.|बहुत ज़्यादा कोशिशें। 10 मिनट में फिर कोशिश करें।
Too many devices. Turn notifications off on an old device first.|बहुत ज़्यादा डिवाइस। पहले किसी पुराने डिवाइस पर सूचनाएँ बंद करें।
Too many guest visits from your network. Try again in an hour.|आपके नेटवर्क से बहुत ज़्यादा मेहमान विज़िट। एक घंटे में फिर कोशिश करें।
Too many new accounts from your network. Try again in an hour.|आपके नेटवर्क से बहुत ज़्यादा नए खाते। एक घंटे में फिर कोशिश करें।
Too many open orders|बहुत ज़्यादा खुले ऑर्डर
Too many requests. Slow down and try again in a minute.|बहुत ज़्यादा अनुरोध। थोड़ा रुकें और एक मिनट में फिर कोशिश करें।
Too many requests. Try again in 10 minutes.|बहुत ज़्यादा अनुरोध। 10 मिनट में फिर कोशिश करें।
Too many wrong codes. Try again in 10 minutes.|बहुत ज़्यादा ग़लत कोड। 10 मिनट में फिर कोशिश करें।
Trade not found|ट्रेड नहीं मिला
Trailing stops are for selling|ट्रेलिंग स्टॉप बेचने के लिए होते हैं
Two-step sign-in is already on|दो-चरण साइन-इन पहले से चालू है
Type a US stock symbol, like AAPL|कोई अमेरिकी स्टॉक सिंबल लिखें, जैसे AAPL
Unknown account|अनजान खाता
Unknown fund|अनजान फ़ंड
Unknown market|अनजान बाज़ार
Unknown switch|अनजान स्विच
Up to 100 holdings at a time|एक बार में ज़्यादा से ज़्यादा 100 होल्डिंग
Up to 100 journal entries per stock|हर स्टॉक पर ज़्यादा से ज़्यादा 100 डायरी नोट
Up to 50 IPO reminders|ज़्यादा से ज़्यादा 50 IPO रिमाइंडर
Waiting for data|डेटा का इंतज़ार
Write something first|पहले कुछ लिखें
You already have an account|आपका पहले से खाता है
You can be in up to 10 leagues|आप ज़्यादा से ज़्यादा 10 लीग में हो सकते हैं
You can have up to 10 recurring buys|आपकी ज़्यादा से ज़्यादा 10 बार-बार की ख़रीद हो सकती हैं
You can have up to 100 friends|आपके ज़्यादा से ज़्यादा 100 दोस्त हो सकते हैं
You can have up to 5 practice accounts|आपके ज़्यादा से ज़्यादा 5 प्रैक्टिस खाते हो सकते हैं
You can only delete your own comments|आप सिर्फ़ अपनी टिप्पणियाँ हटा सकते हैं
You can only send gifts to your friends|आप सिर्फ़ अपने दोस्तों को तोहफ़े भेज सकते हैं
You can track up to 100 holdings|आप ज़्यादा से ज़्यादा 100 होल्डिंग ट्रैक कर सकते हैं
You can track up to 30 funds|आप ज़्यादा से ज़्यादा 30 फ़ंड ट्रैक कर सकते हैं
You can't suspend your own account|आप अपना ही खाता निलंबित नहीं कर सकते
You don't hold that many of these contracts|आपके पास इतने कॉन्ट्रैक्ट नहीं हैं
You're already friends|आप पहले से दोस्त हैं
You're not in that league|आप उस लीग में नहीं हैं
You've sent a few messages already. Please try again in an hour.|आप पहले ही कुछ संदेश भेज चुके हैं। कृपया एक घंटे में फिर कोशिश करें।
Your watchlist is empty. Add a few stocks to see how they did each day.|आपकी वॉचलिस्ट ख़ाली है। कुछ स्टॉक जोड़ें और देखें कि वे हर दिन कैसे रहे।
Block deal|ब्लॉक डील
Bulk deal|बल्क डील
Insider|इनसाइडर
FINRA trading fee|FINRA ट्रेडिंग फ़ीस
GST (18% on brokerage and charges)|GST (ब्रोकरेज और शुल्क पर 18%)
STT (securities transaction tax)|STT (सिक्योरिटीज़ ट्रांज़ैक्शन टैक्स)
Coins can be bought in small fractions, so $10 is enough to start.|कॉइन छोटे-छोटे हिस्सों में ख़रीदे जा सकते हैं, इसलिए शुरुआत के लिए $10 काफ़ी है।
Futures are for professionals. Most people buy these through a gold, silver or commodity ETF or fund, often from ₹100 or $10.|फ़्यूचर्स पेशेवरों के लिए हैं। ज़्यादातर लोग इन्हें सोना, चाँदी या कमोडिटी ETF या फ़ंड से ख़रीदते हैं, अक्सर ₹100 या $10 से।
Death cross (50-day under 200-day)|डेथ क्रॉस (50-दिन, 200-दिन से नीचे)
Golden cross (50-day over 200-day)|गोल्डन क्रॉस (50-दिन, 200-दिन से ऊपर)
New 52-week high|52 हफ़्ते का नया ऊँचा स्तर
Overbought (RSI over 70)|ओवरबॉट (RSI 70 से ऊपर)
Oversold (RSI under 30)|ओवरसोल्ड (RSI 30 से नीचे)
Pullback to the 50-day average in an uptrend|अपट्रेंड में 50-दिन के औसत तक वापसी
Sharp 4% drop in an uptrend|अपट्रेंड में 4% की तेज़ गिरावट
Still held (as if sold today)|अभी भी पास (मानो आज बेचा)
Needs help|मदद चाहिए
Friends and leagues|दोस्त और लीग
Adding friends and private leagues in practice trading|प्रैक्टिस ट्रेडिंग में दोस्त और निजी लीग जोड़ना
Comments under each stock|हर स्टॉक के नीचे टिप्पणियाँ
Stock discussions|स्टॉक चर्चाएँ
Guide chat|गाइड चैट
The “Ask me” helper in the corner|कोने में “मुझसे पूछें” सहायक
The whole practice-trading site at /paper|/paper पर पूरी प्रैक्टिस-ट्रेडिंग साइट
New sign-ups|नए साइन-अप
New accounts and guest visits. Turn off to stop new people joining|नए खाते और मेहमान विज़िट। नए लोगों को जुड़ने से रोकने के लिए बंद करें
Technology|टेक्नोलॉजी
Financials|वित्तीय
Health care|स्वास्थ्य सेवा
Energy|ऊर्जा
Consumer discretionary|उपभोक्ता (ग़ैर-ज़रूरी)
Consumer staples|उपभोक्ता (ज़रूरी)
Industrials|उद्योग
Materials|मटीरियल
Utilities|यूटिलिटी
Real estate|रियल एस्टेट
Communication|संचार
Semiconductors|सेमीकंडक्टर
Banks|बैंक
Financial services|वित्तीय सेवाएँ
Pharma|फ़ार्मा
Auto|ऑटो
Metals|धातु
Realty|रियल्टी
Media|मीडिया
Infrastructure|इन्फ्रास्ट्रक्चर
PSU banks|सरकारी बैंक
per ounce|प्रति औंस
per pound|प्रति पाउंड
per tonne|प्रति टन
per barrel|प्रति बैरल
per MMBtu|प्रति MMBtu
The big picture|बड़ी तस्वीर
Highs and lows|ऊँचे और निचले स्तर
The trend|ट्रेंड
How fast it moved|कितनी तेज़ी से चला
How bumpy the ride is|सफ़र कितना ऊबड़-खाबड़ है
The last month|पिछला महीना
This describes what the price did. It can't tell you what it will do next.|यह बताता है कि भाव ने क्या किया। यह नहीं बता सकता कि आगे क्या करेगा।
There isn't enough price history yet to explain this chart.|इस चार्ट को समझाने के लिए अभी भाव का काफ़ी इतिहास नहीं है।
Trades closed|बंद ट्रेड
Win rate|जीत की दर
Average win|औसत जीत
Average loss|औसत घाटा
Held winners|मुनाफ़े वाले ट्रेड कितने समय रखे
Held losers|घाटे वाले ट्रेड कितने समय रखे
Best trade|सबसे अच्छा ट्रेड
Worst trade|सबसे बुरा ट्रेड
Your average win is bigger than your average loss. That's the habit that makes money over time, even with some losing trades.|आपकी औसत जीत आपके औसत घाटे से बड़ी है। यही आदत समय के साथ पैसा बनाती है, कुछ घाटे वाले ट्रेड के बावजूद।
You let winners run longer than losers. Good discipline.|आप मुनाफ़े वाले ट्रेड को घाटे वालों से ज़्यादा देर चलने देते हैं। अच्छा अनुशासन।
You haven't used a stop-loss or trailing stop yet. Try one on your next trade: it sells for you automatically if the price falls too far.|आपने अभी तक स्टॉप-लॉस या ट्रेलिंग स्टॉप इस्तेमाल नहीं किया। अगले ट्रेड पर आज़माएँ: भाव बहुत गिरने पर यह अपने-आप बेच देता है।
Your money is spread over several stocks, so no single one can sink you.|आपका पैसा कई स्टॉक में बँटा है, इसलिए कोई एक स्टॉक आपको डुबा नहीं सकता।
None of your trades has a note. A one-line reason ("bought because…") makes it much easier to learn what works for you.|आपके किसी ट्रेड पर नोट नहीं है। एक लाइन की वजह ("इसलिए ख़रीदा…") से यह सीखना बहुत आसान होता है कि आपके लिए क्या काम करता है।
You're practising with fake money before risking real money. That's the smartest first step.|असली पैसा दाँव पर लगाने से पहले आप नकली पैसे से अभ्यास कर रहे हैं। यही सबसे समझदार पहला क़दम है।
No big problems spotted. Keep a note of why you make each trade and review again in a couple of weeks.|कोई बड़ी दिक़्क़त नहीं दिखी। हर ट्रेड की वजह लिखते रहें और कुछ हफ़्तों में फिर देखें।
No alerts for you in the last 24 hours.|पिछले 24 घंटों में आपके लिए कोई अलर्ट नहीं।
Be ready for big swings if you own it.|अगर यह आपके पास है तो बड़े उतार-चढ़ाव के लिए तैयार रहें।
a strong year|मज़बूत साल
a good year|अच्छा साल
a flat year|सपाट साल
a weak year|कमज़ोर साल
a rough year|मुश्किल साल
trending up|ऊपर का रुख़
trending down|नीचे का रुख़
mixed signals|मिले-जुले संकेत
calm|शांत
fairly normal|काफ़ी सामान्य
bumpy|ऊबड़-खाबड़
very bumpy|बहुत ऊबड़-खाबड़
near the top of|के ऊपरी छोर के पास
near the bottom of|के निचले छोर के पास
in the upper half of|के ऊपरी आधे हिस्से में
in the lower half of|के निचले आधे हिस्से में
golden|गोल्डन
death|डेथ
above|ऊपर
below|नीचे
jumped|उछला
rose|बढ़ा
fell sharply|तेज़ी से गिरा
slipped|थोड़ा फिसला
barely moved|लगभग नहीं हिला
The S&P 500|S&P 500
year|साल
today|आज
tomorrow|कल
day|दिन
week|हफ़्ते
month|महीने
second|दूसरे
third|तीसरे
silver|चाँदी की
bronze|कांस्य की
January|जनवरी
February|फ़रवरी
March|मार्च
April|अप्रैल
May|मई
June|जून
July|जुलाई
August|अगस्त
September|सितंबर
October|अक्टूबर
November|नवंबर
December|दिसंबर
52-week high|52 हफ़्ते का ऊँचा स्तर
52-week low|52 हफ़्ते का निचला स्तर
Golden cross|गोल्डन क्रॉस
Death cross|डेथ क्रॉस
New sign-in to your account|आपके खाते में नया साइन-इन
StockPulse test alert|StockPulse टेस्ट अलर्ट
Your notifications are working.|आपकी सूचनाएँ काम कर रही हैं।
You won last week's practice-trading challenge!|आपने पिछले हफ़्ते का प्रैक्टिस-ट्रेडिंग मुक़ाबला जीता!
Worth watching|देखने लायक
Strong buy signal|मज़बूत ख़रीद संकेत
Buy signal|ख़रीद संकेत
Good news (a quick guess from the headline)|अच्छी ख़बर (सुर्ख़ी से एक झटपट अंदाज़ा)
Bad news (a quick guess from the headline)|बुरी ख़बर (सुर्ख़ी से एक झटपट अंदाज़ा)
Neutral news (a quick guess from the headline)|सामान्य ख़बर (सुर्ख़ी से एक झटपट अंदाज़ा)
Assumes your money grows by the yearly return you chose. Real returns go up and down, so treat this as a guide, not a promise. You get an alert when a goal passes halfway and when you reach it.|मान लिया गया है कि आपका पैसा आपके चुने सालाना रिटर्न से बढ़ता है। असली रिटर्न ऊपर-नीचे होते हैं, इसलिए इसे वादा नहीं, अंदाज़ा मानें। लक्ष्य आधा पार होने पर और पूरा होने पर आपको अलर्ट मिलता है।
Beginner|शुरुआती
Intermediate|मध्यम
Advanced|एडवांस्ड
Only your first name and your % return are shown.|सिर्फ़ आपका पहला नाम और आपका % रिटर्न दिखता है।
Quantity|मात्रा
limit|लिमिट
Oversold dip in a long-term uptrend|लंबी अवधि के अपट्रेंड में ओवरसोल्ड गिरावट
Breaking out near its 52-week high|52 हफ़्ते के ऊँचे स्तर के पास ब्रेकआउट
Fresh golden cross (50-day over 200-day)|नया गोल्डन क्रॉस (50-दिन, 200-दिन से ऊपर)
Near its 52-week low (high risk)|52 हफ़्ते के निचले स्तर के पास (ज़्यादा जोखिम)
· gave|· दिए
· took|· लिए
· reset to|· रीसेट किया
a browser on an unknown device|किसी अनजान डिवाइस पर एक ब्राउज़र
Direct or a shared link|सीधे या शेयर किए गए लिंक से
Downloaded a full backup|पूरा बैकअप डाउनलोड किया
Try something new|कुछ नया आज़माएँ
New in practice trading|प्रैक्टिस ट्रेडिंग में नया
StockPulse Paper|StockPulse पेपर
Get told the moment a price moves|भाव हिलते ही ख़बर पाएँ
Open any stock and set a price alert. StockPulse watches it all day and tells you on your phone, by Telegram or by email.|कोई भी स्टॉक खोलें और भाव अलर्ट लगाएँ। StockPulse दिन भर उस पर नज़र रखता है और आपको फ़ोन, Telegram या ईमेल से बताता है।
Set an alert|अलर्ट लगाएँ
See today’s buy ideas|आज के ख़रीद आइडिया देखें
Ideas scores stocks on trend, momentum, news and analysts every day and shows the best-rated ones, with the reasons.|आइडिया हर दिन ट्रेंड, रफ़्तार, ख़बरों और एनालिस्टों के आधार पर स्टॉक को स्कोर देता है और सबसे अच्छी रेटिंग वाले, वजहों के साथ, दिखाता है।
Show me the ideas|आइडिया दिखाएँ
Compete with your friends|अपने दोस्तों से मुक़ाबला करें
Make a private league, invite friends with a code, and see who grows their practice money the most each week.|एक निजी लीग बनाएँ, कोड से दोस्तों को बुलाएँ, और देखें कि हर हफ़्ते किसका प्रैक्टिस पैसा सबसे ज़्यादा बढ़ता है।
Open Friends|दोस्त खोलें
Compare stocks side by side|स्टॉक की आमने-सामने तुलना करें
Put up to 4 stocks next to each other: price moves, how bumpy they are, valuation and dividends.|4 तक स्टॉक साथ-साथ रखें: भाव की चाल, कितने ऊबड़-खाबड़ हैं, वैल्यूएशन और डिविडेंड।
Compare stocks|स्टॉक की तुलना करें
Find stocks with the screener|स्क्रीनर से स्टॉक खोजें
Filter by P/E, RSI, size, dividend and how far below the high a stock is, then sort the results.|P/E, RSI, आकार, डिविडेंड और ऊँचे स्तर से दूरी से छाँटें, फिर नतीजों को क्रम में लगाएँ।
Open the screener|स्क्रीनर खोलें
Never miss results day|नतीजों का दिन कभी न चूकें
The earnings calendar shows when the companies you follow report, and can remind you the day before.|नतीजों का कैलेंडर दिखाता है कि आपकी कंपनियाँ कब नतीजे देंगी, और एक दिन पहले याद दिला सकता है।
See the calendar|कैलेंडर देखें
Set a money goal|पैसे का एक लक्ष्य तय करें
Tell StockPulse what you are saving for and by when. It works out how much to put away each month.|StockPulse को बताएँ कि आप किसके लिए और कब तक बचत कर रहे हैं। यह हिसाब लगाता है कि हर महीने कितना अलग रखना है।
Set a goal|लक्ष्य तय करें
Try the SIP calculator|SIP कैलकुलेटर आज़माएँ
See what a monthly SIP could grow to over 5, 10 or 20 years, and how much of it is growth.|देखें कि मासिक SIP 5, 10 या 20 साल में कितनी बढ़ सकती है, और उसमें कितनी बढ़त है।
Open the calculator|कैलकुलेटर खोलें
Learn investing in 10 short lessons|10 छोटे पाठों में निवेश सीखें
From “what is a share?” to stop-losses and diversification, with quick quizzes and real-life examples.|“शेयर क्या है?” से लेकर स्टॉप-लॉस और विविधीकरण तक, छोटे क्विज़ और असल ज़िंदगी के उदाहरणों के साथ।
Start learning|सीखना शुरू करें
Ask the guide anything|गाइड से कुछ भी पूछें
The “Ask me” button in the corner answers questions about stocks, prices and how to use StockPulse.|कोने का “मुझसे पूछें” बटन स्टॉक, भाव और StockPulse इस्तेमाल करने के सवालों के जवाब देता है।
Ask a question|सवाल पूछें
StockPulse in Hindi|हिंदी में StockPulse
The whole site now works in Hindi too. Switch language any time in Settings.|पूरी साइट अब हिंदी में भी चलती है। सेटिंग्स में कभी भी भाषा बदलें।
Open Settings|सेटिंग्स खोलें
Try options with pretend money|नकली पैसे से ऑप्शंस आज़माएँ
Buy calls and puts on US stocks and see how options really behave, without risking anything.|अमेरिकी स्टॉक पर कॉल और पुट ख़रीदें और देखें कि ऑप्शंस असल में कैसे चलते हैं, बिना कोई जोखिम।
Try options|ऑप्शंस आज़माएँ
Protect a trade with a stop-loss|स्टॉप-लॉस से ट्रेड बचाएँ
A stop-loss or trailing stop sells for you automatically if the price falls too far. A bracket order adds a profit target too.|भाव बहुत गिरने पर स्टॉप-लॉस या ट्रेलिंग स्टॉप अपने-आप बेच देता है। ब्रैकेट ऑर्डर मुनाफ़े का टारगेट भी जोड़ता है।
Place an order|ऑर्डर लगाएँ
Enter this week’s challenge|इस हफ़्ते के चैलेंज में हिस्सा लें
Make at least one trade this week to join. The best % return from Monday to Sunday wins.|हिस्सा लेने के लिए इस हफ़्ते कम से कम एक ट्रेड करें। सोमवार से रविवार तक सबसे अच्छा % रिटर्न जीतता है।
See the leaderboard|लीडरबोर्ड देखें
Start a league with friends|दोस्तों के साथ लीग शुरू करें
Invite friends with a code and compete every week. You can even send each other practice money as gifts.|कोड से दोस्तों को बुलाएँ और हर हफ़्ते मुक़ाबला करें। आप एक-दूसरे को तोहफ़े में प्रैक्टिस पैसा भी भेज सकते हैं।
Trade through a real crash|असली क्रैश में ट्रेड करें
Replay lets you trade through famous market crashes day by day, at the real prices of the time.|रीप्ले आपको मशहूर बाज़ार क्रैश में दिन-ब-दिन, उस समय के असली भावों पर ट्रेड करने देता है।
Start a replay|रीप्ले शुरू करें
Keep a trading diary|ट्रेडिंग डायरी रखें
Write down why you bought. Later you can check which reasons actually worked.|लिखें कि आपने क्यों ख़रीदा। बाद में देख सकते हैं कि कौन-सी वजहें सच में काम आईं।
Open the diary|डायरी खोलें
Get your trade review|अपने ट्रेड की समीक्षा पाएँ
After a few closed trades, the report shows your win rate, best and worst trades, and tips to improve.|कुछ ट्रेड बंद होने के बाद रिपोर्ट आपकी जीत की दर, सबसे अच्छे और बुरे ट्रेड, और सुधार के टिप्स दिखाती है।
See my report|मेरी रिपोर्ट देखें
Practise with Indian stocks|भारतीय स्टॉक से अभ्यास करें
Switch to the India account for ₹1,00,000 of practice money to trade NSE and BSE stocks.|NSE और BSE स्टॉक में ट्रेड करने के लिए ₹1,00,000 के प्रैक्टिस पैसे वाले भारत खाते पर जाएँ।
Switch to India|भारत पर जाएँ
Ask the guide while you trade|ट्रेड करते हुए गाइड से पूछें
Not sure what a limit order or P/E is? The “Ask me” button in the corner explains it.|लिमिट ऑर्डर या P/E क्या है, पक्का नहीं? कोने का “मुझसे पूछें” बटन समझाता है।
Trading words, prices and how practice trading works|ट्रेडिंग के शब्द, भाव और प्रैक्टिस ट्रेडिंग कैसे काम करती है
What is a stop-loss?|स्टॉप-लॉस क्या है?
What is a limit order?|लिमिट ऑर्डर क्या है?
How do options work?|ऑप्शंस कैसे काम करते हैं?
How does the weekly challenge work?|हफ़्ते का चैलेंज कैसे काम करता है?
What is P/E?|P/E क्या है?
Ask about a stock or how to trade…|किसी स्टॉक या ट्रेड करने के बारे में पूछें…
Practice money only. Not financial advice. The guide never trades for you.|सिर्फ़ प्रैक्टिस पैसा। वित्तीय सलाह नहीं। गाइड कभी आपके लिए ट्रेड नहीं करता।
Your question|आपका सवाल
Size ▼|आकार ▼
Size ▲|आकार ▲
Steady uptrend: above its 50- and 200-day averages|स्थिर अपट्रेंड: अपने 50- और 200-दिन के औसत से ऊपर
Below its 200-day average (long-term trend is down)|अपने 200-दिन के औसत से नीचे (लंबी अवधि का ट्रेंड नीचे है)
Company is currently loss-making|कंपनी अभी घाटे में है
(optional)|(वैकल्पिक)
or|या
Hold|होल्ड
Strong Buy|मज़बूत ख़रीद
Underperform|कमज़ोर प्रदर्शन
Sell|बेचें
"""

RAW = [
    (r'^(\d) of 3 added\. Search by name or ticker\.$', '3 में से {1} जुड़े। नाम या टिकर से खोजें।'),
    # explain this chart
    (r"^Over the last (year|\d+ trading days) the price went from (.+?) to (.+?), ([+−-][\d.]+%)\. That's (.+)\.$", 'पिछले {1} में भाव {2} से {3} हुआ, {4}। यह {5} रहा।'),
    (r'^(\d+) trading days$', '{1} कारोबारी दिन'),
    (r"^Its highest price this year was (.+?) and its lowest (.+?)\. Today it's (.+?) that range, (\d+)% below the high\.$", 'इस साल इसका सबसे ऊँचा भाव {1} और सबसे निचला {2} रहा। आज यह उस दायरे {3} है, ऊँचे स्तर से {4}% नीचे।'),
    (r"^Its highest price this year was (.+?) and its lowest (.+?)\. Today it's (.+?) that range, right at the high\.$", 'इस साल इसका सबसे ऊँचा भाव {1} और सबसे निचला {2} रहा। आज यह उस दायरे {3} है, ठीक ऊँचे स्तर पर।'),
    (r'^The price is above both its 50-day and 200-day average lines\. Traders call this an uptrend\.(?: (.+))?$', 'भाव अपनी 50-दिन और 200-दिन, दोनों औसत लाइनों से ऊपर है। ट्रेडर इसे अपट्रेंड कहते हैं। {1}'),
    (r'^The price is below both its 50-day and 200-day average lines\. Traders call this a downtrend\.(?: (.+))?$', 'भाव अपनी 50-दिन और 200-दिन, दोनों औसत लाइनों से नीचे है। ट्रेडर इसे डाउनट्रेंड कहते हैं। {1}'),
    (r'^The price is above its 200-day average \(the long-term trend is up\) but has wobbled recently\.(?: (.+))?$', 'भाव अपने 200-दिन के औसत से ऊपर है (लंबी अवधि का ट्रेंड ऊपर है), पर हाल में डगमगाया है। {1}'),
    (r'^The price is below its 200-day average \(the long-term trend is down\) but has bounced recently\.(?: (.+))?$', 'भाव अपने 200-दिन के औसत से नीचे है (लंबी अवधि का ट्रेंड नीचे है), पर हाल में उछला है। {1}'),
    (r'^A (golden|death) cross happened (today|\d+ days ago): the 50-day line crossed (above|below) the 200-day\.$', '{2} {1} क्रॉस हुआ: 50-दिन की लाइन 200-दिन की लाइन से {3} गई।'),
    (r'^(\d+) days ago$', '{1} दिन पहले'),
    (r'^RSI is (\d+), above 70\. It has risen fast lately and sometimes cools off after a run like this\.$', 'RSI {1} है, 70 से ऊपर। हाल में यह तेज़ी से बढ़ा है और ऐसी तेज़ी के बाद कभी-कभी ठंडा पड़ता है।'),
    (r'^RSI is (\d+), under 30\. It has fallen fast lately and sometimes bounces after a drop like this\.$', 'RSI {1} है, 30 से नीचे। हाल में यह तेज़ी से गिरा है और ऐसी गिरावट के बाद कभी-कभी उछलता है।'),
    (r'^RSI is (\d+), in the normal 30 to 70 zone\. No unusually fast move right now\.$', 'RSI {1} है, सामान्य 30 से 70 के दायरे में। अभी कोई असामान्य तेज़ चाल नहीं।'),
    (r'^On a typical day it moves about ([\d.]+)%, which is (.+?)\. Its worst fall from a high this year was (\d+)%\.(?: (.+))?$', 'आम दिन में यह लगभग {1}% हिलता है, जो {2} है। इस साल ऊँचे स्तर से इसकी सबसे बड़ी गिरावट {3}% रही। {4}'),
    (r"^In the last month it's ([+−-][\d.]+%), and ([+−-][\d.]+%) in the last week\.$", 'पिछले महीने में यह {1} रहा, और पिछले हफ़्ते में {2}।'),
    (r"^In the last month it's ([+−-][\d.]+%)\.$", 'पिछले महीने में यह {1} रहा।'),
    (r'^(.+): (a strong year|a good year|a flat year|a weak year|a rough year), (trending up|trending down|mixed signals)\.$', '{1}: {2}, {3}।'),
    # today in 3 lines
    (r'^(.+) (jumped|rose|fell sharply|slipped|barely moved) today \((.+)\)\.$', 'आज {1} {2} ({3})।'),
    (r'^(\d+) of your (\d+) watchlist stocks are up\. Best: (\S+) ([^;]+); worst: (\S+) (.+)\.$', 'आपकी वॉचलिस्ट के {2} में से {1} स्टॉक ऊपर हैं। सबसे अच्छा: {3} {4}; सबसे बुरा: {5} {6}।'),
    (r'^(\d+) of your (\d+) watchlist stocks are up\. Best: (\S+) (.+)\.$', 'आपकी वॉचलिस्ट के {2} में से {1} स्टॉक ऊपर हैं। सबसे अच्छा: {3} {4}।'),
    (r'^(\d+) of your (\d+) watchlist stocks are up\. worst: (\S+) (.+)\.$', 'आपकी वॉचलिस्ट के {2} में से {1} स्टॉक ऊपर हैं। सबसे बुरा: {3} {4}।'),
    (r'^(\d+) of your (\d+) watchlist stocks are up\.$', 'आपकी वॉचलिस्ट के {2} में से {1} स्टॉक ऊपर हैं।'),
    (r'^You got (\d+) alerts? in the last 24 hours\. Your practice money is (.+) since yesterday\.$', 'पिछले 24 घंटों में आपको {1} अलर्ट मिले। कल से आपका प्रैक्टिस पैसा {2} है।'),
    (r'^You got (\d+) alerts? in the last 24 hours\.$', 'पिछले 24 घंटों में आपको {1} अलर्ट मिले।'),
    (r'^No alerts for you in the last 24 hours\. Your practice money is (.+) since yesterday\.$', 'पिछले 24 घंटों में आपके लिए कोई अलर्ट नहीं। कल से आपका प्रैक्टिस पैसा {1} है।'),
    # practice trade review
    (r"^Close at least 3 trades \(sell something you bought\) and I'll review how you're doing\. So far: (\d+)\.$", 'कम से कम 3 ट्रेड बंद करें (जो ख़रीदा उसे बेचें), फिर मैं बताऊँगा कि आप कैसा कर रहे हैं। अब तक: {1}।'),
    (r"^Your average loss \((.+?)\) is bigger than your average win \((.+?)\)\. Try a stop-loss order so one bad trade can't wipe out several good ones\.$", 'आपका औसत घाटा ({1}) आपकी औसत जीत ({2}) से बड़ा है। स्टॉप-लॉस ऑर्डर आज़माएँ ताकि एक बुरा ट्रेड कई अच्छे ट्रेड का फ़ायदा न मिटा दे।'),
    (r"^You keep losing trades about (.+?) but winners only (.+?)\. Many beginners sell winners too early and hold losers hoping they'll come back\. Try the opposite\.$", 'आप घाटे वाले ट्रेड लगभग {1} रखते हैं, पर मुनाफ़े वाले सिर्फ़ {2}। कई नए लोग मुनाफ़े वाले जल्दी बेच देते हैं और घाटे वाले इस उम्मीद में रखते हैं कि वे लौट आएँगे। इसका उल्टा करके देखें।'),
    (r'^(\d+) min$', '{1} मिनट'),
    (r'^(\d+) h$', '{1} घंटे'),
    (r'^You won (\d+)% of your trades\. Nice\.$', 'आपने अपने {1}% ट्रेड जीते। बढ़िया।'),
    (r'^Only (\d+)% of trades were winners\. Before buying, write down why in the Journal, and check later which reasons worked\.$', 'सिर्फ़ {1}% ट्रेड मुनाफ़े में रहे। ख़रीदने से पहले डायरी में वजह लिखें, और बाद में देखें कि कौन-सी वजहें काम आईं।'),
    (r'^You made (\d+) trades this week\. Trading very often usually adds costs and mistakes\. Fewer, better-planned trades tend to do better\.$', 'आपने इस हफ़्ते {1} ट्रेड किए। बहुत ज़्यादा ट्रेडिंग से अक्सर ख़र्च और ग़लतियाँ बढ़ती हैं। कम पर बेहतर सोचे हुए ट्रेड आमतौर पर बेहतर रहते हैं।'),
    (r'^Costs \((.+?)\) ate a big part of your result\. Fewer trades means fewer costs\.$', 'ख़र्च ({1}) ने आपके नतीजे का बड़ा हिस्सा खा लिया। कम ट्रेड यानी कम ख़र्च।'),
    (r'^(\S+) is (\d+)% of your account\. If it falls hard, so does everything\. Spreading money over more stocks lowers that risk\.$', '{1} आपके खाते का {2}% है। अगर यह ज़ोर से गिरा तो सब कुछ गिरेगा। ज़्यादा स्टॉक में पैसा बाँटने से यह जोखिम घटता है।'),
    (r'^About break-even across (\d+) closed trades\.$', '{1} बंद ट्रेड में लगभग न नफ़ा न नुक़सान।'),
    (r'^Up (.+) across (\d+) closed trades\.$', '{2} बंद ट्रेड में {1} ऊपर।'),
    (r'^Down (.+) across (\d+) closed trades\.$', '{2} बंद ट्रेड में {1} नीचे।'),
    # server error messages with values
    (r'^1 share costs (.+?)\. Many US apps let you buy a fraction of a share from about \$5\.$', '1 शेयर की क़ीमत {1} है। कई अमेरिकी ऐप लगभग $5 से शेयर का एक हिस्सा ख़रीदने देते हैं।'),
    (r'^1 share costs (.+?)\. With a typical ₹20 brokerage fee, buy at least about ₹2,000 so fees stay under 1%\.$', '1 शेयर की क़ीमत {1} है। आम ₹20 ब्रोकरेज फ़ीस के साथ, कम से कम लगभग ₹2,000 का ख़रीदें ताकि फ़ीस 1% से कम रहे।'),
    (r"^Couldn't get a price for (.+?) right now\. Try again in a minute\.$", 'अभी {1} का भाव नहीं मिल सका। एक मिनट में फिर कोशिश करें।'),
    (r"^Couldn't get a price for (.+?) right now$", 'अभी {1} का भाव नहीं मिल सका'),
    (r"^Couldn't get a price for (.+)$", '{1} का भाव नहीं मिल सका'),
    (r"^Couldn't load prices for (.+) from that date\. It may not have been trading yet, or the symbol may be wrong\.$", 'उस तारीख़ से {1} के भाव नहीं मिल सके। हो सकता है तब इसका कारोबार शुरू न हुआ हो, या सिंबल ग़लत हो।'),
    (r"^Couldn't find (.+)$", '{1} नहीं मिला'),
    (r'^Not enough cash: this needs (.+)$', 'कैश काफ़ी नहीं: इसके लिए {1} चाहिए'),
    (r'^One gift can be worth at most (.+) \(this is (.+)\)$', 'एक तोहफ़ा ज़्यादा से ज़्यादा {1} का हो सकता है (यह {2} का है)'),
    (r'^One gift can be at most (.+)$', 'एक तोहफ़ा ज़्यादा से ज़्यादा {1} का हो सकता है'),
    (r'^Recurring buy set: (.+) of (.+) every (.+)\. The first buy happens within a minute\.$', 'बार-बार की ख़रीद तय: हर {3} {2} का {1}। पहली ख़रीद एक मिनट के अंदर होगी।'),
    (r'^Restore failed, nothing was changed: (.+)$', 'रीस्टोर नहीं हुआ, कुछ नहीं बदला: {1}'),
    (r"^That's less than one share \((.+)\)\. Stocks are bought in whole shares, so raise the amount\.$", 'यह एक शेयर से कम है ({1})। स्टॉक पूरे शेयरों में ख़रीदे जाते हैं, इसलिए रक़म बढ़ाएँ।'),
    (r'^The email service said: (.+)$', 'ईमेल सेवा ने कहा: {1}'),
    (r"^The stop-loss must be below today's price \((.+)\)$", 'स्टॉप-लॉस आज के भाव ({1}) से नीचे होना चाहिए'),
    (r"^The target must be above today's price \((.+)\)$", 'टारगेट आज के भाव ({1}) से ऊपर होना चाहिए'),
    (r'^They only have (.+) in cash$', 'उनके पास सिर्फ़ {1} कैश है'),
    (r'^You can have up to (\d+) goals$', 'आपके ज़्यादा से ज़्यादा {1} लक्ष्य हो सकते हैं'),
    (r'^You can send up to (\d+) gifts a day$', 'आप दिन में ज़्यादा से ज़्यादा {1} तोहफ़े भेज सकते हैं'),
    (r"^You don't have (.+) shares of (.+) to give$", 'आपके पास देने के लिए {2} के {1} शेयर नहीं हैं'),
    (r'^You only have (.+) to spend$', 'ख़र्च के लिए आपके पास सिर्फ़ {1} है'),
    (r'^You only have (.+) of (.+)$', 'आपके पास {2} के सिर्फ़ {1} हैं'),
    (r'^You only own (.+?)\.?$', 'आपके पास सिर्फ़ {1} हैं।'),
    (r"^(.+) didn't trade yet on that date\. Try a later date\.$", 'उस तारीख़ पर {1} का कारोबार शुरू नहीं हुआ था। बाद की तारीख़ आज़माएँ।'),
    (r'^(.+) has no prices after that date$', 'उस तारीख़ के बाद {1} के भाव नहीं हैं'),
    (r'^No price history for (.+)$', '{1} का भाव इतिहास नहीं है'),
    # alerts
    (r'^(\S+) hit your (.+) target$', '{1} आपके {2} के टारगेट पर पहुँचा'),
    (r'^(\S+) fell to your (.+) level$', '{1} गिरकर आपके {2} के स्तर पर आया'),
    (r'^Now (.+) \(([+-][\d.]+)% today\)$', 'अभी {1} (आज {2}%)'),
    (r'^Now (.+)\. Price (.+) \(([+-][\d.]+)% today\)\.$', 'अभी {1}। भाव {2} (आज {3}%)।'),
    (r'^(\S+) reached your stop-loss level$', '{1} आपके स्टॉप-लॉस स्तर पर पहुँचा'),
    (r'^(\S+) reached your take-profit level$', '{1} आपके टेक-प्रॉफ़िट स्तर पर पहुँचा'),
    (r'^Position ([+-][\d.]+)% \((.+) vs cost (.+)\)$', 'पोज़ीशन {1}% ({2}, लागत {3})'),
    (r'^(\S+) up ([+-][\d.]+)% today$', '{1} आज {2}% ऊपर'),
    (r'^(\S+) down ([+-][\d.]+)% today$', '{1} आज {2}% नीचे'),
    (r'^(.+), crossed ([+-][\d.]+)% \(prev close (.+)\)$', '{1}, {2}% पार (पिछला बंद {3})'),
    (r'^(\S+) surging: ([+-][\d.]+)% in 15 min$', '{1} में तेज़ उछाल: 15 मिनट में {2}%'),
    (r'^(\S+) dropping fast: ([+-][\d.]+)% in 15 min$', '{1} तेज़ी से गिर रहा: 15 मिनट में {2}%'),
    (r'^([$₹][\d.,]+) to ([$₹][\d.,]+)$', '{1} से {2}'),
    (r"^(\S+) down ([+-]?[\d.]+)% from today's high$", '{1} आज के ऊँचे स्तर से {2}% नीचे'),
    (r'^High (.+), now (.+)$', 'ऊँचा {1}, अभी {2}'),
    (r'^(\S+) gapped up ([+-][\d.]+)% at the open$', '{1} खुलते ही {2}% ऊपर'),
    (r'^(\S+) gapped down ([+-][\d.]+)% at the open$', '{1} खुलते ही {2}% नीचे'),
    (r'^Open (.+) vs prev close (.+)$', 'खुला {1}, पिछला बंद {2}'),
    (r'^(\S+) is oversold \(RSI (\d+)\)$', '{1} ओवरसोल्ड है (RSI {2})'),
    (r'^(\S+) is overbought \(RSI (\d+)\)$', '{1} ओवरबॉट है (RSI {2})'),
    (r'^RSI\(14\) under (\S+) at (.+)\. Possible bounce setup\.$', 'RSI(14) {1} से नीचे, भाव {2}। उछाल की संभावना।'),
    (r'^RSI\(14\) over (\S+) at (.+)\. Stretched; pullback risk\.$', 'RSI(14) {1} से ऊपर, भाव {2}। ज़्यादा खिंचा हुआ; गिरावट का जोखिम।'),
    (r'^(\S+) at a 52-week high$', '{1} 52 हफ़्ते के ऊँचे स्तर पर'),
    (r'^(\S+) at a 52-week low$', '{1} 52 हफ़्ते के निचले स्तर पर'),
    (r'^(.+) vs 52-week high (.+)$', '{1}, 52 हफ़्ते का ऊँचा {2}'),
    (r'^(.+) vs 52-week low (.+)$', '{1}, 52 हफ़्ते का निचला {2}'),
    (r'^(\S+) golden cross$', '{1} गोल्डन क्रॉस'),
    (r'^(\S+) death cross$', '{1} डेथ क्रॉस'),
    (r'^50-day average crossed above the 200-day today$', 'आज 50-दिन का औसत 200-दिन से ऊपर गया'),
    (r'^50-day average crossed below the 200-day today$', 'आज 50-दिन का औसत 200-दिन से नीचे गया'),
    (r'^50-day average crossed above the 200-day (\d+) session\(s\) ago$', '{1} सत्र पहले 50-दिन का औसत 200-दिन से ऊपर गया'),
    (r'^50-day average crossed below the 200-day (\d+) session\(s\) ago$', '{1} सत्र पहले 50-दिन का औसत 200-दिन से नीचे गया'),
    (r'^(\S+) trading on unusual volume \(([\d.]+)x\)$', '{1} में असामान्य कारोबार ({2}x)'),
    (r'^Projected ([\d.]+)M vs avg ([\d.]+)M, price ([+-][\d.]+)%$', 'अनुमान {1}M, औसत {2}M, भाव {3}%'),
    (r'^([+-][\d.]+)% day$', 'दिन में {1}%'),
    (r'^([+-][\d.]+)% in 15m$', '15 मिनट में {1}%'),
    (r'^Gap ([+-][\d.]+)%$', 'गैप {1}%'),
    (r'^Oversold · RSI (\d+)$', 'ओवरसोल्ड · RSI {1}'),
    (r'^Overbought · RSI (\d+)$', 'ओवरबॉट · RSI {1}'),
    (r'^(\S+) in the news$', '{1} ख़बरों में'),
    (r'^New IPO: (.+)$', 'नया IPO: {1}'),
    (r'^IPO opens today: (.+)$', 'IPO आज खुला: {1}'),
    (r'^Last day to apply: (.+) IPO$', 'आवेदन का आख़िरी दिन: {1} IPO'),
    (r'^(.+) is expected to start trading tomorrow$', '{1} का कारोबार कल शुरू होने की उम्मीद है'),
    (r'^(.+) is expected to start trading today$', '{1} का कारोबार आज शुरू होने की उम्मीद है'),
    (r'^(\S+) reports earnings (today|tomorrow)$', '{1} {2} नतीजे देगा'),
    (r'^(\S+) paid a dividend of (.+) per share$', '{1} ने प्रति शेयर {2} का डिविडेंड दिया'),
    (r'^(\S+) had a (\S+) stock split$', '{1} में {2} स्टॉक स्प्लिट हुआ'),
    (r"^You're the (.+) practice-trading champion!$", 'आप {1} के प्रैक्टिस-ट्रेडिंग चैंपियन हैं!'),
    (r'^In under an hour: (.+) \((.+)\)$', 'एक घंटे के अंदर: {1} ({2})'),
    (r'^(\d+) updates on (.+)$', '{2} पर {1} अपडेट'),
    (r'^Your portfolio is down ([\d.]+)% today$', 'आपका पोर्टफोलियो आज {1}% नीचे है'),
    (r'^Paper order cancelled: (buy|sell) (\S+) (\S+)$', 'प्रैक्टिस ऑर्डर रद्द: {3} के {2} ({1})'),
    (r'^Recurring buy skipped: (\S+)$', 'बार-बार की ख़रीद छूटी: {1}'),
    (r'^Paper trade filled: bought (\S+) (\S+)$', 'प्रैक्टिस ट्रेड पूरा: {2} के {1} ख़रीदे'),
    (r'^Paper trade filled: sold (\S+) (\S+)$', 'प्रैक्टिस ट्रेड पूरा: {2} के {1} बेचे'),
    (r'^(Limit|Stop-loss|Trailing stop|Recurring buy) order filled at (.+)\. Practice money only\.$', '{1} ऑर्डर {2} पर पूरा हुआ। सिर्फ़ प्रैक्टिस पैसा।'),
    (r'^Bracket (target|stop-loss) hit at (.+), so the other half was cancelled\. Practice money only\.$', 'ब्रैकेट का {1} {2} पर लगा, इसलिए दूसरा हिस्सा रद्द हुआ। सिर्फ़ प्रैक्टिस पैसा।'),
    (r'^New (strong buy|buy) rating: (\S+)$', 'नई {1} रेटिंग: {2}'),
    (r'^(Strong buy signal|Buy signal|Worth watching): (\S+), (.+)$', '{1}: {2}, {3}'),
    (r'^League results: you won (.+) for (.+)!$', 'लीग के नतीजे: आपने {2} के लिए {1} जीती!'),
    (r'^League results: (second|third) in (.+) for (.+)$', 'लीग के नतीजे: {3} के लिए {2} में {1} स्थान'),
    (r'^League results: (.+) won (.+) for (.+)$', 'लीग के नतीजे: {3} के लिए {2} में {1} जीते'),
    (r'^Your practice money grew ([+-][\d.]+)%, the best of (\d+)\. A gold trophy is in your cabinet\.(?: (.+))?$', 'आपका प्रैक्टिस पैसा {1}% बढ़ा, {2} में सबसे अच्छा। आपकी अलमारी में सोने की ट्रॉफ़ी है। {3}'),
    (r'^You finished (\S+) of (\d+) with ([+-][\d.]+)%\. (.+) won with ([+-][\d.]+)%\. A (silver|bronze) trophy is in your cabinet\.(?: (.+))?$', 'आप {2} में से {1} स्थान पर रहे, {3}% के साथ। {4} {5}% के साथ जीते। आपकी अलमारी में {6} ट्रॉफ़ी है। {7}'),
    (r'^(.+) grew their practice money ([+-][\d.]+)%\. You finished (\S+) of (\d+) with ([+-][\d.]+)%\.(?: (.+))?$', '{1} का प्रैक्टिस पैसा {2}% बढ़ा। आप {4} में से {3} स्थान पर रहे, {5}% के साथ। {6}'),
    (r'^Practice dividend: (\S+) paid you (.+)$', 'प्रैक्टिस डिविडेंड: {1} ने आपको {2} दिए'),
    (r'^Practice dividend: (\S+) cost you (.+)$', 'प्रैक्टिस डिविडेंड: {1} से आपके {2} कटे'),
    (r'^(\S+) paid (.+) a share on your (\S+) shares: (.+) added to your cash\.$', '{1} ने आपके {3} शेयरों पर प्रति शेयर {2} दिए: आपके कैश में {4} जुड़े।'),
    (r"^You're short (\S+), so you paid its (.+) dividend: (.+) taken from your cash\.$", 'आपका {1} में शॉर्ट है, इसलिए उसका {2} डिविडेंड आपने दिया: आपके कैश से {3} कटे।'),
    (r'^Stock split: (\S+) (\S+)$', 'स्टॉक स्प्लिट: {1} {2}'),
    (r'^(\S+) split (\S+): you now have (\S+) shares at (.+) each\. Same total value\.$', '{1} का {2} स्प्लिट: अब आपके पास {4} प्रति शेयर पर {3} शेयर हैं। कुल क़ीमत वही।'),
    (r'^([+−-]\d+)% over the past year, ([+−-]\d+)% over 6 months$', 'पिछले एक साल में {1}%, 6 महीनों में {2}%'),
    (r'^Cooled off recently \(RSI (\d+), (\d+)% below its 1-year high\), a calmer entry point$', 'हाल में ठंडा पड़ा (RSI {1}, 1 साल के ऊँचे स्तर से {2}% नीचे), ख़रीदने का शांत मौक़ा'),
    (r'^Rose very fast lately \(RSI (\d+)\): often pauses or dips after this$', 'हाल में बहुत तेज़ी से बढ़ा (RSI {1}): इसके बाद अक्सर रुकता या गिरता है'),
    (r'^Fell as much as (\d+)% from a peak this year$', 'इस साल शिखर से {1}% तक गिरा'),
    (r'^Recent news: (\d+) positive and (\d+) negative headlines of (\d+)$', 'हाल की ख़बरें: {3} में से {1} अच्छी और {2} बुरी सुर्ख़ियाँ'),
    (r"^Analysts' average view: (.+)$", 'एनालिस्टों की औसत राय: {1}'),
    (r'^Expensive or loss-making on earnings \(P/E (-?\d+)\)$', 'कमाई के हिसाब से महँगा या घाटे में (P/E {1})'),
    (r'^(\d+)m ago( ·)?$', '{1} मिनट पहले{2}'),
    (r'^(\d+)h ago( ·)?$', '{1} घंटे पहले{2}'),
    (r'^(\d+)d ago( ·)?$', '{1} दिन पहले{2}'),
    (r'^Start: (.+)$', 'शुरू करें: {1}'),
    (r'^(\d)\. (Beginner|Intermediate|Advanced)$', '{1}. {2}'),
    (r'^Stock (\d)$', 'स्टॉक {1}'),
    (r'^(\d+) of (\d+) match$', '{2} में से {1} मेल खाते हैं'),
    (r'^Best % return from Monday to Sunday \((US|India) account\)\. Ends in (\d+) days? (\d+) h\. Make at least one trade this week to enter\.$', 'सोमवार से रविवार तक सबसे अच्छा % रिटर्न ({1} खाता)। {2} दिन {3} घंटे में ख़त्म। हिस्सा लेने के लिए इस हफ़्ते कम से कम एक ट्रेड करें।'),
    (r'^Best % return from Monday to Sunday \((US|India) account\)\. Ends in (\d+) h\. Make at least one trade this week to enter\.$', 'सोमवार से रविवार तक सबसे अच्छा % रिटर्न ({1} खाता)। {2} घंटे में ख़त्म। हिस्सा लेने के लिए इस हफ़्ते कम से कम एक ट्रेड करें।'),
    (r'^(\d+) trades? this week$', 'इस हफ़्ते {1} ट्रेड'),
    (r'^(\d+) open$', '{1} खुले'),
    (r'^Pretend money, real prices\. Started (.+) with (.+)\.$', 'नकली पैसा, असली भाव। {1} को {2} से शुरू किया।'),
    (r'^(.+) all time$', 'शुरुआत से {1}'),
    (r'^Sharp (-?[\d.]+)% drop inside an uptrend$', 'अपट्रेंड के बीच {1}% की तेज़ गिरावट'),
    (r'^Deeply oversold \(RSI (\d+)\)$', 'बहुत ज़्यादा ओवरसोल्ड (RSI {1})'),
    (r'^closes (.+)$', '{1} पर बंद होगा'),
    (r'^opens (.+)$', '{1} पर खुलेगा'),
    (r'^(.+) \(([+-]?[\d.]+)% today\), RSI (\d+), score ([\d.]+)$', '{1} (आज {2}%), RSI {3}, स्कोर {4}'),
    (r'^(\d+) watchers?$', '{1} देखने वाले'),
    (r'^Everyone \((\d+) people\)$', 'सभी ({1} लोग)'),
    (r'^Posted an announcement for (\d+) days: (.+)$', '{1} दिन के लिए घोषणा पोस्ट की: {2}'),
    (r'^Hi( .+)?! I can explain trading words, look up prices and show you how practice trading works\. What would you like to know\?$', 'नमस्ते{1}! मैं ट्रेडिंग के शब्द समझा सकता हूँ, भाव देख सकता हूँ और बता सकता हूँ कि प्रैक्टिस ट्रेडिंग कैसे काम करती है। आप क्या जानना चाहेंगे?'),
    (r'^Updated (.+)$', '{1} अपडेट हुआ'),
    (r'^(.+?) ?Green means up and red means down; the stronger the colour, the bigger the move\. Tap a tile for its chart\.$', '{1} हरा मतलब ऊपर, लाल मतलब नीचे; रंग जितना गहरा, चाल उतनी बड़ी। चार्ट के लिए किसी टाइल पर टैप करें।'),
    (r'^US sectors are tracked through their sector funds \(XLK for technology, XLF for financials…\)\.$', 'अमेरिकी सेक्टर उनके सेक्टर फ़ंड से ट्रैक होते हैं (टेक्नोलॉजी के लिए XLK, वित्तीय के लिए XLF…)।'),
    (r'^India sectors use the NSE sector indices \(NIFTY IT, BANK NIFTY…\)\.$', 'भारतीय सेक्टर NSE के सेक्टर इंडेक्स इस्तेमाल करते हैं (NIFTY IT, BANK NIFTY…)।'),
    (r'^Metals and energy, priced in US dollars \(futures\)\.$', 'धातु और ऊर्जा, अमेरिकी डॉलर में भाव (फ़्यूचर्स)।'),
    (r'^The 12 largest coins\.$', '12 सबसे बड़े कॉइन।'),
]

with open(os.path.join(HERE, 'hd_srv.txt'), 'w', encoding='utf-8', newline='\n') as f:
    n = 0
    for line in STATIC.strip().splitlines():
        assert line.count('|') >= 1, line
        f.write(line + '\n'); n += 1
with open(os.path.join(HERE, 'hd_srvdyn.txt'), 'w', encoding='utf-8', newline='\n') as f:
    for src, to in RAW:
        assert '\t' not in src
        f.write(f're:{src}\t{to}\n')
print(n, 'phrases,', len(RAW), 'patterns')
