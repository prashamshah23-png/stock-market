/* Beginner lessons for the Learn tab. Plain language, short, with a quiz each. */
const LESSONS = [
  { id: 'stock', title: 'What is a share?', sub: 'Owning a small piece of a company',
    body: `<p>A <b>share</b> (or stock) is a tiny piece of ownership in a company. If a company is split into 1,000 shares and you own 10, you own 1% of it.</p>
      <p>Companies sell shares to raise money to grow. After that, people buy and sell those shares with each other on a <b>stock exchange</b>: NSE and BSE in India, NYSE and Nasdaq in the US.</p>
      <p>The <b>price</b> moves because buyers and sellers keep changing their minds about what the company is worth. Good results, news, interest rates and even mood all push it up or down.</p>
      <p>You make money in two ways: the price rises and you sell for more than you paid, or the company pays you a <b>dividend</b> (a share of its profit).</p>`,
    quiz: [{ q: 'If you own shares of a company, you…', o: ['lent it money', 'own a small part of it', 'work for it'], a: 1, why: 'A share is part-ownership.' },
      { q: 'Where are shares bought and sold?', o: ['A bank', 'A stock exchange', 'The tax office'], a: 1, why: 'Exchanges like NSE, BSE, NYSE and Nasdaq match buyers and sellers.' }] },
  { id: 'index', title: 'Indexes: NIFTY, SENSEX, S&P 500', sub: 'One number for the whole market',
    body: `<p>An <b>index</b> tracks a group of big companies together, so you can see how "the market" is doing in one number.</p>
      <p><b>NIFTY 50</b>: India's 50 largest companies on the NSE. <b>SENSEX</b>: 30 big companies on the BSE. <b>S&amp;P 500</b>: 500 large US companies. <b>Nasdaq 100</b>: big US tech-heavy companies.</p>
      <p>When the news says "the market fell 1%", it usually means one of these.</p>
      <p>You can buy a whole index in one go with an <b>index fund</b> or <b>ETF</b> (like SPY in the US or a NIFTY 50 index fund in India). That's one of the simplest ways to invest. See how the market's sectors are doing on the <a href="#/markets/sectors">Markets page</a>.</p>`,
    quiz: [{ q: 'NIFTY 50 tracks…', o: ['50 big Indian companies', 'the price of gold', 'the 50 newest companies'], a: 0, why: "It's India's top 50 companies on the NSE." },
      { q: 'An easy way to own a whole index is…', o: ['an index fund or ETF', 'buying one share', 'a savings account'], a: 0, why: 'Index funds and ETFs hold every company in the index for you.' }] },
  { id: 'pe', title: 'P/E: is a share cheap or expensive?', sub: 'The most common price check',
    body: `<p><b>P/E</b> means price ÷ earnings. It's the share price divided by the company's yearly profit per share.</p>
      <p>Example: a share costs ₹200 and the company earned ₹10 of profit per share last year. P/E = 200 ÷ 10 = <b>20</b>. You're paying 20 years of current profit.</p>
      <p>A <b>low P/E</b> can mean it's cheap, or that people expect profits to fall. A <b>high P/E</b> can mean it's pricey, or that people expect fast growth.</p>
      <p>Compare P/E with similar companies in the same industry. A bank and a tech company normally have very different P/Es.</p><p>Try it: the <a href="#/tools/screener">Stock finder</a> can show only stocks with a P/E under 15, and each stock's panel lists its P/E under Company facts.</p>`,
    quiz: [{ q: 'Price ₹300, profit per share ₹15. What is the P/E?', o: ['15', '20', '45'], a: 1, why: '300 ÷ 15 = 20.' },
      { q: 'A low P/E always means a good deal.', o: ['True', 'False'], a: 1, why: 'Sometimes it is low because profits are expected to drop.' }] },
  { id: 'charts', title: 'Reading a price chart', sub: 'Lines, candles and moving averages',
    body: `<p>A <b>line chart</b> joins the closing price of each day. Up and to the right = rising.</p>
      <p>A <b>candle</b> shows one day: the thick body is where it opened and closed (green if it closed higher), and the thin wicks show the day's highest and lowest prices.</p>
      <p>A <b>moving average</b> smooths the line out. The 50-day average shows the medium-term trend and the 200-day the long-term trend. Price above its 200-day average usually means a long-term uptrend.</p>
      <p><b>Golden cross</b>: the 50-day crosses above the 200-day (often seen as a good sign). <b>Death cross</b>: the opposite.</p><p>Open any stock on your <a href="#/watchlist">Watchlist</a> to see its chart with these lines switched on.</p>`,
    quiz: [{ q: 'A green candle means the price…', o: ['closed higher than it opened', 'closed lower than it opened', 'did not trade'], a: 0, why: 'Green = closed above the open.' },
      { q: 'Price is above its 200-day average. This usually suggests…', o: ['a long-term uptrend', 'the company is bankrupt', 'nothing at all'], a: 0, why: 'The 200-day average is a common long-term trend line.' }] },
  { id: 'rsi', title: 'RSI: did it move too fast?', sub: 'Oversold and overbought',
    body: `<p><b>RSI</b> (Relative Strength Index) is a score from 0 to 100 that shows how fast a price moved over the last 14 days.</p>
      <p><b>Under 30 = oversold</b>: it fell a lot, quickly. Sometimes it bounces back.<br><b>Over 70 = overbought</b>: it rose a lot, quickly. Sometimes it cools off.</p>
      <p>RSI is a warning light, not a buy or sell button. Strong stocks can stay "overbought" for months, and falling ones can stay "oversold".</p><p>Find oversold stocks right now with the <a href="#/tools/screener">Stock finder</a>'s "Oversold" button.</p>`,
    quiz: [{ q: 'RSI of 25 means the stock…', o: ['rose fast', 'fell fast', 'is cheap for sure'], a: 1, why: 'Under 30 = it dropped quickly (oversold).' },
      { q: 'RSI over 70 means you should sell right away.', o: ['True', 'False'], a: 1, why: 'It is only a sign of a fast rise. Strong stocks can stay above 70 a long time.' }] },
  { id: 'ipo', title: 'IPOs', sub: 'When a company first sells shares',
    body: `<p>An <b>IPO</b> (Initial Public Offering) is when a company sells shares to the public for the first time and lists on the exchange.</p>
      <p>In India you <b>apply</b> during the IPO window (usually 3 days) through your broker or UPI. If more people apply than there are shares (it's "oversubscribed"), shares are given out by lottery.</p>
      <p>The <b>listing day</b> is when it starts trading. The price can jump or fall a lot that day.</p>
      <p><b>SME IPOs</b> are for small companies. They're riskier and need bigger minimum amounts.</p><p>See what's coming and set reminders on the <a href="#/markets/ipos">Upcoming IPOs</a> page.</p>`,
    quiz: [{ q: 'An IPO is…', o: ['a company selling shares to the public for the first time', 'a type of tax', 'a dividend'], a: 0, why: 'IPO = first public sale of shares.' },
      { q: 'If an IPO is 50× oversubscribed…', o: ['everyone gets all they asked for', 'many applicants get nothing', 'it is cancelled'], a: 1, why: 'Demand is 50 times supply, so allotment works like a lottery.' }] },
  { id: 'sip', title: 'SIPs and compounding', sub: 'Small amounts, every month',
    body: `<p>A <b>SIP</b> (Systematic Investment Plan) invests a fixed amount every month, often into a mutual fund. ₹5,000 a month is a common start.</p>
      <p><b>Compounding</b>: your gains start earning gains of their own. ₹5,000 a month for 20 years at 12% a year grows to about ₹50 lakh, though you only put in ₹12 lakh.</p>
      <p>Investing every month also means you buy more units when prices are low and fewer when high (<b>rupee cost averaging</b>).</p>
      <p>The biggest helper is <b>time</b>. Starting 5 years earlier often matters more than investing a bit more each month. Try the <a href="#/tools/calc">SIP calculator</a>.</p>`,
    quiz: [{ q: 'Compounding means…', o: ['your gains also earn gains', 'paying fees twice', 'investing only once'], a: 0, why: 'Growth on top of growth.' },
      { q: 'What helps compounding the most?', o: ['Time', 'Checking prices hourly', 'Luck'], a: 0, why: 'The longer money stays invested, the more compounding works.' }] },
  { id: 'diversify', title: "Don't put all your eggs in one basket", sub: 'Diversification',
    body: `<p><b>Diversification</b> means spreading your money across many companies, industries and even types of investment (shares, bonds, gold).</p>
      <p>If you own one stock and it falls 50%, you lose half. If it's 1 of 20 stocks, that same fall costs you about 2.5%.</p>
      <p>Index funds give you instant diversification. The Portfolio page shows how much of your money is in each holding, so you can spot when one is too big. Add yours on the <a href="#/portfolio">Portfolio page</a>.</p>`,
    quiz: [{ q: 'You own 20 equal stocks and one halves. Your total falls about…', o: ['50%', '2.5%', '20%'], a: 1, why: '1/20 of your money × 50% = 2.5%.' }] },
  { id: 'risk', title: 'Risk, stop-losses and emotions', sub: 'Protecting your money',
    body: `<p>Every investment can lose money. Only invest money you won't need for a few years, and keep an emergency fund in the bank first.</p>
      <p>A <b>stop-loss</b> is a price at which you decide to sell to cap a loss, e.g. 8% below what you paid. You can practise with one in <a href="/paper">Practice trading</a>, or set a stop-loss alert on any stock in your <a href="#/watchlist">Watchlist</a>.</p>
      <p>The biggest risk is often <b>yourself</b>: buying because everyone is excited, or panic-selling in a crash. A plan written down beforehand (your Journal) helps.</p>
      <p>Be careful with tips on WhatsApp, Telegram or social media promising sure profits. Those are often scams.</p>`,
    quiz: [{ q: 'A stop-loss is…', o: ['a price where you sell to limit a loss', 'a guaranteed profit', 'a type of IPO'], a: 0, why: 'It caps how much you can lose on one trade.' },
      { q: 'A stranger on Telegram promises 10% a week. This is most likely…', o: ['a great deal', 'a scam', 'normal'], a: 1, why: 'Guaranteed big returns are a classic scam sign.' }] },
  { id: 'dividend', title: 'Dividends, splits and bonuses', sub: 'When companies share profit',
    body: `<p>A <b>dividend</b> is cash a company pays shareholders out of its profit, e.g. ₹10 per share. <b>Dividend yield</b> = yearly dividend ÷ price. ₹10 on a ₹500 share = 2%.</p>
      <p>To get it, you must own the share before the <b>ex-dividend date</b>. The price often drops by about the dividend amount that day.</p>
      <p>A <b>split</b> (e.g. 1 share becomes 2) or a <b>bonus</b> issue gives you more shares at a lower price each. Your total value doesn't change.</p><p>Turn on dividend alerts in <a href="#/settings">Settings</a>.</p>`,
    quiz: [{ q: '₹20 yearly dividend on a ₹1,000 share. What is the yield?', o: ['2%', '20%', '0.2%'], a: 0, why: '20 ÷ 1000 = 2%.' },
      { q: 'After a 1-for-2 split you have more shares and your total value…', o: ['doubles', 'stays the same', 'halves'], a: 1, why: 'A split just cuts the same value into more pieces.' }] },
];
