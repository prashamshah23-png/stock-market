"""StockPulse batch 5: friends, stock discussions with moderation, ban/suspend, feature switches, growth numbers.
Plugged into server.py with social.setup(globals())."""
import json
import re
import secrets
import threading
import time
from datetime import datetime, timezone

S = {}
lock = threading.RLock()
BANS = {}       # "uid" -> {"until": ts or 0 for forever, "reason": str, "ts": ts}
FEATURES = {}   # name -> bool (missing = on)
FEATURE_LIST = [
    ("guide", "Guide chat", "The “Ask me” helper in the corner"),
    ("paper", "Practice trading", "The whole practice-trading site at /paper"),
    ("leagues", "Friends and leagues", "Adding friends and private leagues in practice trading"),
    ("comments", "Stock discussions", "Comments under each stock"),
    ("signups", "New sign-ups", "New accounts and guest visits. Turn off to stop new people joining"),
]


def setup(g):
    S.update(g)
    try:
        BANS.update(json.loads(S["kv_get"]("bans") or "{}"))
        FEATURES.update(json.loads(S["kv_get"]("features") or "{}"))
    except Exception:
        pass
    g.update({"social": __import__(__name__)})


def _first(name):
    return (name or "Someone").split(" ")[0][:16]


# =============================================================== ban / suspend
def ban_info(uid):
    b = BANS.get(str(uid))
    if not b:
        return None
    if b.get("until") and b["until"] < time.time():
        with lock:
            BANS.pop(str(uid), None)
            S["kv_set"]("bans", json.dumps(BANS))
        return None
    return b


def ban_message(b):
    when = "for good" if not b.get("until") else "until " + datetime.fromtimestamp(b["until"], timezone.utc).strftime("%d %b %Y")
    return f"This account is suspended {when}." + (f" Reason: {b['reason']}" if b.get("reason") else "")


def admin_ban(admin, data):
    try:
        uid = int(data.get("id"))
        days = float(data.get("days", 0))
    except (TypeError, ValueError):
        return {"error": "Check the details"}, 400
    if uid == admin["id"]:
        return {"error": "You can't suspend your own account"}, 400
    rows = S["q"]("SELECT id, email, name FROM users WHERE id=?", (uid,))
    if not rows:
        return {"error": "No such user"}, 404
    if S["is_admin"](rows[0]):
        return {"error": "That's an owner account"}, 400
    with lock:
        if days < 0:
            BANS.pop(str(uid), None)
        else:
            BANS[str(uid)] = {"until": time.time() + days * 86400 if days else 0, "reason": str(data.get("reason", "")).strip()[:200], "ts": time.time()}
        S["kv_set"]("bans", json.dumps(BANS))
    if days >= 0:
        S["x"]("DELETE FROM sessions WHERE user_id=?", (uid,))   # signs them out everywhere
    return {"ok": True, "bans": admin_bans()}, 200


def admin_bans():
    out = []
    for k, b in list(BANS.items()):
        if not ban_info(int(k)):
            continue
        r = S["q"]("SELECT name, email FROM users WHERE id=?", (int(k),))
        out.append({"id": int(k), "name": r[0]["name"] if r else "?", "email": r[0]["email"] if r else "", **b})
    return sorted(out, key=lambda b: -b["ts"])


# =============================================================== feature switches
def feature_on(name):
    return FEATURES.get(name, True) is not False


def features_public():
    return {k: feature_on(k) for k, _, _ in FEATURE_LIST}


def admin_features():
    return [{"id": k, "name": n, "desc": d, "on": feature_on(k)} for k, n, d in FEATURE_LIST]


def admin_set_feature(data):
    k = data.get("id")
    if k not in {f[0] for f in FEATURE_LIST}:
        return {"error": "Unknown switch"}, 400
    with lock:
        FEATURES[k] = bool(data.get("on"))
        S["kv_set"]("features", json.dumps(FEATURES))
    return {"ok": True, "features": admin_features()}, 200


OFF_MSG = {"guide": "The guide is switched off for now.", "paper": "Practice trading is paused for now. Please check back soon.",
           "leagues": "Friends and leagues are switched off for now.", "comments": "Discussions are switched off for now.",
           "signups": "New sign-ups are paused for now. Please try again later."}


# =============================================================== growth numbers (admin)
def admin_growth(days=60):
    now = time.time()
    start = now - days * 86400
    day = lambda ts: datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d")
    keys = [day(now - k * 86400) for k in range(days - 1, -1, -1)]
    def bucket(rows, field):
        c = dict.fromkeys(keys, 0)
        for r in rows:
            d = day(r[field])
            if d in c:
                c[d] += 1
        return [c[k] for k in keys]
    users = S["q"]("SELECT created, email FROM users WHERE created>?", (start,))
    total_before = S["q"]("SELECT COUNT(*) n FROM users WHERE created<=?", (start,))[0]["n"]
    sess = S["q"]("SELECT created, user_id FROM sessions WHERE created>?", (start,))
    alerts = S["q"]("SELECT ts FROM alerts WHERE ts>?", (start,))
    new = bucket(users, "created")
    total, run = [], total_before
    for n in new:
        run += n
        total.append(run)
    act = {k: set() for k in keys}
    for r in sess:
        d = day(r["created"])
        if d in act:
            act[d].add(r["user_id"])
    return {"days": keys, "new_users": new, "new_saved": bucket([u for u in users if not u["email"].endswith(S["GUEST_DOMAIN"])], "created"),
            "total_users": total, "active": [len(act[k]) for k in keys], "alerts": bucket(alerts, "ts")}


# =============================================================== friends
def _code(uid):
    c = S["kv_get"](f"fcode|{uid}")
    if c:
        return c
    with lock:
        while True:
            c = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
            if not S["kv_get"](f"fcode_r|{c}"):
                break
        S["kv_set"](f"fcode|{uid}", c)
        S["kv_set"](f"fcode_r|{c}", str(uid))
    return c


def friends_get(uid):
    cfg = S["get_cfg"](uid)
    ids = cfg.get("friends") or []
    board = S["paper_leaderboard"]()
    ret = {}
    for cur in ("USD", "INR"):
        for b in board.get(cur, []) + board.get(cur + "_week", []):
            ret.setdefault((b["uid"], cur), b)
    out = []
    for fid in ids[:100]:
        r = S["q"]("SELECT name, email FROM users WHERE id=?", (fid,))
        if not r:
            continue
        f = {"id": fid, "name": _first(r[0]["name"])}
        for cur in ("USD", "INR"):
            b = ret.get((fid, cur))
            if b:
                f[cur] = {"pl_pct": b["pl_pct"], "week_pct": b["week_pct"], "trades": b["trades"]}
        out.append(f)
    return {"code": _code(uid), "friends": out}


def friends_post(u, path, data):
    uid = u["id"]
    if not feature_on("leagues"):
        return {"error": OFF_MSG["leagues"]}, 503
    if path == "/api/friends/add":
        code = re.sub(r"[^A-Z0-9]", "", str(data.get("code", "")).upper())[:6]
        fid = S["kv_get"](f"fcode_r|{code}") if len(code) == 6 else None
        if not fid:
            return {"error": "No one has that friend code. Check it and try again."}, 404
        fid = int(fid)
        if fid == uid:
            return {"error": "That's your own code"}, 400
        import extras
        with extras.cfg_lock:
            a, b = S["get_cfg"](uid), S["get_cfg"](fid)
            fa, fb = a.setdefault("friends", []), b.setdefault("friends", [])
            if fid in fa:
                return {"error": "You're already friends"}, 400
            if len(fa) >= 100:
                return {"error": "You can have up to 100 friends"}, 400
            fa.append(fid)
            if uid not in fb:
                fb.append(uid)
            S["set_cfg"](uid, a)
            S["set_cfg"](fid, b)
        S["fire"](fid, f"friend|{uid}", "PAPER", "paper", f"{_first(u['name'])} added you as a friend",
                  "You can now send each other practice gifts and compete in leagues on the Friends page.", "info")
        return friends_get(uid), 200
    if path == "/api/friends/remove":
        try:
            fid = int(data.get("id"))
        except (TypeError, ValueError):
            return {"error": "Check the details"}, 400
        import extras
        with extras.cfg_lock:
            for x_, y_ in ((uid, fid), (fid, uid)):
                c = S["get_cfg"](x_)
                if y_ in (c.get("friends") or []):
                    c["friends"].remove(y_)
                    S["set_cfg"](x_, c)
        return friends_get(uid), 200
    return {"error": "Not found"}, 404


# =============================================================== stock discussions
BAD = re.compile(r"https?://|www\.|\.(com|in|net|org|io|xyz|me|ly)\b|t\.me|telegram|whats\s*app|wa\.me|\b\d{10}\b|\+\d{2}\s?\d{5}|"
                 r"guarantee|sure\s*shot|100\s*%\s*(profit|return)|double your|join (my|our)|dm me|inbox me|free tips?|paid group", re.I)
RUDE = re.compile(r"\b(fuck|shit|bitch|bastard|chutiya|madarchod|bhenchod|randi|asshole)\w*", re.I)
_last_post = {}


def _cmts(sym):
    try:
        return json.loads(S["kv_get"](f"cmts|{sym}") or "[]")
    except Exception:
        return []


def comments_get(uid, sym, admin=False):
    rows = _cmts(sym)
    vis = [c for c in rows if not c.get("hidden") or c["uid"] == uid or admin]
    return {"symbol": sym, "on": feature_on("comments"),
            "comments": [{"id": c["id"], "name": c["name"], "text": c["text"], "ts": c["ts"], "mine": c["uid"] == uid,
                          "hidden": bool(c.get("hidden")), "reported": uid in c.get("reports", [])} for c in vis[:60]]}


def comments_post(u, path, data):
    uid = u["id"]
    sym = str(data.get("symbol", "")).upper()[:20]
    if not S["SYMBOL_RE"].match(sym):
        return {"error": "Invalid symbol"}, 400
    admin = S["is_admin"](u)
    if path == "/api/comments/add":
        if not feature_on("comments"):
            return {"error": OFF_MSG["comments"]}, 503
        if u["email"].endswith(S["GUEST_DOMAIN"]):
            return {"error": "Save your account (free) to join the discussion."}, 403
        text = re.sub(r"\s+", " ", str(data.get("text", ""))).strip()
        if len(text) < 2:
            return {"error": "Write something first"}, 400
        if len(text) > 500:
            return {"error": "Keep it under 500 characters"}, 400
        if BAD.search(text):
            return {"error": "Links, phone numbers, group invites and “guaranteed profit” claims aren’t allowed, to keep everyone safe from scams."}, 400
        if RUDE.search(text):
            return {"error": "Please keep it polite."}, 400
        now = time.time()
        hist = [t for t in _last_post.get(uid, []) if now - t < 86400]
        if hist and now - hist[-1] < 30:
            return {"error": "Please wait a few seconds before posting again"}, 429
        if len(hist) >= 20:
            return {"error": "That's 20 comments today. Come back tomorrow."}, 429
        _last_post[uid] = hist + [now]
        c = {"id": secrets.token_hex(4), "uid": uid, "name": _first(u["name"]), "text": text, "ts": now, "reports": []}
        with lock:
            rows = _cmts(sym)
            rows.insert(0, c)
            S["kv_set"](f"cmts|{sym}", json.dumps(rows[:200]))
            rec = json.loads(S["kv_get"]("cmt_recent") or "[]")
            rec.insert(0, [sym, c["id"]])
            S["kv_set"]("cmt_recent", json.dumps(rec[:300]))
        return comments_get(uid, sym), 200
    cid = str(data.get("id", ""))[:20]
    with lock:
        rows = _cmts(sym)
        c = next((c for c in rows if c["id"] == cid), None)
        if not c:
            return {"error": "That comment is gone"}, 404
        if path == "/api/comments/report":
            if uid != c["uid"] and uid not in c["reports"]:
                c["reports"].append(uid)
                if len(c["reports"]) >= 3:
                    c["hidden"] = True   # waits for the owner to look at it
        elif path == "/api/comments/delete":
            if c["uid"] != uid and not admin:
                return {"error": "You can only delete your own comments"}, 403
            rows.remove(c)
        elif path == "/api/comments/approve" and admin:
            c["hidden"] = False
            c["reports"] = []
            c["ok"] = True
        else:
            return {"error": "Not found"}, 404
        S["kv_set"](f"cmts|{sym}", json.dumps(rows))
    return comments_get(uid, sym, admin), 200


def admin_comments():
    rec = json.loads(S["kv_get"]("cmt_recent") or "[]")
    cache, out = {}, []
    for sym, cid in rec:
        if sym not in cache:
            cache[sym] = _cmts(sym)
        c = next((c for c in cache[sym] if c["id"] == cid), None)
        if c:
            out.append({"symbol": sym, "id": cid, "uid": c["uid"], "name": c["name"], "text": c["text"], "ts": c["ts"],
                        "reports": len(c.get("reports", [])), "hidden": bool(c.get("hidden"))})
    out.sort(key=lambda c: (not c["hidden"], -c["reports"], -c["ts"]))
    return out[:150]
