"""Money tools on the Portfolio page: a tax report under Indian rules, a dividend calendar and savings goals.

Everything here is an estimate built from prices StockPulse already has. Nothing connects to a broker."""
import csv
import io
import re
import secrets
import threading
import time
import traceback
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta

S = {}
IST = timezone(timedelta(hours=5, minutes=30))
DAY = 86400
LTCG_FREE = 125000.0     # long-term gains on Indian listed shares that are tax-free each financial year
CESS = 0.04              # health and education cess on top of the tax
SLABS = (0, 5, 10, 15, 20, 25, 30)
MAX_GOALS = 10
MAX_SALES = 500
CAT = {"IN": "eq", "US": "fo", "CRYPTO": "crypto"}
CAT_LABEL = {"eq": "Indian shares", "fo": "Foreign shares", "crypto": "Crypto"}
TERM_LABEL = {"short": "Short-term", "long": "Long-term", "crypto": "Crypto (flat rate)"}


def setup(g):
    S.update(g)
    threading.Thread(target=_loop, daemon=True, name="money").start()


# ------------------------------------------------------------------ small helpers
def day_ts(s):
    """'2025-03-14' -> noon that day in India, as a timestamp. None if it isn't a date."""
    try:
        d = datetime.strptime(str(s or "")[:10], "%Y-%m-%d")
    except ValueError:
        return None
    return d.replace(hour=12, tzinfo=IST).timestamp()


def day_txt(ts):
    return datetime.fromtimestamp(ts, IST).strftime("%Y-%m-%d") if ts else ""


def nice_day(ts):
    d = datetime.fromtimestamp(ts, IST)
    return f"{d.day} {d.strftime('%b %Y')}"


def inr(v, d=0):
    """Indian digit grouping: 1234567 -> ₹12,34,567."""
    neg, v = v < 0, abs(v or 0)
    whole, _, frac = f"{v:.{d}f}".partition(".")
    if len(whole) > 3:
        head, parts = whole[:-3], []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        whole = ",".join(([head] if head else []) + parts + [whole[-3:]])
    return ("−" if neg else "") + "₹" + whole + ("." + frac if frac else "")


def cash(v, cur):
    return inr(v) if cur == "INR" else ("−" if v < 0 else "") + f"${abs(v):,.2f}"


def cur_of(sym):
    s = sym.upper()
    return "INR" if S["market_of"](s) == "IN" or s.endswith("-INR") else "USD"


def fy_of(ts=None):
    """India's financial year runs 1 April to 31 March."""
    d = datetime.fromtimestamp(ts or time.time(), IST)
    y = d.year if d.month >= 4 else d.year - 1
    start = datetime(y, 4, 1, tzinfo=IST).timestamp()
    end = datetime(y + 1, 4, 1, tzinfo=IST).timestamp() - 1
    return start, end, f"{y}-{str(y + 1)[2:]}"


# ------------------------------------------------------------------ dollar to rupee, the way the tax rules do it
def _usd_inr_hist():
    def make():
        res = S["yf_chart"]("INR=X", "10y", "1mo")
        return [(b["t"], b["c"]) for b in S["bars"](res) if b.get("c")]
    try:
        return S["extras"].cached(("money", "usdinr"), 12 * 3600, make) or []
    except Exception:
        return []


def usd_inr(ts):
    """Rupees per dollar at the end of the month before `ts` (foreign shares are converted at that month-end rate)."""
    d = datetime.fromtimestamp(ts, IST)
    month_start = datetime(d.year, d.month, 1, tzinfo=IST).timestamp()
    hist = _usd_inr_hist()
    before = [c for t, c in hist if t < month_start]
    if before:
        return before[-1]
    if hist:
        return hist[0][1]
    q = S["_quiet"](S["extras"].live_quote, "INR=X")
    return (q or {}).get("price")


# ------------------------------------------------------------------ tax report
def _lot(sym, name, qty, buy_px, bought, sell_px, sold, cur, slab):
    """One purchase, sold (or valued) on `sold`: the gain in rupees and how Indian tax treats it."""
    cat = CAT.get(S["market_of"](sym))
    if not cat or not qty or not buy_px or sell_px is None or cur not in ("INR", "USD"):
        return None
    days = max(0, int((sold - bought) // DAY))
    if cat == "crypto":
        term, rate, long_on = "crypto", 30.0, None
    else:
        need = 365 if cat == "eq" else 730       # Indian listed shares: over 12 months; foreign shares: over 24 months
        long = days > need
        term = "long" if long else "short"
        rate = 12.5 if long else (20.0 if cat == "eq" else float(slab))
        long_on = None if long else bought + (need + 1) * DAY
    fb = fs = 1.0
    if cur == "USD":
        fb, fs = usd_inr(bought), usd_inr(sold)
        if not fb or not fs:
            return None
    cost, value = qty * buy_px * fb, qty * sell_px * fs
    return {"symbol": sym, "name": name or sym, "qty": qty, "buy_price": buy_px, "bought": bought, "sell_price": sell_px,
            "sold": sold, "currency": cur, "fx_buy": None if cur == "INR" else round(fb, 4),
            "fx_sell": None if cur == "INR" else round(fs, 4), "days": days, "cat": cat, "cat_label": CAT_LABEL[cat],
            "term": term, "term_label": TERM_LABEL[term], "rate": rate, "cost_inr": round(cost, 2),
            "value_inr": round(value, 2), "gain_inr": round(value - cost, 2), "long_on": long_on}


def _tax(lots, slab):
    """Net the gains and losses the way Indian rules allow, then apply the rates, the ₹1.25 lakh allowance and the 4% cess."""
    b = {"eq_st": 0.0, "eq_lt": 0.0, "fo_st": 0.0, "fo_lt": 0.0}
    crypto_gain = crypto_loss = 0.0
    for l in lots:
        if l["cat"] == "crypto":     # crypto losses can't be set off against anything
            if l["gain_inr"] > 0:
                crypto_gain += l["gain_inr"]
            else:
                crypto_loss -= l["gain_inr"]
            continue
        b[f"{l['cat']}_{'lt' if l['term'] == 'long' else 'st'}"] += l["gain_inr"]
    st_loss = -sum(v for k, v in b.items() if k.endswith("_st") and v < 0)
    lt_loss = -sum(v for k, v in b.items() if k.endswith("_lt") and v < 0)
    g = {k: max(0.0, v) for k, v in b.items()}
    # short-term losses can reduce any gain (used on the most heavily taxed first); long-term losses only long-term gains
    st_rate = {"eq_st": 20.0, "fo_st": float(slab)}
    for k in sorted(("eq_st", "fo_st"), key=lambda k: -st_rate[k]) + ["fo_lt", "eq_lt"]:
        use = min(st_loss, g[k])
        g[k] -= use
        st_loss -= use
    for k in ("fo_lt", "eq_lt"):
        use = min(lt_loss, g[k])
        g[k] -= use
        lt_loss -= use
    free = min(g["eq_lt"], LTCG_FREE)
    tax = g["eq_st"] * 0.20 + (g["eq_lt"] - free) * 0.125 + g["fo_st"] * slab / 100 + g["fo_lt"] * 0.125 + crypto_gain * 0.30
    r2 = lambda v: round(v, 2)
    return {"net": {**{k: r2(v) for k, v in b.items()}, "crypto": r2(crypto_gain - crypto_loss)},
            "taxable": {**{k: r2(v) for k, v in g.items()}, "crypto": r2(crypto_gain)},
            "free_used": r2(free), "free_left": r2(LTCG_FREE - free),
            "tax": r2(tax), "cess": r2(tax * CESS), "total": r2(tax * (1 + CESS)),
            "carry_st_loss": r2(st_loss), "carry_lt_loss": r2(lt_loss), "crypto_loss_unused": r2(crypto_loss)}


def tax_report(uid, slab=30):
    slab = slab if slab in SLABS else 30
    cfg = S["get_cfg"](uid)
    now = time.time()
    f0, f1, fy = fy_of(now)
    sold, held, skipped = [], [], set()
    for s in cfg.get("sales") or []:
        if not f0 <= s["sold"] <= f1:
            continue
        lot = _lot(s["symbol"], s.get("name"), s["qty"], s["cost"], s["bought"], s["price"], s["sold"], s.get("currency") or cur_of(s["symbol"]), slab)
        if lot:
            sold.append({**lot, "id": s["id"]})
        else:
            skipped.add(s["symbol"])
    for h in S["extras"].ex_portfolio(uid)["holdings"]:
        lot = _lot(h["symbol"], h.get("name"), h["qty"], h["cost"], h.get("bought") or h.get("added") or now,
                   h.get("price"), now, h.get("currency"), slab)
        if lot:
            held.append({**lot, "id": h["id"]})
        else:
            skipped.add(h["symbol"])
    real, both = _tax(sold, slab), _tax(sold + held, slab)
    older = sum(1 for s in cfg.get("sales") or [] if not f0 <= s["sold"] <= f1)
    return {"fy": fy, "fy_start": f0, "fy_end": f1, "slab": slab, "now": now, "sold": sold, "held": held,
            "skipped": sorted(skipped), "realized": real, "if_sold": both,
            "extra_if_sold": round(both["total"] - real["total"], 2), "older_sales": older,
            "usd_inr": usd_inr(now) if any(l["currency"] == "USD" for l in sold + held) else None}


def tax_csv(uid, slab=30):
    r = tax_report(uid, slab)
    rows = [[f"StockPulse tax estimate for India, financial year {r['fy']} (1 April to 31 March)"],
            [f"Made on {datetime.now(IST).strftime('%d %b %Y at %H:%M IST')}. An estimate to help you plan, not tax advice. "
             "Check with a chartered accountant before you file."], [],
            ["Status", "Symbol", "Name", "Type", "Short or long term", "Quantity", "Bought on", "Buy price", "Sold on",
             "Sell price", "Currency", "USD/INR at buy", "USD/INR at sale", "Days held", "Cost (INR)", "Sale value (INR)",
             "Gain or loss (INR)", "Tax rate", "Becomes long-term on"]]
    for status, lots in (("Sold this year", r["sold"]), ("Still held (as if sold today)", r["held"])):
        for l in lots:
            rows.append([status, l["symbol"], l["name"], l["cat_label"], l["term_label"], l["qty"], day_txt(l["bought"]),
                         l["buy_price"], day_txt(l["sold"]), l["sell_price"], l["currency"], l["fx_buy"] or "", l["fx_sell"] or "",
                         l["days"], l["cost_inr"], l["value_inr"], l["gain_inr"],
                         f"{l['rate']:g}%" + (" + cess" if l["rate"] else ""), day_txt(l["long_on"]) if l["long_on"] else ""])
    a, b = r["realized"], r["if_sold"]
    rows += [[], ["Summary (INR)", "Sold this year", "If you also sold everything today"],
             ["Indian shares, short-term gain or loss (taxed at 20%)", a["net"]["eq_st"], b["net"]["eq_st"]],
             ["Indian shares, long-term gain or loss (12.5% above ₹1,25,000 a year)", a["net"]["eq_lt"], b["net"]["eq_lt"]],
             [f"Foreign shares, short-term gain or loss (your slab rate, {r['slab']}%)", a["net"]["fo_st"], b["net"]["fo_st"]],
             ["Foreign shares, long-term gain or loss (12.5%)", a["net"]["fo_lt"], b["net"]["fo_lt"]],
             ["Crypto gain or loss (30%, losses can't be used)", a["net"]["crypto"], b["net"]["crypto"]],
             ["Tax-free long-term allowance used", a["free_used"], b["free_used"]],
             ["Tax", a["tax"], b["tax"]], ["4% health and education cess", a["cess"], b["cess"]],
             ["Total tax", a["total"], b["total"]],
             ["Short-term losses left to carry forward", a["carry_st_loss"], b["carry_st_loss"]],
             ["Long-term losses left to carry forward", a["carry_lt_loss"], b["carry_lt_loss"]], [],
             ["How this is worked out"],
             ["Indian listed shares: held over 12 months is long-term, taxed at 12.5% on gains above ₹1,25,000 a year; otherwise short-term at 20%."],
             ["Foreign shares (like US stocks): held over 24 months is long-term at 12.5%; otherwise added to your income at your slab rate."],
             ["Foreign shares are converted to rupees at the USD/INR rate at the end of the month before each date. Your return uses SBI's TT buying rate, which is close but not identical."],
             ["Crypto: 30% on gains; losses can't reduce other gains. Short-term losses reduce any gain; long-term losses only long-term gains."],
             ["Not included: surcharge on very high incomes, brokerage and other costs, losses carried from earlier years, "
              "and the special cost rule for shares bought before 1 February 2018."]]
    if r["skipped"]:
        rows.append([f"Left out (no price, or not shares or crypto): {', '.join(r['skipped'])}"])
    buf = io.StringIO()
    w = csv.writer(buf)
    for row in rows:
        w.writerow([S["extras"]._cell(c) for c in row])
    return "﻿" + buf.getvalue()


# ------------------------------------------------------------------ recording a sale
def _parse_sale(data):
    try:
        qty, price = float(data.get("qty")), float(data.get("price"))
    except (TypeError, ValueError):
        return None, "Enter how many you sold and the price you got"
    if not (0 < qty < 1e9 and 0 < price < 1e9):
        return None, "The quantity and price must be more than zero"
    when = day_ts(data.get("date")) if data.get("date") else time.time()
    if not when:
        return None, "Enter the date you sold"
    if when > time.time() + DAY:
        return None, "The sale date can't be in the future"
    return (qty, price, when), None


def sell(uid, data):
    parsed, err = _parse_sale(data)
    if err:
        return {"error": err}, 400
    qty, price, when = parsed
    cfg = S["get_cfg"](uid)
    h0 = next((x for x in cfg.get("portfolio") or [] if x["id"] == data.get("id")), None)
    if not h0:
        return {"error": "Holding not found"}, 404
    name = (S["_quiet"](S["extras"].live_quote, h0["symbol"]) or {}).get("name") or h0["symbol"]
    with S["extras"].cfg_lock:
        cfg = S["get_cfg"](uid)
        hold = cfg.setdefault("portfolio", [])
        h = next((x for x in hold if x["id"] == data.get("id")), None)
        if not h:
            return {"error": "Holding not found"}, 404
        if qty > h["qty"] + 1e-9:
            return {"error": f"You only have {h['qty']:g} of {h['symbol']}"}, 400
        bought = h.get("bought") or h.get("added") or time.time()
        if when < bought - DAY:
            return {"error": "That date is before the date you bought it. Fix the date bought first (Edit)."}, 400
        sales = cfg.setdefault("sales", [])
        sales.insert(0, {"id": secrets.token_hex(4), "hid": h["id"], "symbol": h["symbol"], "name": name[:80],
                         "qty": round(qty, 6), "cost": h["cost"], "bought": bought, "price": round(price, 6), "sold": when,
                         "currency": cur_of(h["symbol"]), "ts": time.time()})
        del sales[MAX_SALES:]
        h["qty"] = round(h["qty"] - qty, 6)
        if h["qty"] <= 1e-9:
            cfg["portfolio"] = [x for x in hold if x is not h]
        S["set_cfg"](uid, cfg)
    return S["extras"].ex_portfolio(uid), 200


def unsell(uid, data):
    """Undo a recorded sale: the shares go back into the portfolio."""
    with S["extras"].cfg_lock:
        cfg = S["get_cfg"](uid)
        sales = cfg.get("sales") or []
        s = next((x for x in sales if x["id"] == data.get("id")), None)
        if not s:
            return {"error": "Sale not found"}, 404
        cfg["sales"] = [x for x in sales if x is not s]
        hold = cfg.setdefault("portfolio", [])
        h = next((x for x in hold if x["id"] == s.get("hid")), None)
        if h:
            h["qty"] = round(h["qty"] + s["qty"], 6)
        elif len(hold) < 100:
            hold.append({"id": s.get("hid") or secrets.token_hex(4), "symbol": s["symbol"], "qty": s["qty"], "cost": s["cost"],
                         "added": time.time(), "bought": s["bought"], "note": ""})
        S["set_cfg"](uid, cfg)
    return {"ok": True}, 200


# ------------------------------------------------------------------ dividend calendar
def _div_info(sym):
    d = S["get_daily"](sym)
    divs = [x for x in (d.get("dividends") or []) if x.get("date") and x.get("amount")]
    f = S["_quiet"](S["extras"].ex_fundamentals, sym) or {}
    return divs, {"ex": f.get("ex_div"), "pay": f.get("pay_div")}


def _weekday(ts, mk):
    """Expected dates repeat last year's, which can land on a weekend: move them to the nearest weekday."""
    wd = datetime.fromtimestamp(ts, IST if mk == "IN" else timezone(timedelta(hours=-5))).weekday()
    return ts - DAY if wd == 5 else ts + DAY if wd == 6 else ts


def dividends(uid):
    """Expected payouts for the next 12 months: last year's dividends rolled forward, plus any date the company has announced."""
    now = time.time()
    hold = {}
    for h in S["extras"].ex_portfolio(uid)["holdings"]:
        if S["market_of"](h["symbol"]) not in ("US", "IN"):
            continue
        x = hold.setdefault(h["symbol"], {"qty": 0.0, "name": h.get("name") or h["symbol"], "currency": h.get("currency") or cur_of(h["symbol"]),
                                          "since": now, "value": 0.0})
        x["qty"] += h["qty"]
        x["since"] = min(x["since"], h.get("bought") or h.get("added") or now)
        x["value"] += h.get("value") or 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        info = dict(zip(hold, ex.map(lambda s: S["_quiet"](_div_info, s), list(hold))))
    events, year, got, payers, none, unknown = [], {}, {}, [], [], []
    for sym, h in hold.items():
        r = info.get(sym)
        if not r:
            unknown.append(sym)
            continue
        divs, conf = r
        recent = [x for x in divs if now - 365 * DAY < x["date"] <= now]
        ex_c = conf.get("ex")
        announced = bool(ex_c and ex_c > now - DAY and not any(abs(x["date"] - ex_c) < 4 * DAY for x in divs))
        if not recent and not announced:
            none.append(sym)
            continue
        payers.append(sym)
        cur = h["currency"]
        for x in recent:
            if x["date"] >= h["since"] - DAY:
                got[cur] = got.get(cur, 0) + x["amount"] * h["qty"]
        latest = recent[-1]["amount"] if recent else (divs[-1]["amount"] if divs else None)
        steady = len(recent) >= 3        # quarterly or monthly payers: use the latest amount for every payout
        mk = S["market_of"](sym)
        evs = [{"date": _weekday(x["date"] + 364 * DAY, mk), "per_share": latest if steady else x["amount"], "confirmed": False} for x in recent]
        pay, exd = conf.get("pay"), conf.get("ex")
        if pay and exd and exd <= now < pay + DAY and h["since"] < exd:   # cut-off passed, money not paid out yet
            amt0 = next((x["amount"] for x in divs if abs(x["date"] - exd) < 4 * DAY), latest)
            if amt0:
                evs.append({"date": pay, "per_share": amt0, "confirmed": True, "paying": True})
        if announced:
            near = min(evs, key=lambda e: abs(e["date"] - ex_c), default=None)
            if near and abs(near["date"] - ex_c) < 75 * DAY:
                near.update(date=ex_c, confirmed=True)
            else:
                near = {"date": ex_c, "per_share": latest, "confirmed": True}
                evs.append(near)
            if conf.get("pay") and conf["pay"] >= ex_c - DAY:
                near["pay"] = conf["pay"]
        yld = None
        for e in evs:
            if not e["per_share"] or e["date"] > now + 366 * DAY or e["date"] < now - DAY:
                continue
            amt = e["per_share"] * h["qty"]
            events.append({"symbol": sym, "name": h["name"], "currency": cur, "qty": round(h["qty"], 6), **e,
                           "per_share": round(e["per_share"], 4), "amount": round(amt, 2)})
            year[cur] = year.get(cur, 0) + amt
            yld = (yld or 0) + amt
        if yld and h["value"]:
            events_for = [e for e in events if e["symbol"] == sym]
            for e in events_for:
                e["yield_pct"] = round(yld / h["value"] * 100, 2)
    events.sort(key=lambda e: (e["date"], e["symbol"]))
    return {"events": events, "year": {k: round(v, 2) for k, v in year.items()}, "received": {k: round(v, 2) for k, v in got.items()},
            "payers": sorted(payers), "none": sorted(none), "unknown": sorted(unknown), "holdings": len(hold), "now": now}


# ------------------------------------------------------------------ goals
def _months(a, b):
    return max(0.0, (b - a) / (365.25 / 12 * DAY))


def _monthly_needed(target, have, months, rate):
    r = rate / 1200
    grow = (1 + r) ** months
    need = max(0.0, target - have * grow)
    if months < 1:
        return need
    return need * r / ((grow - 1) * (1 + r)) if r else need / months


def _pf_totals(uid):
    try:
        return {t["currency"]: t["value"] for t in S["extras"].ex_portfolio(uid)["totals"]}
    except Exception:
        return {}


def _goal_view(g, pf, now):
    have = (pf.get(g["cur"], 0.0) if g.get("link") else 0.0) + (g.get("saved") or 0.0)
    months = _months(now, g["by"])
    monthly = _monthly_needed(g["target"], have, months, g["rate"])
    r = g["rate"] / 1200
    m0 = _months(g.get("plan_start") or g["created"], now)
    plan_m = g.get("plan_monthly") or 0
    expected = g.get("start_have", 0) * (1 + r) ** m0 + plan_m * ((((1 + r) ** m0 - 1) / r * (1 + r)) if r else m0)
    if have >= g["target"]:
        status = "reached"
    elif now > g["by"]:
        status = "missed"
    elif m0 < 1:
        status = "new"
    elif have >= expected * 1.05:
        status = "ahead"
    elif have >= expected * 0.95:
        status = "on_track"
    else:
        status = "behind"
    return {**{k: g.get(k) for k in ("id", "name", "target", "cur", "by", "rate", "saved", "link", "created")},
            "have": round(have, 2), "pct": round(min(100.0, have / g["target"] * 100), 1) if g["target"] else 0,
            "months_left": round(months, 1), "monthly": round(monthly, 2), "expected_now": round(expected, 2),
            "plan_monthly": round(plan_m, 2), "status": status}


def goals_view(uid):
    goals = S["get_cfg"](uid).get("goals") or []
    pf = _pf_totals(uid) if any(g.get("link") for g in goals) else {}
    now = time.time()
    linked = {}
    for g in goals:
        if g.get("link"):
            linked[g["cur"]] = linked.get(g["cur"], 0) + 1
    return {"goals": [_goal_view(g, pf, now) for g in goals], "portfolio": {k: round(v, 2) for k, v in pf.items()},
            "shared": [c for c, n in linked.items() if n > 1], "max": MAX_GOALS}


def goals_post(uid, path, data):
    if path == "/api/goals/delete":
        with S["extras"].cfg_lock:
            cfg = S["get_cfg"](uid)
            cfg["goals"] = [g for g in cfg.get("goals") or [] if g["id"] != data.get("id")]
            S["set_cfg"](uid, cfg)
        return goals_view(uid), 200
    name = re.sub(r"\s+", " ", str(data.get("name") or "")).strip()[:40] or "My goal"
    try:
        target, rate, saved = float(data.get("target")), float(data.get("rate", 12)), float(data.get("saved") or 0)
    except (TypeError, ValueError):
        return {"error": "Enter numbers for the amounts"}, 400
    now = time.time()
    by = day_ts(data.get("by"))
    cur = data.get("cur") if data.get("cur") in ("INR", "USD") else "INR"
    if not 0 < target < 1e12:
        return {"error": "Enter the amount you want to reach"}, 400
    if not 0 <= saved < 1e12:
        return {"error": "Enter how much you've saved so far (0 is fine)"}, 400
    if not 0 <= rate <= 30:
        return {"error": "Expected yearly return must be between 0% and 30%"}, 400
    if not by or by < now + 20 * DAY:
        return {"error": "Pick a date at least a month from now"}, 400
    if by > now + 50 * 365.25 * DAY:
        return {"error": "Pick a date within 50 years"}, 400
    link = bool(data.get("link"))
    pf = _pf_totals(uid) if link else {}
    with S["extras"].cfg_lock:
        cfg = S["get_cfg"](uid)
        goals = cfg.setdefault("goals", [])
        g = next((x for x in goals if x["id"] == data.get("id")), None) if data.get("id") else None
        if g is None:
            if len(goals) >= MAX_GOALS:
                return {"error": f"You can have up to {MAX_GOALS} goals"}, 400
            g = {"id": secrets.token_hex(4), "created": now}
            goals.append(g)
        replan = any(g.get(k) != v for k, v in (("target", target), ("by", by), ("rate", rate), ("link", link), ("cur", cur)))
        g.update(name=name, target=round(target, 2), cur=cur, by=by, rate=rate, saved=round(saved, 2), link=link)
        if replan:   # the plan we measure progress against starts again from today
            have = (pf.get(cur, 0.0) if link else 0.0) + saved
            g.update(plan_start=now, start_have=round(have, 2),
                     plan_monthly=round(_monthly_needed(target, have, _months(now, by), rate), 2),
                     hit50=have >= target * 0.5, hit100=have >= target)
        S["set_cfg"](uid, cfg)
    return goals_view(uid), 200


def check_goals():
    """Tell people when a goal passes halfway and when it's reached."""
    now = time.time()
    for uid in S["all_users"]():
        cfg = S["get_cfg"](uid)
        goals = cfg.get("goals") or []
        if not goals:
            continue
        pf = _pf_totals(uid) if any(g.get("link") for g in goals) else {}
        hits = []
        for g in goals:
            v = _goal_view(g, pf, now)
            if v["pct"] >= 100 and not g.get("hit100"):
                hits.append((g["id"], 100, v))
            elif 50 <= v["pct"] < 100 and not g.get("hit50"):
                hits.append((g["id"], 50, v))
        if not hits:
            continue
        with S["extras"].cfg_lock:
            cfg = S["get_cfg"](uid)
            mine = {g["id"]: g for g in cfg.get("goals") or []}
            for gid, mark, _ in hits:
                if gid in mine:
                    mine[gid]["hit50"] = True
                    if mark == 100:
                        mine[gid]["hit100"] = True
            S["set_cfg"](uid, cfg)
        for gid, mark, v in hits:
            amt = lambda x: cash(x, v["cur"])
            if mark == 100:
                title = f"You reached your goal: {v['name']}!"
                body = f"You have {amt(v['have'])}, past your target of {amt(v['target'])}. Well done. Open Portfolio → Goals to set the next one."
            else:
                title = f"Halfway to your goal: {v['name']}"
                body = (f"You have {amt(v['have'])} of {amt(v['target'])}. About {amt(v['monthly'])} a month "
                        f"gets you the rest by {datetime.fromtimestamp(v['by'], IST).strftime('%b %Y')}.")
            S["fire"](uid, f"goal|{gid}|{mark}|{int(v['target'])}", "PORTFOLIO", "portfolio", title, body, "info", settings=cfg["settings"])


def _loop():
    time.sleep(180)
    while True:
        try:
            check_goals()
        except Exception:
            traceback.print_exc()
        time.sleep(1800)


# ------------------------------------------------------------------ plain-language answers for the guide
def tax_answer(uid):
    try:
        r = tax_report(uid, 30)
    except Exception:
        return None
    if not r["held"] and not r["sold"]:
        return ("Add what you own on [Portfolio](#/portfolio), with the date you bought it, and I'll estimate your tax under Indian rules: "
                "short-term and long-term gains, the ₹1.25 lakh tax-free allowance and the 4% cess.")
    out = []
    if r["sold"]:
        out.append(f"On what you've sold this financial year ({r['fy']}), the estimated tax is **{inr(r['realized']['total'])}** including 4% cess.")
    if r["held"]:
        gain = sum(l["gain_inr"] for l in r["held"])
        out.append(f"Your holdings are {'up' if gain >= 0 else 'down'} **{inr(abs(gain))}** in all. Selling everything today would add about "
                   f"**{inr(r['extra_if_sold'])}** of tax.")
        soon = sorted((l for l in r["held"] if l["long_on"] and l["gain_inr"] > 0 and l["long_on"] - r["now"] < 120 * DAY),
                      key=lambda l: l["long_on"])
        if soon:
            l = soon[0]
            out.append(f"**{l['symbol']}** becomes long-term on **{nice_day(l['long_on'])}**; after that its gain is taxed at 12.5% instead of "
                       f"{'20%' if l['cat'] == 'eq' else 'your slab rate'}.")
    if any(l["cat"] == "eq" for l in r["sold"] + r["held"]):
        out.append(f"You can still take **{inr(r['realized']['free_left'])}** of long-term gains on Indian shares tax-free this year.")
    return (" ".join(out) + " Details and a download are on [Portfolio → Tax](#/portfolio/tax). This is an estimate, not tax advice; "
            "check with a chartered accountant before you file.")


def dividend_answer(uid):
    try:
        d = dividends(uid)
    except Exception:
        return None
    if not d["holdings"]:
        return "Add the shares you own on [Portfolio](#/portfolio) and I'll show when their dividends are due and roughly how much you'll get."
    if not d["events"]:
        return (f"None of your shares have paid a dividend in the past year{' (' + ', '.join(d['none'][:6]) + ')' if d['none'] else ''}, "
                "so there's nothing expected yet. Growth companies often keep their profits instead of paying them out.")
    lines = [f"- **{e['symbol']}** {'on' if e['confirmed'] else 'around'} {nice_day(e['date'])}{' (announced)' if e['confirmed'] else ''}: "
             f"about **{cash(e['amount'], e['currency'])}** ({cash(e['per_share'], e['currency'])} a share)" for e in d["events"][:4]]
    total = " and ".join(cash(v, c) for c, v in d["year"].items())
    return ("Your next dividends:\n" + "\n".join(lines) + f"\nOver the next 12 months that could add up to about **{total}** before tax. "
            "Own the shares before the ex-dividend date to get paid. Full list on [Portfolio → Dividends](#/portfolio/dividends).")


def goals_answer(uid):
    v = goals_view(uid)
    if not v["goals"]:
        return ("You haven't set a goal yet. On [Portfolio → Goals](#/portfolio/goals) tap **New goal**, for example ₹10 lakh in 5 years, "
                "and I'll work out how much to put away each month and track how you're doing.")
    words = {"ahead": "ahead of plan", "on_track": "on track", "behind": "a little behind plan", "new": "just started", "missed": "past its date"}
    lines = []
    for g in v["goals"][:5]:
        c = lambda x: cash(x, g["cur"])
        if g["status"] == "reached":
            lines.append(f"- **{g['name']}**: reached! {c(g['have'])} of {c(g['target'])}.")
        else:
            lines.append(f"- **{g['name']}**: {c(g['have'])} of {c(g['target'])} ({g['pct']:.0f}%), {words[g['status']]}. "
                         f"Put away about **{c(g['monthly'])} a month** to reach it by {datetime.fromtimestamp(g['by'], IST).strftime('%b %Y')}.")
    return "Your goals:\n" + "\n".join(lines) + "\nDetails on [Portfolio → Goals](#/portfolio/goals). Returns aren't guaranteed."


def holdings_answer(uid, t):
    """Questions like 'which holding is doing worst', 'what's my biggest holding', 'am I too concentrated'."""
    try:
        p = S["extras"].ex_portfolio(uid)
    except Exception:
        return None
    hs = p["holdings"]
    if not hs:
        return None     # nothing tracked: let the guide answer about the watchlist or explain the Portfolio page
    known = [h for h in hs if h.get("pl_pct") is not None]
    c = lambda h, v: cash(v, h.get("currency") or "USD")
    if re.search(r"\b(today|right now|this morning)\b", t) and re.search(r"\b(mov|up|down|best|worst|gain|los)", t):
        live = sorted((h for h in hs if h.get("change_pct") is not None), key=lambda h: -h["change_pct"])
        if not live:
            return None
        up = sum(1 for h in live if h["change_pct"] >= 0)
        return (f"Today {up} of your {len(live)} holdings are up. Best: **{live[0]['symbol']}** {live[0]['change_pct']:+.2f}%; "
                f"worst: **{live[-1]['symbol']}** {live[-1]['change_pct']:+.2f}%. More on [Portfolio](#/portfolio).")
    if re.search(r"\b(worst|weakest|losing|loser|biggest loss|dragging|down the most|most down)\b", t) and known:
        h = min(known, key=lambda x: x["pl_pct"])
        return (f"Your weakest holding is **{h['symbol']}** ({h.get('name') or h['symbol']}): {h['pl_pct']:+.1f}% since you bought it, "
                f"{'a loss' if h['pl'] < 0 else 'a gain'} of **{c(h, abs(h['pl']))}**. It's {h.get('weight', 0):.0f}% of that part of your portfolio.")
    if re.search(r"\b(best|strongest|winner|winning|top performer|up the most|most up|biggest gain)\b", t) and known:
        h = max(known, key=lambda x: x["pl_pct"])
        return (f"Your best holding is **{h['symbol']}** ({h.get('name') or h['symbol']}): {h['pl_pct']:+.1f}% since you bought it, "
                f"{'a gain' if h['pl'] >= 0 else 'a loss'} of **{c(h, abs(h['pl']))}**.")
    if re.search(r"\b(biggest|largest|main) (holding|position|investment|stock)", t):
        h = max(hs, key=lambda x: x.get("weight") or 0)
        return f"Your biggest holding is **{h['symbol']}**, worth {c(h, h.get('value') or h['cost_total'])}: {h.get('weight', 0):.0f}% of your {h.get('currency')} holdings."
    if re.search(r"concentrat|diversif|spread out|too much in|all my eggs|risky|risk", t):
        out = []
        for cur in sorted({h.get("currency") for h in hs}):
            part = sorted((h for h in hs if h.get("currency") == cur), key=lambda x: -(x.get("weight") or 0))
            top3 = sum(h.get("weight") or 0 for h in part[:3])
            out.append(f"In your {'₹' if cur == 'INR' else '$'} holdings ({len(part)} in all), **{part[0]['symbol']}** is "
                       f"{part[0].get('weight', 0):.0f}% and the top three make up {top3:.0f}%.")
        big = [h for h in hs if (h.get("weight") or 0) > 25]
        out.append("A common rule of thumb is to keep any one stock under about 10–20% of your money, so one bad result can't hurt too much."
                   + (f" {', '.join(h['symbol'] for h in big[:3])} {'is' if len(big) == 1 else 'are'} above 25%." if big else " You're within that."))
        return " ".join(out) + " This is general information, not advice."
    return None


def ai_data(uid, what):
    """What the AI guide sees when it asks for the user's tax, dividends or goals."""
    if what == "tax":
        r = tax_report(uid, 30)
        keep = ("symbol", "cat_label", "term_label", "days", "gain_inr", "rate", "bought", "sold", "long_on")
        return {"fy": r["fy"], "assumed_slab_pct": r["slab"], "sold_this_year": [{k: l[k] for k in keep} for l in r["sold"][:30]],
                "holdings_if_sold_today": [{k: l[k] for k in keep} for l in r["held"][:40]],
                "tax_on_sales_this_year": r["realized"], "tax_if_everything_sold_today": r["if_sold"],
                "extra_tax_if_sold_today": r["extra_if_sold"], "skipped": r["skipped"],
                "note": "Estimate under Indian rules; timestamps are Unix seconds. Not tax advice."}
    if what == "dividends":
        d = dividends(uid)
        return {**d, "events": d["events"][:30]}
    if what == "goals":
        return goals_view(uid)
    return {"error": "unknown"}
