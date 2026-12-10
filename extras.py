"""
StockPulse extra features: portfolio, paper trading, screener, fundamentals, currencies, economic calendar,
Telegram alerts, weekly report, insider / bulk deals, two-step login, CSV export and most-watched.
Loaded by server.py with `extras.setup(globals())` so it can use the server's helpers directly.
"""
import json, re, time, threading, secrets, hmac, hashlib, base64, struct, urllib.request, urllib.parse, http.cookiejar, csv, io
from datetime import datetime, timezone, timedelta
from concurrent.futures import ThreadPoolExecutor

S = {}   # the server's globals (q, x, get_cfg, set_cfg, fire, state, lock, ...)


def setup(g):
    S.update(g)
    g.update({k: v for k, v in globals().items() if k.startswith(("ex_", "paper_", "live_", "totp_"))})


cfg_lock = threading.RLock()
_yf = {"op": None, "crumb": None, "ts": 0}
_yf_lock = threading.Lock()
cache = {}   # key -> (ts, value)


def cached(key, age, make):
    c = cache.get(key)
    if c and time.time() - c[0] < age:
        return c[1]
    try:
        v = make()
    except Exception:
        if c:   # Yahoo busy or down: show the last good answer instead of an error
            cache[key] = (time.time() - age + 120, c[1])   # try again in 2 minutes
            return c[1]
        raise
    cache[key] = (time.time(), v)
    return v


# ------------------------------------------------------------------ Yahoo (crumb-protected endpoints)
def _yf_session(force=False):
    with _yf_lock:
        if force or not _yf["crumb"] or time.time() - _yf["ts"] > 6 * 3600:
            op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
            try:
                op.open(urllib.request.Request("https://fc.yahoo.com", headers=S["UA"]), timeout=10)
            except Exception:
                pass   # it answers 404 but still sets the cookie
            crumb = op.open(urllib.request.Request("https://query2.finance.yahoo.com/v1/test/getcrumb", headers=S["UA"]), timeout=10).read().decode()
            _yf.update(op=op, crumb=crumb, ts=time.time())
        return _yf["op"], _yf["crumb"]


yf_block = {"until": 0}


def yf_get(url):
    if time.time() < yf_block["until"]:
        raise RuntimeError("Yahoo is busy, using backup data")
    for attempt in range(3):
        u = url.replace("query2.", "query1.") if attempt == 1 else url
        try:
            op, crumb = _yf_session(force=attempt == 2)
            sep = "&" if "?" in u else "?"
            with op.open(urllib.request.Request(u + sep + "crumb=" + urllib.parse.quote(crumb), headers=S["UA"]), timeout=15) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 1:
                time.sleep(1.5); continue
            if e.code in (401, 403) and attempt < 2:
                continue
            if e.code == 429:
                yf_block["until"] = time.time() + 600   # rest 10 minutes, use backup data meanwhile
            raise


def yf_quotes(syms):
    """Batch quote (price, change, P/E, market cap...) for up to ~100 symbols in one request."""
    out = {}
    syms = list(dict.fromkeys(syms))
    for i in range(0, len(syms), 50):
        part = syms[i:i + 50]
        j = yf_get("https://query2.finance.yahoo.com/v7/finance/quote?symbols=" + urllib.parse.quote(",".join(part)))
        for r in (j.get("quoteResponse") or {}).get("result") or []:
            out[r["symbol"]] = r
    return out


qcache = {}


def live_quote(sym):
    """Latest price for one symbol: uses the engine's fresh data if it has it, else asks Yahoo (cached 60 s)."""
    md = S["state"]["market_data"].get(sym)
    if md and md.get("price") and time.time() - (md.get("updated") or 0) < 180:
        return {"symbol": sym, "name": md.get("name") or sym, "price": md["price"], "prev_close": md.get("prev_close"),
                "change_pct": md.get("change_pct") or 0, "currency": md.get("currency") or "USD"}
    c = qcache.get(sym)
    if c and time.time() - c[0] < 60:
        return c[1]
    try:
        res = S["yf_chart"](sym, "1d", "1d") or {}
    except Exception:
        res = {}
    m = res.get("meta", {}) if isinstance(res, dict) else {}
    price, prev = m.get("regularMarketPrice"), m.get("chartPreviousClose") or m.get("previousClose")
    if not price:   # Yahoo hiccup or rate limit: keep showing the last good price instead of a wrong one
        if c:
            return c[1]
        if md and md.get("price"):
            return {"symbol": sym, "name": md.get("name") or sym, "price": md["price"], "prev_close": md.get("prev_close"),
                    "change_pct": md.get("change_pct") or 0, "currency": md.get("currency") or "USD"}
        return None
    v = {"symbol": sym, "name": m.get("shortName") or m.get("longName") or sym, "price": price, "prev_close": prev,
         "change_pct": (price / prev - 1) * 100 if price and prev else 0, "currency": m.get("currency") or "USD"}
    qcache[sym] = (time.time(), v)
    return v


def live_quotes(syms):
    with ThreadPoolExecutor(max_workers=6) as ex:
        return {s: v for s, v in zip(syms, ex.map(lambda s: S["_quiet"](live_quote, s), syms)) if v and v.get("price")}


def _num(v):
    return v.get("raw") if isinstance(v, dict) else v


# ------------------------------------------------------------------ fundamentals
def ex_fundamentals(sym):
    def make():
        j = yf_get(f"https://query2.finance.yahoo.com/v10/finance/quoteSummary/{urllib.parse.quote(sym)}?modules="
                   "summaryDetail,defaultKeyStatistics,financialData,recommendationTrend,assetProfile,price,calendarEvents")
        r = ((j.get("quoteSummary") or {}).get("result") or [{}])[0]
        sd, ks, fd = r.get("summaryDetail", {}), r.get("defaultKeyStatistics", {}), r.get("financialData", {})
        ap, pr, ce = r.get("assetProfile", {}), r.get("price", {}), r.get("calendarEvents", {})
        rt = ((r.get("recommendationTrend") or {}).get("trend") or [{}])[0]
        g = lambda d, k: _num(d.get(k))
        return {
            "symbol": sym, "name": pr.get("longName") or pr.get("shortName") or sym, "currency": pr.get("currency"),
            "sector": ap.get("sector"), "industry": ap.get("industry"), "about": (ap.get("longBusinessSummary") or "")[:700],
            "website": ap.get("website"), "employees": ap.get("fullTimeEmployees"),
            "market_cap": g(sd, "marketCap") or g(pr, "marketCap"), "pe": g(sd, "trailingPE"), "fwd_pe": g(sd, "forwardPE"),
            "pb": g(ks, "priceToBook"), "eps": g(ks, "trailingEps"), "beta": g(sd, "beta"),
            "div_yield": (g(sd, "dividendYield") or 0) * 100 or None,
            "ex_div": g(ce, "exDividendDate") or g(sd, "exDividendDate"), "pay_div": g(ce, "dividendDate"),
            "div_rate": g(sd, "dividendRate"),
            "high52": g(sd, "fiftyTwoWeekHigh"), "low52": g(sd, "fiftyTwoWeekLow"),
            "revenue": g(fd, "totalRevenue"), "revenue_growth": (g(fd, "revenueGrowth") or 0) * 100 if g(fd, "revenueGrowth") is not None else None,
            "profit_margin": (g(fd, "profitMargins") or 0) * 100 if g(fd, "profitMargins") is not None else None,
            "net_income": g(ks, "netIncomeToCommon"), "debt": g(fd, "totalDebt"), "cash": g(fd, "totalCash"),
            "debt_to_equity": g(fd, "debtToEquity"), "roe": (g(fd, "returnOnEquity") or 0) * 100 if g(fd, "returnOnEquity") is not None else None,
            "rating": fd.get("recommendationKey"), "analysts": g(fd, "numberOfAnalystOpinions"),
            "target_mean": g(fd, "targetMeanPrice"), "target_high": g(fd, "targetHighPrice"), "target_low": g(fd, "targetLowPrice"),
            "votes": {k: rt.get(k, 0) for k in ("strongBuy", "buy", "hold", "sell", "strongSell")} if rt else None,
        }
    return cached(("fund", sym), 6 * 3600, make)


# ------------------------------------------------------------------ screener
def ex_screener(mk):
    def make():
        syms = S["MARKETS"][mk]["universe"]
        try:
            qs = yf_quotes(syms)
        except Exception as e:
            S["log_error"](f"Stock finder quotes: {str(e)[:100]}")
            qs = {}
        if len(qs) < len(syms) // 2:
            return _screen_backup(syms)
        rows = []
        for sym in syms:
            r = qs.get(sym)
            if not r or not r.get("regularMarketPrice"):
                continue
            d = S["daily_cache"].get(sym)
            ind = S["analyze_daily"](d[1], r["regularMarketPrice"]) if d else {}
            hi = r.get("fiftyTwoWeekHigh")
            rows.append({"symbol": sym, "name": r.get("shortName") or sym, "price": r["regularMarketPrice"], "currency": r.get("currency"),
                         "change_pct": r.get("regularMarketChangePercent"), "pe": r.get("trailingPE"), "market_cap": r.get("marketCap"),
                         "div_yield": r.get("dividendYield"), "from_high": (r["regularMarketPrice"] / hi - 1) * 100 if hi else None,
                         "rating": r.get("averageAnalystRating"), "rsi": ind.get("rsi"), "chg_1m": ind.get("chg_1m"),
                         "trend": ("up" if ind.get("sma200") and r["regularMarketPrice"] > ind["sma200"] else "down") if ind.get("sma200") else None,
                         })
        return rows
    return cached(("screen", mk), 600, make)


def _screen_backup(syms):
    """Same table built from daily price history (no P/E or size, which only the quote service has)."""
    def one(sym):
        d = S["get_daily"](sym, 1800)
        b = d.get("bars") or []
        if len(b) < 2:
            return None
        m = d.get("meta") or {}
        md = S["state"]["market_data"].get(sym) or {}
        price = md.get("price") or m.get("regularMarketPrice") or b[-1]["c"]
        prev = md.get("prev_close") or b[-2]["c"]
        ind = S["analyze_daily"](d, price)
        hi = ind.get("high52")
        f = (cache.get(("fund", sym)) or (0, {}))[1]
        return {"symbol": sym, "name": md.get("name") or m.get("shortName") or m.get("longName") or sym, "price": price,
                "currency": m.get("currency"), "change_pct": (price / prev - 1) * 100 if prev else None,
                "pe": f.get("pe"), "market_cap": f.get("market_cap"), "div_yield": (md.get("dividend") or {}).get("yield"),
                "from_high": (price / hi - 1) * 100 if hi else None, "rating": None, "rsi": ind.get("rsi"), "chg_1m": ind.get("chg_1m"),
                "trend": ("up" if price > ind["sma200"] else "down") if ind.get("sma200") else None}
    with ThreadPoolExecutor(max_workers=6) as ex:
        rows = [r for r in ex.map(lambda s: S["_quiet"](one, s), syms) if r]
    if not rows:
        raise RuntimeError("Prices are busy right now. Try again in a minute.")
    return rows


# ------------------------------------------------------------------ portfolio
def ex_portfolio(uid):
    cfg = S["get_cfg"](uid)
    hold = cfg.get("portfolio") or []
    qs = live_quotes([h["symbol"] for h in hold])
    rows, totals = [], {}
    for h in hold:
        qq = qs.get(h["symbol"]) or {}
        p = qq.get("price")
        cur = qq.get("currency") or ("INR" if S["market_of"](h["symbol"]) == "IN" else "USD")
        value = p * h["qty"] if p else None
        cost = h["cost"] * h["qty"]
        day = (p - qq["prev_close"]) * h["qty"] if p and qq.get("prev_close") else 0
        rows.append({**h, "name": qq.get("name") or h["symbol"], "price": p, "currency": cur, "value": value, "cost_total": cost,
                     "pl": value - cost if value is not None else None, "pl_pct": (value / cost - 1) * 100 if value and cost else None,
                     "day_pl": day, "change_pct": qq.get("change_pct")})
        t = totals.setdefault(cur, {"currency": cur, "value": 0, "cost": 0, "day": 0})
        t["value"] += value or cost; t["cost"] += cost; t["day"] += day
    for t in totals.values():
        t["pl"] = t["value"] - t["cost"]
        t["pl_pct"] = (t["value"] / t["cost"] - 1) * 100 if t["cost"] else 0
        prev = t["value"] - t["day"]
        t["day_pct"] = (t["day"] / prev * 100) if prev else 0
    for r in rows:
        tv = totals[r["currency"]]["value"]
        r["weight"] = (r["value"] or r["cost_total"]) / tv * 100 if tv else 0
    return {"holdings": rows, "totals": list(totals.values()), "drop_pct": cfg["settings"].get("portfolio_drop_pct", 3.0)}


def _bought_day(s):
    """Optional 'date bought' (YYYY-MM-DD), stored as noon that day in India. Returns (timestamp or None, error)."""
    if not s:
        return None, None
    try:
        d = datetime.strptime(str(s)[:10], "%Y-%m-%d")
    except ValueError:
        return None, "Enter the date you bought it"
    ts = d.replace(hour=12, tzinfo=timezone(timedelta(hours=5, minutes=30))).timestamp()
    if ts > time.time() + 86400:
        return None, "The date bought can't be in the future"
    if d.year < 1980:
        return None, "Enter a date after 1980"
    return ts, None


def ex_portfolio_post(uid, path, data):
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        hold = cfg.setdefault("portfolio", [])
        if path == "/api/portfolio":
            sym = str(data.get("symbol", "")).strip().upper()
            if not S["SYMBOL_RE"].match(sym):
                return {"error": "Enter a valid symbol"}, 400
            try:
                qty, cost = float(data.get("qty")), float(data.get("cost"))
            except (TypeError, ValueError):
                return {"error": "Enter how many you own and the price you paid"}, 400
            if not (0 < qty < 1e9 and 0 < cost < 1e9):
                return {"error": "Quantity and price must be more than zero"}, 400
            if len(hold) >= 100:
                return {"error": "You can track up to 100 holdings"}, 400
            bought, err = _bought_day(data.get("bought"))
            if err:
                return {"error": err}, 400
            if not S["_quiet"](live_quote, sym):
                return {"error": f"Couldn't find {sym}"}, 400
            same = next((h for h in hold if h["symbol"] == sym and (not bought or abs((h.get("bought") or h.get("added") or 0) - bought) < 86400)), None)
            if same and data.get("merge", True):   # buying more: average the price
                tot = same["qty"] + qty
                same["cost"] = round((same["cost"] * same["qty"] + cost * qty) / tot, 6)
                same["qty"] = round(tot, 6)
            else:
                cfg.setdefault("first_stock", time.time())
                hold.append({"id": secrets.token_hex(4), "symbol": sym, "qty": round(qty, 6), "cost": round(cost, 6),
                             "added": time.time(), "note": str(data.get("note", ""))[:80], **({"bought": bought} if bought else {})})
        elif path == "/api/portfolio/edit":
            h = next((h for h in hold if h["id"] == data.get("id")), None)
            if not h:
                return {"error": "Holding not found"}, 404
            try:
                qty, cost = round(float(data["qty"]), 6), round(float(data["cost"]), 6)
            except (KeyError, TypeError, ValueError):
                return {"error": "Enter numbers"}, 400
            if not (0 < qty < 1e9 and 0 < cost < 1e9):
                return {"error": "Quantity and price must be more than zero"}, 400
            h["qty"], h["cost"] = qty, cost
            if "bought" in data:
                bought, err = _bought_day(data.get("bought"))
                if err:
                    return {"error": err}, 400
                if bought:
                    h["bought"] = bought
                else:
                    h.pop("bought", None)
        elif path == "/api/portfolio/delete":
            cfg["portfolio"] = [h for h in hold if h["id"] != data.get("id")]
        S["set_cfg"](uid, cfg)
    return ex_portfolio(uid), 200


def check_portfolios():
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        lim = float(cfg["settings"].get("portfolio_drop_pct") or 0)
        if not cfg.get("portfolio") or lim <= 0:
            continue
        for t in ex_portfolio(uid)["totals"]:
            if t["day_pct"] <= -lim:
                S["fire"](uid, f"pf|{t['currency']}|{day}", "PORTFOLIO", "portfolio",
                          f"Your portfolio is down {abs(t['day_pct']):.1f}% today",
                          f"{S['fmt'](t['value'], t['currency'])} now, {S['fmt'](t['day'], t['currency'])} today. Total gain or loss: {t['pl_pct']:+.1f}%.",
                          "high", settings=cfg["settings"])


# ------------------------------------------------------------------ paper trading
PAPER_START = {"USD": 10000.0, "INR": 100000.0}


def paper_acct_of(sym):
    return "INR" if S["market_of"](sym) == "IN" else "USD"


def _new_acct(cur):
    return {"cash": PAPER_START[cur], "start": PAPER_START[cur], "pos": {}, "orders": [], "trades": [], "equity": [], "created": time.time()}


def _paper(cfg):
    p = cfg.setdefault("paper", {})
    for cur in PAPER_START:
        p.setdefault(cur, _new_acct(cur))
    p.setdefault("public", True)
    return p


def _accts(p):
    """Every practice account: the active set plus any saved extra accounts (Safe, Risky...)."""
    for cur in PAPER_START:
        yield cur, p[cur]
    for sl in (p.get("slots") or {}).values():
        for cur in PAPER_START:
            if sl.get(cur):
                yield cur, sl[cur]


def _short_liab(a):
    return sum(-ps["qty"] * ps["avg"] for ps in a["pos"].values() if ps["qty"] < 0)


def _free_cash(a):
    """Cash you can spend. Money from short sales is held back as collateral (2x the short value)."""
    return a["cash"] - 2 * _short_liab(a)


PERIOD = {"day": 86400, "week": 7 * 86400, "month": 30 * 86400}


def _next_due(ts, every):
    step = PERIOD.get(every, 7 * 86400)
    now = time.time()
    while ts <= now:
        ts += step
    return ts


def _charges(cur, sym, side, qty, price):
    """Roughly what a real broker would charge for this trade. Returns (total, [(name, amount), ...])."""
    v = qty * price
    mk = S["market_of"](sym)
    if cur == "INR":
        brok = min(20.0, v * 0.001)                 # most discount brokers: Rs 20 or 0.1%, whichever is lower
        exch = v * 0.0000297                        # NSE transaction charge
        sebi = v * 0.000001                         # SEBI fee
        parts = [("Brokerage", brok), ("STT (securities transaction tax)", v * 0.001), ("Exchange charges", exch), ("SEBI fee", sebi),
                 ("Stamp duty", v * 0.00015 if side == "buy" else 0.0), ("GST (18% on brokerage and charges)", 0.18 * (brok + exch + sebi)),
                 ("Depository charge", 15.93 if side == "sell" else 0.0)]
    elif mk == "CRYPTO":
        parts = [("Exchange fee (0.1%)", v * 0.001)]
    elif mk == "US":
        parts = [("Commission", 0.0)] + ([("SEC fee", v * 0.0000278), ("FINRA trading fee", min(qty * 0.000166, 8.30))] if side == "sell" else [])
    else:
        parts = [("Broker fee (0.05%)", v * 0.0005)]
    parts = [(n, round(x_, 2)) for n, x_ in parts if x_ or n == "Commission"]
    return round(sum(x_ for _, x_ in parts), 2), parts


def _fill(a, cur, sym, side, qty, price, why="market", note=""):
    """Apply a trade to an account. Returns an error string or None."""
    cost = qty * price
    fee = _charges(cur, sym, "buy" if side in ("buy", "cover") else "sell", qty, price)[0] if a.get("costs") else 0.0
    pos = a["pos"].get(sym)
    if side == "short":
        if pos and pos["qty"] > 0:
            return f"You own {sym}. Sell your shares before shorting it"
        if 2 * (_short_liab(a) + cost) > a["cash"] + cost - fee + 1e-6:
            return f"Not enough cash to back this short. Shorting needs cash at least equal to the amount shorted (you have {S['fmt'](max(0, _free_cash(a)), cur)} free)"
        a["cash"] += cost - fee
        if pos:
            tot = -pos["qty"] + qty
            pos["avg"] = (pos["avg"] * -pos["qty"] + cost - fee) / tot
            pos["qty"] = round(-tot, 6)
        else:
            a["pos"][sym] = {"qty": round(-qty, 6), "avg": (cost - fee) / qty, "since": time.time()}
        pl = held = None
    elif side == "cover":
        if not pos or pos["qty"] >= 0 or -pos["qty"] + 1e-9 < qty:
            return f"You're only short {max(0, -pos['qty']) if pos else 0:g} of {sym}"
        if cost + fee > a["cash"] + 1e-6:
            return f"Not enough cash to buy it back: this needs {S['fmt'](cost + fee, cur)}"
        a["cash"] -= cost + fee
        pl = (pos["avg"] - price) * qty - fee
        held = time.time() - pos.get("since", time.time())
        pos["qty"] = round(pos["qty"] + qty, 6)
        if pos["qty"] >= -1e-9:
            a["pos"].pop(sym)
    elif side == "buy":
        if pos and pos["qty"] < 0:
            return f"You're short {sym}. Use Cover to buy it back"
        if cost + fee > _free_cash(a) + 1e-6:
            return f"Not enough cash: this needs {S['fmt'](cost + fee, cur)} and you have {S['fmt'](max(0, _free_cash(a)), cur)}"
        a["cash"] -= cost + fee
        if pos:
            tot = pos["qty"] + qty
            pos["avg"] = (pos["avg"] * pos["qty"] + cost + fee) / tot
            pos["qty"] = round(tot, 6)
        else:
            a["pos"][sym] = {"qty": round(qty, 6), "avg": (cost + fee) / qty, "since": time.time()}
        pl = None
        held = None
    else:
        if not pos or pos["qty"] + 1e-9 < qty:
            return f"You only have {max(0, pos['qty']) if pos else 0:g} of {sym}" + (". You're short it: use Cover to buy it back" if pos and pos["qty"] < 0 else "")
        a["cash"] += cost - fee
        pl = (price - pos["avg"]) * qty - fee
        held = time.time() - pos.get("since", time.time())
        pos["qty"] = round(pos["qty"] - qty, 6)
        if pos["qty"] <= 1e-9:
            a["pos"].pop(sym)
    a["trades"].insert(0, {"id": secrets.token_hex(4), "ts": time.time(), "symbol": sym, "side": side, "qty": qty, "price": price,
                           "total": cost, "pl": pl, "how": why, "held": held, "note": str(note or "")[:300], "fees": round(fee, 2)})
    del a["trades"][300:]
    return None


def _day_pl(a, sym, qty, px, prev):
    """Today's gain on a holding. Shares bought today count from the price paid, older shares from yesterday's close."""
    if qty < 0:   # short: today's change on the whole position (from the entry price if it was opened today)
        ps = a["pos"].get(sym) or {}
        opened_today = datetime.fromtimestamp(ps.get("since", 0), timezone.utc).strftime("%Y-%m-%d") == datetime.now(timezone.utc).strftime("%Y-%m-%d")
        ref = ps.get("avg") if opened_today else prev
        return (px - ref) * qty if ref else 0.0
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    bq = bc = sq = 0.0
    for t in a["trades"]:
        if datetime.fromtimestamp(t["ts"], timezone.utc).strftime("%Y-%m-%d") != today:
            break   # trades are newest first
        if t["symbol"] != sym:
            continue
        if t["side"] == "buy":
            bq += t["qty"]; bc += t["total"]
        else:
            sq += t["qty"]
    new = min(qty, max(0.0, bq - sq))          # today's sells use up today's buys first
    new_cost = bc / bq * new if bq else 0.0
    old = qty - new
    return (px - prev) * old + (px * new - new_cost) if prev else (px * new - new_cost)


def _whole_only(sym):
    return S["market_of"](sym) in ("US", "IN")


def paper_order(uid, data):
    sym = str(data.get("symbol", "")).strip().upper()
    side = data.get("side")
    typ = data.get("type", "market")
    if not S["SYMBOL_RE"].match(sym) or side not in ("buy", "sell", "short", "cover") or typ not in ("market", "limit", "stop", "bracket", "trail"):
        return {"error": "Check the order details"}, 400
    if side in ("short", "cover") and typ != "market":
        return {"error": "Short sales and covers are market orders (they happen straight away)"}, 400
    if S["market_of"](sym) == "FX":
        return {"error": "Currencies can't be paper-traded yet. Try stocks, crypto or commodities."}, 400
    q_ = S["_quiet"](live_quote, sym)
    if not q_ or not q_.get("price"):
        return {"error": f"Couldn't get a price for {sym}"}, 400
    price = q_["price"]
    try:
        qty = float(data.get("qty") or 0)
        if not qty and data.get("amount"):
            qty = float(data["amount"]) / price
    except (TypeError, ValueError):
        return {"error": "Enter a quantity"}, 400
    qty = int(qty) if _whole_only(sym) else round(qty, 6)
    if qty <= 0:
        return {"error": "Stocks are bought in whole shares. Enter at least 1." if _whole_only(sym) else "Enter a quantity"}, 400
    cur = paper_acct_of(sym)
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        a = _paper(cfg)[cur]
        if typ == "bracket":
            try:
                tgt, stp = float(data.get("target")), float(data.get("stop"))
            except (TypeError, ValueError):
                return {"error": "Enter a target price and a stop-loss price"}, 400
            if side != "buy":
                return {"error": "A bracket order starts with a buy"}, 400
            if not tgt > price:
                return {"error": f"The target must be above today's price ({S['fmt'](price, cur)})"}, 400
            if not 0 < stp < price:
                return {"error": f"The stop-loss must be below today's price ({S['fmt'](price, cur)})"}, 400
            if len(a["orders"]) >= 49:
                return {"error": "Too many open orders"}, 400
            err = _fill(a, cur, sym, "buy", qty, price, "bracket", data.get("note", ""))
            if err:
                return {"error": err}, 400
            gid = secrets.token_hex(4)
            for kind, otyp, px in (("target", "limit", tgt), ("stop", "stop", stp)):
                a["orders"].append({"id": secrets.token_hex(4), "ts": time.time(), "symbol": sym, "side": "sell", "qty": qty, "type": otyp,
                                    "note": "", "price": px, "name": q_.get("name"), "oco": gid, "bracket": kind})
            msg = (f"Bought {qty:g} {sym} at {S['fmt'](price, cur)}. It sells automatically at {S['fmt'](tgt, cur)} (target) "
                   f"or {S['fmt'](stp, cur)} (stop-loss), whichever comes first")
        elif typ == "market":
            err = _fill(a, cur, sym, side, qty, price, note=data.get("note", ""))
            if err:
                return {"error": err}, 400
            msg = f"{ {'buy': 'Bought', 'sell': 'Sold', 'short': 'Shorted', 'cover': 'Bought back (covered)'}[side]} {qty:g} {sym} at {S['fmt'](price, cur)}"
        elif typ == "trail":
            try:
                tp = float(data.get("trail_pct"))
            except (TypeError, ValueError):
                return {"error": "Enter how far below the top it should sell (%)"}, 400
            if not 0.5 <= tp <= 50:
                return {"error": "Pick a trailing distance between 0.5% and 50%"}, 400
            if side != "sell":
                return {"error": "Trailing stops are for selling"}, 400
            if a["pos"].get(sym, {}).get("qty", 0) + 1e-9 < qty:
                return {"error": f"You only have {max(0, a['pos'].get(sym, {}).get('qty', 0)):g} of {sym}"}, 400
            if len(a["orders"]) >= 50:
                return {"error": "Too many open orders"}, 400
            a["orders"].append({"id": secrets.token_hex(4), "ts": time.time(), "symbol": sym, "side": "sell", "qty": qty, "type": "trail", "note": str(data.get("note") or "")[:300],
                                "price": round(price * (1 - tp / 100), 6), "high": price, "trail_pct": tp, "name": q_.get("name")})
            msg = (f"Trailing stop set: sells {qty:g} {sym} if it falls {tp:g}% from its highest price. "
                   f"Right now that's {S['fmt'](price * (1 - tp / 100), cur)}, and it moves up as the price rises")
        else:
            try:
                lim = float(data.get("price"))
            except (TypeError, ValueError):
                return {"error": "Enter the trigger price"}, 400
            if lim <= 0:
                return {"error": "Enter the trigger price"}, 400
            if typ == "stop" and side == "buy":
                return {"error": "Stop orders are for selling (stop-loss)"}, 400
            if side == "sell" and (a["pos"].get(sym, {}).get("qty", 0) + 1e-9 < qty):
                return {"error": f"You only have {a['pos'].get(sym, {}).get('qty', 0):g} of {sym}"}, 400
            if len(a["orders"]) >= 50:
                return {"error": "Too many open orders"}, 400
            a["orders"].append({"id": secrets.token_hex(4), "ts": time.time(), "symbol": sym, "side": side, "qty": qty, "type": typ, "note": str(data.get("note") or "")[:300],
                                "price": lim, "name": q_.get("name")})
            msg = f"Order placed: {side} {qty:g} {sym} when the price {'falls to' if (side == 'buy' or typ == 'stop') else 'rises to'} {S['fmt'](lim, cur)}"
        S["set_cfg"](uid, cfg)
    return {"ok": True, "message": msg, **paper_state(uid)}, 200


def paper_post(uid, path, data):
    if path == "/api/paper/order":
        return paper_order(uid, data)
    if path.startswith("/api/paper/league/"):
        return league_post(uid, path, data)
    if path == "/api/paper/replay":
        st = data.get("state")
        if st is not None and (not isinstance(st, dict) or len(json.dumps(st)) > 60000):
            return {"error": "Replay is too big to save"}, 400
        with cfg_lock:
            cfg = S["get_cfg"](uid)
            _paper(cfg)["replay"] = st
            S["set_cfg"](uid, cfg)
        return {"ok": True}, 200
    if path == "/api/paper/gift/seen":
        with cfg_lock:
            cfg = S["get_cfg"](uid)
            for g in _paper(cfg).get("gifts", []):
                if g["id"] == data.get("id") or data.get("all"):
                    g["seen"] = True
            S["set_cfg"](uid, cfg)
        return {"ok": True}, 200
    if path == "/api/paper/whatif":
        with cfg_lock:
            p = _paper(S["get_cfg"](uid))
        syms = list({t["symbol"] for _, a in _accts(p) for t in a["trades"][:60] if t["side"] in ("sell", "cover") and not t.get("opt")})[:40]
        return {"prices": {s: v["price"] for s, v in live_quotes(syms).items()}}, 200
    if path in ("/api/paper/recurring", "/api/paper/recurring/delete"):
        return recurring_post(uid, path, data)
    if path.startswith("/api/paper/book/"):
        return book_post(uid, path, data)
    if path == "/api/paper/costs":
        with cfg_lock:
            cfg = S["get_cfg"](uid)
            p = _paper(cfg)
            for cur in PAPER_START:
                p[cur]["costs"] = bool(data.get("on"))
            S["set_cfg"](uid, cfg)
        return paper_state(uid), 200
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        p = _paper(cfg)
        if path == "/api/paper/order/edit":
            o = next((o for a in (p["USD"], p["INR"]) for o in a["orders"] if o["id"] == data.get("id")), None)
            if not o:
                return {"error": "That order already filled or was cancelled"}, 404
            try:
                if data.get("trail_pct") is not None and o["type"] == "trail":
                    tp = float(data["trail_pct"])
                    if not 0.5 <= tp <= 50:
                        return {"error": "Pick a trailing distance between 0.5% and 50%"}, 400
                    o["trail_pct"] = tp
                    o["price"] = round(o["high"] * (1 - tp / 100), 6)
                elif data.get("price") is not None and o["type"] != "trail":
                    pr = float(data["price"])
                    if pr <= 0:
                        raise ValueError
                    o["price"] = pr
                if data.get("qty") is not None:
                    q_ = float(data["qty"])
                    q_ = int(q_) if _whole_only(o["symbol"]) else round(q_, 6)
                    if q_ <= 0:
                        raise ValueError
                    if o["side"] == "sell":
                        have = p[paper_acct_of(o["symbol"])]["pos"].get(o["symbol"], {}).get("qty", 0)
                        if q_ > have + 1e-9:
                            return {"error": f"You only own {have:g}"}, 400
                    o["qty"] = q_
            except (TypeError, ValueError):
                return {"error": "Enter a price and quantity above zero"}, 400
            S["set_cfg"](uid, cfg)
            return paper_state(uid), 200
        if path == "/api/paper/cancel":
            for a in (p["USD"], p["INR"]):
                a["orders"] = [o for o in a["orders"] if o["id"] != data.get("id")]
        elif path == "/api/paper/reset":
            cur = data.get("account")
            if cur not in PAPER_START:
                return {"error": "Unknown account"}, 400
            p[cur] = _new_acct(cur)
        elif path == "/api/paper/sellall":
            cur = data.get("account")
            if cur not in PAPER_START:
                return {"error": "Unknown account"}, 400
            a = p[cur]
            only = str(data.get("symbol") or "").upper()
            syms = [s for s in a["pos"] if not only or s == only]
            if not syms:
                return {"error": "Nothing to sell"}, 400
            qs = live_quotes(syms)
            sold, total, missing = 0, 0.0, []
            for s in syms:
                px = (qs.get(s) or {}).get("price")
                if not px:
                    missing.append(s); continue
                qty = a["pos"][s]["qty"]
                if not _fill(a, cur, s, "sell" if qty > 0 else "cover", abs(qty), px, "sell all"):
                    sold += 1; total += abs(qty) * px
            a["orders"] = [o for o in a["orders"] if not (o["side"] == "sell" and o["symbol"] in syms and o["symbol"] not in missing)]
            S["set_cfg"](uid, cfg)
            st = paper_state(uid)
            msg = (f"Sold all {only}" if only else f"Sold everything ({sold} holding{'s' if sold != 1 else ''})") + f" for {S['fmt'](total, cur)}"
            if missing:
                msg += f". Couldn't get a price for {', '.join(missing)}; try again shortly"
            return {"ok": True, "message": msg, **st}, 200
        elif path == "/api/paper/note":
            cur = data.get("account")
            if cur not in PAPER_START:
                return {"error": "Unknown account"}, 400
            t = next((t for t in p[cur]["trades"] if t["id"] == data.get("id")), None)
            if not t:
                return {"error": "Trade not found"}, 404
            if "note" in data:
                t["note"] = str(data.get("note") or "")[:300]
            if "lesson" in data:
                t["lesson"] = str(data.get("lesson") or "")[:300]
            S["set_cfg"](uid, cfg)
            return {"ok": True}, 200
        elif path == "/api/paper/public":
            p["public"] = bool(data.get("public"))
        else:
            return {"error": "Not found"}, 404
        S["set_cfg"](uid, cfg)
    return paper_state(uid), 200


def recurring_post(uid, path, data):
    if path == "/api/paper/recurring/delete":
        with cfg_lock:
            cfg = S["get_cfg"](uid)
            p = _paper(cfg)
            for cur in PAPER_START:
                p[cur]["recurring"] = [r for r in p[cur].get("recurring", []) if r["id"] != data.get("id")]
            S["set_cfg"](uid, cfg)
        return paper_state(uid), 200
    sym = str(data.get("symbol", "")).strip().upper()
    every = data.get("every")
    if not S["SYMBOL_RE"].match(sym) or every not in PERIOD or S["market_of"](sym) == "FX":
        return {"error": "Pick a stock and how often"}, 400
    try:
        amt = float(data.get("amount"))
    except (TypeError, ValueError):
        return {"error": "Enter an amount"}, 400
    q_ = S["_quiet"](live_quote, sym)
    if not q_ or not q_.get("price"):
        return {"error": f"Couldn't get a price for {sym}"}, 400
    cur = paper_acct_of(sym)
    if not 0 < amt <= 1e9:
        return {"error": "Enter an amount above zero"}, 400
    if _whole_only(sym) and amt < q_["price"]:
        return {"error": f"That's less than one share ({S['fmt'](q_['price'], cur)}). Stocks are bought in whole shares, so raise the amount."}, 400
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        a = _paper(cfg)[cur]
        rec = a.setdefault("recurring", [])
        if len(rec) >= 10:
            return {"error": "You can have up to 10 recurring buys"}, 400
        rec.append({"id": secrets.token_hex(4), "symbol": sym, "name": q_.get("name"), "amount": amt, "every": every, "next": time.time(), "created": time.time()})
        S["set_cfg"](uid, cfg)
    return {"ok": True, "message": f"Recurring buy set: {S['fmt'](amt, cur)} of {sym} every {every}. The first buy happens within a minute.", **paper_state(uid)}, 200


def book_post(uid, path, data):
    """Extra practice accounts: each has its own US and India money. Main is the one on the leaderboard."""
    name = re.sub(r"\s+", " ", str(data.get("name") or "")).strip()[:20]
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        p = _paper(cfg)
        slots = p.setdefault("slots", {})
        active = p.get("active", "Main")
        if path == "/api/paper/book/new":
            if not name or name == active or name in slots:
                return {"error": "Pick a new name" if name else "Give the account a name"}, 400
            if len(slots) >= 4:
                return {"error": "You can have up to 5 practice accounts"}, 400
            slots[active] = {cur: p[cur] for cur in PAPER_START}
            for cur in PAPER_START:
                p[cur] = _new_acct(cur)
            p["active"] = name
        elif path == "/api/paper/book/switch":
            if name == active:
                return paper_state(uid), 200
            if name not in slots:
                return {"error": "No account with that name"}, 404
            slots[active] = {cur: p[cur] for cur in PAPER_START}
            nxt = slots.pop(name)
            for cur in PAPER_START:
                p[cur] = nxt.get(cur) or _new_acct(cur)
            p["active"] = name
        elif path == "/api/paper/book/delete":
            if name == "Main":
                return {"error": "Main can't be deleted"}, 400
            if name == active:
                return {"error": "Switch to another account first"}, 400
            if name not in slots:
                return {"error": "No account with that name"}, 404
            slots.pop(name)
        else:
            return {"error": "Not found"}, 404
        S["set_cfg"](uid, cfg)
    cache.pop("leader", None)
    return paper_state(uid), 200


def paper_corporate_actions():
    """Pay dividends and apply stock splits to practice holdings, like a real broker would."""
    now = time.time()
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        if "paper" not in cfg:
            continue
        syms = {s for _, a in _accts(_paper(cfg)) for s in a["pos"]}
        ev = {}
        for s in syms:
            if S["market_of"](s) not in ("US", "IN"):
                continue
            try:
                d = S["get_daily"](s)
            except Exception:
                continue
            ev[s] = (d.get("dividends") or [], d.get("splits") or [])
        if not ev:
            continue
        notes = []
        with cfg_lock:
            cfg = S["get_cfg"](uid)
            p = _paper(cfg)
            for cur, a in _accts(p):
                done = a.setdefault("events_done", [])
                inc = a.setdefault("income", [])
                for s, ps in list(a["pos"].items()):
                    divs, splits = ev.get(s, ([], []))
                    first_split = min([x_["date"] for x_ in splits if x_.get("date")] or [now + 1])
                    divs = [d_ for d_ in divs if (d_.get("date") or 0) < first_split] + [d_ for d_ in divs if (d_.get("date") or 0) >= first_split]
                    early = [d_ for d_ in divs if (d_.get("date") or 0) < first_split]
                    divs = [d_ for d_ in divs if d_ not in early]
                    for dv in early:   # dividends from before a split are paid on the old share count
                        dt = dv.get("date") or 0
                        k = f"{s}|div|{int(dt)}"
                        if not dt or not dv.get("amount") or dt < ps.get("since", now) or dt > now or k in done:
                            continue
                        amt = round(dv["amount"] * ps["qty"], 2)
                        a["cash"] += amt
                        done.append(k)
                        txt = (f"{s} paid {S['fmt'](dv['amount'], cur)} a share on your {ps['qty']:g} shares: {S['fmt'](amt, cur)} added to your cash."
                               if amt >= 0 else f"You're short {s}, so you paid its {S['fmt'](dv['amount'], cur)} dividend: {S['fmt'](-amt, cur)} taken from your cash.")
                        inc.insert(0, {"ts": dt, "symbol": s, "kind": "dividend", "amount": amt, "text": txt})
                        notes.append((k, s, f"Practice dividend: {s} {'paid you' if amt >= 0 else 'cost you'} {S['fmt'](abs(amt), cur)}", txt))
                    for sp in splits:
                        dt = sp.get("date") or 0
                        k = f"{s}|split|{int(dt)}"
                        if not dt or dt < ps.get("since", now) or dt > now or k in done:
                            continue
                        try:
                            n_, d_ = [float(x_) for x_ in str(sp["ratio"]).split(":")]
                            f = n_ / d_
                        except Exception:
                            continue
                        if not f > 0 or abs(f - 1) < 1e-9:
                            continue
                        ps["qty"] = round(ps["qty"] * f, 6)
                        ps["avg"] /= f
                        if ps.get("last"):
                            ps["last"] /= f
                        for o in a["orders"]:
                            if o["symbol"] == s:
                                o["qty"] = round(o["qty"] * f, 6)
                                o["price"] /= f
                                if o.get("high"):
                                    o["high"] /= f
                        done.append(k)
                        txt = f"{s} split {sp['ratio']}: you now have {abs(ps['qty']):g} shares at {S['fmt'](ps['avg'], cur)} each. Same total value."
                        inc.insert(0, {"ts": dt, "symbol": s, "kind": "split", "text": txt})
                        notes.append((k, s, f"Stock split: {s} {sp['ratio']}", txt))
                    for dv in divs:
                        dt = dv.get("date") or 0
                        k = f"{s}|div|{int(dt)}"
                        if not dt or not dv.get("amount") or dt < ps.get("since", now) or dt > now or k in done:
                            continue
                        amt = round(dv["amount"] * ps["qty"], 2)
                        a["cash"] += amt
                        done.append(k)
                        txt = (f"{s} paid {S['fmt'](dv['amount'], cur)} a share on your {ps['qty']:g} shares: {S['fmt'](amt, cur)} added to your cash."
                               if amt >= 0 else f"You're short {s}, so you paid its {S['fmt'](dv['amount'], cur)} dividend: {S['fmt'](-amt, cur)} taken from your cash.")
                        inc.insert(0, {"ts": dt, "symbol": s, "kind": "dividend", "amount": amt, "text": txt})
                        notes.append((k, s, f"Practice dividend: {s} {'paid you' if amt >= 0 else 'cost you'} {S['fmt'](abs(amt), cur)}", txt))
                del done[:-300]
                del inc[50:]
            if notes:
                S["set_cfg"](uid, cfg)
        for k, s, title, txt in notes:
            S["_quiet"](S["fire"], uid, f"paper|{k}", s, "paper", title, txt + " Practice money only.", "info", True)


def _optval(a):
    """Practice options held, at their latest price (1 contract = 100 shares)."""
    return sum(o.get("last", o["avg"]) * 100 * o["qty"] for o in (a.get("opts") or {}).values())


def _value(a, qs):
    return a["cash"] + sum(p["qty"] * (qs.get(s, {}).get("price") or p.get("last") or p["avg"]) for s, p in a["pos"].items()) + _optval(a)


def _despike(pts, tol=0.005):
    """Drop lone chart points that jump away from their neighbours and straight back (old bad-price glitches)."""
    if len(pts) < 5:
        return pts
    out = []
    for i, pt in enumerate(pts):
        win = sorted(x[1] for x in pts[max(0, i - 2):i + 3])
        med = win[len(win) // 2]
        if med and abs(pt[1] - med) / abs(med) > tol and 2 <= i < len(pts) - 2:
            continue
        out.append(pt)
    return out


def paper_state(uid):
    cfg = S["get_cfg"](uid)
    p = _paper(cfg)
    syms = list({s for cur in PAPER_START for s in p[cur]["pos"]} | {o["symbol"] for cur in PAPER_START for o in p[cur]["orders"]})
    qs = live_quotes(syms)
    out = {"public": p["public"], "accounts": {}, "badges": _badges(p), "streak": _streak(p), "costs": bool(p["USD"].get("costs")), "replay": p.get("replay"),
           "gifts": p.get("gifts", [])[:10], "books": {"active": p.get("active", "Main"), "names": [p.get("active", "Main")] + sorted((p.get("slots") or {}).keys())}}
    for cur in PAPER_START:
        a = p[cur]
        pos = []
        for s, ps in a["pos"].items():
            qq = qs.get(s, {})
            px = qq.get("price") or ps.get("last") or ps["avg"]
            pos.append({"symbol": s, "name": qq.get("name") or ps.get("name") or s, "qty": ps["qty"], "avg": ps["avg"], "price": px, "short": ps["qty"] < 0,
                        "value": px * ps["qty"], "pl": (px - ps["avg"]) * ps["qty"], "pl_pct": (px / ps["avg"] - 1) * 100 * (1 if ps["qty"] >= 0 else -1),
                        "change_pct": qq.get("change_pct"), "day_pl": _day_pl(a, s, ps["qty"], px, qq.get("prev_close"))})
        val = a["cash"] + sum(x_["value"] for x_ in pos) + _optval(a)
        sells = [t for t in a["trades"] if t["side"] in ("sell", "cover") and t.get("pl") is not None]
        peak, peak_ts = a.get("peak", a["start"]), a.get("peak_ts") or a["created"]
        for d, v in a["equity"]:
            if v > peak:
                peak, peak_ts = v, datetime.strptime(d, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
        if val >= peak:
            peak, peak_ts = val, time.time()
        out["accounts"][cur] = {"currency": cur, "cash": a["cash"], "start": a["start"], "value": val, "invested": val - a["cash"],
                                "free_cash": _free_cash(a), "short_value": _short_liab(a), "recurring": a.get("recurring", []), "income": a.get("income", [])[:40],
                                "pl": val - a["start"], "pl_pct": (val / a["start"] - 1) * 100, "day_pl": sum(x_["day_pl"] for x_ in pos),
                                "positions": sorted(pos, key=lambda x_: -x_["value"]),
                                "orders": [{**o, "now": (qs.get(o["symbol"]) or {}).get("price"), "name": o.get("name") or (qs.get(o["symbol"]) or {}).get("name")} for o in a["orders"]],
                                "trades": a["trades"][:60],
                                "equity": a["equity"][-365:], "intraday": _despike(a.get("intraday", [])[-680:]), "created": a["created"],
                                "wins": sum(1 for t in sells if t["pl"] > 0), "losses": sum(1 for t in sells if t["pl"] <= 0),
                                "realized": sum(t["pl"] for t in sells),
                                "peak": peak, "peak_ts": peak_ts, "from_peak_pct": (val / peak - 1) * 100 if peak else 0,
                                "fees": round(sum(t.get("fees") or 0 for t in a["trades"]), 2)}
        if a.get("opts"):
            import options as _opt
            out["accounts"][cur]["options"] = _opt.positions(a)
            out["accounts"][cur]["invested"] = val - a["cash"]
    return out


def _week_id(ts=None):
    y, w, _ = datetime.fromtimestamp(ts or time.time(), timezone.utc).isocalendar()
    return f"{y}-W{w:02d}"


def _month_id(ts=None):
    return datetime.fromtimestamp(ts or time.time(), timezone.utc).strftime("%Y-%m")


def _prev_month_id():
    d = datetime.now(timezone.utc).replace(day=1)
    return _month_id(d.timestamp() - 86400)


def _crown_monthly_champion():
    """Once a month: the best return over last month in each account becomes Monthly champion."""
    prev = _prev_month_id()
    for cur in PAPER_START:
        key = f"paper_champ|{prev}|{cur}"
        if S["kv_get"](key) is not None:
            continue
        best = None
        for r in S["q"]("SELECT id, config FROM users"):
            try:
                p = json.loads(r["config"]).get("paper") or {}
            except Exception:
                continue
            if not p.get("public", True):
                continue
            a = p.get(cur) or {}
            lm = a.get("last_month") or {}
            if lm.get("id") == prev and lm.get("traded") and (best is None or lm["ret"] > best[1]):
                best = (r["id"], lm["ret"])
        S["kv_set"](key, json.dumps(best))
        if best and best[1] > 0:
            with cfg_lock:
                cfg = S["get_cfg"](best[0])
                _paper(cfg).setdefault("awards", []).append({"id": "monthly_champion", "month": prev, "account": cur, "ret": best[1]})
                S["set_cfg"](best[0], cfg)
            mname = datetime.strptime(prev, "%Y-%m").strftime("%B")
            S["fire"](best[0], f"paper|champ|{prev}|{cur}", "PAPER", "paper", f"You're the {mname} practice-trading champion!",
                      f"Best return for the whole month in the {'India' if cur == 'INR' else 'US'} account: {best[1]:+.2f}%. "
                      "A Monthly champion badge is on your dashboard.", "info")


def _crown_weekly_winners():
    """Once a week: the best return last week in each account gets a 'Weekly winner' badge."""
    prev = _week_id(time.time() - 7 * 86400)
    for cur in PAPER_START:
        key = f"paper_winner|{prev}|{cur}"
        if S["kv_get"](key) is not None:
            continue
        best = None
        for r in S["q"]("SELECT id, config FROM users"):
            try:
                a = (json.loads(r["config"]).get("paper") or {}).get(cur) or {}
            except Exception:
                continue
            lw = a.get("last_week") or {}
            if lw.get("id") == prev and lw.get("traded") and (best is None or lw["ret"] > best[1]):
                best = (r["id"], lw["ret"])
        S["kv_set"](key, json.dumps(best))
        if best and best[1] > 0:
            with cfg_lock:
                cfg = S["get_cfg"](best[0])
                _paper(cfg).setdefault("awards", []).append({"id": "weekly_winner", "week": prev, "account": cur, "ret": best[1]})
                S["set_cfg"](best[0], cfg)
            S["fire"](best[0], f"paper|winner|{prev}|{cur}", "PAPER", "paper", "You won last week's practice-trading challenge!",
                      f"Best return in the {'India' if cur == 'INR' else 'US'} account: {best[1]:+.2f}%. A Weekly winner badge is on your dashboard.", "info")


def paper_engine():
    """Fill waiting limit/stop orders and record each account's value once a day."""
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    rolled = []
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        if "paper" not in cfg:
            continue
        p = _paper(cfg)
        syms = list({o["symbol"] for _, a_ in _accts(p) for o in a_["orders"]} | {s for _, a_ in _accts(p) for s in a_["pos"]}
                    | {r_["symbol"] for _, a_ in _accts(p) for r_ in a_.get("recurring", [])})
        qs = live_quotes(syms)
        fills = []
        with cfg_lock:
            cfg = S["get_cfg"](uid)
            p = _paper(cfg)
            for cur, a in list(_accts(p)):
                for r_ in a.get("recurring", []):   # recurring buys ("$100 of AAPL every Monday")
                    if time.time() < r_["next"]:
                        continue
                    px = (qs.get(r_["symbol"]) or {}).get("price")
                    if not px:
                        continue
                    r_["next"] = _next_due(r_["next"], r_["every"])
                    q_ = r_["amount"] / px
                    q_ = int(q_) if _whole_only(r_["symbol"]) else round(q_, 6)
                    o_ = {"id": f"rec{r_['id']}{int(time.time())}", "side": "buy", "qty": q_, "symbol": r_["symbol"], "type": "recurring", "price": px}
                    err = (f"Recurring buy skipped: {S['fmt'](r_['amount'], cur)} isn't enough for one whole share of {r_['symbol']} at {S['fmt'](px, cur)}"
                           if q_ <= 0 else _fill(a, cur, r_["symbol"], "buy", q_, px, "recurring"))
                    if err and q_ > 0:
                        err = "Recurring buy skipped: " + err
                    fills.append((cur, o_, px, err))
                keep = []
                for o in a["orders"]:
                    px = (qs.get(o["symbol"]) or {}).get("price")
                    if o["type"] == "trail" and px and px > o.get("high", 0):   # trailing stop follows the price up
                        o["high"] = px
                        o["price"] = round(px * (1 - o["trail_pct"] / 100), 6)
                    hit = px and ((o["side"] == "buy" and px <= o["price"]) or (o["side"] == "sell" and o["type"] == "limit" and px >= o["price"])
                                  or (o["type"] in ("stop", "trail") and px <= o["price"]))
                    if not hit:
                        keep.append(o); continue
                    err = _fill(a, cur, o["symbol"], o["side"], o["qty"], px, o["type"], o.get("note", ""))
                    fills.append((cur, o, px, err))
                done = {o["oco"] for c_, o, _, e_ in fills if c_ == cur and o.get("oco") and not e_}
                a["orders"] = [o for o in keep if o.get("oco") not in done]   # the other half of a filled bracket
                for s_, ps_ in a["pos"].items():
                    q_ = qs.get(s_) or {}
                    if q_.get("price"):
                        ps_["last"] = q_["price"]
                        ps_["name"] = q_.get("name") or ps_.get("name")
                missing = any(not (qs.get(s_) or {}).get("price") for s_ in a["pos"])
                v = round(_value(a, qs), 2)
                if missing:   # a price lookup failed: skip this round so the chart doesn't get a fake dip
                    continue
                wk = _week_id()
                w = a.get("week") or {}
                if w.get("id") != wk:
                    if w.get("id"):
                        a["last_week"] = {"id": w["id"], "ret": round((a.get("last_value", v) / w["start"] - 1) * 100, 2) if w.get("start") else 0,
                                          "traded": any(_week_id(t["ts"]) == w["id"] for t in a["trades"][:300])}
                    a["week"] = {"id": wk, "start": v}
                mo = _month_id()
                m_ = a.get("month") or {}
                if m_.get("id") != mo:
                    if m_.get("id"):
                        a["last_month"] = {"id": m_["id"], "ret": round((a.get("last_value", v) / m_["start"] - 1) * 100, 2) if m_.get("start") else 0,
                                           "traded": any(_month_id(t["ts"]) == m_["id"] for t in a["trades"][:300])}
                    a["month"] = {"id": mo, "start": v}
                yr = time.strftime("%Y", time.gmtime())
                y_ = a.get("year") or {}
                if y_.get("id") != yr:
                    if y_.get("id"):
                        a["last_year"] = {"id": y_["id"], "ret": round((a.get("last_value", v) / y_["start"] - 1) * 100, 2) if y_.get("start") else 0}
                    made_this_year = time.strftime("%Y", time.gmtime(a.get("created") or 0)) == yr
                    a["year"] = {"id": yr, "start": a["start"] if made_this_year and not y_.get("id") else v}
                if a["equity"] and a["equity"][-1][0] == day:
                    a["equity"][-1][1] = v
                else:
                    a["equity"].append([day, v])
                del a["equity"][:-400]
                hr = a.setdefault("intraday", [])   # finer points for a smooth chart: one every 15 minutes, last 7 days
                now_ = int(time.time())
                if hr and now_ - hr[-1][0] < 900:
                    hr[-1][1] = v
                else:
                    hr.append([now_, v])
                del hr[:-680]
                a["last_value"] = v
                if v >= a.get("peak", a["start"]):
                    a["peak"], a["peak_ts"] = v, time.time()
            S["set_cfg"](uid, cfg)
        rolled.append(uid)
        for cur, o, px, err in fills:
            title = (f"Paper order cancelled: {o['side']} {o['qty']:g} {o['symbol']}" if err and o["type"] != "recurring" else
                     f"Recurring buy skipped: {o['symbol']}" if err else
                     f"Paper trade filled: {'bought' if o['side'] == 'buy' else 'sold'} {o['qty']:g} {o['symbol']}")
            S["fire"](uid, f"paper|{o['id']}", o["symbol"], "paper", title,
                      err or (f"Bracket {'target' if o.get('bracket') == 'target' else 'stop-loss'} hit at {S['fmt'](px, cur)}, so the other half was cancelled. Practice money only."
                              if o.get("oco") else f"{ {'stop': 'Stop-loss', 'trail': 'Trailing stop', 'recurring': 'Recurring buy'}.get(o['type'], 'Limit')} order filled at {S['fmt'](px, cur)}. Practice money only."),
                      "info", settings=cfg["settings"])


def _paper_engine_tail():
    import options as _opt
    S["_safe"](_opt.tick)
    S["_safe"](_crown_weekly_winners)
    S["_safe"](_crown_monthly_champion)


BADGES = [
    ("first_trade", "First trade", "Made your first practice trade"),
    ("first_profit", "First profit", "Sold something for more than you paid"),
    ("stop_loss", "Safety first", "A stop-loss order protected you"),
    ("limit_fill", "Patient buyer", "A limit order filled at your price"),
    ("spread", "Spread out", "Own 5 different things at once"),
    ("two_markets", "Globetrotter", "Traded in both the US and India accounts"),
    ("ten_trades", "Getting going", "Made 10 trades"),
    ("fifty_trades", "Seasoned trader", "Made 50 trades"),
    ("up10", "Up 10%", "An account grew 10% above its starting money"),
    ("journal5", "Thinker", "Wrote a reason for 5 trades"),
    ("streak5", "On a roll", "Traded 5 days in a row"),
    ("weekly_winner", "Weekly winner", "Best return in a week's challenge"),
    ("monthly_champion", "Monthly champion", "Best return over a whole month"),
]


def _streak(p):
    days = sorted({datetime.fromtimestamp(t["ts"], timezone.utc).date() for cur in PAPER_START for t in p[cur]["trades"]}, reverse=True)
    if not days:
        return 0
    today = datetime.now(timezone.utc).date()
    if (today - days[0]).days > 1:
        return 0
    n = 1
    for a, b in zip(days, days[1:]):
        if (a - b).days == 1:
            n += 1
        else:
            break
    return n


def _best_streak(p):
    days = sorted({datetime.fromtimestamp(t["ts"], timezone.utc).date() for cur in PAPER_START for t in p[cur]["trades"]})
    best = n = 0
    for i, d in enumerate(days):
        n = n + 1 if i and (d - days[i - 1]).days == 1 else 1
        best = max(best, n)
    return best


def _badges(p):
    tr = [t for cur in PAPER_START for t in p[cur]["trades"]]
    have = {
        "first_trade": bool(tr),
        "first_profit": any(t["side"] in ("sell", "cover") and (t.get("pl") or 0) > 0 for t in tr),
        "stop_loss": any(t.get("how") == "stop" for t in tr),
        "limit_fill": any(t.get("how") == "limit" for t in tr),
        "spread": any(len(p[cur]["pos"]) >= 5 for cur in PAPER_START) or bool(p.get("spread_once")),
        "two_markets": all(p[cur]["trades"] for cur in PAPER_START),
        "ten_trades": len(tr) >= 10, "fifty_trades": len(tr) >= 50,
        "up10": any(p[cur].get("last_value", 0) >= p[cur]["start"] * 1.10 for cur in PAPER_START),
        "journal5": sum(1 for t in tr if t.get("note")) >= 5,
        "streak5": _best_streak(p) >= 5,
        "weekly_winner": any(w.get("id") == "weekly_winner" for w in p.get("awards", [])),
        "monthly_champion": any(w.get("id") == "monthly_champion" for w in p.get("awards", [])),
    }
    if have["spread"]:
        p["spread_once"] = True
    return [{"id": k, "name": n, "desc": d, "earned": have.get(k, False),
             "count": sum(1 for w in p.get("awards", []) if w.get("id") == k) if k in ("weekly_winner", "monthly_champion") else None} for k, n, d in BADGES]


def paper_journal(uid):
    """Every trade with its reason, and what the price did afterwards."""
    p = _paper(S["get_cfg"](uid))
    rows = [(cur, t) for cur in PAPER_START for t in p[cur]["trades"][:80]]
    qs = live_quotes(list({t["symbol"] for _, t in rows}))
    out = []
    for cur, t in sorted(rows, key=lambda r: -r[1]["ts"]):
        now = (qs.get(t["symbol"]) or {}).get("price")
        since = (now / t["price"] - 1) * 100 if now and t["price"] else None
        right = None if since is None or abs(since) < 0.5 else (since > 0) == (t["side"] == "buy")
        out.append({**t, "account": cur, "now": now, "since_pct": since, "right": right})
    return out


def paper_report(uid):
    p = _paper(S["get_cfg"](uid))
    st = paper_state(uid)
    res = {}
    for cur in PAPER_START:
        a, acc = p[cur], st["accounts"][cur]
        sells = [t for t in a["trades"] if t["side"] in ("sell", "cover") and t.get("pl") is not None]
        wins = [t for t in sells if t["pl"] > 0]
        held = [t["held"] for t in sells if t.get("held")]
        bench_sym = "^NSEI" if cur == "INR" else "SPY"
        bench = None
        try:
            bars = S["get_daily"](bench_sym, 3600)["bars"]
            start = next((b["c"] for b in bars if b["t"] >= a["created"] - 86400), None) or bars[0]["c"]
            nowp = (S["state"]["indexes"].get(bench_sym) or {}).get("price") or bars[-1]["c"]
            bench = (nowp / start - 1) * 100
        except Exception:
            pass
        by = {}
        for t in a["trades"]:
            if t.get("pl") is not None:
                by[t["symbol"]] = by.get(t["symbol"], 0) + t["pl"]
        for pos in acc["positions"]:
            by[pos["symbol"]] = by.get(pos["symbol"], 0) + pos["pl"]
        best = max(sells, key=lambda t: t["pl"]) if sells else None
        worst = min(sells, key=lambda t: t["pl"]) if sells else None
        res[cur] = {"currency": cur, "trades": len(a["trades"]), "closed": len(sells), "wins": len(wins), "losses": len(sells) - len(wins),
                    "win_rate": len(wins) / len(sells) * 100 if sells else None,
                    "avg_win": sum(t["pl"] for t in wins) / len(wins) if wins else None,
                    "avg_loss": sum(t["pl"] for t in sells if t["pl"] <= 0) / max(1, len(sells) - len(wins)) if len(sells) > len(wins) else None,
                    "best": best and {k: best[k] for k in ("symbol", "pl", "ts", "price", "qty")},
                    "worst": worst and {k: worst[k] for k in ("symbol", "pl", "ts", "price", "qty")},
                    "avg_hold_days": sum(held) / len(held) / 86400 if held else None,
                    "return_pct": acc["pl_pct"], "bench_name": "NIFTY 50" if cur == "INR" else "S&P 500 (SPY)", "bench_pct": bench,
                    "by_symbol": sorted([{"symbol": k, "pl": v} for k, v in by.items()], key=lambda r: -r["pl"]),
                    "since": a["created"]}
    return res


# ------------------------------------------------------------------ news feed
GOOD = ("beat", "beats", "surge", "surges", "soar", "soars", "jump", "jumps", "rally", "rallies", "record high", "upgrade", "upgraded", "raises",
        "raised guidance", "growth", "wins", "approval", "approved", "strong", "gain", "gains", "outperform", "bullish", "rebound", "tops", "boost",
        "profit rises", "higher", "buyback", "dividend hike", "expands", "partnership", "deal")
BAD = ("miss", "misses", "plunge", "plunges", "slump", "slumps", "fall", "falls", "drop", "drops", "cut", "cuts", "downgrade", "downgraded",
       "lawsuit", "probe", "loss", "losses", "weak", "decline", "declines", "layoff", "layoffs", "recall", "fraud", "bearish", "warns", "warning",
       "sink", "sinks", "tumble", "tumbles", "crash", "lower", "fine", "fined", "investigation", "default", "bankruptcy", "selloff", "sell-off")


def _tone(title):
    t = " " + title.lower() + " "
    g = sum(t.count(" " + w + " ") + t.count(" " + w + ",") for w in GOOD)
    b = sum(t.count(" " + w + " ") + t.count(" " + w + ",") for w in BAD)
    return "good" if g > b else "bad" if b > g else "neutral"


def _news_for(sym):
    def make():
        j = S["http_json"]("https://query1.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode({"q": sym, "quotesCount": 0, "newsCount": 10}))
        return [{"title": n.get("title"), "link": n.get("link"), "publisher": n.get("publisher"), "ts": n.get("providerPublishTime"),
                 "symbol": sym, "related": n.get("relatedTickers") or []} for n in j.get("news", []) if n.get("title") and n.get("link")]
    return cached(("news", sym), 900, make)


ARTICLE_HOSTS = ("finance.yahoo.com", "www.yahoo.com", "news.yahoo.com", "uk.finance.yahoo.com", "in.finance.yahoo.com")


def _meta(h, prop):
    import re as _re, html as _html
    m = _re.search(r'<meta[^>]+(?:property|name)="' + _re.escape(prop) + r'"[^>]+content="([^"]*)"', h) or \
        _re.search(r'<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="' + _re.escape(prop) + r'"', h)
    return _html.unescape(m.group(1)).strip() if m else None


def article(url):
    """Headline, picture, summary and the opening paragraphs of a Yahoo Finance story, for the in-app reader.
    Only Yahoo pages are fetched (never other addresses), and only a short preview is shown: the full story stays on the publisher's site."""
    import re as _re, html as _html
    u = urllib.parse.urlparse(str(url))
    if u.scheme != "https" or (u.hostname or "").lower() not in ARTICLE_HOSTS or u.port not in (None, 443):
        raise ValueError("This story can only be read on the publisher's website")
    def make():
        req = urllib.request.Request(urllib.parse.urlunparse(u._replace(fragment="")), headers={**S["UA"], "Accept-Language": "en-US,en;q=0.9"})
        with urllib.request.urlopen(req, timeout=12) as r:
            final = urllib.parse.urlparse(r.geturl())
            if (final.hostname or "").lower() not in ARTICLE_HOSTS:
                raise ValueError("This story can only be read on the publisher's website")
            h = r.read(3_000_000).decode("utf-8", "ignore")
        i = h.find('data-testid="article-body"')
        body = h[i:i + 400_000] if i > 0 else ""
        blocks = []
        for m in _re.finditer(r"<(p|h2|h3)\b[^>]*>(.*?)</\1>", body, _re.S):
            t = _html.unescape(_re.sub(r"<[^>]+>", "", m.group(2)))
            t = _re.sub(r"\s+", " ", t).strip()
            if len(t) < 3 or t.lower().startswith(("read more", "story continues", "view comments", "related:", "click here")):
                continue
            blocks.append({"h": m.group(1) != "p", "t": t})
        preview, chars = [], 0
        for b in blocks:
            if chars > 1500 and not b["h"]:
                break
            preview.append(b); chars += len(b["t"])
        author = _re.search(r'"author":\{"@type":"Person","name":"([^"]+)"', h)
        provider = _re.search(r'"provider":\{"@type":"Organization","name":"([^"]+)"', h)
        pub = _re.search(r'"datePublished":"([^"]+)"', h)
        return {"title": _meta(h, "og:title"), "summary": _meta(h, "og:description"), "image": _meta(h, "og:image"),
                "author": author and author.group(1), "provider": provider and provider.group(1), "published": pub and pub.group(1),
                "preview": preview, "more": len(blocks) > len(preview), "url": urllib.parse.urlunparse(final)}
    return cached(("art", u.geturl()), 3600, make)


def newsfeed(uid, mk):
    cfg = S["get_cfg"](uid)
    syms = [w["symbol"] for w in cfg["watchlist"] if S["market_of"](w["symbol"]) == mk and not w["symbol"].startswith("^")][:15]
    mine = bool(syms)
    if not syms:
        syms = S["MARKETS"][mk]["watch"][:6]
    with ThreadPoolExecutor(max_workers=5) as ex:
        lists = list(ex.map(lambda s: S["_quiet"](_news_for, s) or [], syms))
    seen, items = set(), []
    for lst in lists:
        for n in lst:
            if n["link"] in seen:
                continue
            seen.add(n["link"])
            items.append({**n, "tone": _tone(n["title"])})
    items.sort(key=lambda n: -(n["ts"] or 0))
    return {"items": items[:80], "symbols": syms, "mine": mine}


# ------------------------------------------------------------------ mutual funds (India), from mfapi.in
def mf_search(qtext):
    qtext = qtext.strip()[:60]
    if len(qtext) < 2:
        return []
    def make():
        rows = S["http_json"]("https://api.mfapi.in/mf/search?" + urllib.parse.urlencode({"q": qtext}), timeout=15)
        rows = [r for r in rows if r.get("schemeCode")]
        rows.sort(key=lambda r: (("Direct" not in r["schemeName"]), ("Growth" not in r["schemeName"]), r["schemeName"]))
        return [{"code": r["schemeCode"], "name": r["schemeName"]} for r in rows[:25]]
    return cached(("mfs", qtext.lower()), 3600, make)


def _mf_raw(code):
    def make():
        j = S["http_json"](f"https://api.mfapi.in/mf/{int(code)}", timeout=20)
        pts = []
        for d in j.get("data") or []:
            try:
                pts.append((datetime.strptime(d["date"], "%d-%m-%Y").date(), float(d["nav"])))
            except (KeyError, ValueError):
                continue
        pts.sort()
        if not pts:
            raise ValueError("No prices for this fund")
        return {"meta": j.get("meta") or {}, "nav": pts}
    return cached(("mf", str(code)), 6 * 3600, make)


def _nav_on(pts, day):
    """NAV on a date, or the next trading day after it."""
    lo, hi = 0, len(pts) - 1
    if day > pts[-1][0]:
        return None
    while lo < hi:
        mid = (lo + hi) // 2
        if pts[mid][0] < day:
            lo = mid + 1
        else:
            hi = mid
    return pts[lo]


def _ret(pts, days):
    last = pts[-1]
    target = last[0] - timedelta(days=days)
    if pts[0][0] > target:
        return None
    then = _nav_on(pts, target)
    if not then:
        return None
    r = last[1] / then[1]
    return ((r ** (365 / days) - 1) if days > 365 else (r - 1)) * 100


def mf_detail(code):
    raw = _mf_raw(code)
    pts, m = raw["nav"], raw["meta"]
    last, prev = pts[-1], pts[-2] if len(pts) > 1 else pts[-1]
    yr = [p for p in pts if p[0] >= last[0] - timedelta(days=366)]
    step = max(1, len(yr) // 120)
    series = [[p[0].isoformat(), p[1]] for p in yr[::step]] + ([[last[0].isoformat(), last[1]]] if yr and yr[::step][-1] != last else [])
    nifty = None
    try:
        bars = S["get_daily"]("^NSEI", 3600)["bars"]
        t0 = datetime.combine(yr[0][0], datetime.min.time(), timezone.utc).timestamp()
        nb = [b for b in bars if b["t"] >= t0]
        if nb:
            nifty = (nb[-1]["c"] / nb[0]["c"] - 1) * 100
    except Exception:
        pass
    return {"code": int(code), "name": m.get("scheme_name"), "house": m.get("fund_house"), "category": (m.get("scheme_category") or "").replace("Scheme - ", ""),
            "nav": last[1], "date": last[0].isoformat(), "day_pct": (last[1] / prev[1] - 1) * 100,
            "returns": {"1m": _ret(pts, 30), "3m": _ret(pts, 91), "1y": _ret(pts, 365), "3y": _ret(pts, 365 * 3), "5y": _ret(pts, 365 * 5)},
            "series": series, "nifty_1y": nifty, "since": pts[0][0].isoformat()}


def _mf_value(f, pts):
    """What a holding is worth: units you entered, or a monthly SIP replayed on real past prices."""
    nav = pts[-1][1]
    units, invested, buys = float(f.get("units") or 0), float(f.get("invested") or 0), 0
    if f.get("sip") and f.get("start"):
        d = datetime.strptime(f["start"], "%Y-%m-%d").date()
        today = pts[-1][0]
        while d <= today:
            hit = _nav_on(pts, d)
            if hit:
                units += f["sip"] / hit[1]; invested += f["sip"]; buys += 1
            y, mth = (d.year + (d.month // 12), d.month % 12 + 1)
            d = d.replace(year=y, month=mth, day=min(d.day, 28))
    value = units * nav
    return {"units": units, "invested": invested, "value": value, "gain": value - invested if invested else None,
            "gain_pct": (value / invested - 1) * 100 if invested else None, "installments": buys}


def mf_mine(uid):
    funds = S["get_cfg"](uid).get("funds") or []
    out = []
    def one(f):
        try:
            d = mf_detail(f["code"])
            return {**f, **{k: d[k] for k in ("name", "house", "category", "nav", "date", "day_pct", "returns")}, **_mf_value(f, _mf_raw(f["code"])["nav"])}
        except Exception as e:
            return {**f, "error": str(e)[:100]}
    with ThreadPoolExecutor(max_workers=4) as ex:
        out = list(ex.map(one, funds))
    tot_v = sum(r.get("value") or 0 for r in out)
    tot_i = sum(r.get("invested") or 0 for r in out)
    return {"funds": out, "value": tot_v, "invested": tot_i, "gain": tot_v - tot_i, "gain_pct": (tot_v / tot_i - 1) * 100 if tot_i else None}


def mf_post(uid, path, data):
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        funds = cfg.setdefault("funds", [])
        if path == "/api/mf/delete":
            cfg["funds"] = [f for f in funds if str(f["code"]) != str(data.get("code"))]
        else:
            try:
                code = int(data.get("code"))
                _mf_raw(code)
            except Exception:
                return {"error": "Pick a fund from the search list"}, 400
            f = {"code": code, "added": time.time()}
            try:
                if data.get("sip"):
                    f["sip"] = float(data["sip"])
                    f["start"] = datetime.strptime(str(data.get("start")), "%Y-%m-%d").date().isoformat()
                    if f["sip"] <= 0 or f["start"] > datetime.now().date().isoformat():
                        raise ValueError
                if data.get("units"):
                    f["units"] = float(data["units"]); f["invested"] = float(data.get("invested") or 0)
            except (TypeError, ValueError):
                return {"error": "Check the SIP amount and start date, or the units"}, 400
            if len(funds) >= 30:
                return {"error": "You can track up to 30 funds"}, 400
            cfg["funds"] = [x for x in funds if x["code"] != code] + [f]
        S["set_cfg"](uid, cfg)
    return mf_mine(uid), 200


def admin_paper():
    """Owner's overview of everyone's practice trading (from saved values, no live price calls)."""
    out = []
    for r in S["q"]("SELECT id, name, email, created, config FROM users"):
        try:
            p = json.loads(r["config"]).get("paper")
        except Exception:
            continue
        if not p:
            continue
        accts, trades, last = {}, 0, 0
        for cur in PAPER_START:
            a = p.get(cur)
            if not a:
                continue
            v = a.get("last_value") or a["cash"] + sum(x_["qty"] * x_["avg"] for x_ in a.get("pos", {}).values())
            sells = [t for t in a.get("trades", []) if t.get("side") in ("sell", "cover") and t.get("pl") is not None]
            accts[cur] = {"value": v, "start": a["start"], "pl_pct": (v / a["start"] - 1) * 100, "cash": a["cash"],
                          "holdings": len(a.get("pos", {})), "trades": len(a.get("trades", [])), "orders": len(a.get("orders", [])),
                          "wins": sum(1 for t in sells if t["pl"] > 0), "closed": len(sells)}
            trades += len(a.get("trades", []))
            if a.get("trades"):
                last = max(last, a["trades"][0]["ts"])
        if not trades:
            continue
        out.append({"id": r["id"], "name": r["name"], "email": r["email"], "guest": r["email"].endswith(S["GUEST_DOMAIN"]),
                    "accounts": accts, "trades": trades, "last_trade": last, "public": p.get("public", True),
                    "badges": sum(1 for b in _badges(_paper(json.loads(r["config"]))) if b["earned"]), "streak": _streak(_paper(json.loads(r["config"])))})
    out.sort(key=lambda x_: -x_["last_trade"])
    return out


def admin_paper_user(uid):
    rows = S["q"]("SELECT name, email FROM users WHERE id=?", (uid,))
    if not rows:
        return None
    st = paper_state(uid)
    return {"name": rows[0]["name"], "email": rows[0]["email"], "badges": st["badges"], "streak": st["streak"],
            "accounts": {cur: {k: a.get(k) for k in ("value", "cash", "start", "pl", "pl_pct", "day_pl", "positions", "orders", "trades", "wins", "losses", "realized", "equity", "intraday")}
                         for cur, a in st["accounts"].items()}}


def paper_leaderboard():
    def make():
        board = {cur: [] for cur in PAPER_START}
        for r in S["q"]("SELECT id, name, email, config FROM users"):
            try:
                p = json.loads(r["config"]).get("paper")
            except Exception:
                continue
            if not p or not p.get("public", True):
                continue
            if p.get("active", "Main") != "Main" and (p.get("slots") or {}).get("Main"):
                p = {**p, **p["slots"]["Main"]}   # only the Main account counts for the leaderboard
            for cur in PAPER_START:
                a = p.get(cur)
                if not a or not a.get("trades"):
                    continue
                v = a.get("last_value") or a["cash"] + sum(x_["qty"] * x_["avg"] for x_ in a.get("pos", {}).values()) + _optval(a)
                nm = "Guest" if r["email"].endswith(S["GUEST_DOMAIN"]) else r["name"].split(" ")[0][:16]
                wk = a.get("week") or {}
                mo = a.get("month") or {}
                board[cur].append({"month_pct": round((v / mo["start"] - 1) * 100, 2) if mo.get("start") and mo.get("id") == _month_id() else 0.0,
                                   "month_trades": sum(1 for t in a["trades"][:300] if _month_id(t["ts"]) == _month_id()),"name": nm, "pl_pct": round((v / a["start"] - 1) * 100, 2), "trades": len(a["trades"]), "uid": r["id"],
                                   "week_pct": round((v / wk["start"] - 1) * 100, 2) if wk.get("start") and wk.get("id") == _week_id() else 0.0,
                                   "week_trades": sum(1 for t in a["trades"][:300] if _week_id(t["ts"]) == _week_id())})
        out = {}
        for cur in board:
            out[cur] = sorted(board[cur], key=lambda b: -b["pl_pct"])[:25]
            out[cur + "_week"] = sorted([b for b in board[cur] if b["week_trades"]], key=lambda b: -b["week_pct"])[:25]
            out[cur + "_month"] = sorted([b for b in board[cur] if b["month_trades"]], key=lambda b: -b["month_pct"])[:25]
            ch = S["kv_get"](f"paper_champ|{_prev_month_id()}|{cur}")
            try:
                ch = json.loads(ch) if ch else None
            except Exception:
                ch = None
            if ch:
                nm = (S["q"]("SELECT name FROM users WHERE id=?", (ch[0],)) or [{"name": "?"}])[0]["name"].split(" ")[0][:16]
                out[cur + "_last_champion"] = {"name": nm, "ret": ch[1], "month": datetime.strptime(_prev_month_id(), "%Y-%m").strftime("%B")}
            w = S["kv_get"](f"paper_winner|{_week_id(time.time() - 7 * 86400)}|{cur}")
            try:
                w = json.loads(w) if w else None
            except Exception:
                w = None
            if w:
                nm = (S["q"]("SELECT name FROM users WHERE id=?", (w[0],)) or [{"name": "?"}])[0]["name"].split(" ")[0][:16]
                out[cur + "_last_winner"] = {"name": nm, "ret": w[1]}
        out["week"] = _week_id()
        return out
    return cached("leader", 120, make)


# ------------------------------------------------------------------ economic calendar
ECON_COUNTRIES = {"US": "United States", "IN": "India", "EU": "Euro area", "GB": "United Kingdom", "CN": "China", "JP": "Japan", "DE": "Germany"}


def refresh_econ():
    now = int(time.time() * 1000)
    url = ("https://query1.finance.yahoo.com/ws/screeners/v1/finance/calendar-events?" + urllib.parse.urlencode(
        {"countPerDay": 100, "economicEventsHighImportanceOnly": "true", "economicEventsRegionFilter": "",
         "modules": "economicEvents", "startDate": now - 86400_000, "endDate": now + 21 * 86400_000}))
    j = S["http_json"](url, timeout=20)
    out = []
    for day in (((j.get("finance") or {}).get("result") or {}).get("economicEvents") or []):
        for r in day.get("records") or []:
            cc = r.get("countryCode")
            if cc not in ECON_COUNTRIES or not r.get("eventTime"):
                continue
            out.append({"id": f"{cc}|{r.get('event')}|{r['eventTime']}", "country": cc, "country_name": ECON_COUNTRIES[cc],
                        "event": (r.get("event") or "").rstrip("*").strip(), "ts": r["eventTime"] / 1000, "period": r.get("period"), "prior": r.get("prior"),
                        "expected": r.get("consensusEstimate"), "actual": r.get("actual"), "about": (r.get("description") or "")[:300]})
    out.sort(key=lambda e: e["ts"])
    with S["lock"]:
        S["state"]["econ"] = out
        S["state"]["econ_updated"] = time.time()


def check_econ_reminders():
    evs = {e["id"]: e for e in S["state"].get("econ") or []}
    now = time.time()
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        rem = cfg.get("econ_reminders") or {}
        if not rem:
            continue
        changed = False
        for eid in list(rem):
            e = evs.get(eid)
            if not e:
                if now - rem[eid] > 30 * 86400:
                    rem.pop(eid); changed = True
                continue
            if 0 <= e["ts"] - now <= 3600:
                S["fire"](uid, f"econ|{eid}", "ECON", "econ", f"In under an hour: {e['event']} ({e['country_name']})",
                          f"Expected {e['expected'] or 'n/a'}, last time {e['prior'] or 'n/a'}. Big news like this can move prices fast.",
                          "high", settings=cfg["settings"])
                rem.pop(eid); changed = True
        if changed:
            with cfg_lock:
                c2 = S["get_cfg"](uid); c2["econ_reminders"] = rem; S["set_cfg"](uid, c2)


# ------------------------------------------------------------------ big investor moves
def refresh_deals():
    out = {"IN": [], "US": [], "updated": time.time()}
    try:
        hdr = {**S["UA"], "Accept": "application/json", "Referer": "https://www.nseindia.com/report-detail/display-bulk-and-block-deals"}
        with urllib.request.urlopen(urllib.request.Request("https://www.nseindia.com/api/snapshot-capital-market-largedeal", headers=hdr), timeout=15) as r:
            j = json.load(r)
        for kind, key in (("Bulk deal", "BULK_DEALS_DATA"), ("Block deal", "BLOCK_DEALS_DATA")):
            for d in j.get(key) or []:
                if not d.get("buySell"):
                    continue
                try:
                    qty, px = float(d.get("qty") or 0), float(d.get("watp") or 0)
                except ValueError:
                    continue
                out["IN"].append({"kind": kind, "symbol": d["symbol"] + ".NS", "name": d.get("name"), "who": d.get("clientName"),
                                  "side": d["buySell"].lower(), "qty": qty, "price": px, "value": qty * px, "date": d.get("date"), "currency": "INR"})
        out["IN"].sort(key=lambda d: -d["value"])
    except Exception as e:
        S["log_error"](f"NSE deals: {str(e)[:120]}")
    watched = set()
    for uid in S["all_users"]():
        watched |= {w["symbol"] for w in S["get_cfg"](uid)["watchlist"] if S["market_of"](w["symbol"]) == "US" and not w["symbol"].startswith("^")}
    syms = sorted(watched | {"AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "META", "GOOGL"})[:60]

    def ins(sym):
        j = yf_get(f"https://query2.finance.yahoo.com/v10/finance/quoteSummary/{urllib.parse.quote(sym)}?modules=insiderTransactions")
        r = ((j.get("quoteSummary") or {}).get("result") or [{}])[0]
        rows = []
        for t in ((r.get("insiderTransactions") or {}).get("transactions") or [])[:25]:
            text = t.get("transactionText") or ""
            side = "buy" if text.lower().startswith(("purchase", "buy")) else "sell" if text.lower().startswith("sale") else None
            val = _num(t.get("value")) or 0
            if not side or not val:
                continue
            rows.append({"kind": "Insider", "symbol": sym, "who": f"{(t.get('filerName') or '').title()}, {t.get('filerRelation') or ''}".strip(", "),
                         "side": side, "qty": _num(t.get("shares")), "value": val, "price": val / (_num(t.get("shares")) or 1),
                         "date": (t.get("startDate") or {}).get("fmt"), "ts": _num(t.get("startDate")), "currency": "USD"})
        return rows
    with ThreadPoolExecutor(max_workers=4) as ex:
        for rows in ex.map(lambda s: S["_quiet"](ins, s) or [], syms):
            out["US"] += rows
    out["US"].sort(key=lambda d: -(d.get("ts") or 0))
    with S["lock"]:
        S["state"]["deals"] = out
    # alerts for stocks people watch
    cutoff = time.time() - 7 * 86400
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        if not cfg["settings"].get("deal_alerts", True):
            continue
        mine = {w["symbol"] for w in cfg["watchlist"]}
        for d in out["US"] + out["IN"]:
            if d["symbol"] not in mine or (d["kind"] == "Insider" and ((d.get("ts") or 0) < cutoff or d["value"] < 1_000_000)):
                continue
            S["fire"](uid, f"deal|{d['symbol']}|{d['who']}|{d['date']}|{d['side']}|{int(d['value'])}", d["symbol"], "deal",
                      f"{d['kind']}: {d['who'][:60]} {'bought' if d['side'] == 'buy' else 'sold'} {S['fmt'](d['value'], d['currency'])} of {d['symbol'].replace('.NS', '')}",
                      f"{d['qty']:,.0f} shares at about {S['fmt'](d['price'], d['currency'])} on {d['date']}. Big investors' moves are worth knowing, not copying blindly.",
                      "info", settings=cfg["settings"])


# ------------------------------------------------------------------ most watched
def ex_popular(mk):
    counts = {}
    for r in S["q"]("SELECT email, config FROM users"):
        if r["email"].endswith(S["GUEST_DOMAIN"]):
            continue
        try:
            wl = json.loads(r["config"]).get("watchlist") or []
        except Exception:
            continue
        for w in {w["symbol"] for w in wl}:
            if S["market_of"](w) == mk:
                counts[w] = counts.get(w, 0) + 1
    top = sorted(counts.items(), key=lambda kv: -kv[1])[:20]
    md = S["state"]["market_data"]
    return [{"symbol": s, "watchers": n, "name": (md.get(s) or {}).get("name") or s, "price": (md.get(s) or {}).get("price"),
             "change_pct": (md.get(s) or {}).get("change_pct"), "currency": (md.get(s) or {}).get("currency")} for s, n in top]


# ------------------------------------------------------------------ weekly report
def weekly_text(uid):
    cfg = S["get_cfg"](uid)
    lines, title_bits = [], []
    for mk in S["MARKETS"]:
        syms = [w["symbol"] for w in cfg["watchlist"] if S["market_of"](w["symbol"]) == mk]
        if not syms:
            continue
        moves = []
        for s in syms[:40]:
            d = S["_quiet"](S["get_daily"], s, 3600)
            c = [b["c"] for b in (d or {}).get("bars", [])]
            if len(c) > 6:
                moves.append((s, (c[-1] / c[-6] - 1) * 100))
        if not moves:
            continue
        moves.sort(key=lambda m: -m[1])
        avg = sum(m[1] for m in moves) / len(moves)
        nm = S["MARKETS"][mk]["name"]
        lines.append(f"{nm}: your {len(moves)} pick{'s' if len(moves) != 1 else ''} moved {avg:+.1f}% on average this week.")
        lines.append("  Best: " + ", ".join(f"{s.replace('.NS', '')} {v:+.1f}%" for s, v in moves[:3]))
        if len(moves) > 3:
            lines.append("  Worst: " + ", ".join(f"{s.replace('.NS', '')} {v:+.1f}%" for s, v in moves[-3:][::-1]))
        title_bits.append(f"{nm} {avg:+.1f}%")
    if cfg.get("portfolio"):
        for t in ex_portfolio(uid)["totals"]:
            lines.append(f"Portfolio ({t['currency']}): worth {S['fmt'](t['value'], t['currency'])}, {t['pl_pct']:+.1f}% overall.")
    week = time.time() + 7 * 86400
    earn = S["state"].get("earnings") or {}
    mine = {w["symbol"] for w in cfg["watchlist"]}
    up = [f"{s} on {e['date']}" for s, e in earn.items() if s in mine and e.get("ts") and e["ts"] < week]
    if up:
        lines.append("Earnings coming up: " + ", ".join(up[:6]))
    mk = cfg["settings"].get("market", "US")
    ipos = [i for i in S["state"].get("ipos") or [] if i["market"] == mk and i.get("open_date") and
            i["open_date"] <= datetime.fromtimestamp(week, timezone.utc).strftime("%Y-%m-%d") and i["open_date"] >= datetime.now(timezone.utc).strftime("%Y-%m-%d")]
    if ipos:
        lines.append("IPOs opening this week: " + ", ".join(i["name"] for i in ipos[:5]))
    ev, seen = [], set()
    for e in S["state"].get("econ") or []:
        nm_ = e["event"].rstrip("*").strip()
        if time.time() < e["ts"] < week and e["country"] in ("US", "IN") and nm_ not in seen:
            seen.add(nm_); ev.append({**e, "event": nm_})
    if ev:
        lines.append("Big economic news this week: " + "; ".join(f"{e['event']} ({e['country']}, {datetime.fromtimestamp(e['ts'], timezone.utc).strftime('%a')})" for e in ev[:5]))
    if not lines:
        return None
    return ("Your week: " + ", ".join(title_bits)) if title_bits else "Your weekly report", "\n".join(lines)


def send_weekly():
    now = datetime.now(timezone.utc)
    if now.weekday() != 6 or now.hour < 3:   # Sundays from 03:00 UTC (8:30 in India)
        return
    tag = now.strftime("%Y-%m-%d")
    if S["kv_get"]("weekly_done") == tag:
        return
    S["kv_set"]("weekly_done", tag)
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        if not cfg["settings"].get("weekly_report", True):
            continue
        r = S["_quiet"](weekly_text, uid)
        if r:
            S["fire"](uid, f"weekly|{tag}", "WEEKLY", "weekly", r[0], r[1], "info", settings=cfg["settings"])


# ------------------------------------------------------------------ Telegram
TG = {"token": None, "bot": None, "offset": 0, "codes": {}}


def tg_api(method, **params):
    data = urllib.parse.urlencode(params).encode()
    with urllib.request.urlopen(f"https://api.telegram.org/bot{TG['token']}/{method}", data=data, timeout=40) as r:
        return json.load(r)


def tg_send(chat, text):
    try:
        tg_api("sendMessage", chat_id=chat, text=text[:3900], disable_web_page_preview="true")
    except urllib.error.HTTPError as e:
        if e.code == 403:   # user blocked the bot
            return False
    except Exception as e:
        S["log_error"](f"Telegram send: {str(e)[:100]}")
    return True


def tg_notify(uid, title, body):
    if not TG["token"]:
        return
    cfg = S["get_cfg"](uid)
    chat = cfg.get("telegram_chat")
    if chat:
        threading.Thread(target=tg_send, args=(chat, f"{title}\n{body}"), daemon=True).start()


def tg_link_code(uid):
    code = secrets.token_urlsafe(9).replace("-", "").replace("_", "")[:12]
    TG["codes"][code] = (uid, time.time())
    return f"https://t.me/{TG['bot']}?start={code}"


def tg_loop():
    while True:
        try:
            j = tg_api("getUpdates", offset=TG["offset"], timeout=30)
            for u in j.get("result", []):
                TG["offset"] = u["update_id"] + 1
                m = u.get("message") or {}
                chat, text = (m.get("chat") or {}).get("id"), (m.get("text") or "").strip()
                if not chat:
                    continue
                if text.startswith("/start"):
                    code = text[6:].strip()
                    hit = TG["codes"].pop(code, None)
                    if hit and time.time() - hit[1] < 1800:
                        with cfg_lock:
                            cfg = S["get_cfg"](hit[0]); cfg["telegram_chat"] = chat; S["set_cfg"](hit[0], cfg)
                        tg_send(chat, "Connected! StockPulse alerts will arrive here.\nSend /stop any time to disconnect.")
                    else:
                        tg_send(chat, "Hi! To connect, open StockPulse > Settings > Telegram and tap Connect.")
                elif text.startswith("/stop"):
                    for r in S["q"]("SELECT id, config FROM users"):
                        if json.loads(r["config"]).get("telegram_chat") == chat:
                            with cfg_lock:
                                cfg = S["get_cfg"](r["id"]); cfg.pop("telegram_chat", None); S["set_cfg"](r["id"], cfg)
                    tg_send(chat, "Disconnected. You won't get StockPulse alerts here any more.")
        except Exception as e:
            S["log_error"](f"Telegram: {str(e)[:100]}")
            time.sleep(20)


def tg_start(token):
    if not token:
        return False
    TG["token"] = token
    try:
        TG["bot"] = tg_api("getMe")["result"]["username"]
    except Exception as e:
        print("[telegram] disabled:", e, flush=True)
        TG["token"] = None
        return False
    threading.Thread(target=tg_loop, daemon=True).start()
    print("[telegram] on as @" + TG["bot"], flush=True)
    return True


# ------------------------------------------------------------------ two-step login (TOTP, RFC 6238)
def totp_new_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def totp_code(secret, t=None):
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    counter = int((t or time.time()) // 30)
    h = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    o = h[-1] & 15
    return f"{(struct.unpack('>I', h[o:o + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"


def totp_ok(secret, code):
    code = "".join(ch for ch in str(code) if ch.isdigit())
    return len(code) == 6 and any(hmac.compare_digest(totp_code(secret, time.time() + d * 30), code) for d in (-1, 0, 1))


def totp_check_login(cfg, code):
    """Accept an authenticator code or one unused backup code."""
    t = cfg.get("totp") or {}
    if totp_ok(t.get("secret", ""), code):
        return True, False
    c = str(code).strip().lower().replace("-", "").replace(" ", "")
    hsh = hashlib.sha256(c.encode()).hexdigest()
    if hsh in (t.get("backup") or []):
        t["backup"].remove(hsh)
        return True, True
    return False, False


# ------------------------------------------------------------------ CSV export
def _cell(v):
    s = "" if v is None else (f"{v:.6g}" if isinstance(v, float) else str(v))
    return "'" + s if s[:1] in ("=", "+", "-", "@", "\t", "\r") and not s.replace(".", "", 1).lstrip("-").isdigit() else s


def ex_csv(uid, what):
    cfg = S["get_cfg"](uid)
    rows = []
    ts = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m-%d %H:%M UTC") if t else ""
    if what == "watchlist":
        uq = S["state"]["quotes"].get(uid, {})
        rows.append(["Symbol", "Name", "Price", "Change %", "Target above", "Target below", "Market"])
        for w in cfg["watchlist"]:
            qq = uq.get(w["symbol"], {})
            rows.append([w["symbol"], qq.get("name", ""), qq.get("price"), qq.get("change_pct"), w.get("above"), w.get("below"), S["market_of"](w["symbol"])])
    elif what == "alerts":
        rows.append(["Time", "Symbol", "Type", "Title", "Details"])
        for a in S["q"]("SELECT ts, symbol, kind, title, body FROM alerts WHERE user_id=? ORDER BY ts DESC LIMIT 5000", (uid,)):
            rows.append([ts(a["ts"]), a["symbol"], a["kind"], a["title"], a["body"]])
    elif what == "journal":
        rows.append(["Symbol", "Date", "Price then", "Note"])
        for sym, ents in (cfg.get("journal") or {}).items():
            for e in ents:
                rows.append([sym, ts(e.get("ts")), e.get("price"), e.get("text")])
    elif what == "portfolio":
        rows.append(["Symbol", "Name", "Quantity", "Price paid", "Price now", "Value", "Gain/loss", "Gain/loss %", "Currency"])
        for h in ex_portfolio(uid)["holdings"]:
            rows.append([h["symbol"], h["name"], h["qty"], h["cost"], h["price"], h["value"], h["pl"], h["pl_pct"], h["currency"]])
    elif what == "paper":
        rows.append(["Account", "Time", "Symbol", "Buy/Sell", "Quantity", "Price", "Total", "Profit/loss", "Order type"])
        for cur, a in (cfg.get("paper") or {}).items():
            if isinstance(a, dict):
                for t in a.get("trades", []):
                    rows.append([cur, ts(t["ts"]), t["symbol"], t["side"], t["qty"], t["price"], t["total"], t.get("pl"), t.get("how")])
    else:
        return None
    buf = io.StringIO()
    w = csv.writer(buf)
    for r in rows:
        w.writerow([_cell(c) for c in r])
    return "﻿" + buf.getvalue()


# ------------------------------------------------------------------ Top 10 picks (rebuilt every other day)
PICK_MARKETS = ("US", "IN", "CRYPTO", "COMMOD")
PICK_EVERY = 3600   # rebuilt every hour from the latest prices, scans and headlines
picks_lock = threading.Lock()


def _pick_metrics(sym):
    d = S["get_daily"](sym, 900)
    b = d.get("bars") or []
    if len(b) < 220:
        return None
    closes = [x_["c"] for x_ in b]
    yr = closes[-252:]
    price = closes[-1]
    rets = [yr[i] / yr[i - 1] - 1 for i in range(1, len(yr))]
    mean = sum(rets) / len(rets)
    vol = (sum((r - mean) ** 2 for r in rets) / (len(rets) - 1)) ** 0.5 * (252 ** 0.5) * 100
    peak, mdd = yr[0], 0.0
    for c in yr:
        peak = max(peak, c)
        mdd = min(mdd, (c / peak - 1) * 100)
    ch = lambda n: (price / closes[-n - 1] - 1) * 100 if len(closes) > n else None
    sma = lambda n: sum(closes[-n:]) / n
    m = d.get("meta") or {}
    return {"symbol": sym, "name": m.get("shortName") or m.get("longName") or sym, "currency": m.get("currency") or "USD", "price": price,
            "r1y": ch(252), "r6m": ch(126), "r3m": ch(63), "r1m": ch(21), "vol": vol, "mdd": mdd,
            "sma50": sma(50), "sma200": sma(200), "rsi": S["rsi"](closes[-120:]), "high": max(x_["h"] for x_ in b[-252:])}


def _score(m, news, extra):
    why, score = [], 1.0
    up200, golden, above50 = m["price"] > m["sma200"], m["sma50"] > m["sma200"], m["price"] > m["sma50"]
    score += 1.5 * up200 + 1.0 * golden + 0.5 * above50
    if up200 and golden:
        why.append("Steady uptrend: above its 50- and 200-day averages")
    elif not up200:
        why.append("Below its 200-day average (long-term trend is down)")
    if (m["r6m"] or 0) > 0:
        score += min(1.5, m["r6m"] / 20)
    if (m["r1y"] or 0) > 0:
        score += min(1.0, m["r1y"] / 40)
    ra = (m["r1y"] or 0) / max(m["vol"], 1)
    score += 1.5 if ra > 1 else 1.0 if ra > 0.5 else 0.5 if ra > 0 else 0
    if m["r1y"] is not None:
        why.append(f"{m['r1y']:+.0f}% over the past year, {m['r6m']:+.0f}% over 6 months")
    r, off = m["rsi"] or 50, (m["price"] / m["high"] - 1) * 100
    if up200 and 35 <= r <= 60:
        score += 1.0
        why.append(f"Cooled off recently (RSI {r:.0f}, {abs(off):.0f}% below its 1-year high), a calmer entry point")
    elif r > 75:
        score -= 1.0
        why.append(f"Rose very fast lately (RSI {r:.0f}): often pauses or dips after this")
    elif off > -3 and r > 70:
        score -= 0.5
    if m["vol"] > 60:
        score -= 1.0
    if m["mdd"] < -40:
        score -= 0.5
        why.append(f"Fell as much as {abs(m['mdd']):.0f}% from a peak this year")
    if news:
        g, bad = sum(1 for n in news if n["tone"] == "good"), sum(1 for n in news if n["tone"] == "bad")
        score += max(-1.0, min(1.0, (g - bad) / max(len(news), 1) * 2))
        if g or bad:
            why.append(f"Recent news: {g} positive and {bad} negative headlines of {len(news)}")
    rating = (extra or {}).get("averageAnalystRating") or ""
    if rating[:1] in ("1", "2"):
        score += 0.5
        why.append(f"Analysts' average view: {rating.split(' - ')[-1]}")
    pe = (extra or {}).get("trailingPE")
    if pe is not None and (pe <= 0 or pe > 80):
        score -= 0.5
        why.append(f"Expensive or loss-making on earnings (P/E {pe:.0f})" if pe > 0 else "Company is currently loss-making")
    score = max(0.0, min(10.0, score))
    risk = max(1, min(10, round(m["vol"] / 8 + abs(m["mdd"]) / 20)))
    return round(score, 1), risk, why[:4]


RATING_RANK = {"Watch": 1, "Buy": 2, "Strong buy": 3}


def pick_rating(score, risk=5):
    """Strong buy needs a high score and no more than medium-high risk; very jumpy stocks top out at Buy."""
    return "Strong buy" if score >= 8.5 and risk <= 6 else "Buy" if score >= 6.5 else "Watch"


def _rating_alerts(mk, top, old):
    """Tell people who watch a stock when it's newly rated Buy or Strong buy (at most once a day per stock and rating)."""
    olds = (old or {}).get("picks") or []
    if olds and not any("rating" in p for p in olds):
        return   # first build with ratings: everything would look new
    before = {p["symbol"]: p.get("rating") or pick_rating(p["score"], p.get("risk", 5)) for p in olds}
    ups = [p for p in top if RATING_RANK[p["rating"]] >= 2 and RATING_RANK[p["rating"]] > RATING_RANK.get(before.get(p["symbol"]), 0)]
    if not ups:
        return
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        mine = {w["symbol"] for w in cfg["watchlist"]}
        for p in ups:
            if p["symbol"] in mine:
                S["fire"](uid, f"{p['symbol']}|rating|{p['rating']}|{day}", p["symbol"], "opportunity",
                          f"New {p['rating'].lower()} rating: {p['symbol']}",
                          f"Scored {p['score']:.1f} out of 10. {p['why'][0] if p['why'] else ''} Automated rating, not personal advice.".strip(),
                          "opportunity", settings=cfg["settings"])


def _min_invest(mk, m):
    p, cur = m["price"], m["currency"]
    if mk == "CRYPTO":
        return {"smallest": 10.0, "note": "Coins can be bought in small fractions, so $10 is enough to start."}
    if mk == "COMMOD":
        return {"smallest": None, "note": "Futures are for professionals. Most people buy these through a gold, silver or commodity ETF or fund, often from ₹100 or $10."}
    if mk == "IN":
        return {"smallest": p, "note": f"1 share costs {S['fmt'](p, 'INR')}. With a typical ₹20 brokerage fee, buy at least about ₹2,000 so fees stay under 1%."}
    return {"smallest": p, "note": f"1 share costs {S['fmt'](p, cur)}. Many US apps let you buy a fraction of a share from about $5."}


def build_picks(mk):
    syms = [s for s in S["MARKETS"][mk]["universe"] if s not in ("SPY", "QQQ", "IWM", "DIA")]
    with ThreadPoolExecutor(max_workers=5) as ex:
        ms = [m for m in ex.map(lambda s: S["_quiet"](_pick_metrics, s), syms) if m]
    try:
        quotes = yf_quotes([m["symbol"] for m in ms]) if mk in ("US", "IN") else {}
    except Exception:
        quotes = {}
    first = sorted(ms, key=lambda m: -_score(m, None, quotes.get(m["symbol"]))[0])[:20]   # news only for the strongest 20
    with ThreadPoolExecutor(max_workers=5) as ex:
        news = dict(zip([m["symbol"] for m in first], ex.map(lambda m: S["_quiet"](_news_for, m["symbol"]) or [], first)))
    rows = []
    for m in first:
        nw = [{**n, "tone": _tone(n["title"])} for n in news.get(m["symbol"], [])][:10]
        sc, risk, why = _score(m, nw, quotes.get(m["symbol"]))
        rows.append({"symbol": m["symbol"], "name": m["name"], "currency": m["currency"], "price": m["price"], "score": sc, "risk": risk,
                     "r1y": m["r1y"], "r6m": m["r6m"], "r1m": m["r1m"], "vol": m["vol"], "mdd": m["mdd"], "rsi": m["rsi"], "why": why,
                     "invest": _min_invest(mk, m), "headlines": [{"title": n["title"], "link": n["link"], "tone": n["tone"]} for n in nw[:3]]})
    rows.sort(key=lambda r: (-r["score"], r["risk"]))
    top = [r for r in rows if r["score"] >= 5][:10]   # only list stocks whose signals are at least mixed-to-positive
    for r in top:
        r["rating"] = pick_rating(r["score"], r["risk"])
    old = _picks_load(mk)
    prev_rank = {p["symbol"]: i for i, p in enumerate((old or {}).get("picks", []))}
    for i, p in enumerate(top):
        p["rank"] = i + 1
        p["prev_rank"] = prev_rank[p["symbol"]] + 1 if p["symbol"] in prev_rank else None
    st = S["state"]["markets"].get(mk) or {}
    nxt = time.time() + PICK_EVERY if st.get("open") or not st.get("next_change") else st["next_change"] + 600
    data = {"market": mk, "built": time.time(), "next": nxt, "open": bool(st.get("open")), "checked": len(ms), "picks": top,
            "dropped": [p["symbol"] for p in (old or {}).get("picks", []) if p["symbol"] not in {t["symbol"] for t in top}]}
    S["kv_set"]("picks|" + mk, json.dumps(data))
    try:
        _rating_alerts(mk, top, old)
    except Exception:
        pass
    return data


def _picks_load(mk):
    v = S["kv_get"]("picks|" + mk)
    try:
        return json.loads(v) if v else None
    except Exception:
        return None


def picks_get(mk):
    d = _picks_load(mk)
    if not d or time.time() - d["built"] > PICK_EVERY * 3:
        if picks_lock.acquire(blocking=False):
            def go():
                try:
                    build_picks(mk)
                finally:
                    picks_lock.release()
            threading.Thread(target=go, daemon=True).start()
        if not d:
            return {"market": mk, "building": True, "picks": []}
    return d


def _picks_due(mk, d):
    """Straight away when the market opens, hourly while it trades, once after it closes; otherwise the list can't change."""
    if not d:
        return True
    st = S["state"]["markets"].get(mk) or {}
    age = time.time() - d["built"]
    if st.get("open"):
        return not d.get("open") or age >= PICK_EVERY - 120
    return (st.get("last_end") or 0) > d["built"] or age > 12 * 3600


def refresh_picks():
    for mk in PICK_MARKETS:
        d = _picks_load(mk)
        if _picks_due(mk, d):
            with picks_lock:
                S["_safe"](lambda: build_picks(mk))


# ------------------------------------------------------------------ background jobs
def extras_engine():
    t0 = time.time()
    # heavy jobs wait a while after a restart so the site answers quickly while it warms up
    last = {"econ": t0 - 6 * 3600 + 180, "deals": t0 - 3 * 3600 + 240, "pf": t0, "paper": t0 - 30, "picks": t0 - 240, "corp": t0 - 6 * 3600 + 900}
    time.sleep(20)
    while True:
        now = time.time()
        if now - last["picks"] > 300:   # checks every 5 minutes; each market's list is rebuilt hourly while it trades
            last["picks"] = now; threading.Thread(target=lambda: S["_safe"](refresh_picks), daemon=True).start()
        if now - last["econ"] > 6 * 3600:
            last["econ"] = now; S["_safe"](refresh_econ)
        if now - last["deals"] > 3 * 3600:
            last["deals"] = now; S["_safe"](refresh_deals)
        if now - last["paper"] > 60:
            last["paper"] = now; S["_safe"](paper_engine); _paper_engine_tail()
        if now - last.get("corp", 0) > 6 * 3600:
            last["corp"] = now; S["_safe"](paper_corporate_actions)
        if now - last["pf"] > 300:
            last["pf"] = now; S["_safe"](check_portfolios)
        S["_safe"](check_econ_reminders)
        S["_safe"](check_snoozes)
        if now - last.get("sect", 0) > 300:
            last["sect"] = now; S["_safe"](check_sector_alerts)
        S["_safe"](send_weekly)
        S["_safe"](S["flush_digests"])
        time.sleep(30)



# ------------------------------------------------------------------ similar stocks
def similar(sym):
    def make():
        j = S["http_json"](f"https://query2.finance.yahoo.com/v6/finance/recommendationsbysymbol/{urllib.parse.quote(sym)}")
        res = ((j.get("finance") or {}).get("result") or [{}])[0]
        recs = [r["symbol"] for r in res.get("recommendedSymbols") or [] if S["SYMBOL_RE"].match(str(r.get("symbol", "")))][:6]
        qs = live_quotes(recs)
        base = (S["_quiet"](ex_fundamentals, sym) or {}) if not re.search(r"(=[FX]|-USD)$|^\^", sym) else {}
        with ThreadPoolExecutor(max_workers=4) as ex:
            funds = dict(zip(recs, ex.map(lambda s: (S["_quiet"](ex_fundamentals, s) or {}) if base.get("industry") else {}, recs)))
        out = []
        for s in recs:
            qq = qs.get(s)
            if not qq:
                continue
            fd = funds.get(s) or {}
            out.append({"symbol": s, "name": fd.get("name") or qq.get("name") or s, "price": qq["price"], "currency": qq.get("currency"),
                        "change_pct": qq.get("change_pct"), "industry": fd.get("industry"), "pe": fd.get("pe"), "market_cap": fd.get("market_cap"),
                        "same": bool(base.get("industry")) and fd.get("industry") == base.get("industry"),
                        "same_sector": bool(base.get("sector")) and fd.get("sector") == base.get("sector")})
        out.sort(key=lambda r: (not r["same"], not r["same_sector"]))
        return {"symbol": sym, "industry": base.get("industry"), "sector": base.get("sector"), "items": out}
    return cached(("similar", sym), 3 * 3600, make)


# ------------------------------------------------------------------ compare stocks side by side
def compare(syms):
    def one(sym):
        d = S["get_daily"](sym, 1800)
        b = [x_ for x_ in d.get("bars") or [] if x_.get("c")]
        if len(b) < 5:
            return {"symbol": sym, "error": "No price history"}
        c = [x_["c"] for x_ in b]
        md = S["state"]["market_data"].get(sym) or {}
        lq = S["_quiet"](live_quote, sym) or {}
        price = md.get("price") or lq.get("price") or c[-1]
        ret = lambda n: (price / c[-1 - n] - 1) * 100 if len(c) > n else None
        yr = c[-253:]
        rets = [yr[i] / yr[i - 1] - 1 for i in range(1, len(yr))]
        mu = sum(rets) / len(rets)
        vol = (sum((r - mu) ** 2 for r in rets) / max(1, len(rets) - 1)) ** 0.5 * (252 ** 0.5) * 100
        peak, dd = yr[0], 0.0
        for v in yr:
            peak = max(peak, v)
            dd = min(dd, v / peak - 1)
        f = (S["_quiet"](ex_fundamentals, sym) or {}) if not re.search(r"(=[FX]|-USD)$|^\^", sym) else {}
        m = d.get("meta") or {}
        step = max(1, len(yr) // 120)
        return {"symbol": sym, "name": f.get("name") or md.get("name") or lq.get("name") or m.get("shortName") or sym,
                "currency": f.get("currency") or m.get("currency") or lq.get("currency"), "price": price,
                "change_pct": md.get("change_pct") if md.get("change_pct") is not None else lq.get("change_pct"),
                "r1m": ret(21), "r6m": ret(126), "r1y": ret(252), "r2y": (price / c[0] - 1) * 100,
                "vol": vol, "drawdown": dd * 100, "high52": max(yr), "low52": min(yr),
                "pe": f.get("pe"), "fwd_pe": f.get("fwd_pe"), "market_cap": f.get("market_cap"), "div_yield": f.get("div_yield"),
                "revenue_growth": f.get("revenue_growth"), "profit_margin": f.get("profit_margin"), "roe": f.get("roe"),
                "debt_to_equity": f.get("debt_to_equity"), "beta": f.get("beta"), "rating": f.get("rating"), "analysts": f.get("analysts"),
                "target_mean": f.get("target_mean"), "sector": f.get("sector"), "industry": f.get("industry"),
                "series": [round(v / yr[0] * 100, 2) for v in yr[::step]] + [round(price / yr[0] * 100, 2)],
                "dates": [datetime.fromtimestamp(x_["t"], timezone.utc).strftime("%Y-%m-%d") for x_ in b[-len(yr):][::step]]}
    with ThreadPoolExecutor(max_workers=4) as ex:
        return [r or {"symbol": s, "error": "Couldn't load"} for s, r in zip(syms, ex.map(lambda s: S["_quiet"](one, s), syms))]


# ------------------------------------------------------------------ import holdings from a broker file
def _resolve_name(name, mk):
    """Groww and some brokers export the company name, not the ticker: look it up."""
    def make():
        j = S["http_json"]("https://query1.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode({"q": name, "quotesCount": 8, "newsCount": 0}))
        qs_ = [r for r in j.get("quotes", []) if r.get("symbol") and r.get("quoteType") in ("EQUITY", "ETF", "MUTUALFUND")]
        if mk == "IN":
            qs_ = [r for r in qs_ if r["symbol"].endswith((".NS", ".BO"))]
        word = re.sub(r"[^a-z0-9 ]", "", name.lower()).split()[:1]
        nm = lambda r: (r.get("shortname") or "") .lower() + " " + (r.get("longname") or "").lower()
        qs_.sort(key=lambda r: (bool(word) and not nm(r).startswith(word[0]) and word[0] not in nm(r).split(), not r["symbol"].endswith(".NS")))
        return qs_[0]["symbol"] if qs_ else None
    name = re.sub(r"\b(ltd|limited|inc|corp|plc)\.?$", "", name.strip(), flags=re.I).strip() or name
    return cached(("resolve", name.lower(), mk), 86400, make)


def portfolio_import(uid, data):
    rows, mk = data.get("rows"), data.get("market")
    if not isinstance(rows, list) or not rows:
        return {"error": "No holdings found in the file"}, 400
    if len(rows) > 100:
        return {"error": "Up to 100 holdings at a time"}, 400
    clean, skipped = [], []
    for r in rows:
        if not isinstance(r, dict):
            continue
        raw = re.sub(r"\s+", " ", str(r.get("symbol") or "")).strip()[:80]
        try:
            qty, cost = float(r.get("qty")), float(r.get("cost") or 0)
        except (TypeError, ValueError):
            skipped.append({"symbol": raw, "why": "Quantity isn't a number"}); continue
        if not raw or not 0 < qty < 1e9 or not 0 <= cost < 1e9:
            skipped.append({"symbol": raw, "why": "Missing quantity or price"}); continue
        sym = raw.upper().replace(" ", "")
        sym = re.sub(r"-(EQ|BE|BZ|SM|ST)$", "", sym)            # NSE series suffixes in some exports
        if mk == "IN" and S["SYMBOL_RE"].match(sym) and not re.search(r"\.(NS|BO)$", sym):
            sym += ".NS"
        isin = str(r.get("isin") or "").strip().upper()
        clean.append([raw, sym, qty, cost, isin if re.fullmatch(r"[A-Z]{2}[A-Z0-9]{9}[0-9]", isin) else ""])
    syms = list({c[1] for c in clean if S["SYMBOL_RE"].match(c[1])})
    qs = live_quotes(syms)
    for c in clean:   # not a ticker we know: look it up by ISIN, then by company name
        if c[1] not in qs:
            alt = (c[4] and S["_quiet"](_resolve_name, c[4], mk)) or S["_quiet"](_resolve_name, c[0], mk)
            if alt and alt.endswith(".BO"):   # prefer the NSE listing when there is one
                nq = S["_quiet"](live_quote, alt[:-3] + ".NS")
                if nq and nq.get("price"):
                    qs[alt[:-3] + ".NS"] = nq; alt = alt[:-3] + ".NS"
            if alt and S["SYMBOL_RE"].match(alt):
                aq = qs.get(alt) or S["_quiet"](live_quote, alt)
                if aq and aq.get("price"):
                    qs[alt] = aq; c[1] = alt
    added, merged = 0, 0
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        hold = cfg.setdefault("portfolio", [])
        if data.get("replace"):
            hold.clear()
        for raw, sym, qty, cost, _isin in clean:
            qq = qs.get(sym)
            if not qq:
                skipped.append({"symbol": raw, "why": "Couldn't find this stock"}); continue
            cost = cost or qq["price"]
            same = next((h for h in hold if h["symbol"] == sym), None)
            if same:
                tot = same["qty"] + qty
                same["cost"] = round((same["cost"] * same["qty"] + cost * qty) / tot, 6); same["qty"] = round(tot, 6); merged += 1
            elif len(hold) >= 100:
                skipped.append({"symbol": raw, "why": "You can track up to 100 holdings"}); continue
            else:
                hold.append({"id": secrets.token_hex(4), "symbol": sym, "qty": round(qty, 6), "cost": round(cost, 6), "added": time.time(), "note": "Imported"})
                added += 1
        S["set_cfg"](uid, cfg)
    return {**ex_portfolio(uid), "imported": {"added": added, "merged": merged, "skipped": skipped}}, 200


# ------------------------------------------------------------------ friends leagues (practice trading)
LEAGUE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def _league(code):
    v = S["kv_get"]("league|" + code)
    try:
        return json.loads(v) if v else None
    except Exception:
        return None


def league_post(uid, path, data):
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        p = _paper(cfg)
        mine = p.setdefault("leagues", [])
        code = re.sub(r"[^A-Z0-9]", "", str(data.get("code") or "").upper())[:8]
        if path == "/api/paper/league/create":
            name = re.sub(r"\s+", " ", str(data.get("name") or "")).strip()[:40]
            if len(name) < 2:
                return {"error": "Give your league a name"}, 400
            if len(mine) >= 10:
                return {"error": "You can be in up to 10 leagues"}, 400
            for _ in range(20):
                code = "".join(secrets.choice(LEAGUE_CHARS) for _ in range(6))
                if not _league(code):
                    break
            S["kv_set"]("league|" + code, json.dumps({"code": code, "name": name, "owner": uid, "members": [uid], "created": time.time()}))
            mine.append(code)
        elif path == "/api/paper/league/join":
            lg = _league(code)
            if not lg:
                return {"error": "No league has that code. Check it and try again."}, 404
            if uid not in lg["members"]:
                if len(lg["members"]) >= 50:
                    return {"error": "That league is full (50 people)"}, 400
                if len(mine) >= 10:
                    return {"error": "You can be in up to 10 leagues"}, 400
                lg["members"].append(uid)
                S["kv_set"]("league|" + code, json.dumps(lg))
            if code not in mine:
                mine.append(code)
        elif path == "/api/paper/league/leave":
            lg = _league(code)
            if lg and uid in lg["members"]:
                lg["members"].remove(uid)
                S["kv_set"]("league|" + code, json.dumps(lg))
            p["leagues"] = [c for c in mine if c != code]
        else:
            return {"error": "Not found"}, 404
        S["set_cfg"](uid, cfg)
    return {"leagues": leagues_for(uid), "joined": code}, 200


def leagues_for(uid):
    p = _paper(S["get_cfg"](uid))
    out = []
    for code in p.get("leagues") or []:
        lg = _league(code)
        if not lg:
            continue
        board = {cur: [] for cur in PAPER_START}
        for mid in lg["members"][:50]:
            r = (S["q"]("SELECT name, email, config FROM users WHERE id=?", (mid,)) or [None])[0]
            if not r:
                continue
            try:
                mp = json.loads(r["config"]).get("paper") or {}
            except Exception:
                mp = {}
            nm = "Guest" if r["email"].endswith(S["GUEST_DOMAIN"]) else (r["name"] or "?").split(" ")[0][:16]
            for cur in PAPER_START:
                a = mp.get(cur) or {}
                start = a.get("start") or PAPER_START[cur]
                v = a.get("last_value") or (a.get("cash", start) + sum(x_["qty"] * x_["avg"] for x_ in (a.get("pos") or {}).values()))
                wk = a.get("week") or {}
                tr = a.get("trades") or []
                board[cur].append({"name": nm, "me": mid == uid, "owner": mid == lg["owner"], "pl_pct": round((v / start - 1) * 100, 2), "trades": len(tr),
                                   "week_pct": round((v / wk["start"] - 1) * 100, 2) if wk.get("start") and wk.get("id") == _week_id() else 0.0,
                                   "week_trades": sum(1 for t in tr[:300] if _week_id(t["ts"]) == _week_id())})
        for cur in board:
            board[cur].sort(key=lambda b: -b["pl_pct"])
        out.append({"code": code, "name": lg["name"], "mine": lg["owner"] == uid, "members": len(lg["members"]), "board": board})
    return out


# ------------------------------------------------------------------ replay mode: price history from a past date
def replay_history(sym, start):
    def make():
        t0 = datetime.strptime(start, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
        p1, p2 = int(t0 - 200 * 86400), int(min(time.time(), t0 + 3 * 366 * 86400))
        j = S["http_json"](f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?period1={p1}&period2={p2}&interval=1d&includePrePost=false")
        res = ((j.get("chart") or {}).get("result") or [None])[0]
        if not res:
            raise ValueError("No price history for " + sym)
        b = S["bars"](res)
        m = res.get("meta") or {}
        if not b or b[-1]["t"] < t0:
            raise ValueError(f"{sym} has no prices after that date")
        if b[0]["t"] > t0 + 5 * 86400:
            raise ValueError(f"{sym} didn't trade yet on that date. Try a later date.")
        return {"symbol": sym, "name": m.get("shortName") or m.get("longName") or sym, "currency": m.get("currency"),
                "d": [datetime.fromtimestamp(x_["t"] + (m.get("gmtoffset") or 0), timezone.utc).strftime("%Y-%m-%d") for x_ in b],
                "c": [round(x_["c"], 4) for x_ in b]}
    return cached(("replay", sym, start), 6 * 3600, make)



# ------------------------------------------------------------------ owner: change someone's practice money
def admin_paper_money(data):
    email = str(data.get("email") or "").strip().lower()[:200]
    cur, mode = data.get("account"), data.get("mode", "add")
    if cur not in PAPER_START or mode not in ("add", "set", "take"):
        return {"error": "Pick the account and whether to add or set"}, 400
    try:
        amt = float(data.get("amount"))
    except (TypeError, ValueError):
        return {"error": "Enter an amount"}, 400
    if not (0 <= amt <= 1e13) or (mode in ("add", "take") and amt == 0):
        return {"error": "Enter an amount between 0 and 10 trillion"}, 400
    r = (S["q"]("SELECT id, name FROM users WHERE lower(email)=?", (email,)) or [None])[0]
    if not r:
        return {"error": "No account uses that email"}, 404
    with cfg_lock:
        cfg = S["get_cfg"](r["id"])
        a = _paper(cfg)[cur]
        delta = amt if mode == "add" else -amt if mode == "take" else amt - a["cash"]
        if a["cash"] + delta < 0:
            return {"error": f"They only have {S['fmt'](a['cash'], cur)} in cash"}, 400
        a["cash"] += delta
        if data.get("fair", True):   # count it as starting money so their % return and leaderboard place stay honest
            a["start"] = max(1.0, a["start"] + delta)
            if (a.get("week") or {}).get("start"):
                a["week"]["start"] = max(1.0, a["week"]["start"] + delta)
            if a.get("peak"):
                a["peak"] = a["peak"] + delta
            for pt in a.get("equity", []) + a.get("intraday", []):   # shift the history too, so the chart shows trading only
                pt[1] = round(pt[1] + delta, 2)
        if a.get("last_value") is not None:
            a["last_value"] += delta
        S["set_cfg"](r["id"], cfg)
    cache.pop("leader", None)
    S["sec_event"]("admin_paper_money", email)
    return {"ok": True, "name": r["name"], "cash": a["cash"], "start": a["start"], "currency": cur}, 200


def admin_paper_gift(data):
    """A gift from the founder: adds practice money and shows the person a 'the founder gifted you' message with a note.
    to = one | all | top10 sends the same gift (or take) to many people at once."""
    to = data.get("to") or "one"
    if to in ("all", "top10"):
        if data.get("kind") == "reset":
            return {"error": "Reset works on one person at a time"}, 400
        cur = data.get("account")
        if cur not in PAPER_START:
            return {"error": "Pick the account"}, 400
        if to == "all":
            emails = [r["email"] for r in S["q"]("SELECT email FROM users")]
        else:
            ids = [b["uid"] for b in paper_leaderboard().get(cur, [])[:10]]
            emails = [r["email"] for i in ids for r in S["q"]("SELECT email FROM users WHERE id=?", (i,))]
        if not emails:
            return {"error": "Nobody to send to yet" if to == "all" else "Nobody is on the leaderboard yet"}, 400
        ok, fails = 0, []
        for em in emails[:5000]:
            b, c = admin_paper_gift({**data, "to": "one", "email": em, "_bulk": True})
            if c == 200:
                ok += 1
            else:
                fails.append(f"{em}: {b.get('error')}")
        _log_gift({"email": "everyone" if to == "all" else "top 10", "name": f"{'Everyone' if to == 'all' else 'Top 10'} ({ok} people)",
                   "kind": data.get("kind") or "gift", "amount": float(data.get("amount") or 0), "currency": cur,
                   "note": re.sub(r"\s+", " ", str(data.get("note") or "")).strip()[:300], "ts": time.time()})
        return {"ok": True, "name": f"{ok} people", "count": ok, "failed": fails[:10], "cash": 0, "currency": cur}, 200
    note = re.sub(r"\s+", " ", str(data.get("note") or "")).strip()[:300]
    kind = data.get("kind") or "gift"
    if kind not in ("gift", "take", "reset"):
        return {"error": "Pick gift, take or reset"}, 400
    cur = data.get("account")
    if cur not in PAPER_START:
        return {"error": "Pick the account"}, 400
    email = str(data.get("email") or "").strip().lower()[:200]
    if kind == "reset":
        r = (S["q"]("SELECT id, name FROM users WHERE lower(email)=?", (email,)) or [None])[0]
        if not r:
            return {"error": "No account uses that email"}, 404
        amt = PAPER_START[cur]
        with cfg_lock:
            cfg = S["get_cfg"](r["id"])
            _paper(cfg)[cur] = _new_acct(cur)   # back to starting money: holdings, orders, trades and history cleared
            S["set_cfg"](r["id"], cfg)
        cache.pop("leader", None)
        body = {"ok": True, "name": r["name"], "cash": amt, "start": amt, "currency": cur}
    else:
        try:
            amt = float(data.get("amount"))
        except (TypeError, ValueError):
            return {"error": "Enter an amount"}, 400
        if not 0 < amt <= 1e13:
            return {"error": "Enter an amount above zero"}, 400
        body, code = admin_paper_money({"email": email, "account": cur, "mode": "add" if kind == "gift" else "take", "amount": amt, "fair": data.get("fair", True)})
        if code != 200:
            return body, code
    uid = S["q"]("SELECT id FROM users WHERE lower(email)=?", (email,))[0]["id"]
    gid = secrets.token_hex(6)
    with cfg_lock:
        cfg = S["get_cfg"](uid)
        p = _paper(cfg)
        p.setdefault("gifts", []).insert(0, {"id": gid, "kind": kind, "amount": amt, "currency": cur, "note": note, "ts": time.time(), "seen": False})
        del p["gifts"][30:]
        S["set_cfg"](uid, cfg)
    title = {"gift": f"The founder gifted you {S['fmt'](amt, cur)} in practice money",
             "take": f"The founder took {S['fmt'](amt, cur)} of practice money from your account",
             "reset": f"The founder reset your {cur} practice account to {S['fmt'](amt, cur)}"}[kind]
    S["_quiet"](S["fire"], uid, f"paper|gift|{gid}", "PAPER", "paper", title,
                (f'"{note}" ' if note else "") + "Open Practice trading to see it.", "info", True)
    if not data.get("_bulk"):
        _log_gift({"email": email, "name": body.get("name"), "kind": kind, "amount": amt, "currency": cur, "note": note, "ts": time.time()})
    S["sec_event"]("admin_paper_gift", email)
    return {**body, "gift": gid}, 200


def _log_gift(entry):
    try:
        log = json.loads(S["kv_get"]("gifts_log") or "[]")
    except Exception:
        log = []
    log.insert(0, entry)
    S["kv_set"]("gifts_log", json.dumps(log[:50]))


# ------------------------------------------------------------------ quiet hours, snooze, announcements, word of the day
def in_quiet_hours(s):
    try:
        a, b = int(s.get("quiet_from", -1)), int(s.get("quiet_to", 7))
    except (TypeError, ValueError):
        return False
    if a < 0 or a == b:
        return False
    h = datetime.fromtimestamp(time.time() - int(s.get("tz_min") or 0) * 60, timezone.utc).hour
    return (a <= h < b) if a < b else (h >= a or h < b)


snooze_lock = threading.Lock()


def snooze_alert(uid, data):
    try:
        mins = max(5, min(int(data.get("minutes") or 60), 7 * 1440))
    except (TypeError, ValueError):
        return {"error": "Pick a time"}, 400
    r = S["q"]("SELECT id, symbol, kind, title, body FROM alerts WHERE user_id=? AND id=?", (uid, str(data.get("id") or "")))
    if not r:
        return {"error": "That alert is gone"}, 404
    a = r[0]
    with snooze_lock:
        try:
            lst = json.loads(S["kv_get"]("snoozes") or "[]")
        except Exception:
            lst = []
        lst = [z for z in lst if not (z["uid"] == uid and z["aid"] == a["id"])]
        lst.append({"uid": uid, "aid": a["id"], "due": time.time() + mins * 60, "symbol": a["symbol"], "title": a["title"], "body": a["body"]})
        S["kv_set"]("snoozes", json.dumps(lst[-5000:]))
    S["x"]("UPDATE alerts SET read=1 WHERE user_id=? AND id=?", (uid, a["id"]))
    S["send_to_user"](uid, "state", S["public_state"](uid))
    return {"ok": True, "due": time.time() + mins * 60}, 200


def check_snoozes():
    now = time.time()
    with snooze_lock:
        try:
            lst = json.loads(S["kv_get"]("snoozes") or "[]")
        except Exception:
            return
        due = [z for z in lst if z["due"] <= now]
        if not due:
            return
        S["kv_set"]("snoozes", json.dumps([z for z in lst if z["due"] > now]))
    for z in due:
        S["_quiet"](S["fire"], z["uid"], f"snooze|{z['aid']}|{int(z['due'])}", z["symbol"], "reminder",
                    "Reminder: " + z["title"], z["body"], "info")


ANN = {"v": None, "t": 0}


def get_announce():
    if time.time() - ANN["t"] > 30:
        try:
            ANN["v"] = json.loads(S["kv_get"]("announce") or "null")
        except Exception:
            ANN["v"] = None
        ANN["t"] = time.time()
    v = ANN["v"]
    return None if not v or (v.get("until") and v["until"] < time.time()) else v


def set_announce(data):
    text = re.sub(r"\s+", " ", str(data.get("text") or "")).strip()[:280]
    level = data.get("level") if data.get("level") in ("info", "warn", "good") else "info"
    where = data.get("where") if data.get("where") in ("all", "app", "paper") else "all"
    link = str(data.get("link") or "").strip()[:300]
    if link and not (re.match(r"https://[^\s<>\"']+$", link) or re.match(r"/(?!/)[^\s<>\"']*$", link)):
        return {"error": "The link must start with https:// or with / for a StockPulse page", "field": "link"}, 400
    link_text = re.sub(r"\s+", " ", str(data.get("link_text") or "")).strip()[:30] or ("Learn more" if link else "")
    try:
        days = min(max(float(data.get("days") or 0), 0), 90)
    except (TypeError, ValueError):
        days = 0
    now = time.time()
    v = {"id": secrets.token_hex(4), "text": text, "level": level, "ts": now, "where": where,
         **({"link": link, "link_text": link_text} if link else {}), **({"until": now + days * 86400} if days else {})} if text else None
    S["kv_set"]("announce", json.dumps(v))
    ANN["v"], ANN["t"] = v, time.time()
    for r in S["q"]("SELECT id FROM users"):
        S["_quiet"](S["send_to_user"], r["id"], "announce", v or {})
    return {"ok": True, "announce": v}, 200


def word_of_day(lang="en"):
    import assistant
    g = assistant.GLOSSARY
    day = int(time.time() // 86400)
    i = (day * 7) % len(g)
    keys, text = g[i]
    if lang == "hi":
        import glossary_hi
        if len(glossary_hi.WORDS) == len(g):
            word, text = glossary_hi.WORDS[i]
            return {"word": word, "text": text, "day": day}
    m = re.search(r"\*\*(.+?)\*\*", text)
    word = m.group(1) if m else (keys[0].upper() if len(keys[0]) <= 4 else keys[0].title())
    return {"word": word[:1].upper() + word[1:], "text": re.sub(r"\s*Ask me [^.]*\.?\s*$", "", text), "day": day}


# ------------------------------------------------------------------ batch 3: earnings list, sector members, sector alerts
def earnings_list(uid, mk):
    wl = {w["symbol"] for w in S["get_cfg"](uid)["watchlist"]}
    with S["lock"]:
        ev = dict(S["state"]["earnings"])
    uni = set(S["MARKETS"].get(mk, {}).get("universe", []))
    out = []
    for t, e in ev.items():
        if S["market_of"](t) != mk:
            continue
        if t not in wl and t not in uni:
            continue
        out.append({"symbol": t, "date": e.get("date"), "ts": e.get("ts"), "estimate": e.get("estimate"), "eps_est": e.get("eps_est"), "watching": t in wl})
    out.sort(key=lambda x: (x["ts"] or 0, not x["watching"], x["symbol"]))
    return {"market": mk, "items": out[:300]}


SECTOR_MEMBERS = {
    "XLK": "AAPL MSFT NVDA AVGO ORCL CRM ADBE AMD CSCO ACN", "XLF": "JPM V MA BAC WFC GS MS AXP BLK C",
    "XLV": "LLY UNH JNJ ABBV MRK TMO ABT AMGN PFE ISRG", "XLE": "XOM CVX COP EOG SLB MPC PSX OXY WMB KMI",
    "XLY": "AMZN TSLA HD MCD LOW BKNG TJX SBUX NKE CMG", "XLP": "WMT PG COST KO PEP PM MDLZ CL MO TGT",
    "XLI": "GE CAT RTX UNP HON BA DE LMT UPS ETN", "XLB": "LIN SHW APD ECL FCX NEM DD NUE DOW PPG",
    "XLU": "NEE SO DUK CEG AEP SRE D EXC XEL PCG", "XLRE": "PLD AMT EQIX WELL SPG O PSA CCI DLR VICI",
    "XLC": "META GOOGL NFLX TMUS DIS CMCSA VZ T EA CHTR", "SMH": "NVDA TSM AVGO AMD QCOM TXN INTC MU AMAT LRCX",
    "^CNXIT": "TCS.NS INFY.NS HCLTECH.NS WIPRO.NS TECHM.NS LTIM.NS PERSISTENT.NS COFORGE.NS MPHASIS.NS",
    "^NSEBANK": "HDFCBANK.NS ICICIBANK.NS SBIN.NS KOTAKBANK.NS AXISBANK.NS INDUSINDBK.NS BANKBARODA.NS PNB.NS FEDERALBNK.NS",
    "NIFTY_FIN_SERVICE.NS": "HDFCBANK.NS ICICIBANK.NS BAJFINANCE.NS SBIN.NS KOTAKBANK.NS BAJAJFINSV.NS SBILIFE.NS HDFCLIFE.NS",
    "^CNXPHARMA": "SUNPHARMA.NS CIPLA.NS DRREDDY.NS DIVISLAB.NS LUPIN.NS AUROPHARMA.NS TORNTPHARM.NS ZYDUSLIFE.NS",
    "^CNXAUTO": "M&M.NS MARUTI.NS TATAMOTORS.NS BAJAJ-AUTO.NS EICHERMOT.NS HEROMOTOCO.NS TVSMOTOR.NS ASHOKLEY.NS",
    "^CNXFMCG": "HINDUNILVR.NS ITC.NS NESTLEIND.NS BRITANNIA.NS TATACONSUM.NS DABUR.NS GODREJCP.NS MARICO.NS",
    "^CNXMETAL": "TATASTEEL.NS JSWSTEEL.NS HINDALCO.NS VEDL.NS COALINDIA.NS SAIL.NS NMDC.NS JINDALSTEL.NS",
    "^CNXENERGY": "RELIANCE.NS NTPC.NS POWERGRID.NS ONGC.NS COALINDIA.NS BPCL.NS IOC.NS TATAPOWER.NS",
    "^CNXREALTY": "DLF.NS GODREJPROP.NS OBEROIRLTY.NS PRESTIGE.NS PHOENIXLTD.NS LODHA.NS BRIGADE.NS",
    "^CNXMEDIA": "ZEEL.NS SUNTV.NS PVRINOX.NS NETWORK18.NS NAZARA.NS SAREGAMA.NS",
    "^CNXINFRA": "RELIANCE.NS LT.NS BHARTIARTL.NS NTPC.NS POWERGRID.NS ULTRACEMCO.NS ADANIPORTS.NS GRASIM.NS",
    "^CNXPSUBANK": "SBIN.NS BANKBARODA.NS PNB.NS CANBK.NS UNIONBANK.NS INDIANB.NS BANKINDIA.NS",
}


def sector_members(sym):
    names = SECTOR_MEMBERS.get(sym)
    if not names:
        return {"symbol": sym, "members": []}
    syms = names.split()
    qs = live_quotes(syms)
    rows = [{"symbol": s, "name": qs[s].get("name") or s, "price": qs[s]["price"], "change_pct": qs[s].get("change_pct"), "currency": qs[s].get("currency")}
            for s in syms if s in qs]
    return {"symbol": sym, "members": rows}


def check_sector_alerts():
    with S["lock"]:
        sect = dict(S["state"]["sectors"])
        mk_open = {k: bool((v or {}).get("open")) for k, v in S["state"]["markets"].items()}
    if not sect:
        return
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for uid in S["all_users"]():
        s = S["get_cfg"](uid)["settings"]
        try:
            th = float(s.get("sector_alert_pct") or 0)
        except (TypeError, ValueError):
            continue
        mk = s.get("market", "US")
        if th <= 0 or mk not in S["SECTORS"] or not mk_open.get(mk):
            continue
        for sy, nm in S["SECTORS"][mk]:
            ch = (sect.get(sy) or {}).get("change_pct")
            if ch is None or abs(ch) < th:
                continue
            up = ch > 0
            S["_quiet"](S["fire"], uid, f"sector|{sy}|{day}|{'up' if up else 'down'}", sy, "sector",
                        f"{nm} stocks are {'up' if up else 'down'} {abs(ch):.1f}% today",
                        f"The whole {nm.lower()} sector moved together, which usually means news that affects all of them. Tap to see its biggest companies.",
                        "info" if up else "high", False, s)


def admin_gifts_log():
    try:
        return json.loads(S["kv_get"]("gifts_log") or "[]")
    except Exception:
        return []
