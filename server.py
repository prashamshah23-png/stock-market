"""
StockPulse - stock alert engine + website with user accounts.
Pure Python standard library (SQLite for storage). Run:  python server.py   then open http://localhost:8765

Data: Yahoo Finance public chart endpoints. This tool only WATCHES and NOTIFIES.
It never places trades. Signals are technical indicators for information only - not financial advice.

Env vars (optional): PORT (default 8765), HOST (default 127.0.0.1), STOCKPULSE_DATA (data folder).
"""
import json, os, sys, time, threading, queue, subprocess, traceback, random, re
import sqlite3, hashlib, hmac, secrets
import urllib.request, urllib.parse, urllib.error
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from http.cookies import SimpleCookie
from datetime import datetime, timezone

def _arg(name):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv and sys.argv.index(name) + 1 < len(sys.argv) else None


ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = _arg("--data") or os.environ.get("STOCKPULSE_DATA") or os.path.join(ROOT, "data")
PUBLIC = os.path.join(ROOT, "public")
os.makedirs(DATA, exist_ok=True)
DB_PATH = os.path.join(DATA, "stockpulse.db")
LEGACY_CONFIG = os.path.join(DATA, "config.json")
LEGACY_ALERTS = os.path.join(DATA, "alerts.json")
PORT = int(_arg("--port") or os.environ.get("PORT", "8765"))
HOST = os.environ.get("HOST", "127.0.0.1")
SIGNUP_CODE = os.environ.get("SIGNUP_CODE", "").strip()     # if set, new accounts need this invite code
PUBLIC_URL = os.environ.get("PUBLIC_URL", "").rstrip("/")    # e.g. https://stockpulse.up.railway.app
CLOUD = HOST not in ("127.0.0.1", "localhost") or bool(PUBLIC_URL)
TOASTS_AVAILABLE = os.name == "nt" and not CLOUD
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"}
COOKIE = "sp_session"
SESSION_DAYS = 30
PBKDF2_ITERS = 310_000

DEFAULT_SETTINGS = {
    "move_pct": 3.0, "spike_pct": 1.5, "drop_from_high_pct": 4.0, "gap_pct": 3.0,
    "rsi_low": 30, "rsi_high": 70, "volume_mult": 2.0, "near_52w_pct": 1.0,
    "poll_open_sec": 60, "poll_closed_sec": 600,
    "desktop_toast": TOASTS_AVAILABLE, "ntfy_topic": "", "quiet": False,
    "scanner_enabled": True, "scanner_notify": True, "min_scanner_score": 3,
}
DEFAULT_WATCH = ["AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "GOOGL", "META", "SPY"]
INDEXES = ["SPY", "QQQ", "DIA", "IWM"]
UNIVERSE = [
    "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "AVGO", "AMD", "NFLX", "ORCL", "CRM", "ADBE",
    "INTC", "QCOM", "MU", "PLTR", "UBER", "SHOP", "COIN", "JPM", "BAC", "GS", "V", "MA", "PYPL", "BRK-B",
    "UNH", "LLY", "JNJ", "PFE", "MRK", "ABBV", "XOM", "CVX", "WMT", "COST", "HD", "NKE", "MCD", "KO", "PEP",
    "DIS", "BA", "CAT", "GE", "SPY", "QQQ", "IWM", "DIA",
]

lock = threading.RLock()
db_lock = threading.RLock()
wake = threading.Event()
clients = []  # list of (user_id, queue.Queue)
state = {"market_data": {}, "quotes": {}, "opportunities": [], "indexes": {},
         "market": {"open": False, "label": "Waiting for data", "next_change": None},
         "last_poll": None, "last_scan": None, "errors": []}
daily_cache = {}
login_failures = {}  # key -> [timestamps]


# =============================================================== database
# Local: SQLite file. Cloud: set DATABASE_URL (Postgres, e.g. Supabase) so data survives restarts.
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
PG = DATABASE_URL.startswith(("postgres://", "postgresql://"))
SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id {pk}, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  pw TEXT NOT NULL, created {real} NOT NULL, config TEXT NOT NULL DEFAULT '{{}}');
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created {real}, expires {real}, agent TEXT);
CREATE TABLE IF NOT EXISTS alerts(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, ts {real}, symbol TEXT, kind TEXT,
  title TEXT, body TEXT, level TEXT, read INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS alerts_user ON alerts(user_id, ts);
CREATE TABLE IF NOT EXISTS fired(user_id INTEGER, key TEXT, ts {real}, PRIMARY KEY(user_id, key))
"""


class Result:
    def __init__(self, rowcount, lastrowid=None):
        self.rowcount, self.lastrowid = rowcount, lastrowid


def _pg_connect():
    import ssl
    import pg8000.dbapi
    user, pw, host, port, dbname = _parse_db_url(DATABASE_URL)
    ctx = ssl.create_default_context()
    # Supabase signs its database certificates with its own root CA; trust it in addition to the usual ones.
    ca = os.path.join(os.path.dirname(os.path.abspath(__file__)), "certs", "supabase-ca.crt")
    if os.path.exists(ca):
        ctx.load_verify_locations(ca)
    if os.environ.get("DB_SSL_NO_VERIFY") == "1":   # still encrypted, but doesn't check the server certificate
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
    return pg8000.dbapi.connect(user=user, password=pw, host=host, port=port, database=dbname,
                                ssl_context=ctx, timeout=20)


def _parse_db_url(url):
    """Parse postgres://user:password@host:port/db, tolerating a raw (un-encoded) password
    that contains @ # / ? : characters: the host is after the LAST @, the user before the FIRST :."""
    rest = url.split("://", 1)[-1]
    userinfo, hostpart = rest.rsplit("@", 1)
    user, _, pw = userinfo.partition(":")
    if re.fullmatch(r"(?:[A-Za-z0-9._~!$&'()*+,;=-]|%[0-9A-Fa-f]{2})*", pw):
        pw = urllib.parse.unquote(pw)     # looks percent-encoded (or plain): decode
    hostport, _, path = hostpart.partition("/")
    dbname = path.split("?", 1)[0] or "postgres"
    host, _, port = hostport.rpartition(":") if ":" in hostport else (hostport, "", "")
    return urllib.parse.unquote(user), pw, host, int(port or 5432), dbname


def _pg_sql(sql):
    sql = sql.replace("%", "%%").replace("?", "%s")
    if sql.lstrip().upper().startswith("INSERT OR IGNORE"):
        sql = sql.replace("INSERT OR IGNORE", "INSERT", 1) + " ON CONFLICT DO NOTHING"
    return sql


if PG:
    db = _pg_connect()
    _c = db.cursor()
    for stmt in SCHEMA.format(pk="SERIAL PRIMARY KEY", real="DOUBLE PRECISION").split(";"):
        if stmt.strip():
            _c.execute(stmt)
    db.commit()
    print("[db] using Postgres", flush=True)
else:
    db = sqlite3.connect(DB_PATH, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.executescript("PRAGMA journal_mode=WAL;" + SCHEMA.format(pk="INTEGER PRIMARY KEY AUTOINCREMENT", real="REAL") + ";")


def _run(sql, args, fetch, returning_id=False):
    global db
    for attempt in range(2):
        try:
            with db_lock:
                if not PG:
                    cur = db.execute(sql, args)
                    if fetch:
                        return [dict(r) for r in cur.fetchall()]
                    db.commit()
                    return Result(cur.rowcount, cur.lastrowid)
                cur = db.cursor()
                cur.execute(_pg_sql(sql) + (" RETURNING id" if returning_id else ""), tuple(args))
                if fetch:
                    cols = [d[0] for d in cur.description]
                    return [dict(zip(cols, row)) for row in cur.fetchall()]
                rid = cur.fetchone()[0] if returning_id else None
                db.commit()
                return Result(cur.rowcount, rid)
        except Exception as e:
            if not PG or attempt == 1:
                raise
            print("[db] reconnecting after error:", e, flush=True)   # dropped cloud connection
            try:
                db.close()
            except Exception:
                pass
            time.sleep(1)
            db = _pg_connect()


def q(sql, args=()):
    return _run(sql, args, True)


def x(sql, args=(), returning_id=False):
    return _run(sql, args, False, returning_id)


# =============================================================== accounts
def hash_pw(pw):
    salt = secrets.token_bytes(16)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, PBKDF2_ITERS)
    return f"pbkdf2_sha256${PBKDF2_ITERS}${salt.hex()}${h.hex()}"


def check_pw(pw, stored):
    try:
        _, iters, salt, h = stored.split("$")
        calc = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), int(iters))
        return hmac.compare_digest(calc.hex(), h)
    except Exception:
        return False


def tok_hash(t):
    return hashlib.sha256(t.encode()).hexdigest()


def new_session(uid, agent, remember=True):
    token = secrets.token_urlsafe(32)
    days = SESSION_DAYS if remember else 1
    x("INSERT INTO sessions VALUES (?,?,?,?,?)", (tok_hash(token), uid, time.time(), time.time() + days * 86400, (agent or "")[:200]))
    return token, (days * 86400 if remember else None)


def user_from_token(token):
    if not token:
        return None
    rows = q("SELECT u.id, u.email, u.name, u.created FROM sessions s JOIN users u ON u.id=s.user_id "
             "WHERE s.token_hash=? AND s.expires>?", (tok_hash(token), time.time()))
    return rows[0] if rows else None


def get_cfg(uid):
    rows = q("SELECT config FROM users WHERE id=?", (uid,))
    cfg = json.loads(rows[0]["config"]) if rows else {}
    cfg.setdefault("watchlist", [{"symbol": s} for s in DEFAULT_WATCH])
    cfg["settings"] = {**DEFAULT_SETTINGS, **cfg.get("settings", {})}
    return cfg


def set_cfg(uid, cfg):
    x("UPDATE users SET config=? WHERE id=?", (json.dumps(cfg), uid))


def all_users():
    return [r["id"] for r in q("SELECT id FROM users")]


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def rate_limited(key):
    now = time.time()
    arr = [t for t in login_failures.get(key, []) if now - t < 600]
    login_failures[key] = arr
    return len(arr) >= 5


def migrate_legacy(uid):
    """Give the first account the watchlist/settings/alerts from the single-user version."""
    if not os.path.exists(LEGACY_CONFIG):
        return
    try:
        with open(LEGACY_CONFIG, encoding="utf-8") as f:
            old = json.load(f)
        set_cfg(uid, {"watchlist": old.get("watchlist", []), "settings": {**DEFAULT_SETTINGS, **old.get("settings", {})}})
        if os.path.exists(LEGACY_ALERTS):
            with open(LEGACY_ALERTS, encoding="utf-8") as f:
                for a in json.load(f).get("alerts", []):
                    x("INSERT OR IGNORE INTO alerts VALUES (?,?,?,?,?,?,?,?,?)", (a["id"], uid, a["ts"], a["symbol"], a["kind"],
                      a["title"], a["body"], a["level"], 1 if a.get("read") else 0))
            os.replace(LEGACY_ALERTS, LEGACY_ALERTS + ".migrated")
        os.replace(LEGACY_CONFIG, LEGACY_CONFIG + ".migrated")
        print(f"[migrate] old watchlist + alerts moved into account {uid}", flush=True)
    except Exception as e:
        print("[migrate] failed:", e, flush=True)


# =============================================================== market data
def http_json(url, timeout=15):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def yf_chart(sym, rng, interval):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range={rng}&interval={interval}&includePrePost=false"
    for attempt in range(3):
        try:
            j = http_json(url)
            res = (j.get("chart") or {}).get("result")
            if not res:
                err = (j.get("chart") or {}).get("error") or {}
                raise ValueError(err.get("description") or "No data for symbol")
            return res[0]
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise ValueError("Unknown symbol")
            if attempt == 2:
                raise
            time.sleep(2 + attempt * 3)
        except (urllib.error.URLError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep(2)


def bars(res):
    ts = res.get("timestamp") or []
    qd = ((res.get("indicators") or {}).get("quote") or [{}])[0]
    col = lambda k: qd.get(k) or [None] * len(ts)
    o, h, l, c, v = col("open"), col("high"), col("low"), col("close"), col("volume")
    out = []
    for i, t in enumerate(ts):
        if c[i] is None:
            continue
        out.append({"t": t, "o": o[i] if o[i] is not None else c[i], "h": h[i] if h[i] is not None else c[i],
                    "l": l[i] if l[i] is not None else c[i], "c": c[i], "v": v[i] or 0})
    return out


def sma(vals, n):
    return sum(vals[-n:]) / n if len(vals) >= n else None


def sma_series(vals, n):
    out, s = [], 0.0
    for i, v in enumerate(vals):
        s += v
        if i >= n:
            s -= vals[i - n]
        out.append(round(s / n, 4) if i >= n - 1 else None)
    return out


def rsi(closes, n=14):
    if len(closes) < n + 1:
        return None
    gains = losses = 0.0
    for i in range(1, n + 1):
        d = closes[i] - closes[i - 1]
        gains += max(d, 0); losses += max(-d, 0)
    ag, al = gains / n, losses / n
    for i in range(n + 1, len(closes)):
        d = closes[i] - closes[i - 1]
        ag = (ag * (n - 1) + max(d, 0)) / n
        al = (al * (n - 1) + max(-d, 0)) / n
    return 100.0 if al == 0 else 100 - 100 / (1 + ag / al)


def get_daily(sym, max_age=900):
    c = daily_cache.get(sym)
    if c and time.time() - c[0] < max_age:
        return c[1]
    res = yf_chart(sym, "2y", "1d")
    parsed = {"bars": bars(res), "meta": res.get("meta", {})}
    daily_cache[sym] = (time.time(), parsed)
    return parsed


def analyze_daily(daily, price=None, session_start=None):
    b = list(daily["bars"])
    if not b:
        return {}
    closes = [x_["c"] for x_ in b]
    vols = [x_["v"] for x_ in b]
    today_bar = None
    if session_start and b[-1]["t"] >= session_start - 3600:
        today_bar = b[-1]
        hist_closes, hist_vols = closes[:-1], vols[:-1]
    else:
        hist_closes, hist_vols = closes, vols
    live = hist_closes + [price if price is not None else closes[-1]]
    yr = b[-252:]
    highs = [x_["h"] for x_ in yr] + ([price] if price else [])
    lows = [x_["l"] for x_ in yr] + ([price] if price else [])
    cross = None
    if len(live) > 206:
        for k in range(5):
            a50, a200 = sma(live[:len(live) - k], 50), sma(live[:len(live) - k], 200)
            b50, b200 = sma(live[:len(live) - k - 1], 50), sma(live[:len(live) - k - 1], 200)
            if a50 > a200 and b50 <= b200:
                cross = ("golden", k); break
            if a50 < a200 and b50 >= b200:
                cross = ("death", k); break
    recent = hist_vols[-20:]
    return {
        "rsi": rsi(live[-120:]), "sma50": sma(live, 50), "sma200": sma(live, 200), "cross": cross,
        "avg_vol": sum(recent) / max(1, len(recent)), "high52": max(highs), "low52": min(lows),
        "today_open": today_bar["o"] if today_bar else None,
        "chg_5d": (live[-1] / live[-6] - 1) * 100 if len(live) > 6 else None,
        "chg_1m": (live[-1] / live[-22] - 1) * 100 if len(live) > 22 else None,
    }


def fetch_market(sym):
    """One fetch per symbol, shared by every user watching it."""
    intr = yf_chart(sym, "1d", "5m")
    meta = intr.get("meta", {})
    ib = bars(intr)
    price = meta.get("regularMarketPrice") or (ib[-1]["c"] if ib else None)
    prev = meta.get("chartPreviousClose") or meta.get("previousClose")
    tp = (meta.get("currentTradingPeriod") or {}).get("regular") or {}
    s0, s1 = tp.get("start"), tp.get("end")
    ind = analyze_daily(get_daily(sym), price, s0)
    now = time.time()
    return {
        "symbol": sym, "name": meta.get("shortName") or meta.get("longName") or sym,
        "currency": meta.get("currency", "USD"), "exchange": meta.get("fullExchangeName") or meta.get("exchangeName"),
        "price": price, "prev_close": prev, "change": (price - prev) if price and prev else 0,
        "change_pct": (price / prev - 1) * 100 if price and prev else 0.0,
        "day_high": meta.get("regularMarketDayHigh") or (max(b["h"] for b in ib) if ib else price),
        "day_low": meta.get("regularMarketDayLow") or (min(b["l"] for b in ib) if ib else price),
        "open": ind.get("today_open"), "volume": meta.get("regularMarketVolume") or sum(b["v"] for b in ib),
        "avg_vol": ind.get("avg_vol"), "high52": ind.get("high52"), "low52": ind.get("low52"),
        "rsi": ind.get("rsi"), "sma50": ind.get("sma50"), "sma200": ind.get("sma200"),
        "chg_5d": ind.get("chg_5d"), "chg_1m": ind.get("chg_1m"),
        "spark": [round(b["c"], 4) for b in ib],
        "session": {"start": s0, "end": s1, "open": bool(s0 and s1 and s0 <= now < s1)},
        "updated": now, "error": None,
        "_cross": ind.get("cross"), "_ib": ib,
        "_day": datetime.fromtimestamp(ib[-1]["t"] if ib else now, timezone.utc).strftime("%Y-%m-%d"),
    }


# =============================================================== notifications
def send_to_user(uid, event, data):
    msg = f"event: {event}\ndata: {json.dumps(data)}\n\n"
    for cuid, cq in list(clients):
        if cuid == uid:
            try:
                cq.put_nowait(msg)
            except Exception:
                pass


TOAST_PS = r"""
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] > $null
$t = [Security.SecurityElement]::Escape($env:SP_TITLE); $b = [Security.SecurityElement]::Escape($env:SP_BODY)
$xml = "<toast launch='http://localhost:$env:SP_PORT' activationType='protocol'><visual><binding template='ToastGeneric'><text>$t</text><text>$b</text></binding></visual><audio src='ms-winsoundevent:Notification.Default'/></toast>"
$x = New-Object Windows.Data.Xml.Dom.XmlDocument; $x.LoadXml($xml)
$n = [Windows.UI.Notifications.ToastNotification]::new($x)
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe').Show($n)
"""


def desktop_toast(title, body):
    if os.name != "nt":
        return
    env = {**os.environ, "SP_TITLE": title, "SP_BODY": body, "SP_PORT": str(PORT)}
    try:
        subprocess.Popen(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", TOAST_PS],
                         env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                         creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except Exception:
        pass


def ntfy_push(topic, title, body, level):
    try:
        prio = {"high": "high", "opportunity": "default", "info": "low"}.get(level, "default")
        tags = {"high": "rotating_light", "opportunity": "chart_with_upwards_trend", "info": "bell"}.get(level, "bell")
        headers = {"Title": title.encode("ascii", "ignore").decode(), "Priority": prio, "Tags": tags}
        if PUBLIC_URL:
            headers["Click"] = PUBLIC_URL
        req = urllib.request.Request("https://ntfy.sh/" + urllib.parse.quote(topic.strip()), data=body.encode("utf-8"),
                                     method="POST", headers=headers)
        urllib.request.urlopen(req, timeout=10).read()
    except Exception as e:
        log_error(f"Phone push failed: {e}")


def fire(uid, key, symbol, kind, title, body, level="info", permanent=False, settings=None):
    k = ("T|" if permanent else "") + key
    cur = x("INSERT OR IGNORE INTO fired VALUES (?,?,?)", (uid, k, time.time()))
    if cur.rowcount == 0:
        return False
    a = {"id": f"{int(time.time()*1000)}{random.randint(100,999)}", "ts": time.time(), "symbol": symbol, "kind": kind,
         "title": title, "body": body, "level": level, "read": False}
    x("INSERT INTO alerts VALUES (?,?,?,?,?,?,?,?,0)", (a["id"], uid, a["ts"], symbol, kind, title, body, level))
    send_to_user(uid, "alert", a)
    s = settings or get_cfg(uid)["settings"]
    if not s.get("quiet"):
        if s.get("desktop_toast") and TOASTS_AVAILABLE:
            desktop_toast(title, body)
        if s.get("ntfy_topic"):
            threading.Thread(target=ntfy_push, args=(s["ntfy_topic"], title, body, level), daemon=True).start()
    print(f"[alert u{uid}] {title} - {body}", flush=True)
    return True


def log_error(msg):
    with lock:
        state["errors"] = (state["errors"] + [{"ts": time.time(), "msg": msg}])[-20:]
    print("[error]", msg, flush=True)


# =============================================================== alert rules (per user)
def fmt(p):
    return f"${p:,.2f}" if p is not None else "-"


def evaluate(uid, item, m, s):
    sym = m["symbol"]
    snap = {k: v for k, v in m.items() if not k.startswith("_")}
    sig = snap["signals"] = []
    price, prev, chg, day = m["price"], m["prev_close"], m["change_pct"], m["_day"]
    ib, is_open = m["_ib"], m["session"]["open"]
    F = lambda *a, **kw: fire(uid, *a, settings=s, **kw)
    if price is None:
        return snap

    if item.get("above") and price >= float(item["above"]):
        F(f"{sym}|above|{item['above']}", sym, "target", f"{sym} hit your {fmt(float(item['above']))} target",
          f"Now {fmt(price)} ({chg:+.2f}% today)", "high", permanent=True)
    if item.get("below") and price <= float(item["below"]):
        F(f"{sym}|below|{item['below']}", sym, "target", f"{sym} fell to your {fmt(float(item['below']))} level",
          f"Now {fmt(price)} ({chg:+.2f}% today)", "high", permanent=True)
    if item.get("shares") and item.get("cost"):
        sh, cost = float(item["shares"]), float(item["cost"])
        pnl_pct = (price / cost - 1) * 100
        snap["position"] = {"shares": sh, "cost": cost, "value": sh * price, "pnl": sh * (price - cost),
                            "pnl_pct": pnl_pct, "day_pnl": sh * (price - prev) if prev else 0}
        if item.get("stop_pct") and pnl_pct <= -abs(float(item["stop_pct"])):
            F(f"{sym}|stop|{day}", sym, "position", f"{sym} reached your stop-loss level",
              f"Position {pnl_pct:+.1f}% ({fmt(price)} vs cost {fmt(cost)})", "high")
        if item.get("take_pct") and pnl_pct >= abs(float(item["take_pct"])):
            F(f"{sym}|take|{day}", sym, "position", f"{sym} reached your take-profit level",
              f"Position {pnl_pct:+.1f}% ({fmt(price)} vs cost {fmt(cost)})", "high")
    if not ib:
        return snap

    step = float(s["move_pct"])
    if step > 0 and int(abs(chg) // step) >= 1:
        n = int(abs(chg) // step)
        F(f"{sym}|move|{'up' if chg > 0 else 'down'}|{n}|{day}", sym, "move",
          f"{sym} {'up' if chg > 0 else 'down'} {chg:+.2f}% today",
          f"{fmt(price)}, crossed {'+' if chg > 0 else '-'}{n*step:g}% (prev close {fmt(prev)})", "high" if chg < 0 else "info")
        sig.append({"t": f"{chg:+.1f}% day", "c": "up" if chg > 0 else "down"})
    if is_open and len(ib) >= 4:
        ref = ib[-4]["c"]
        sp = (ib[-1]["c"] / ref - 1) * 100
        if abs(sp) >= float(s["spike_pct"]):
            F(f"{sym}|spike|{int(ib[-1]['t'] // 1800)}", sym, "spike",
              f"{sym} {'surging' if sp > 0 else 'dropping fast'}: {sp:+.2f}% in 15 min", f"{fmt(ref)} to {fmt(ib[-1]['c'])}", "high")
            sig.append({"t": f"{sp:+.1f}% in 15m", "c": "up" if sp > 0 else "down"})
    if is_open and m["day_high"]:
        dd = (price / m["day_high"] - 1) * 100
        if dd <= -float(s["drop_from_high_pct"]):
            F(f"{sym}|ddhigh|{day}", sym, "drop", f"{sym} down {dd:.1f}% from today's high",
              f"High {fmt(m['day_high'])}, now {fmt(price)}", "high")
    if m["open"] and prev:
        gp = (m["open"] / prev - 1) * 100
        if abs(gp) >= float(s["gap_pct"]):
            F(f"{sym}|gap|{day}", sym, "gap", f"{sym} gapped {'up' if gp > 0 else 'down'} {gp:+.1f}% at the open",
              f"Open {fmt(m['open'])} vs prev close {fmt(prev)}", "info")
            sig.append({"t": f"Gap {gp:+.1f}%", "c": "up" if gp > 0 else "down"})
    r = m["rsi"]
    if r is not None:
        if r <= float(s["rsi_low"]):
            F(f"{sym}|rsilow|{day}", sym, "rsi", f"{sym} is oversold (RSI {r:.0f})",
              f"RSI(14) under {s['rsi_low']:g} at {fmt(price)}. Possible bounce setup.", "opportunity")
            sig.append({"t": f"Oversold · RSI {r:.0f}", "c": "signal"})
        elif r >= float(s["rsi_high"]):
            F(f"{sym}|rsihigh|{day}", sym, "rsi", f"{sym} is overbought (RSI {r:.0f})",
              f"RSI(14) over {s['rsi_high']:g} at {fmt(price)}. Stretched; pullback risk.", "info")
            sig.append({"t": f"Overbought · RSI {r:.0f}", "c": "neutral"})
    near = float(s["near_52w_pct"])
    if m["high52"] and price >= m["high52"] * (1 - near / 100):
        F(f"{sym}|52h|{day}", sym, "52w", f"{sym} at a 52-week high", f"{fmt(price)} vs 52-week high {fmt(m['high52'])}", "opportunity")
        sig.append({"t": "52-week high", "c": "up"})
    if m["low52"] and price <= m["low52"] * (1 + near / 100):
        F(f"{sym}|52l|{day}", sym, "52w", f"{sym} at a 52-week low", f"{fmt(price)} vs 52-week low {fmt(m['low52'])}", "high")
        sig.append({"t": "52-week low", "c": "down"})
    if m["_cross"]:
        kind, ago = m["_cross"]
        F(f"{sym}|{kind}|{day}", sym, "cross", f"{sym} {kind} cross",
          f"50-day average crossed {'above' if kind == 'golden' else 'below'} the 200-day"
          + (" today" if ago == 0 else f" {ago} session(s) ago"), "opportunity" if kind == "golden" else "high")
        sig.append({"t": "Golden cross" if kind == "golden" else "Death cross", "c": "signal" if kind == "golden" else "down"})
    ss = m["session"]
    if is_open and m["avg_vol"] and m["volume"] and ss["start"] and ss["end"]:
        frac = (time.time() - ss["start"]) / max(1, ss["end"] - ss["start"])
        if frac > 0.08:
            mult = (m["volume"] / frac) / m["avg_vol"]
            snap["rel_vol"] = mult
            if mult >= float(s["volume_mult"]):
                F(f"{sym}|vol|{day}", sym, "volume", f"{sym} trading on unusual volume ({mult:.1f}x)",
                  f"Projected {m['volume']/frac/1e6:.1f}M vs avg {m['avg_vol']/1e6:.1f}M, price {chg:+.2f}%", "info")
                sig.append({"t": f"Volume {mult:.1f}x", "c": "neutral"})
    if m["sma200"]:
        snap["trend"] = "up" if price > m["sma200"] else "down"
    return snap


# =============================================================== scanner
def scan_symbol(sym):
    md = state["market_data"].get(sym)
    d = get_daily(sym, max_age=1800)
    meta = d["meta"]
    price = (md or {}).get("price") or meta.get("regularMarketPrice")
    tp = (meta.get("currentTradingPeriod") or {}).get("regular") or {}
    ind = analyze_daily(d, price, tp.get("start"))
    b = d["bars"]
    if not price or not ind.get("sma200"):
        return None
    prev = (md or {}).get("prev_close") or (b[-2]["c"] if len(b) > 1 else None)
    day_chg = (price / prev - 1) * 100 if prev else 0
    r, s50, s200 = ind["rsi"], ind["sma50"], ind["sma200"]
    setups, score, up = [], 0, price > s200
    if up and r is not None and r < 35:
        setups.append("Oversold dip in a long-term uptrend"); score += 3
    if up and s50 > s200 and abs(price / s50 - 1) < 0.02:
        setups.append("Pullback to the 50-day average in an uptrend"); score += 2
    if price >= ind["high52"] * 0.99 and (ind["chg_5d"] or 0) > 0:
        setups.append("Breaking out near its 52-week high"); score += 2
    if ind.get("cross") and ind["cross"][0] == "golden":
        setups.append("Fresh golden cross (50-day over 200-day)"); score += 3
    if up and day_chg <= -4:
        setups.append(f"Sharp {day_chg:.1f}% drop inside an uptrend"); score += 2
    if r is not None and r < 30:
        setups.append(f"Deeply oversold (RSI {r:.0f})"); score += 1
    if price <= ind["low52"] * 1.05:
        setups.append("Near its 52-week low (high risk)"); score += 1
    if r is not None and r > 75:
        score -= 2
    if not setups:
        return None
    return {"symbol": sym, "name": meta.get("shortName") or sym, "price": price, "day_chg": day_chg, "rsi": r,
            "trend": "up" if up else "down", "chg_1m": ind["chg_1m"], "setups": setups, "score": score, "ts": time.time()}


def run_scanner():
    users = all_users()
    watched = set()
    for uid in users:
        watched |= {w["symbol"] for w in get_cfg(uid)["watchlist"]}
    found = []
    for sym in dict.fromkeys(UNIVERSE + sorted(watched)):
        try:
            r = scan_symbol(sym)
            if r:
                found.append(r)
        except Exception:
            pass
        time.sleep(0.25)
    found.sort(key=lambda o: (-o["score"], o["rsi"] or 50))
    with lock:
        state["opportunities"] = found
        state["last_scan"] = time.time()
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for uid in users:
        s = get_cfg(uid)["settings"]
        if s.get("scanner_enabled") and s.get("scanner_notify"):
            for o in found:
                if o["score"] >= int(s.get("min_scanner_score", 3)):
                    fire(uid, f"{o['symbol']}|scan|{'|'.join(o['setups'])}|{day}", o["symbol"], "opportunity",
                         f"New setup: {o['symbol']}, {o['setups'][0].lower()}",
                         f"{fmt(o['price'])} ({o['day_chg']:+.1f}% today), RSI {o['rsi']:.0f}, score {o['score']}",
                         "opportunity", settings=s)
        send_to_user(uid, "state", public_state(uid))


# =============================================================== engine
def poll_all():
    users = all_users()
    cfgs = {uid: get_cfg(uid) for uid in users}
    watchers = {}
    for uid, cfg in cfgs.items():
        for item in cfg["watchlist"]:
            watchers.setdefault(item["symbol"], []).append((uid, item))
    any_open, nxt = False, None
    for sym in dict.fromkeys(INDEXES + list(watchers)):
        try:
            m = fetch_market(sym)
            with lock:
                state["market_data"][sym] = m
                if sym in INDEXES:
                    state["indexes"][sym] = {k: m[k] for k in ("symbol", "name", "price", "change_pct", "spark", "prev_close")}
            ss = m["session"]
            if ss["open"]:
                any_open = True
            if ss["start"] and ss["end"]:
                nxt = ss["end"] if ss["open"] else (ss["start"] if ss["start"] > time.time() else nxt)
            for uid, item in watchers.get(sym, []):
                snap = evaluate(uid, item, m, cfgs[uid]["settings"])
                with lock:
                    state["quotes"].setdefault(uid, {})[sym] = snap
        except Exception as e:
            for uid, _ in watchers.get(sym, []):
                with lock:
                    old = state["quotes"].setdefault(uid, {}).get(sym, {"symbol": sym, "name": sym})
                    old["error"] = str(e)
                    state["quotes"][uid][sym] = old
            log_error(f"{sym}: {e}")
        time.sleep(0.15)
    with lock:
        state["market"] = {"open": any_open, "label": "Market open" if any_open else "Market closed", "next_change": nxt}
        state["last_poll"] = time.time()
    for uid in users:
        send_to_user(uid, "state", public_state(uid))
    return any_open


def engine():
    last_scan = 0
    while True:
        try:
            is_open = poll_all()
        except Exception:
            traceback.print_exc(); is_open = False
        users = all_users()
        s = get_cfg(users[0])["settings"] if users else DEFAULT_SETTINGS
        if users and time.time() - last_scan > (900 if is_open else 3600):
            last_scan = time.time()
            threading.Thread(target=lambda: _safe(run_scanner), daemon=True).start()
        x("DELETE FROM fired WHERE ts<? AND key NOT LIKE 'T|%'", (time.time() - 10 * 86400,))
        x("DELETE FROM sessions WHERE expires<?", (time.time(),))
        x("DELETE FROM alerts WHERE ts<?", (time.time() - 60 * 86400,))   # keep 60 days of alert history
        wake.wait(max(30, int(s["poll_open_sec"] if is_open else s["poll_closed_sec"])))
        wake.clear()


def _safe(fn):
    try:
        fn()
    except Exception:
        traceback.print_exc()


def public_state(uid):
    cfg = get_cfg(uid)
    unread = q("SELECT COUNT(*) n FROM alerts WHERE user_id=? AND read=0", (uid,))[0]["n"]
    with lock:
        uq = state["quotes"].get(uid, {})
        return {
            "watchlist": cfg["watchlist"], "settings": cfg["settings"],
            "quotes": [uq.get(w["symbol"], {"symbol": w["symbol"], "name": w["symbol"], "loading": True}) for w in cfg["watchlist"]],
            "opportunities": state["opportunities"], "indexes": [state["indexes"][s] for s in INDEXES if s in state["indexes"]],
            "market": state["market"], "last_poll": state["last_poll"], "last_scan": state["last_scan"],
            "unread": unread, "errors": state["errors"][-5:],
        }


# =============================================================== http
STATIC = {"/": ("index.html", "text/html; charset=utf-8"), "/index.html": ("index.html", "text/html; charset=utf-8"),
          "/app.js": ("app.js", "text/javascript; charset=utf-8"), "/styles.css": ("styles.css", "text/css; charset=utf-8"),
          "/manifest.json": ("manifest.json", "application/manifest+json"), "/icon.svg": ("icon.svg", "image/svg+xml")}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    # ---- helpers
    def send_json(self, obj, code=200, cookie=None):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not n or n > 100_000:
            return {}
        try:
            return json.loads(self.rfile.read(n))
        except Exception:
            return {}

    def token(self):
        c = SimpleCookie(self.headers.get("Cookie") or "")
        return c[COOKIE].value if COOKIE in c else None

    def user(self):
        return user_from_token(self.token())

    def https(self):
        return self.headers.get("X-Forwarded-Proto", "").split(",")[0].strip() == "https" or PUBLIC_URL.startswith("https://")

    def cookie(self, token, max_age):
        base = f"{COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax" + ("; Secure" if self.https() else "")
        return base + (f"; Max-Age={max_age}" if max_age is not None else "")

    def client_ip(self):
        # behind a cloud proxy the real visitor IP is the first X-Forwarded-For entry
        fwd = self.headers.get("X-Forwarded-For") if CLOUD else None
        return fwd.split(",")[0].strip() if fwd else self.client_address[0]

    # ---- routes
    def do_GET(self):
        p = urllib.parse.urlparse(self.path)
        path, qs = p.path, urllib.parse.parse_qs(p.query)
        try:
            if path in STATIC:
                return self.static(*STATIC[path])
            if path == "/healthz":
                return self.send_json({"ok": True, "users": len(all_users()), "last_poll": state["last_poll"]})
            if path == "/api/auth/config":
                return self.send_json({"invite_required": bool(SIGNUP_CODE), "desktop_toasts": TOASTS_AVAILABLE, "cloud": CLOUD})
            if path == "/api/auth/me":
                u = self.user()
                return self.send_json({"user": u}) if u else self.send_json({"user": None}, 401)
            u = self.user()
            if not u:
                return self.send_json({"error": "Please sign in"}, 401)
            uid = u["id"]
            if path == "/api/state":
                return self.send_json(public_state(uid))
            if path == "/api/alerts":
                return self.send_json(q("SELECT id, ts, symbol, kind, title, body, level, read FROM alerts WHERE user_id=? "
                                        "ORDER BY ts DESC LIMIT 300", (uid,)))
            if path == "/api/stream":
                return self.stream(uid)
            if path.startswith("/api/history/"):
                return self.history(urllib.parse.unquote(path.rsplit("/", 1)[1]).upper(), (qs.get("range") or ["1y"])[0])
            if path == "/api/search":
                j = http_json("https://query1.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode(
                    {"q": (qs.get("q") or [""])[0], "quotesCount": 8, "newsCount": 0}))
                return self.send_json([{"symbol": r.get("symbol"), "name": r.get("shortname") or r.get("longname") or "",
                                        "exch": r.get("exchDisp", ""), "type": r.get("typeDisp", "")}
                                       for r in j.get("quotes", []) if r.get("symbol") and
                                       r.get("quoteType") in ("EQUITY", "ETF", "INDEX", "MUTUALFUND", "CRYPTOCURRENCY")])
            if path.startswith("/api/news/"):
                sym = urllib.parse.unquote(path.rsplit("/", 1)[1])
                j = http_json("https://query1.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode(
                    {"q": sym, "quotesCount": 0, "newsCount": 8}))
                return self.send_json([{"title": n.get("title"), "link": n.get("link"), "publisher": n.get("publisher"),
                                        "ts": n.get("providerPublishTime")} for n in j.get("news", [])])
            self.send_json({"error": "Not found"}, 404)
        except Exception as e:
            self.send_json({"error": str(e)}, 500)

    def history(self, sym, rng):
        if rng == "5d":
            b = bars(yf_chart(sym, "5d", "15m")); c = [r["c"] for r in b]
            return self.send_json({"t": [r["t"] for r in b], "c": c, "sma50": [None] * len(c), "sma200": [None] * len(c)})
        if rng == "5y":
            b = bars(yf_chart(sym, "5y", "1wk")); c = [r["c"] for r in b]
            return self.send_json({"t": [r["t"] for r in b], "c": c, "sma50": sma_series(c, 10), "sma200": sma_series(c, 40)})
        full = get_daily(sym)["bars"]
        n = {"1mo": 22, "6mo": 126}.get(rng, 252)
        b = full[-n:]
        c_full = [r["c"] for r in full]
        off = len(full) - len(b)
        return self.send_json({"t": [r["t"] for r in b], "c": [r["c"] for r in b],
                               "sma50": sma_series(c_full, 50)[off:], "sma200": sma_series(c_full, 200)[off:]})

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        # CSRF guard: browsers can't send this header cross-site without a CORS preflight, which we never allow.
        if self.headers.get("X-StockPulse") != "1":
            return self.send_json({"error": "Bad request"}, 403)
        data = self.body()
        try:
            if path.startswith("/api/auth/"):
                return self.auth(path, data)
            u = self.user()
            if not u:
                return self.send_json({"error": "Please sign in"}, 401)
            return self.app_post(u, path, data)
        except Exception as e:
            traceback.print_exc()
            self.send_json({"error": str(e)}, 500)

    def auth(self, path, data):
        if path == "/api/auth/signup":
            name = str(data.get("name", "")).strip()[:60]
            email = str(data.get("email", "")).strip().lower()[:200]
            pw = str(data.get("password", ""))
            if not name:
                return self.send_json({"error": "Enter your name", "field": "name"}, 400)
            if not EMAIL_RE.match(email):
                return self.send_json({"error": "Enter a valid email address", "field": "email"}, 400)
            if len(pw) < 8:
                return self.send_json({"error": "Use at least 8 characters", "field": "password"}, 400)
            if SIGNUP_CODE and not hmac.compare_digest(str(data.get("invite", "")).strip(), SIGNUP_CODE):
                key = f"{self.client_ip()}|invite"
                if rate_limited(key):
                    return self.send_json({"error": "Too many attempts. Try again in 10 minutes."}, 429)
                login_failures.setdefault(key, []).append(time.time())
                return self.send_json({"error": "That invite code isn't right", "field": "invite"}, 403)
            if q("SELECT 1 FROM users WHERE email=?", (email,)):
                return self.send_json({"error": "An account with this email already exists", "field": "email"}, 409)
            first = not all_users()
            cur = x("INSERT INTO users(email, name, pw, created, config) VALUES (?,?,?,?,?)",
                    (email, name, hash_pw(pw), time.time(), json.dumps({"watchlist": [{"symbol": s} for s in DEFAULT_WATCH]})),
                    returning_id=PG)
            uid = cur.lastrowid
            if first:
                migrate_legacy(uid)
            token, age = new_session(uid, self.headers.get("User-Agent"), True)
            wake.set()
            return self.send_json({"user": user_from_token(token)}, cookie=self.cookie(token, age))
        if path == "/api/auth/login":
            email = str(data.get("email", "")).strip().lower()
            pw = str(data.get("password", ""))
            key = f"{self.client_ip()}|{email}"
            if rate_limited(key):
                return self.send_json({"error": "Too many attempts. Try again in 10 minutes."}, 429)
            rows = q("SELECT id, pw FROM users WHERE email=?", (email,))
            if not rows or not check_pw(pw, rows[0]["pw"]):
                login_failures.setdefault(key, []).append(time.time())
                return self.send_json({"error": "Email or password is incorrect"}, 401)
            login_failures.pop(key, None)
            token, age = new_session(rows[0]["id"], self.headers.get("User-Agent"), bool(data.get("remember", True)))
            return self.send_json({"user": user_from_token(token)}, cookie=self.cookie(token, age))
        if path == "/api/auth/logout":
            t = self.token()
            if t:
                x("DELETE FROM sessions WHERE token_hash=?", (tok_hash(t),))
            return self.send_json({"ok": True}, cookie=self.cookie("", 0))
        return self.send_json({"error": "Not found"}, 404)

    def app_post(self, u, path, data):
        uid = u["id"]
        if path == "/api/account":
            name = str(data.get("name", "")).strip()[:60]
            if not name:
                return self.send_json({"error": "Name can't be empty"}, 400)
            x("UPDATE users SET name=? WHERE id=?", (name, uid))
            return self.send_json({"user": {**u, "name": name}})
        if path == "/api/account/password":
            row = q("SELECT pw FROM users WHERE id=?", (uid,))[0]
            if not check_pw(str(data.get("current", "")), row["pw"]):
                return self.send_json({"error": "Current password is incorrect", "field": "current"}, 400)
            if len(str(data.get("new", ""))) < 8:
                return self.send_json({"error": "Use at least 8 characters", "field": "new"}, 400)
            x("UPDATE users SET pw=? WHERE id=?", (hash_pw(str(data["new"])), uid))
            x("DELETE FROM sessions WHERE user_id=? AND token_hash<>?", (uid, tok_hash(self.token())))
            return self.send_json({"ok": True})
        if path == "/api/account/logout-all":
            x("DELETE FROM sessions WHERE user_id=?", (uid,))
            return self.send_json({"ok": True}, cookie=self.cookie("", 0))
        if path == "/api/account/delete":
            row = q("SELECT pw FROM users WHERE id=?", (uid,))[0]
            if not check_pw(str(data.get("password", "")), row["pw"]):
                return self.send_json({"error": "Password is incorrect", "field": "password"}, 400)
            for t in ("sessions", "alerts", "fired"):
                x(f"DELETE FROM {t} WHERE user_id=?", (uid,))
            x("DELETE FROM users WHERE id=?", (uid,))
            with lock:
                state["quotes"].pop(uid, None)
            return self.send_json({"ok": True}, cookie=self.cookie("", 0))

        cfg = get_cfg(uid)
        if path == "/api/watchlist":
            sym = str(data.get("symbol", "")).strip().upper()
            if not sym or len(sym) > 15:
                return self.send_json({"error": "Invalid symbol"}, 400)
            try:
                yf_chart(sym, "1d", "1d")
            except Exception as e:
                return self.send_json({"error": f"{sym}: {e}"}, 400)
            if not any(w["symbol"] == sym for w in cfg["watchlist"]):
                cfg["watchlist"].append({"symbol": sym})
                set_cfg(uid, cfg)
            wake.set()
            return self.send_json(public_state(uid))
        if path.startswith("/api/watchlist/"):
            sym = urllib.parse.unquote(path.rsplit("/", 1)[1]).upper()
            for w in cfg["watchlist"]:
                if w["symbol"] == sym:
                    for k in ("above", "below", "shares", "cost", "stop_pct", "take_pct", "notes"):
                        if k not in data:
                            continue
                        v = data[k]
                        if k != "notes":
                            try:
                                v = float(v) if v not in ("", None) else None
                            except (ValueError, TypeError):
                                v = None
                        else:
                            v = str(v)[:500]
                        if v in (None, ""):
                            w.pop(k, None)
                        else:
                            w[k] = v
            set_cfg(uid, cfg); wake.set()
            return self.send_json(public_state(uid))
        if path == "/api/settings":
            for k, v in data.items():
                if k not in DEFAULT_SETTINGS:
                    continue
                dv = DEFAULT_SETTINGS[k]
                if isinstance(dv, bool):
                    v = bool(v)
                elif isinstance(dv, (int, float)):
                    try:
                        v = type(dv)(float(v))
                    except (ValueError, TypeError):
                        continue
                else:
                    v = str(v)[:200]
                cfg["settings"][k] = v
            cfg["settings"]["poll_open_sec"] = max(30, cfg["settings"]["poll_open_sec"])
            set_cfg(uid, cfg); wake.set()
            return self.send_json(public_state(uid))
        if path == "/api/test-notify":
            fire(uid, f"test|{time.time()}", "TEST", "test", "StockPulse test alert", "Your notifications are working.", "info")
            return self.send_json({"ok": True})
        if path == "/api/alerts/read":
            x("UPDATE alerts SET read=1 WHERE user_id=?", (uid,))
            send_to_user(uid, "state", public_state(uid))
            return self.send_json({"ok": True})
        if path == "/api/alerts/clear":
            x("DELETE FROM alerts WHERE user_id=?", (uid,))
            send_to_user(uid, "state", public_state(uid))
            return self.send_json({"ok": True})
        if path == "/api/refresh":
            wake.set()
            return self.send_json({"ok": True})
        if path == "/api/scan":
            threading.Thread(target=lambda: _safe(run_scanner), daemon=True).start()
            return self.send_json({"ok": True})
        return self.send_json({"error": "Not found"}, 404)

    def do_DELETE(self):
        if self.headers.get("X-StockPulse") != "1":
            return self.send_json({"error": "Bad request"}, 403)
        u = self.user()
        if not u:
            return self.send_json({"error": "Please sign in"}, 401)
        path = urllib.parse.urlparse(self.path).path
        if path.startswith("/api/watchlist/"):
            sym = urllib.parse.unquote(path.rsplit("/", 1)[1]).upper()
            cfg = get_cfg(u["id"])
            cfg["watchlist"] = [w for w in cfg["watchlist"] if w["symbol"] != sym]
            set_cfg(u["id"], cfg)
            with lock:
                state["quotes"].get(u["id"], {}).pop(sym, None)
            return self.send_json(public_state(u["id"]))
        self.send_json({"error": "Not found"}, 404)

    def static(self, name, ctype):
        with open(os.path.join(PUBLIC, name), "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def stream(self, uid):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        self.close_connection = True
        cq = queue.Queue(maxsize=200)
        entry = (uid, cq)
        clients.append(entry)
        try:
            self.wfile.write(f"event: state\ndata: {json.dumps(public_state(uid))}\n\n".encode()); self.wfile.flush()
            while True:
                try:
                    msg = cq.get(timeout=15)
                except queue.Empty:
                    msg = ": ping\n\n"
                    if not user_from_token(self.token()):  # signed out elsewhere
                        break
                self.wfile.write(msg.encode()); self.wfile.flush()
        except Exception:
            pass
        finally:
            if entry in clients:
                clients.remove(entry)


def main():
    threading.Thread(target=engine, daemon=True).start()
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    srv.daemon_threads = True
    print(f"StockPulse running at http://localhost:{PORT}  (Ctrl+C to stop)", flush=True)
    if "--open" in sys.argv:
        import webbrowser
        webbrowser.open(f"http://localhost:{PORT}")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
