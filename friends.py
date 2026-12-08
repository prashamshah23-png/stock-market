"""Friends hub: inbox, practice-money and practice-share gifts, and friends leagues with invites.

Everything here uses practice (pretend) money only. Gifts are counted as starting money moving between
accounts, so nobody's % return or league place goes up or down just from giving or getting a gift.
"""
import json
import re
import secrets
import time
from datetime import datetime, timezone

import extras
import social

S = {}
MIN_LEAGUE = 3          # a league needs at least this many people before it starts ranking
MAX_GIFT_SHARE = 0.25   # one gift can be at most 25% of the account's starting money
GIFTS_PER_DAY = 10


def setup(g):
    S.update(g)


def _name(uid):
    r = S["q"]("SELECT name, email FROM users WHERE id=?", (uid,))
    if not r:
        return "Someone"
    return "Guest" if r[0]["email"].endswith(S["GUEST_DOMAIN"]) else (r[0]["name"] or "Someone").split(" ")[0][:20]


def _fmt(v, cur):
    return S["fmt"](v, cur)


# ------------------------------------------------------------------ inbox storage
def _inbox(uid):
    try:
        return json.loads(S["kv_get"](f"inbox|{uid}") or "[]")
    except Exception:
        return []


def _save_inbox(uid, items):
    S["kv_set"](f"inbox|{uid}", json.dumps(items[:150]))


def _push(uid, item):
    with extras.cfg_lock:
        items = _inbox(uid)
        item.update({"id": secrets.token_hex(5), "ts": time.time(), "status": item.get("status", "new"), "seen": False})
        items.insert(0, item)
        _save_inbox(uid, items)
    return item


def _shift(a, delta):
    """Treat money moving in or out as starting money, so % returns stay honest (same rule as owner gifts)."""
    a["start"] = max(1.0, a["start"] + delta)
    for k in ("week", "month", "year"):
        if (a.get(k) or {}).get("start"):
            a[k]["start"] = max(1.0, a[k]["start"] + delta)
    if a.get("peak"):
        a["peak"] += delta
    for pt in a.get("equity", []) + a.get("intraday", []):
        pt[1] = round(pt[1] + delta, 2)
    if a.get("last_value") is not None:
        a["last_value"] += delta


def _are_friends(uid, fid):
    return fid in (S["get_cfg"](uid).get("friends") or [])


def _clean_note(note):
    note = re.sub(r"\s+", " ", str(note or "")).strip()[:120]
    if note and (social.BAD.search(note) or social.RUDE.search(note)):
        return None
    return note


# ------------------------------------------------------------------ leagues
def _league(code):
    return extras._league(code)


def _save_league(lg):
    S["kv_set"]("league|" + lg["code"], json.dumps(lg))


def _year_id(ts=None):
    return datetime.fromtimestamp(ts or time.time(), timezone.utc).strftime("%Y")


def _member_row(mid, uid, lg, cur):
    r = (S["q"]("SELECT name, email, config FROM users WHERE id=?", (mid,)) or [None])[0]
    if not r:
        return None
    try:
        a = (json.loads(r["config"]).get("paper") or {}).get(cur) or {}
    except Exception:
        a = {}
    start = a.get("start") or extras.PAPER_START[cur]
    v = a.get("last_value") or (a.get("cash", start) + sum(p["qty"] * p["avg"] for p in (a.get("pos") or {}).values()) + extras._optval(a))
    nm = "Guest" if r["email"].endswith(S["GUEST_DOMAIN"]) else (r["name"] or "?").split(" ")[0][:16]

    def period(key, cur_id):
        p = a.get(key) or {}
        if p.get("start") and p.get("id") == cur_id:
            return round(v - p["start"], 2), round((v / p["start"] - 1) * 100, 2)
        return 0.0, 0.0

    wk, mo, yr = period("week", extras._week_id()), period("month", extras._month_id()), period("year", _year_id())
    lw, lm, ly = a.get("last_week") or {}, a.get("last_month") or {}, a.get("last_year") or {}
    return {"id": mid, "name": nm, "me": mid == uid, "owner": mid == lg["owner"], "value": round(v, 2),
            "all": [round(v - start, 2), round((v / start - 1) * 100, 2)], "week": list(wk), "month": list(mo), "year": list(yr),
            "last_week": lw if lw.get("id") == _prev_week() else None, "last_month": lm if lm.get("id") == extras._prev_month_id() else None,
            "last_year": ly if ly.get("id") == str(int(_year_id()) - 1) else None}


def _prev_week():
    return extras._week_id(time.time() - 7 * 86400)


def league_view(lg, uid):
    boards = {}
    for cur in extras.PAPER_START:
        rows = [x for x in (_member_row(m, uid, lg, cur) for m in lg["members"][:50]) if x]
        champs = {}
        for per in ("week", "month", "year"):
            prev = [(x["name"], x["last_" + per]["ret"]) for x in rows if x.get("last_" + per)]
            if len(prev) >= MIN_LEAGUE:
                best = max(prev, key=lambda t: t[1])
                champs[per] = {"name": best[0], "ret": best[1]}
        for x in rows:
            for k in ("last_week", "last_month", "last_year"):
                x.pop(k, None)
        boards[cur] = {"rows": rows, "champs": champs}
    n = len(lg["members"])
    return {"code": lg["code"], "name": lg["name"], "mine": lg["owner"] == uid, "members": n, "active": n >= MIN_LEAGUE,
            "need": max(0, MIN_LEAGUE - n), "cur": lg.get("cur") or "USD", "boards": boards,
            "invited": [{"id": i, "name": _name(i)} for i in (lg.get("invited") or [])[:30]]}


def leagues_for(uid):
    p = extras._paper(S["get_cfg"](uid))
    out = []
    for code in p.get("leagues") or []:
        lg = _league(code)
        if lg and uid in lg["members"]:
            out.append(league_view(lg, uid))
    return out


# ------------------------------------------------------------------ read
def hub(uid):
    base = social.friends_get(uid)
    items = _inbox(uid)
    p = extras._paper(S["get_cfg"](uid))
    return {"code": base["code"], "friends": base["friends"], "inbox": items[:60],
            "unread": sum(1 for i in items if not i.get("seen")), "leagues": leagues_for(uid), "min_league": MIN_LEAGUE,
            "cash": {cur: round(extras._free_cash(p[cur]), 2) for cur in extras.PAPER_START},
            "holdings": {cur: [{"symbol": s, "qty": ps["qty"], "name": ps.get("name") or s} for s, ps in p[cur]["pos"].items() if ps["qty"] > 0]
                         for cur in extras.PAPER_START},
            "max_gift": {cur: extras.PAPER_START[cur] * MAX_GIFT_SHARE for cur in extras.PAPER_START}}


def unread(uid):
    return sum(1 for i in _inbox(uid) if not i.get("seen"))


# ------------------------------------------------------------------ write
def post(u, path, data):
    uid = u["id"]
    if not social.feature_on("leagues"):
        return {"error": social.OFF_MSG["leagues"]}, 503
    if not social.feature_on("paper") and path in ("/api/friends/gift", "/api/friends/claim"):
        return {"error": social.OFF_MSG["paper"]}, 503
    fn = {"/api/friends/gift": _gift, "/api/friends/claim": _claim, "/api/friends/decline": _decline,
          "/api/friends/inbox/read": _read, "/api/friends/league/create": _create, "/api/friends/league/invite": _invite,
          "/api/friends/league/leave": _leave}.get(path)
    if not fn:
        return {"error": "Not found"}, 404
    res = fn(u, data)
    if isinstance(res, tuple):
        return res
    extras.cache.pop("leader", None)
    return {**hub(uid), "msg": res}, 200


def _gift(u, data):
    uid = u["id"]
    if u["email"].endswith(S["GUEST_DOMAIN"]):
        return {"error": "Save your account first (Account page) to send gifts."}, 403
    try:
        fid = int(data.get("to"))
    except (TypeError, ValueError):
        return {"error": "Pick a friend"}, 400
    if fid == uid or not _are_friends(uid, fid):
        return {"error": "You can only send gifts to your friends"}, 400
    note = _clean_note(data.get("note"))
    if note is None:
        return {"error": "Notes can't have links, phone numbers or rude words"}, 400
    kind = data.get("kind")
    sent_today = [t for t in (S["get_cfg"](uid).get("gift_log") or []) if t > time.time() - 86400]
    if len(sent_today) >= GIFTS_PER_DAY:
        return {"error": f"You can send up to {GIFTS_PER_DAY} gifts a day"}, 429
    if kind == "cash":
        cur = data.get("cur")
        if cur not in extras.PAPER_START:
            return {"error": "Pick the account"}, 400
        try:
            amt = round(float(data.get("amount")), 2)
        except (TypeError, ValueError):
            return {"error": "Enter an amount"}, 400
        cap = extras.PAPER_START[cur] * MAX_GIFT_SHARE
        if not (amt >= 1):
            return {"error": "Enter an amount of at least 1"}, 400
        if amt > cap:
            return {"error": f"One gift can be at most {_fmt(cap, cur)}"}, 400
        with extras.cfg_lock:
            cfg = S["get_cfg"](uid)
            a = extras._paper(cfg)[cur]
            if amt > extras._free_cash(a) + 1e-6:
                return {"error": f"You only have {_fmt(max(0, extras._free_cash(a)), cur)} to spend"}, 400
            a["cash"] -= amt
            _shift(a, -amt)
            cfg.setdefault("gift_log", []).append(time.time())
            cfg["gift_log"] = cfg["gift_log"][-30:]
            S["set_cfg"](uid, cfg)
        item = {"kind": "gift_cash", "from": uid, "from_name": _name(uid), "cur": cur, "amount": amt, "value": amt, "note": note}
        what = _fmt(amt, cur) + " in practice money"
    elif kind == "stock":
        sym = str(data.get("symbol") or "").upper().strip()[:20]
        try:
            qty = round(float(data.get("qty")), 6)
        except (TypeError, ValueError):
            return {"error": "Enter how many shares"}, 400
        if qty <= 0:
            return {"error": "Enter how many shares"}, 400
        cur = extras.paper_acct_of(sym)
        px = (extras.live_quotes([sym]).get(sym) or {}).get("price")
        if not px:
            return {"error": f"Couldn't get a price for {sym} right now. Try again in a minute."}, 503
        val = round(qty * px, 2)
        cap = extras.PAPER_START[cur] * MAX_GIFT_SHARE
        if val > cap:
            return {"error": f"One gift can be worth at most {_fmt(cap, cur)} (this is {_fmt(val, cur)})"}, 400
        with extras.cfg_lock:
            cfg = S["get_cfg"](uid)
            a = extras._paper(cfg)[cur]
            ps = a["pos"].get(sym)
            if not ps or ps["qty"] < qty - 1e-9:
                return {"error": f"You don't have {qty:g} shares of {sym} to give"}, 400
            ps["qty"] = round(ps["qty"] - qty, 6)
            name = ps.get("name") or sym
            if ps["qty"] <= 1e-9:
                del a["pos"][sym]
            _shift(a, -val)
            cfg.setdefault("gift_log", []).append(time.time())
            cfg["gift_log"] = cfg["gift_log"][-30:]
            S["set_cfg"](uid, cfg)
        item = {"kind": "gift_stock", "from": uid, "from_name": _name(uid), "cur": cur, "symbol": sym, "name": name, "qty": qty, "value": val, "note": note}
        what = f"{qty:g} {sym} practice shares"
    else:
        return {"error": "Pick money or shares"}, 400
    _push(fid, item)
    S["fire"](fid, f"gift|{item['id']}", item.get("symbol") or "PAPER", "paper", f"{item['from_name']} sent you a gift",
              f"{what}. Open Friends to claim it." + (f' Note: "{note}"' if note else ""), "info")
    return f"Gift sent: {what}. It's waiting in their inbox."


def _find(uid, iid):
    for i in _inbox(uid):
        if i["id"] == iid:
            return i
    return None


def _take(uid, iid, want, to):
    """Atomically move an inbox item from status `want` to `to`. False if someone else got there first."""
    with extras.cfg_lock:
        items = _inbox(uid)
        for i in items:
            if i["id"] == iid and i["status"] == want:
                i["status"], i["seen"] = to, True
                _save_inbox(uid, items)
                return True
    return False


def _set_status(uid, iid, status):
    with extras.cfg_lock:
        items = _inbox(uid)
        for i in items:
            if i["id"] == iid:
                i["status"], i["seen"], i["done_ts"] = status, True, time.time()
        _save_inbox(uid, items)


def _give(to, item, sign_label):
    """Put a gift's money or shares into account `to`. Returns an error string or None."""
    cur = item["cur"]
    if item["kind"] == "gift_cash":
        with extras.cfg_lock:
            cfg = S["get_cfg"](to)
            a = extras._paper(cfg)[cur]
            a["cash"] += item["amount"]
            _shift(a, item["amount"])
            S["set_cfg"](to, cfg)
        return None
    sym = item["symbol"]
    px = (extras.live_quotes([sym]).get(sym) or {}).get("price") or item["value"] / item["qty"]
    with extras.cfg_lock:
        cfg = S["get_cfg"](to)
        a = extras._paper(cfg)[cur]
        ps = a["pos"].get(sym)
        if ps and ps["qty"] < 0:
            return f"You have a short sale open on {sym}. Close it first, then {sign_label} this gift."
        if ps:
            tot = ps["qty"] + item["qty"]
            ps["avg"] = (ps["avg"] * ps["qty"] + px * item["qty"]) / tot
            ps["qty"] = round(tot, 6)
        else:
            a["pos"][sym] = {"qty": item["qty"], "avg": px, "since": time.time(), "name": item.get("name"), "last": px}
        _shift(a, item["qty"] * px)
        S["set_cfg"](to, cfg)
    return None


def _claim(u, data):
    uid = u["id"]
    item = _find(uid, str(data.get("id") or ""))
    if not item:
        return {"error": "That item isn't in your inbox"}, 404
    if item["kind"] == "invite":
        return _join(u, item)
    if item["kind"] not in ("gift_cash", "gift_stock") or not _take(uid, item["id"], "new", "claiming"):
        return {"error": "This gift was already handled"}, 400
    err = _give(uid, item, "claim")
    if err:
        _set_status(uid, item["id"], "new")
        return {"error": err}, 400
    _set_status(uid, item["id"], "claimed")
    S["fire"](item["from"], f"giftok|{item['id']}", item.get("symbol") or "PAPER", "paper", f"{_name(uid)} claimed your gift",
              "Your practice gift was added to their account.", "info")
    return "Added to your practice account."


def _decline(u, data):
    uid = u["id"]
    item = _find(uid, str(data.get("id") or ""))
    if not item or not _take(uid, item["id"], "new", "declined"):
        return {"error": "That item isn't waiting any more"}, 404
    if item["kind"] == "invite":
        lg = _league(item["league"])
        if lg and uid in (lg.get("invited") or []):
            lg["invited"].remove(uid)
            _save_league(lg)
        return "Invite declined."
    err = _give(item["from"], item, "take back")   # send it back
    if err:   # sender now has a short on it: give them the value in cash instead
        _give(item["from"], {"kind": "gift_cash", "cur": item["cur"], "amount": item["value"]}, "")
    S["fire"](item["from"], f"giftno|{item['id']}", item.get("symbol") or "PAPER", "paper", f"{_name(uid)} sent your gift back",
              "It's back in your practice account.", "info")
    return "Gift sent back."


def _read(u, data):
    with extras.cfg_lock:
        items = _inbox(u["id"])
        for i in items:
            i["seen"] = True
        _save_inbox(u["id"], items)
    return ""


def _create(u, data):
    uid = u["id"]
    name = re.sub(r"\s+", " ", str(data.get("name") or "")).strip()[:40]
    if len(name) < 2:
        return {"error": "Give your league a name"}, 400
    if social.BAD.search(name) or social.RUDE.search(name):
        return {"error": "Pick a different name"}, 400
    cur = data.get("cur") if data.get("cur") in extras.PAPER_START else "USD"
    body, code = extras.league_post(uid, "/api/paper/league/create", {"name": name})
    if code != 200:
        return body, code
    lg = _league(body["joined"])
    lg["cur"] = cur
    _save_league(lg)
    ids = data.get("invite") or []
    if ids:
        r = _invite(u, {"code": lg["code"], "to": ids})
        if isinstance(r, tuple):
            return r
    return f"League “{name}” made." + (f" Invites sent." if ids else f" Invite at least {MIN_LEAGUE - 1} friends to start it.")


def _invite(u, data):
    uid = u["id"]
    code = re.sub(r"[^A-Z0-9]", "", str(data.get("code") or "").upper())[:8]
    lg = _league(code)
    if not lg or uid not in lg["members"]:
        return {"error": "You're not in that league"}, 404
    try:
        ids = [int(x) for x in (data.get("to") or [])][:20]
    except (TypeError, ValueError):
        return {"error": "Pick friends to invite"}, 400
    if not ids:
        return {"error": "Pick friends to invite"}, 400
    lg.setdefault("invited", [])
    sent = 0
    for fid in ids:
        if not _are_friends(uid, fid) or fid in lg["members"] or fid in lg["invited"]:
            continue
        if len(lg["members"]) + len(lg["invited"]) >= 50:
            break
        lg["invited"].append(fid)
        it = _push(fid, {"kind": "invite", "from": uid, "from_name": _name(uid), "league": code, "league_name": lg["name"]})
        S["fire"](fid, f"linv|{it['id']}", "PAPER", "paper", f"{it['from_name']} invited you to a league",
                  f"Join “{lg['name']}” to compete on practice-trading returns each week, month and year. Open Friends to accept.", "info")
        sent += 1
    _save_league(lg)
    if not sent:
        return {"error": "They're already in it or already invited"}, 400
    return f"Invited {sent} friend{'s' if sent > 1 else ''}."


def _join(u, item):
    uid = u["id"]
    if not _take(uid, item["id"], "new", "joining"):
        return {"error": "This invite was already handled"}, 400
    lg = _league(item["league"])
    if not lg:
        _set_status(uid, item["id"], "gone")
        return {"error": "That league no longer exists"}, 404
    body, code = extras.league_post(uid, "/api/paper/league/join", {"code": item["league"]})
    if code != 200:
        _set_status(uid, item["id"], "new")
        return body, code
    lg = _league(item["league"])
    if uid in (lg.get("invited") or []):
        lg["invited"].remove(uid)
        _save_league(lg)
    _set_status(uid, item["id"], "joined")
    n = len(lg["members"])
    for m in lg["members"]:
        if m != uid:
            S["fire"](m, f"ljoin|{lg['code']}|{uid}", "PAPER", "paper", f"{_name(uid)} joined “{lg['name']}”",
                      "The league has started: there are enough people now." if n == MIN_LEAGUE else f"{n} people in the league now.", "info")
    return f"You joined “{lg['name']}”." + ("" if n >= MIN_LEAGUE else f" It starts once {MIN_LEAGUE - n} more {'person joins' if MIN_LEAGUE - n == 1 else 'people join'}.")


def _leave(u, data):
    body, code = extras.league_post(u["id"], "/api/paper/league/leave", {"code": data.get("code")})
    if code != 200:
        return body, code
    return "You left the league."
