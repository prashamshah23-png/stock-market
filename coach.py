"""StockPulse coach: plain-language chart explanations, a 3-line daily summary and a practice trade review.
All rule-based, so they work without an AI key. Plugged into server.py with coach.setup(globals())."""
import time
from datetime import datetime, timezone

S = {}


def setup(g):
    S.update(g)
    g.update({"coach_explain": explain_chart, "coach_today": today_summary, "coach_review": trade_review})


def _pct(v, d=1):
    return f"{'+' if v >= 0 else '−'}{abs(v):.{d}f}%"


# =============================================================== explain this chart
def explain_chart(sym):
    d = S["get_daily"](sym)
    b = d["bars"]
    if len(b) < 30:
        return {"symbol": sym, "points": [], "headline": "There isn't enough price history yet to explain this chart."}
    closes = [x["c"] for x in b]
    a = S["analyze_daily"](d)
    px = closes[-1]
    name = (d.get("meta") or {}).get("shortName") or sym
    cur = (d.get("meta") or {}).get("currency") or "USD"
    f = lambda v: S["fmt"](v, cur)
    pts = []
    # 1. the big picture: one year
    yr = closes[-252:]
    chg_y = (px / yr[0] - 1) * 100
    if chg_y > 25:
        mood = "a strong year"
    elif chg_y > 5:
        mood = "a good year"
    elif chg_y > -5:
        mood = "a flat year"
    elif chg_y > -25:
        mood = "a weak year"
    else:
        mood = "a rough year"
    pts.append({"icon": "chart", "title": "The big picture",
                "text": f"Over the last {'year' if len(yr) >= 240 else f'{len(yr)} trading days'} the price went from {f(yr[0])} to {f(px)}, {_pct(chg_y)}. That's {mood}."})
    # 2. where it sits in its range
    hi, lo = a.get("high52"), a.get("low52")
    if hi and lo and hi > lo:
        pos = (px - lo) / (hi - lo) * 100
        where = "near the top of" if pos > 85 else "near the bottom of" if pos < 15 else "in the upper half of" if pos >= 50 else "in the lower half of"
        pts.append({"icon": "target", "title": "Highs and lows",
                    "text": f"Its highest price this year was {f(hi)} and its lowest {f(lo)}. Today it's {where} that range"
                            + (f", {abs(px / hi - 1) * 100:.0f}% below the high." if px < hi * 0.99 else ", right at the high.")})
    # 3. trend lines
    s50, s200 = a.get("sma50"), a.get("sma200")
    if s50 and s200:
        if px > s50 > s200:
            t = "above both its 50-day and 200-day average lines. Traders call this an uptrend."
        elif px < s50 < s200:
            t = "below both its 50-day and 200-day average lines. Traders call this a downtrend."
        elif px > s200:
            t = "above its 200-day average (the long-term trend is up) but has wobbled recently."
        else:
            t = "below its 200-day average (the long-term trend is down) but has bounced recently."
        if a.get("cross"):
            kind, ago = a["cross"]
            t += f" A {'golden' if kind == 'golden' else 'death'} cross happened {'today' if ago == 0 else f'{ago} days ago'}: the 50-day line crossed {'above' if kind == 'golden' else 'below'} the 200-day."
        pts.append({"icon": "updown", "title": "The trend", "text": "The price is " + t})
    # 4. speed of the move (RSI)
    r = a.get("rsi")
    if r is not None:
        if r >= 70:
            t = f"RSI is {r:.0f}, above 70. It has risen fast lately and sometimes cools off after a run like this."
        elif r <= 30:
            t = f"RSI is {r:.0f}, under 30. It has fallen fast lately and sometimes bounces after a drop like this."
        else:
            t = f"RSI is {r:.0f}, in the normal 30 to 70 zone. No unusually fast move right now."
        pts.append({"icon": "gauge", "title": "How fast it moved", "text": t})
    # 5. how bumpy (typical daily move) and the worst drop
    moves = [abs(closes[k] / closes[k - 1] - 1) * 100 for k in range(max(1, len(closes) - 60), len(closes)) if closes[k - 1]]
    if moves:
        avg = sum(moves) / len(moves)
        calm = "calm" if avg < 1 else "fairly normal" if avg < 2 else "bumpy" if avg < 4 else "very bumpy"
        peak, worst = yr[0], 0.0
        for c in yr:
            peak = max(peak, c)
            worst = min(worst, (c / peak - 1) * 100)
        pts.append({"icon": "pulse", "title": "How bumpy the ride is",
                    "text": f"On a typical day it moves about {avg:.1f}%, which is {calm}. Its worst fall from a high this year was {abs(worst):.0f}%."
                            + (" Be ready for big swings if you own it." if avg >= 3 else "")})
    # 6. recent month
    if a.get("chg_1m") is not None:
        pts.append({"icon": "calendar", "title": "The last month",
                    "text": f"In the last month it's {_pct(a['chg_1m'])}" + (f", and {_pct(a['chg_5d'])} in the last week." if a.get("chg_5d") is not None else ".")})
    head = f"{name}: {mood}, " + ("trending up" if s50 and px > s50 and px > (s200 or 0) else "trending down" if s50 and s200 and px < s50 < s200 else "mixed signals") + "."
    return {"symbol": sym, "name": name, "headline": head, "points": pts,
            "note": "This describes what the price did. It can't tell you what it will do next."}


# =============================================================== today in 3 lines
def today_summary(uid):
    cfg = S["get_cfg"](uid)
    mk = cfg["settings"].get("market", "US")
    if mk not in S["MARKETS"]:
        mk = "US"
    lines = []
    idx = S["MARKETS"][mk]["indexes"][0]
    names = {"SPY": "The S&P 500", "^NSEI": "NIFTY 50", "BTC-USD": "Bitcoin"}
    qs = S["live_quotes"]([idx] + [w["symbol"] for w in cfg["watchlist"][:40]])
    iq = qs.get(idx) or {}
    if iq.get("change_pct") is not None:
        c = iq["change_pct"]
        word = "jumped" if c > 1.5 else "rose" if c > 0.3 else "fell sharply" if c < -1.5 else "slipped" if c < -0.3 else "barely moved"
        lines.append({"icon": "chart", "text": f"{names.get(idx, idx)} {word} today ({_pct(c, 2)})."})
    moved = sorted(((s, q) for s, q in qs.items() if s != idx and q.get("change_pct") is not None), key=lambda x: x[1]["change_pct"])
    if moved:
        up = sum(1 for _, q in moved if q["change_pct"] > 0)
        best, worst = moved[-1], moved[0]
        lab = lambda s: s.replace(".NS", "").replace(".BO", "").replace("-USD", "")
        t = f"{up} of your {len(moved)} watchlist stocks are up. "
        if best[1]["change_pct"] > 0:
            t += f"Best: {lab(best[0])} {_pct(best[1]['change_pct'])}"
        if worst[1]["change_pct"] < 0:
            t += ("; " if best[1]["change_pct"] > 0 else "") + f"worst: {lab(worst[0])} {_pct(worst[1]['change_pct'])}"
        lines.append({"icon": "eye", "text": t.rstrip() + "."})
    else:
        lines.append({"icon": "eye", "text": "Your watchlist is empty. Add a few stocks to see how they did each day."})
    since = time.time() - 86400
    n = S["q"]("SELECT COUNT(*) AS n FROM alerts WHERE user_id=? AND ts>?", (uid, since))
    n = n[0]["n"] if n else 0
    p = cfg.get("paper") or {}
    pa = p.get("INR" if mk == "IN" else "USD") or {}
    eq = pa.get("equity") or []
    if n:
        t = f"You got {n} alert{'s' if n != 1 else ''} in the last 24 hours."
    else:
        t = "No alerts for you in the last 24 hours."
    if len(eq) >= 2 and eq[-2][1]:
        d = (eq[-1][1] / eq[-2][1] - 1) * 100
        t += f" Your practice money is {_pct(d, 2)} since yesterday."
    lines.append({"icon": "bell", "text": t})
    return {"lines": lines[:3], "date": datetime.now(timezone.utc).strftime("%Y-%m-%d")}


# =============================================================== practice trade review
def _dur(sec):
    if sec is None:
        return "—"
    if sec < 3600:
        return f"{max(1, round(sec / 60))} min"
    if sec < 86400:
        return f"{round(sec / 3600)} h"
    return f"{round(sec / 86400)} days"


def trade_review(uid, cur="USD"):
    cfg = S["get_cfg"](uid)
    p = (cfg.get("paper") or {})
    a = p.get(cur) or {}
    tr = a.get("trades") or []
    closed = [t for t in tr if t["side"] in ("sell", "cover") and t.get("pl") is not None]
    f = lambda v: S["fmt"](v, cur)
    if len(closed) < 3:
        return {"ready": False, "closed": len(closed),
                "text": f"Close at least 3 trades (sell something you bought) and I'll review how you're doing. So far: {len(closed)}."}
    eps = 0.005
    wins = [t for t in closed if t["pl"] > eps]
    losses = [t for t in closed if t["pl"] < -eps]
    decided = len(wins) + len(losses)
    avg_w = sum(t["pl"] for t in wins) / len(wins) if wins else 0
    avg_l = sum(t["pl"] for t in losses) / len(losses) if losses else 0
    hold_w = [t["held"] for t in wins if t.get("held") is not None]
    hold_l = [t["held"] for t in losses if t.get("held") is not None]
    hw = sum(hold_w) / len(hold_w) if hold_w else None
    hl = sum(hold_l) / len(hold_l) if hold_l else None
    best = max(closed, key=lambda t: t["pl"])
    worst = min(closed, key=lambda t: t["pl"])
    total = sum(t["pl"] for t in closed)
    fees = sum(t.get("fees") or 0 for t in tr)
    stats = [
        {"label": "Trades closed", "value": str(len(closed))},
        {"label": "Win rate", "value": f"{len(wins) / decided * 100:.0f}%" if decided else "—"},
        {"label": "Average win", "value": f(avg_w) if wins else "—"},
        {"label": "Average loss", "value": f(avg_l) if losses else "—"},
        {"label": "Held winners", "value": _dur(hw)},
        {"label": "Held losers", "value": _dur(hl)},
        {"label": "Best trade", "value": f"{best['symbol']} {f(best['pl'])}"},
        {"label": "Worst trade", "value": f"{worst['symbol']} {f(worst['pl'])}"},
    ]
    good, tips = [], []
    wr = len(wins) / decided if decided else 0.5
    if wins and losses and avg_w > abs(avg_l) * 1.3:
        good.append("Your average win is bigger than your average loss. That's the habit that makes money over time, even with some losing trades.")
    elif wins and losses and abs(avg_l) > avg_w * 1.3:
        tips.append(f"Your average loss ({f(abs(avg_l))}) is bigger than your average win ({f(avg_w)}). Try a stop-loss order so one bad trade can't wipe out several good ones.")
    if hw is not None and hl is not None:
        if hl > hw * 1.5 and hl > 86400:
            tips.append(f"You keep losing trades about {_dur(hl)} but winners only {_dur(hw)}. Many beginners sell winners too early and hold losers hoping they'll come back. Try the opposite.")
        elif hw > hl * 1.5:
            good.append("You let winners run longer than losers. Good discipline.")
    if decided >= 3 and wr >= 0.6:
        good.append(f"You won {wr * 100:.0f}% of your trades. Nice.")
    elif decided >= 3 and wr < 0.35:
        tips.append(f"Only {wr * 100:.0f}% of trades were winners. Before buying, write down why in the Journal, and check later which reasons worked.")
    week = [t for t in tr if t["ts"] > time.time() - 7 * 86400]
    if len(week) > 25:
        tips.append(f"You made {len(week)} trades this week. Trading very often usually adds costs and mistakes. Fewer, better-planned trades tend to do better.")
    if fees and total and fees > abs(total) * 0.3:
        tips.append(f"Costs ({f(fees)}) ate a big part of your result. Fewer trades means fewer costs.")
    stops = sum(1 for t in tr if t.get("how") in ("stop", "trail", "bracket"))
    if stops == 0 and len(closed) >= 5:
        tips.append("You haven't used a stop-loss or trailing stop yet. Try one on your next trade: it sells for you automatically if the price falls too far.")
    if a.get("pos"):
        val = sum(abs(ps["qty"]) * (ps.get("last") or ps["avg"]) for ps in a["pos"].values())
        big = max(a["pos"].items(), key=lambda kv: abs(kv[1]["qty"]) * (kv[1].get("last") or kv[1]["avg"]))
        bv = abs(big[1]["qty"]) * (big[1].get("last") or big[1]["avg"])
        tot = a["cash"] + val
        if tot and bv / tot > 0.4:
            tips.append(f"{big[0]} is {bv / tot * 100:.0f}% of your account. If it falls hard, so does everything. Spreading money over more stocks lowers that risk.")
        elif len(a["pos"]) >= 4:
            good.append("Your money is spread over several stocks, so no single one can sink you.")
    notes = sum(1 for t in tr if t.get("note"))
    if notes == 0 and len(tr) >= 6:
        tips.append("None of your trades has a note. A one-line reason (\"bought because…\") makes it much easier to learn what works for you.")
    if not good:
        good.append("You're practising with fake money before risking real money. That's the smartest first step.")
    if not tips:
        tips.append("No big problems spotted. Keep a note of why you make each trade and review again in a couple of weeks.")
    head = (f"About break-even across {len(closed)} closed trades." if abs(total) < 0.5 else
            f"{'Up' if total > 0 else 'Down'} {f(abs(total))} across {len(closed)} closed trades.")
    return {"ready": True, "headline": head, "stats": stats, "good": good[:3], "tips": tips[:4]}
