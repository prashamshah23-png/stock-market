"""Owner tools: backups and restore, the owner activity log, problem alerts and a test email."""
import base64
import gzip
import hashlib
import json
import os
import re
import secrets
import threading
import time
import urllib.parse
from datetime import datetime, timezone

S = {}
_lock = threading.Lock()
TABLES = ("users", "alerts", "shares", "kv", "push_subs", "fired")
SECRET_KV = ("server_secret", "vapid")
COL_RE = re.compile(r"^[a-z_][a-z0-9_]{0,40}$")
STATE = {"problem": 0, "stale": 0}
MAX_EMAIL_ATTACH = 8 * 1024 * 1024


def setup(g):
    S.update(g)
    threading.Thread(target=_loop, daemon=True, name="ops").start()


def owners():
    return [r for r in S["q"]("SELECT id, email, name FROM users ORDER BY id") if S["is_admin"](r)]


def _now_txt(ts=None):
    return datetime.fromtimestamp(ts or time.time(), timezone.utc).strftime("%d %b %Y, %H:%M UTC")


# ------------------------------------------------------------------ owner activity log
def _who(uid):
    try:
        r = S["q"]("SELECT email, name FROM users WHERE id=?", (int(uid),))
        return r[0]["email"] if r else f"account #{uid}"
    except (TypeError, ValueError):
        return "an account"


def describe(path, data, extra=""):
    d = data or {}
    if path == "/api/admin/ban":
        days = float(d.get("days") or 0)
        who = _who(d.get("id"))
        if days < 0:
            return f"Lifted the suspension on {who}"
        return f"Suspended {who} " + ("for good" if days == 0 else f"for {days:g} day{'s' if days != 1 else ''}") + (f" — “{str(d.get('reason'))[:80]}”" if d.get("reason") else "")
    if path == "/api/admin/feature":
        return f"Turned {d.get('name')} {'on' if d.get('on') else 'off'} for everyone"
    if path == "/api/admin/announce":
        t = re.sub(r"\s+", " ", str(d.get("text") or "")).strip()
        if not t:
            return "Cleared the announcement"
        where = {"app": " on the StockPulse app only", "paper": " on Practice trading only"}.get(d.get("where"), "")
        try:
            days = float(d.get("days") or 0)
        except (TypeError, ValueError):
            days = 0
        span = f" for {days:g} day{'s' if days != 1 else ''}" if days > 0 else ""
        return f"Posted an announcement{where}{span}: “{t[:100]}”"
    if path == "/api/admin/paper/gift":
        return f"Sent a practice-money gift ({d.get('kind') or 'gift'}) to {d.get('email') or d.get('to') or 'people'}"
    if path == "/api/admin/paper/money":
        return f"Changed practice money for {d.get('email')}: {d.get('mode')} {d.get('amount')} {d.get('account')}"
    if path == "/api/comments/delete":
        return "Deleted a discussion comment"
    if path == "/api/comments/approve":
        return "Approved a reported comment"
    return extra or path


def log_admin(u, path, data=None, extra=""):
    try:
        item = {"ts": time.time(), "who": u["email"], "what": describe(path, data, extra)[:240]}
        with _lock:
            items = json.loads(S["kv_get"]("admin_log") or "[]")
            items.insert(0, item)
            S["kv_set"]("admin_log", json.dumps(items[:300]))
    except Exception as e:
        S["log_error"](f"admin log: {str(e)[:100]}")


def admin_log():
    try:
        return {"items": json.loads(S["kv_get"]("admin_log") or "[]")[:100]}
    except Exception:
        return {"items": []}


# ------------------------------------------------------------------ backups
def make_backup(secrets_too=True):
    """Everything needed to rebuild the site's data. Sign-in sessions and reset links are left out (they're temporary).
    Without secrets: no password hashes, two-step keys or phone-alert keys, so people reset their password after a restore."""
    out = {"app": "stockpulse", "v": 1, "made": time.time(), "secrets": bool(secrets_too), "tables": {}}
    for t in TABLES:
        rows = S["q"](f"SELECT * FROM {t}")
        if not secrets_too:
            if t == "users":
                for r in rows:
                    r["pw"] = "!"
                    try:
                        c = json.loads(r["config"] or "{}")
                        c.pop("totp", None)
                        r["config"] = json.dumps(c)
                    except Exception:
                        pass
            elif t == "push_subs":
                rows = []
            elif t == "kv":
                rows = [r for r in rows if r["k"] not in SECRET_KV]
        out["tables"][t] = rows
    return gzip.compress(json.dumps(out, default=str, separators=(",", ":")).encode(), 6)


def backup_name(ts=None):
    return "stockpulse-backup-" + datetime.fromtimestamp(ts or time.time(), timezone.utc).strftime("%Y-%m-%d-%H%M") + ".json.gz"


def backup_status():
    try:
        last = json.loads(S["kv_get"]("backup_last") or "null")
    except Exception:
        last = None
    counts = {t: S["q"](f"SELECT COUNT(*) n FROM {t}")[0]["n"] for t in TABLES}
    return {"last": last, "email_on": S["EMAIL_ON"], "counts": counts, "owners": len(owners())}


def email_backup(force=False):
    """Email a copy (without passwords) to the site owner(s). Runs once a day by itself."""
    if not S["EMAIL_ON"]:
        return {"error": "Email isn't set up yet, so backups can't be emailed. You can still download one."}, 400
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    if not force:
        if S["kv_get"]("backup_day") == day or time.time() - STATE.get("backup_try", 0) < 3 * 3600:
            return {"ok": True, "skipped": True}, 200
        STATE["backup_try"] = time.time()
    raw = make_backup(secrets_too=False)
    name = backup_name()
    to = [o["email"] for o in owners() if not o["email"].endswith(S["GUEST_DOMAIN"])]
    if not to:
        return {"error": "There's no owner email to send it to"}, 400
    big = len(raw) > MAX_EMAIL_ATTACH
    sent = 0
    for addr in to:
        try:
            body = (f"Your daily StockPulse backup from {_now_txt()} is attached ({len(raw) / 1024:.0f} KB).\n\n"
                    "Keep it somewhere safe. It has no passwords in it, so after a restore everyone signs in again with "
                    "'Forgot password'. To restore, open the admin page, go to Backups and choose this file."
                    if not big else "Today's backup is too big to email. Download it from the admin page, under Backups.")
            S["send_email"](addr, f"StockPulse backup {day}", body,
                            S["email_shell"]("Your daily backup", f"<p>{body}</p>"),
                            attachments=None if big else [(name, raw)])
            sent += 1
        except Exception as e:
            S["log_error"](f"backup email: {str(e)[:120]}")
    if sent:
        S["kv_set"]("backup_day", day)
    S["kv_set"]("backup_last", json.dumps({"ts": time.time(), "size": len(raw), "sent": sent, "how": "email"}))
    return ({"ok": True, "sent": sent, "size": len(raw)}, 200) if sent else ({"error": "Couldn't send the backup email. Check the email settings."}, 502)


def restore(data):
    if str(data.get("confirm") or "").strip().upper() != "RESTORE":
        return {"error": "Type RESTORE to confirm"}, 400
    try:
        raw = base64.b64decode(str(data.get("file") or ""), validate=False)
        try:
            raw = gzip.decompress(raw)
        except OSError:
            pass
        b = json.loads(raw)
    except Exception:
        return {"error": "That file isn't a StockPulse backup"}, 400
    if not isinstance(b, dict) or b.get("app") != "stockpulse" or not isinstance(b.get("tables"), dict) or not b["tables"].get("users"):
        return {"error": "That file isn't a StockPulse backup"}, 400
    keep = {r["k"]: r["v"] for r in S["q"]("SELECT k, v FROM kv") if r["k"] in SECRET_KV}

    def work(cur, ph, pg):
        for t in TABLES:
            cur.execute(f"DELETE FROM {t}")
            for r in b["tables"].get(t) or []:
                cols = [c for c in r if COL_RE.match(c)]
                if not cols:
                    continue
                cur.execute(f"INSERT INTO {t} ({', '.join(cols)}) VALUES ({', '.join([ph] * len(cols))})", tuple(r[c] for c in cols))
        have = {r[0] for r in _fetch(cur, "SELECT k FROM kv")}
        for k, v in keep.items():
            if k not in have:
                cur.execute(f"INSERT INTO kv (k, v) VALUES ({ph}, {ph})", (k, v))
        cur.execute("DELETE FROM sessions")
        if pg:
            cur.execute("SELECT setval(pg_get_serial_sequence('users','id'), COALESCE((SELECT MAX(id) FROM users), 1))")

    S["db_tx"](work)
    n = len(b["tables"]["users"])
    return {"ok": True, "users": n, "made": b.get("made"), "secrets": b.get("secrets", True)}, 200


def _fetch(cur, sql):
    cur.execute(sql)
    return cur.fetchall()


def send_test(u):
    if not S["EMAIL_ON"]:
        return {"error": "Email isn't set up yet. Add the email settings in Render first."}, 400
    try:
        S["send_email"](u["email"], "StockPulse test email", "Email is working. Password resets, alerts and backups will now arrive by email.",
                        S["email_shell"]("Email is working", "<p>Password resets, alerts and backups will now arrive by email.</p>"))
    except Exception as e:
        return {"error": f"The email service said: {str(e)[:160]}"}, 502
    return {"ok": True, "to": u["email"]}, 200


# ------------------------------------------------------------------ problem alerts to the owner
def tell_owners(key, title, body):
    for o in owners():
        try:
            S["fire"](o["id"], key, "SYSTEM", "system", title, body, "high")
        except Exception as e:
            S["log_error"](f"owner alert: {str(e)[:100]}")


def _check_problems():
    now = time.time()
    st = S["state"]
    with S["lock"]:
        recent = [t for t in st.get("error_times", []) if now - t < 600]
        last_msg = (st.get("errors") or [{}])[-1].get("msg", "")
    if len(recent) >= 8 and now - STATE["problem"] > 3 * 3600:
        STATE["problem"] = now
        tell_owners(f"sys|errors|{int(now // 3600)}", "StockPulse is having problems",
                    f"{len(recent)} errors in the last 10 minutes. Latest: {last_msg[:160]}. Details are on the admin page, under Recent errors.")
    open_mk = any((m or {}).get("open") for m in (st.get("markets") or {}).values())
    lp = st.get("last_poll")
    if open_mk and lp and now - lp > 20 * 60 and now - STATE["stale"] > 6 * 3600 and now - S["STARTED"] > 30 * 60:
        STATE["stale"] = now
        tell_owners(f"sys|stale|{int(now // 3600)}", "Prices stopped updating",
                    f"No new prices for {int((now - lp) // 60)} minutes while a market is open. The price source may be down; StockPulse keeps retrying.")


def _loop():
    time.sleep(90)
    while True:
        try:
            _check_problems()
            if S["EMAIL_ON"] and datetime.now(timezone.utc).hour >= 2 and owners():
                email_backup()
            _vis_flush()
        except Exception as e:
            S["log_error"](f"ops loop: {str(e)[:120]}")
        time.sleep(300)


# ------------------------------------------------------------------ sign-up funnel: visitors, sign-ups, first stock, coming back
IST = 19800
BOT_RE = re.compile(r"bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|curl|wget|python|"
                    r"java/|go-http|okhttp|axios|monitor|uptime|pingdom|headless|lighthouse|render|cron", re.I)
SOURCES = (("google.", "Google"), ("bing.", "Bing"), ("duckduckgo.", "DuckDuckGo"), ("yahoo.", "Yahoo"),
           ("t.co", "X (Twitter)"), ("twitter.", "X (Twitter)"), ("x.com", "X (Twitter)"), ("facebook.", "Facebook"),
           ("fb.", "Facebook"), ("instagram.", "Instagram"), ("linkedin.", "LinkedIn"), ("lnkd.in", "LinkedIn"),
           ("reddit.", "Reddit"), ("youtube.", "YouTube"), ("whatsapp.", "WhatsApp"), ("telegram.", "Telegram"),
           ("t.me", "Telegram"), ("android.gm", "Gmail"), ("mail.", "Email"))
VIS = {"loaded": False, "day": None, "salt": "", "seen": set(), "hist": {}, "since": None, "dirty": False,
       "flushed": 0.0, "busy": False}
_vlock = threading.Lock()
SEEN = {}


def ist_day(ts=None):
    return int(((time.time() if ts is None else ts) + IST) // 86400)


def _vis_load():
    """Call with _vlock held."""
    if VIS["loaded"]:
        return
    try:
        v = json.loads(S["kv_get"]("visits") or "null") or {}
    except Exception:
        v = {}
    VIS.update(loaded=True, day=v.get("day"), salt=v.get("salt") or "", seen=set(v.get("seen") or []),
               hist=v.get("hist") or {}, since=v.get("since"))


def _vis_roll(day):
    """A new day gets a new random key, and yesterday's scrambled codes are thrown away. Call with _vlock held."""
    if VIS["day"] != day or not VIS["salt"]:
        VIS.update(day=day, salt=secrets.token_hex(16), seen=set(), dirty=True)
        keep = sorted(VIS["hist"], key=int)[-400:]
        VIS["hist"] = {k: VIS["hist"][k] for k in keep}
    if not VIS["since"]:
        VIS["since"] = time.time()


def _source(h):
    host = (urllib.parse.urlparse(h.headers.get("Referer") or "").hostname or "").lower()
    if not host:
        return "Direct or a shared link"
    own = (urllib.parse.urlparse(S.get("SITE_URL") or "").hostname or "").lower()
    if host == own or host in ("localhost", "127.0.0.1") or host.endswith(".onrender.com"):
        return None
    for k, name in SOURCES:
        if k in host:
            return name
    return host[4:] if host.startswith("www.") else host


def visit(h, page):
    """Count a visit to a public page without cookies and without keeping who it was: a scrambled code made from the
    IP address and browser, mixed with a random key that's replaced every day, so each person counts once a day."""
    try:
        ua = h.headers.get("User-Agent") or ""
        if "Mozilla" not in ua or not h.headers.get("Accept-Language") or BOT_RE.search(ua):
            return
        if "prefetch" in (h.headers.get("Sec-Purpose") or h.headers.get("Purpose") or "").lower():
            return
        ip, day = h.client_ip(), ist_day()
        with _vlock:
            _vis_load()
            _vis_roll(day)
            d = VIS["hist"].setdefault(str(day), {"v": 0, "pv": 0, "src": {}, "pg": {}})
            d["pv"] += 1
            d["pg"][page] = d["pg"].get(page, 0) + 1
            key = hashlib.sha256(f"{VIS['salt']}|{ip}|{ua}".encode()).hexdigest()[:16]
            if key not in VIS["seen"]:
                if len(VIS["seen"]) < 50000:
                    VIS["seen"].add(key)
                d["v"] += 1
                src = _source(h)
                if src and (src in d["src"] or len(d["src"]) < 80):
                    d["src"][src] = d["src"].get(src, 0) + 1
            VIS["dirty"] = True
            due = not VIS["busy"] and time.time() - VIS["flushed"] > 60
            if due:
                VIS["busy"] = True
        if due:
            threading.Thread(target=_vis_flush, daemon=True, name="visits").start()
    except Exception as e:
        S["log_error"](f"visit count: {str(e)[:120]}")


def _vis_flush():
    try:
        with _vlock:
            if not VIS["loaded"] or not VIS["dirty"]:
                return
            body = json.dumps({"day": VIS["day"], "salt": VIS["salt"], "seen": sorted(VIS["seen"]), "hist": VIS["hist"],
                               "since": VIS["since"]}, separators=(",", ":"))
            VIS["dirty"] = False
        try:
            S["kv_set"]("visits", body)
        except Exception as e:
            VIS["dirty"] = True
            S["log_error"](f"saving visit counts: {str(e)[:120]}")
    finally:
        VIS["flushed"], VIS["busy"] = time.time(), False


def seen(uid):
    """Note the days someone uses StockPulse (only the day, not what they did), to count who comes back."""
    day = ist_day()
    if SEEN.get(uid) == day:
        return
    SEEN[uid] = day
    try:
        with S["extras"].cfg_lock:
            cfg = S["get_cfg"](uid)
            days = [x for x in (cfg.get("days") or []) if isinstance(x, int)]
            if day not in days:
                cfg["days"] = (days + [day])[-150:]
                S["set_cfg"](uid, cfg)
    except Exception as e:
        SEEN.pop(uid, None)
        S["log_error"](f"noting an active day: {str(e)[:120]}")


def funnel(days=30):
    """Visitors -> tried it -> added a stock -> came back the week after joining, for the owner page."""
    try:
        days = min(max(int(days), 7), 365)
    except (TypeError, ValueError):
        days = 30
    today = ist_day()
    start = today - days + 1
    with _vlock:
        _vis_load()
        hist = {int(k): v for k, v in VIS["hist"].items()}
        since = VIS["since"]
    signins = {}
    for r in S["q"]("SELECT user_id, created FROM sessions"):
        if r["created"]:
            signins.setdefault(r["user_id"], set()).add(ist_day(r["created"]))
    people = []
    for r in S["q"]("SELECT id, email, created, config FROM users"):
        try:
            cfg = json.loads(r["config"] or "{}")
        except ValueError:
            cfg = {}
        jd = ist_day(r["created"] or 0)
        active = {x for x in (cfg.get("days") or []) if isinstance(x, int)} | signins.get(r["id"], set())
        people.append({"day": jd, "guest": str(r["email"]).endswith(S["GUEST_DOMAIN"]),
                       "stock": bool(cfg.get("first_stock") or cfg.get("watchlist") or cfg.get("portfolio")),
                       "back": any(jd + 7 <= a <= jd + 13 for a in active)})

    def group(lo, hi):
        grp = [p for p in people if lo <= p["day"] <= hi]
        ripe = [p for p in grp if p["day"] <= today - 14]   # their whole second week is over
        return {"visitors": sum(hist.get(d, {}).get("v", 0) for d in range(lo, min(hi, today) + 1)),
                "started": len(grp), "accounts": sum(not p["guest"] for p in grp), "stock": sum(p["stock"] for p in grp),
                "ripe": len(ripe), "back": sum(p["back"] for p in ripe)}

    out = group(start, today)
    src, pages, views = {}, {}, 0
    for d in range(start, today + 1):
        h = hist.get(d) or {}
        views += h.get("pv", 0)
        for k, n in (h.get("src") or {}).items():
            src[k] = src.get(k, 0) + n
        for k, n in (h.get("pg") or {}).items():
            pages[k] = pages.get(k, 0) + n
    monday = today - (today + 3) % 7   # day 0 (1 Jan 1970) was a Thursday
    weeks = []
    for i in range(7, -1, -1):
        ws = monday - 7 * i
        weeks.append({"start": ws * 86400 - IST + 43200, **group(ws, ws + 6)})
    daily = [{"day": d * 86400 - IST + 43200, "visitors": hist.get(d, {}).get("v", 0),
              "started": sum(p["day"] == d for p in people)} for d in range(start, today + 1)]
    return {"days": days, **out, "views": views, "sources": sorted(src.items(), key=lambda kv: -kv[1])[:8],
            "pages": sorted(pages.items(), key=lambda kv: -kv[1]), "weeks": weeks, "daily": daily,
            "counting_since": since, "now": time.time()}


# ------------------------------------------------------------------ contact form messages
TOPICS = {"help": "Needs help", "bug": "Something isn't working", "idea": "Idea or feedback", "data": "Data or privacy", "other": "Something else"}


def contact(data, ip, u=None):
    if str(data.get("website", "")).strip() or not S["form_token_ok"](data.get("ft")):
        return {"error": "Please reload the page and try again."}, 400
    key = f"{ip}|contact"
    if S["rate_limited"](key, limit=5, window=3600):
        return {"error": "You've sent a few messages already. Please try again in an hour."}, 429
    name = re.sub(r"\s+", " ", str(data.get("name") or "")).strip()[:60]
    email = str(data.get("email") or "").strip().lower()[:200]
    text = str(data.get("text") or "").strip()[:3000]
    topic = data.get("topic") if data.get("topic") in TOPICS else "other"
    if not name or not S["EMAIL_RE"].match(email) or len(text) < 5:
        return {"error": "Please fill in your name, a valid email and a message."}, 400
    S["login_failures"].setdefault(key, []).append(time.time())
    item = {"id": os.urandom(5).hex(), "ts": time.time(), "name": name, "email": email, "topic": topic, "text": text,
            "uid": u["id"] if u else None, "done": False}
    with _lock:
        items = json.loads(S["kv_get"]("contact_msgs") or "[]")
        items.insert(0, item)
        S["kv_set"]("contact_msgs", json.dumps(items[:300]))
    tell_owners(f"sys|contact|{item['id']}", f"New message: {TOPICS[topic]}", f"From {name} ({email}): {text[:200]}")
    return {"ok": True}, 200


def messages():
    try:
        items = json.loads(S["kv_get"]("contact_msgs") or "[]")
    except Exception:
        items = []
    return {"items": items[:100], "open": sum(1 for i in items if not i.get("done")), "topics": TOPICS}


def message_done(data):
    mid = str(data.get("id") or "")
    with _lock:
        items = json.loads(S["kv_get"]("contact_msgs") or "[]")
        for i in items:
            if i["id"] == mid:
                i["done"] = bool(data.get("done", True))
        S["kv_set"]("contact_msgs", json.dumps(items))
    return messages(), 200


# ------------------------------------------------------------------ getting-started checklist
def start_status(u):
    uid = u["id"]
    cfg = S["get_cfg"](uid)
    wl = [w for w in cfg["watchlist"] if not str(w.get("symbol", "")).startswith("^")]
    paper = cfg.get("paper") or {}
    traded = any(isinstance(a, dict) and a.get("trades") for a in paper.values())
    try:
        push = S["q"]("SELECT COUNT(*) n FROM push_subs WHERE user_id=?", (uid,))[0]["n"] > 0
    except Exception:
        push = False
    guest = S["is_guest"](u)
    steps = []
    if guest:
        steps.append({"key": "save", "title": "Save your account", "text": "Add an email and password so you don't lose your watchlist.", "done": False})
    steps += [
        {"key": "watch", "title": "Add 3 stocks you care about", "text": f"{min(len(wl), 3)} of 3 added. Search by name or ticker.", "done": len(wl) >= 3},
        {"key": "alert", "title": "Set your first price alert", "text": "Open a stock and pick a price you want to hear about.",
         "done": any(w.get("above") or w.get("below") or w.get("rules") for w in cfg["watchlist"])},
        {"key": "notify", "title": "Get alerts on your phone", "text": "Turn on notifications, Telegram or email alerts.",
         "done": push or bool(cfg.get("telegram_chat")) or (not guest and cfg["settings"].get("email_alerts", "off") != "off")},
        {"key": "paper", "title": "Make a practice trade", "text": "Buy a stock with pretend money to see how it works.", "done": traded},
        {"key": "friend", "title": "Add a friend", "text": "Compete in a league and send each other gifts.", "done": bool(cfg.get("friends"))},
    ]
    done = sum(1 for s in steps if s["done"])
    new = time.time() - float(u.get("created") or 0) < 30 * 86400
    show = not cfg.get("start_hidden") and done < len(steps) and (new or done < 3)
    return {"steps": steps, "done": done, "total": len(steps), "show": show}


def start_hide(uid):
    with S["extras"].cfg_lock:
        cfg = S["get_cfg"](uid)
        cfg["start_hidden"] = True
        S["set_cfg"](uid, cfg)
    return {"ok": True}
