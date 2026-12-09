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
    import threading
    threading.Thread(target=_recap_loop, daemon=True, name="recaps").start()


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
            "need": max(0, MIN_LEAGUE - n), "cur": lg.get("cur") or "USD", "boards": boards, "season": season_info(),
            "hist": [h for h in _hist(lg["code"]) if h.get("podium")][:12],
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
            "max_gift": {cur: extras.PAPER_START[cur] * MAX_GIFT_SHARE for cur in extras.PAPER_START}, "trophies": trophies(uid)}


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


# ------------------------------------------------------------------ invite links (/join/FRIENDCODE or /join/FRIENDCODE/LEAGUECODE)
def _clean(code, n):
    return re.sub(r"[^A-Z0-9]", "", str(code or "").upper())[:n]


def join_info(fcode, lcode=""):
    fcode, lcode = _clean(fcode, 6), _clean(lcode, 8)
    fid = S["kv_get"](f"fcode_r|{fcode}") if len(fcode) == 6 else None
    if not fid:
        return None
    fid = int(fid)
    out = {"code": fcode, "name": _name(fid)}
    lg = _league(lcode) if lcode else None
    if lg and fid in lg["members"]:
        out["league"] = {"code": lg["code"], "name": lg["name"], "members": len(lg["members"])}
    return out


def join_page(path):
    """The app page, with a link preview that says who sent the invite."""
    import html as _html
    import os as _os
    parts = [p for p in path.split("/") if p][1:3]
    info = join_info(*(parts + ["", ""])[:2]) if parts else None
    with open(_os.path.join(S["PUBLIC"], "index.html"), encoding="utf-8") as f:
        page = f.read().replace("%SITE_URL%", S["SITE_URL"])
    if info:
        lg = info.get("league")
        title = f"{info['name']} invited you to {'the league ' + lg['name'] + ' on ' if lg else ''}StockPulse"
        desc = ("Join their practice-trading league and see who grows their pretend money the most each week. Free."
                if lg else "Become friends on StockPulse: stock alerts, practice trading with pretend money, and leagues with friends. Free.")
        t, d = _html.escape(title, quote=True), _html.escape(desc, quote=True)
        page = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + t, page, count=1)
        page = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + d, page, count=1)
        page = re.sub(r"<title>[^<]*</title>", lambda m: f"<title>{t}</title>", page, count=1)
    return page.replace("<head>", '<head>\n<meta name="robots" content="noindex">', 1)


def join_accept(u, data):
    info = join_info(data.get("code"), data.get("league"))
    if not info:
        return {"error": "That invite link isn't valid any more. Ask your friend for a new one."}, 404
    uid, fid = u["id"], int(S["kv_get"](f"fcode_r|{info['code']}"))
    if fid == uid:
        return {"own": True, "name": info["name"]}, 200
    out = {"name": info["name"]}
    if _are_friends(uid, fid):
        out["already"] = True
    else:
        body, code = social.friends_post(u, "/api/friends/add", {"code": info["code"]})
        if code == 200:
            out["added"] = True
        else:
            out["friend_error"] = body.get("error")
    lgi = info.get("league")
    if lgi:
        lg = _league(lgi["code"])
        if lg and uid in lg["members"]:
            out["league"] = lgi["name"]
        else:
            body, code = extras.league_post(uid, "/api/paper/league/join", {"code": lgi["code"]})
            if code == 200:
                out["league"] = lgi["name"]
                lg = _league(lgi["code"])
                if lg:
                    if uid in (lg.get("invited") or []):
                        lg["invited"].remove(uid)
                        _save_league(lg)
                    S["fire"](fid, f"ljoin|{lg['code']}|{uid}", "PAPER", "paper", f"{_name(uid)} joined your league {lg['name']}",
                              f"They used your invite link. {lg['name']} now has {len(lg['members'])} people"
                              + (", so the competition is on." if len(lg["members"]) >= MIN_LEAGUE else "."), "info")
            else:
                out["league_error"] = body.get("error")
    return out, 200


# ------------------------------------------------------------------ seasons, Monday recaps and the trophy cabinet
PLACE = {1: "Gold", 2: "Silver", 3: "Bronze"}


def _ord(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def period_label(kind, pid):
    try:
        if kind == "week":
            y, w = pid.split("-W")
            d = datetime.fromisocalendar(int(y), int(w), 1)
            return f"the week of {d.day} {d.strftime('%b')}"
        if kind == "month":
            return datetime.strptime(pid, "%Y-%m").strftime("%B %Y")
    except Exception:
        pass
    return str(pid)


def _period_ret(a, kind, pid):
    last = a.get("last_" + kind) or {}
    if last.get("id") == pid:
        return last.get("ret")
    cur = a.get(kind) or {}   # this account hasn't rolled over to the new period yet
    if cur.get("id") == pid and cur.get("start") and a.get("last_value"):
        return round((a["last_value"] / cur["start"] - 1) * 100, 2)
    return None


def _ranking(lg, kind, pid):
    cur = lg.get("cur") or "USD"
    rows = []
    for mid in lg["members"][:50]:
        r = (S["q"]("SELECT config FROM users WHERE id=?", (mid,)) or [None])[0]
        if not r:
            continue
        try:
            a = (json.loads(r["config"]).get("paper") or {}).get(cur) or {}
        except Exception:
            continue
        if not a.get("trades"):
            continue   # only people who have made at least one practice trade are ranked
        ret = _period_ret(a, kind, pid)
        if ret is not None:
            rows.append({"id": mid, "name": _name(mid), "ret": ret})
    rows.sort(key=lambda x: -x["ret"])
    return rows, cur


def _hist(code):
    try:
        return json.loads(S["kv_get"]("league_hist|" + code) or "[]")
    except Exception:
        return []


def add_trophy(uid, t):
    with extras.cfg_lock:
        try:
            items = json.loads(S["kv_get"](f"trophies|{uid}") or "[]")
        except Exception:
            items = []
        if any(x.get("kind") == t["kind"] and x.get("period") == t["period"] and x.get("league") == t.get("league") for x in items):
            return
        items.insert(0, t)
        S["kv_set"](f"trophies|{uid}", json.dumps(items[:200]))


def trophies(uid):
    try:
        items = json.loads(S["kv_get"](f"trophies|{uid}") or "[]")
    except Exception:
        items = []
    p = extras._paper(S["get_cfg"](uid))
    for aw in p.get("awards") or []:   # the everyone-vs-everyone challenge winners
        kind = "week" if aw.get("id") == "weekly_winner" else "month" if aw.get("id") == "monthly_champion" else None
        pid = aw.get("week") if kind == "week" else aw.get("month")
        if kind and pid:
            items.append({"kind": kind, "place": 1, "league": None, "league_name": "Everyone's challenge", "period": pid,
                          "label": period_label(kind, pid), "ret": aw.get("ret"), "cur": aw.get("account") or "USD", "global": True})
    for t in items:
        t.setdefault("label", period_label(t["kind"], t["period"]))
    items.sort(key=lambda t: str(t.get("period")), reverse=True)
    counts = {k: sum(1 for t in items if t.get("place") == n) for n, k in ((1, "gold"), (2, "silver"), (3, "bronze"))}
    return {"items": items[:100], "counts": counts}


def _close_period(lg, kind, pid):
    hist = _hist(lg["code"])
    if any(h.get("kind") == kind and h.get("period") == pid for h in hist):
        return False
    rows, cur = _ranking(lg, kind, pid)
    if len(rows) < MIN_LEAGUE:
        return False
    label, pod, win = period_label(kind, pid), rows[:min(3, len(rows) - 1)], rows[0]   # last place never gets a medal
    hist.insert(0, {"kind": kind, "period": pid, "label": label, "cur": cur, "n": len(rows), "ts": time.time(),
                    "podium": [{"id": p["id"], "name": p["name"], "ret": p["ret"]} for p in pod]})
    S["kv_set"]("league_hist|" + lg["code"], json.dumps(hist[:80]))
    for i, p in enumerate(pod):
        add_trophy(p["id"], {"kind": kind, "place": i + 1, "league": lg["code"], "league_name": lg["name"], "period": pid,
                             "label": label, "ret": p["ret"], "cur": cur, "n": len(rows), "ts": time.time()})
    nxt = {"week": " A new week has started. Good luck!", "month": " A new season has started.", "year": " A new year has started."}[kind]
    ranked = set()
    for i, p in enumerate(rows):
        place = i + 1
        ranked.add(p["id"])
        if place == 1:
            title, body = (f"League results: you won {lg['name']} for {label}!",
                           f"Your practice money grew {p['ret']:+.2f}%, the best of {len(rows)}. A gold trophy is in your cabinet.")
        elif place <= 3 and place < len(rows):
            title, body = (f"League results: {PLACE[place].lower()} in {lg['name']} for {label}",
                           f"You finished {_ord(place)} of {len(rows)} with {p['ret']:+.2f}%. {win['name']} won with {win['ret']:+.2f}%. "
                           f"A {PLACE[place].lower()} trophy is in your cabinet.")
        else:
            title, body = (f"League results: {win['name']} won {lg['name']} for {label}",
                           f"{win['name']} grew their practice money {win['ret']:+.2f}%. You finished {_ord(place)} of {len(rows)} with {p['ret']:+.2f}%.")
        S["fire"](p["id"], f"recap|{lg['code']}|{kind}|{pid}", "PAPER", "paper", title, body + nxt, "info")
    for mid in lg["members"]:
        if mid not in ranked:
            S["fire"](mid, f"recap|{lg['code']}|{kind}|{pid}", "PAPER", "paper", f"League results: {win['name']} won {lg['name']} for {label}",
                      f"{win['name']} grew their practice money {win['ret']:+.2f}%. Make a practice trade to be ranked next time.", "info")
    return True


def _all_leagues():
    out = []
    for r in S["q"]("SELECT v FROM kv WHERE k LIKE ?", ("league|%",)):
        try:
            out.append(json.loads(r["v"]))
        except Exception:
            pass
    return out


def run_recaps(now=None, force=False):
    """After a week, month or year ends, rank every league, give out trophies and tell each member how they did."""
    now = now or time.time()
    dt = datetime.fromtimestamp(now, timezone.utc)
    if not force and (dt.hour, dt.minute) < (2, 30):   # 8 am in India; every account has rolled over by then
        return 0
    first = dt.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    todo = [("week", extras._week_id(now - 7 * 86400)), ("month", extras._month_id(first.timestamp() - 86400)), ("year", str(dt.year - 1))]
    done = 0
    leagues = None
    for kind, pid in todo:
        mark = S["kv_get"]("recap_done|" + kind)
        if mark == pid:
            continue
        if mark is None and not force:   # first run after this feature arrived: start counting from the next period
            S["kv_set"]("recap_done|" + kind, pid)
            continue
        leagues = leagues if leagues is not None else _all_leagues()
        for lg in leagues:
            if len(lg.get("members") or []) >= MIN_LEAGUE:
                try:
                    done += _close_period(lg, kind, pid)
                except Exception as e:
                    print("recap failed", lg.get("code"), kind, e)
        S["kv_set"]("recap_done|" + kind, pid)
    return done


def _recap_loop():
    time.sleep(150)
    while True:
        try:
            run_recaps()
        except Exception as e:
            print("recap loop", e)
        time.sleep(900)


def season_info():
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    nxt = (now.replace(day=28) + timedelta(days=4)).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return {"label": now.strftime("%B %Y"), "ends": nxt.timestamp()}
