"""Practice options (calls and puts) for the US practice account.
Prices come from the Black-Scholes formula using the stock's own recent volatility, with a small buy/sell spread
like a real market. Buying only (no writing), 1 contract = 100 shares, settled automatically at expiry.
Plugged into server.py with options.setup(globals())."""
import math
import secrets
import time
from datetime import datetime, timedelta, timezone

S = {}
MULT = 100
SPREAD = 0.03     # 3% around the fair price: you buy a bit above, sell a bit below
RATE = 0.045


def setup(g):
    S.update(g)


def _ncdf(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def bs(spot, k, t, sig, call):
    if t <= 0 or sig <= 0:
        return max(0.0, spot - k) if call else max(0.0, k - spot)
    d1 = (math.log(spot / k) + (RATE + sig * sig / 2) * t) / (sig * math.sqrt(t))
    d2 = d1 - sig * math.sqrt(t)
    if call:
        return spot * _ncdf(d1) - k * math.exp(-RATE * t) * _ncdf(d2)
    return k * math.exp(-RATE * t) * _ncdf(-d2) - spot * _ncdf(-d1)


def _vol(sym):
    b = S["get_daily"](sym)["bars"]
    c = [x["c"] for x in b[-61:] if x.get("c")]
    if len(c) < 20:
        return 0.35
    r = [math.log(c[k] / c[k - 1]) for k in range(1, len(c))]
    m = sum(r) / len(r)
    sd = math.sqrt(sum((x - m) ** 2 for x in r) / (len(r) - 1))
    return min(1.5, max(0.12, sd * math.sqrt(252)))


def _third_friday(y, m):
    d = datetime(y, m, 15, tzinfo=timezone.utc)
    return d + timedelta(days=(4 - d.weekday()) % 7)


def expiries(n=3):
    now = datetime.now(timezone.utc)
    out, y, m = [], now.year, now.month
    while len(out) < n:
        f = _third_friday(y, m)
        if f.date() > (now + timedelta(days=2)).date():
            out.append(f.strftime("%Y-%m-%d"))
        m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def exp_ts(exp):
    return datetime.strptime(exp, "%Y-%m-%d").replace(hour=21, tzinfo=timezone.utc).timestamp()   # about the US close


def _years(exp):
    return max(0.0, (exp_ts(exp) - time.time()) / (365 * 86400))


def _step(px):
    return 1 if px < 25 else 2.5 if px < 100 else 5 if px < 250 else 10 if px < 1000 else 25


def allowed(sym):
    return S["market_of"](sym) == "US" and not sym.startswith("^")


def _spot(sym):
    q = S["live_quotes"]([sym]).get(sym) or {}
    if not q.get("price"):
        raise ValueError(f"Couldn't get a price for {sym} right now")
    return q["price"], q.get("name") or sym


def quote(sym, call, k, exp, spot=None, sig=None):
    spot = spot or _spot(sym)[0]
    sig = sig or _vol(sym)
    mid = bs(spot, k, _years(exp), sig, call)
    return {"mid": round(mid, 2), "ask": round(max(0.01, mid * (1 + SPREAD / 2) + 0.01), 2), "bid": round(max(0.0, mid * (1 - SPREAD / 2) - 0.01), 2)}


def chain(sym, exp=None):
    sym = sym.upper()
    if not allowed(sym):
        return {"error": "Practice options are for US stocks and funds only, like AAPL or SPY."}
    spot, name = _spot(sym)
    sig = _vol(sym)
    exps = expiries()
    exp = exp if exp in exps else exps[0]
    st = _step(spot)
    mid = round(spot / st) * st
    strikes = [round(mid + k * st, 2) for k in range(-4, 5) if mid + k * st > 0]
    rows = [{"strike": k, "call": quote(sym, True, k, exp, spot, sig), "put": quote(sym, False, k, exp, spot, sig)} for k in strikes]
    return {"symbol": sym, "name": name, "price": spot, "vol": round(sig * 100, 1), "expiries": exps, "exp": exp,
            "days": max(0, round((exp_ts(exp) - time.time()) / 86400)), "rows": rows}


def _label(o):
    d = datetime.strptime(o["exp"], "%Y-%m-%d").strftime("%d %b")
    return f"{o['sym']} {o['k']:g} {'Call' if o['call'] else 'Put'} {d}"


def order(uid, data):
    import extras
    sym = str(data.get("symbol", "")).upper().strip()
    if not S["SYMBOL_RE"].match(sym) or not allowed(sym):
        return {"error": "Practice options are for US stocks and funds only"}, 400
    call = data.get("type") == "call"
    try:
        k = float(data.get("strike"))
        qty = int(data.get("qty", 1))
    except (TypeError, ValueError):
        return {"error": "Check the order details"}, 400
    exp = str(data.get("exp", ""))
    if exp not in expiries() and data.get("side") == "buy":
        return {"error": "Pick one of the listed expiry dates"}, 400
    if qty < 1 or qty > 100:
        return {"error": "Buy between 1 and 100 contracts"}, 400
    side = data.get("side")
    oid = f"{sym}|{'C' if call else 'P'}|{k:g}|{exp}"
    with extras.cfg_lock:
        cfg = S["get_cfg"](uid)
        p = extras._paper(cfg)
        a = p["USD"]
        opts = a.setdefault("opts", {})
        try:
            q = quote(sym, call, k, exp)
        except Exception as e:
            return {"error": str(e)[:120]}, 400
        if side == "buy":
            cost = q["ask"] * MULT * qty
            if cost > extras._free_cash(a) + 1e-6:
                return {"error": f"Not enough cash: this needs {S['fmt'](cost, 'USD')}"}, 400
            a["cash"] -= cost
            o = opts.get(oid)
            if o:
                o["avg"] = (o["avg"] * o["qty"] + q["ask"] * qty) / (o["qty"] + qty)
                o["qty"] += qty
            else:
                o = opts[oid] = {"sym": sym, "call": call, "k": k, "exp": exp, "qty": qty, "avg": q["ask"], "since": time.time()}
            o["last"] = q["mid"]
            a["trades"].insert(0, {"id": secrets.token_hex(4), "ts": time.time(), "symbol": _label(o), "side": "buy", "qty": qty, "price": q["ask"],
                                   "total": cost, "pl": None, "how": "option", "held": None, "note": str(data.get("note") or "")[:300], "fees": 0, "opt": True})
        elif side == "sell":
            o = opts.get(oid)
            if not o or o["qty"] < qty:
                return {"error": "You don't hold that many of these contracts"}, 400
            got = q["bid"] * MULT * qty
            a["cash"] += got
            pl = (q["bid"] - o["avg"]) * MULT * qty
            a["trades"].insert(0, {"id": secrets.token_hex(4), "ts": time.time(), "symbol": _label(o), "side": "sell", "qty": qty, "price": q["bid"],
                                   "total": got, "pl": pl, "how": "option", "held": time.time() - o.get("since", time.time()), "note": "", "fees": 0, "opt": True})
            o["qty"] -= qty
            if o["qty"] <= 0:
                opts.pop(oid)
        else:
            return {"error": "Check the order details"}, 400
        del a["trades"][300:]
        S["set_cfg"](uid, cfg)
    return {"ok": True, "positions": positions(a)}, 200


def positions(a):
    out = []
    for oid, o in (a.get("opts") or {}).items():
        mark = o.get("last", o["avg"])
        out.append({"id": oid, "label": _label(o), "symbol": o["sym"], "type": "call" if o["call"] else "put", "strike": o["k"], "exp": o["exp"],
                    "qty": o["qty"], "avg": o["avg"], "mark": mark, "value": mark * MULT * o["qty"], "cost": o["avg"] * MULT * o["qty"],
                    "pl": (mark - o["avg"]) * MULT * o["qty"], "pl_pct": (mark / o["avg"] - 1) * 100 if o["avg"] else 0,
                    "days": max(0, round((exp_ts(o["exp"]) - time.time()) / 86400, 1))})
    return sorted(out, key=lambda x: x["exp"])


def value(a):
    return sum(o.get("last", o["avg"]) * MULT * o["qty"] for o in (a.get("opts") or {}).values())


def tick():
    """Every engine run: update option prices and settle expired contracts."""
    import extras
    users = [uid for uid in S["all_users"]() if (S["get_cfg"](uid).get("paper") or {}).get("USD", {}).get("opts")]
    for uid in users:
        msgs = []
        with extras.cfg_lock:
            cfg = S["get_cfg"](uid)
            a = cfg["paper"]["USD"]
            opts = a.get("opts") or {}
            syms = list({o["sym"] for o in opts.values()})
            qs = S["live_quotes"](syms)
            for oid, o in list(opts.items()):
                spot = (qs.get(o["sym"]) or {}).get("price")
                if not spot:
                    continue
                if time.time() >= exp_ts(o["exp"]):
                    per = max(0.0, spot - o["k"]) if o["call"] else max(0.0, o["k"] - spot)
                    got = per * MULT * o["qty"]
                    a["cash"] += got
                    pl = (per - o["avg"]) * MULT * o["qty"]
                    a["trades"].insert(0, {"id": secrets.token_hex(4), "ts": time.time(), "symbol": _label(o), "side": "sell", "qty": o["qty"], "price": per,
                                           "total": got, "pl": pl, "how": "expiry", "held": time.time() - o.get("since", time.time()), "note": "", "fees": 0, "opt": True})
                    opts.pop(oid)
                    msgs.append((oid, _label(o), got, pl))
                else:
                    try:
                        o["last"] = quote(o["sym"], o["call"], o["k"], o["exp"], spot)["mid"]
                    except Exception:
                        pass
            S["set_cfg"](uid, cfg)
        for oid, lab, got, pl in msgs:
            S["fire"](uid, f"paper|optexp|{oid}", "PAPER", "paper", f"Your option expired: {lab}",
                      (f"It finished in the money and paid {S['fmt'](got, 'USD')} into your practice account" if got else "It finished out of the money, so it expired worthless")
                      + f" (profit/loss {'+' if pl >= 0 else '−'}{S['fmt'](abs(pl), 'USD')}). Practice money only.", "info")
