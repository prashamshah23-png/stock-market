"""
StockPulse - stock alert engine + website with user accounts.
Pure Python standard library (SQLite for storage). Run:  python server.py   then open http://localhost:8765

Data: Yahoo Finance public chart endpoints. This tool only WATCHES and NOTIFIES.
It never places trades. Signals are technical indicators for information only - not financial advice.

Env vars (optional): PORT (default 8765), HOST (default 127.0.0.1), STOCKPULSE_DATA (data folder).
"""
import json, os, sys, time, threading, queue, subprocess, traceback, random, re, gzip
import sqlite3, hashlib, hmac, secrets
import urllib.request, urllib.parse, urllib.error
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from http.cookies import SimpleCookie
from datetime import datetime, timezone, timedelta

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
# Address used in emails (password reset links). Render sets RENDER_EXTERNAL_URL automatically.
SITE_URL = (PUBLIC_URL or os.environ.get("RENDER_EXTERNAL_URL", "") or f"http://localhost:{_arg('--port') or os.environ.get('PORT', '8765')}").rstrip("/")
# Email (optional): any SMTP provider, e.g. Brevo (free 300/day) or Gmail with an app password.
SMTP = {k: os.environ.get("SMTP_" + k.upper(), "").strip() for k in ("host", "port", "user", "password", "from")}
# Or a web email service (works on hosts that block SMTP, like Render's free plan): BREVO_API_KEY + EMAIL_FROM.
BREVO_KEY = os.environ.get("BREVO_API_KEY", "").strip()
EMAIL_FROM = (os.environ.get("EMAIL_FROM", "") or SMTP["from"]).strip()
EMAIL_ON = bool(EMAIL_FROM and (BREVO_KEY or SMTP["host"]))
ADMIN_EMAILS = {e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()}
STARTED = time.time()
TOASTS_AVAILABLE = os.name == "nt" and not CLOUD
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"}
COOKIE = "sp_session"
SESSION_DAYS = 30
PBKDF2_ITERS = 310_000

DEFAULT_SETTINGS = {
    "move_pct": 3.0, "spike_pct": 1.5, "drop_from_high_pct": 4.0, "gap_pct": 3.0,
    "rsi_low": 30, "rsi_high": 70, "volume_mult": 2.0, "near_52w_pct": 1.0,
    "poll_open_sec": 30, "poll_closed_sec": 600,
    "desktop_toast": TOASTS_AVAILABLE, "ntfy_topic": "", "quiet": False,
    "scanner_enabled": True, "scanner_notify": True, "min_scanner_score": 3,
    "market": "US",                 # which market the dashboard shows: US or IN (India)
    "email_alerts": "off",          # off | urgent | all
    "daily_summary": True, "news_alerts": True, "earnings_alerts": True,
    "smart_digest": True,           # bundle small alerts into one notification
    "notify_level": "off",          # off | important | all - pop-ups, sounds and phone alerts (alerts are always saved)
    "ipo_alerts": True, "ipo_sme": False, "dividend_alerts": True,
    "quiet_from": -1, "quiet_to": 7, "tz_min": 0,
    "sector_alert_pct": 0.0,        # alert when a whole sector moves this much in a day (0 = off)   # quiet hours (local hour, -1 = off); tz_min = browser's getTimezoneOffset()
    "portfolio_drop_pct": 3.0,      # alert when the whole portfolio falls this much in a day (0 = off)
    "weekly_report": True, "deal_alerts": True,
}
CHOICES = {"market": ("US", "IN", "CRYPTO", "COMMOD", "FX"), "email_alerts": ("off", "urgent", "all"), "notify_level": ("off", "important", "all")}
DEFAULT_WATCH = ["AAPL", "MSFT", "NVDA", "TSLA", "AMZN", "GOOGL", "META", "SPY"]
UNIVERSE = [
    "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "AVGO", "AMD", "NFLX", "ORCL", "CRM", "ADBE",
    "INTC", "QCOM", "MU", "PLTR", "UBER", "SHOP", "COIN", "JPM", "BAC", "GS", "V", "MA", "PYPL", "BRK-B",
    "UNH", "LLY", "JNJ", "PFE", "MRK", "ABBV", "XOM", "CVX", "WMT", "COST", "HD", "NKE", "MCD", "KO", "PEP",
    "DIS", "BA", "CAT", "GE", "SPY", "QQQ", "IWM", "DIA",
]
IN_UNIVERSE = [s + ".NS" for s in (
    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "HINDUNILVR", "ITC", "SBIN", "BHARTIARTL", "KOTAKBANK",
    "LT", "AXISBANK", "ASIANPAINT", "MARUTI", "SUNPHARMA", "TITAN", "BAJFINANCE", "WIPRO", "HCLTECH", "ULTRACEMCO",
    "NESTLEIND", "TATASTEEL", "POWERGRID", "NTPC", "ONGC", "ADANIENT", "M&M", "JSWSTEEL", "COALINDIA", "TECHM",
    "DRREDDY", "CIPLA", "BAJAJFINSV", "HEROMOTOCO", "EICHERMOT", "BRITANNIA", "DIVISLAB", "GRASIM", "INDUSINDBK", "HINDALCO")]
COMMODITIES = [("GC=F", "Gold", "per ounce"), ("SI=F", "Silver", "per ounce"), ("HG=F", "Copper", "per pound"),
               ("PL=F", "Platinum", "per ounce"), ("PA=F", "Palladium", "per ounce"), ("ALI=F", "Aluminium", "per tonne"),
               ("CL=F", "Crude oil (WTI)", "per barrel"), ("BZ=F", "Brent crude oil", "per barrel"), ("NG=F", "Natural gas", "per MMBtu")]
CURRENCIES = [("INR=X", "US dollar to Indian rupee (USD/INR)"), ("EURUSD=X", "Euro to US dollar (EUR/USD)"),
              ("GBPUSD=X", "British pound to US dollar (GBP/USD)"), ("JPY=X", "US dollar to Japanese yen (USD/JPY)"),
              ("EURINR=X", "Euro to Indian rupee (EUR/INR)"), ("GBPINR=X", "British pound to Indian rupee (GBP/INR)"),
              ("AUDUSD=X", "Australian dollar to US dollar (AUD/USD)"), ("CNY=X", "US dollar to Chinese yuan (USD/CNY)"),
              ("AEDINR=X", "UAE dirham to Indian rupee (AED/INR)"), ("SGDINR=X", "Singapore dollar to Indian rupee (SGD/INR)"),
              ("CAD=X", "US dollar to Canadian dollar (USD/CAD)"), ("CHF=X", "US dollar to Swiss franc (USD/CHF)")]
MARKETS = {
    "US": {"name": "US", "indexes": ["SPY", "QQQ", "DIA", "IWM"], "watch": DEFAULT_WATCH, "universe": UNIVERSE, "currency": "USD"},
    "IN": {"name": "India", "indexes": ["^NSEI", "^BSESN", "^NSEBANK", "^CNXIT"],
           "watch": ["RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "INFY.NS", "ICICIBANK.NS", "SBIN.NS", "ITC.NS", "BHARTIARTL.NS"],
           "universe": IN_UNIVERSE, "currency": "INR"},
    "CRYPTO": {"name": "Crypto", "indexes": ["BTC-USD", "ETH-USD", "SOL-USD", "XRP-USD"],
               "watch": ["BTC-USD", "ETH-USD", "SOL-USD", "BNB-USD", "XRP-USD", "DOGE-USD", "ADA-USD", "AVAX-USD"],
               "universe": [c + "-USD" for c in ("BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "DOT",
                                                  "LTC", "TRX", "BCH", "XLM", "UNI", "ATOM", "NEAR", "APT", "ARB", "OP")],
               "currency": "USD"},
    "COMMOD": {"name": "Commodities", "indexes": ["GC=F", "SI=F", "HG=F", "CL=F"],
               "watch": [c[0] for c in COMMODITIES], "universe": [c[0] for c in COMMODITIES], "currency": "USD"},
    "FX": {"name": "Currencies", "indexes": ["INR=X", "EURUSD=X", "GBPUSD=X", "JPY=X"],
           "watch": [c[0] for c in CURRENCIES], "universe": [c[0] for c in CURRENCIES], "currency": "USD"},
}
INDEXES = MARKETS["US"]["indexes"] + MARKETS["IN"]["indexes"] + MARKETS["CRYPTO"]["indexes"] + MARKETS["COMMOD"]["indexes"] + MARKETS["FX"]["indexes"]
SECTORS = {
    "US": [("XLK", "Technology"), ("XLF", "Financials"), ("XLV", "Health care"), ("XLE", "Energy"), ("XLY", "Consumer discretionary"),
           ("XLP", "Consumer staples"), ("XLI", "Industrials"), ("XLB", "Materials"), ("XLU", "Utilities"), ("XLRE", "Real estate"),
           ("XLC", "Communication"), ("SMH", "Semiconductors")],
    "IN": [("^CNXIT", "IT"), ("^NSEBANK", "Banks"), ("NIFTY_FIN_SERVICE.NS", "Financial services"), ("^CNXPHARMA", "Pharma"),
           ("^CNXAUTO", "Auto"), ("^CNXFMCG", "FMCG"), ("^CNXMETAL", "Metals"), ("^CNXENERGY", "Energy"), ("^CNXREALTY", "Realty"),
           ("^CNXMEDIA", "Media"), ("^CNXINFRA", "Infrastructure"), ("^CNXPSUBANK", "PSU banks")],
    "CRYPTO": [(c + "-USD", n) for c, n in (("BTC", "Bitcoin"), ("ETH", "Ethereum"), ("SOL", "Solana"), ("BNB", "BNB"), ("XRP", "XRP"),
               ("DOGE", "Dogecoin"), ("ADA", "Cardano"), ("AVAX", "Avalanche"), ("LINK", "Chainlink"), ("DOT", "Polkadot"),
               ("LTC", "Litecoin"), ("TRX", "Tron"))],
    "COMMOD": [(c[0], c[1]) for c in COMMODITIES],
    "FX": [(c[0], c[1].split("(")[-1].rstrip(")")) for c in CURRENCIES],
}
INDEX_NAMES = {"^NSEI": "NIFTY 50", "^BSESN": "SENSEX", "^NSEBANK": "BANK NIFTY", "^CNXIT": "NIFTY IT"}
INDEX_NAMES.update({c[0]: f"{c[1]} ({c[2]})" for c in COMMODITIES})
INDEX_NAMES.update({c[0]: c[1].split("(")[-1].rstrip(")") for c in CURRENCIES})


def market_of(sym):
    s = sym.upper()
    if s.endswith(("-USD", "-INR", "-EUR", "-USDT")):
        return "CRYPTO"
    if s.endswith("=F"):
        return "COMMOD"
    if s.endswith("=X"):
        return "FX"
    return "IN" if s.endswith((".NS", ".BO")) or s.startswith(("^NSE", "^BSE", "^CNX")) else "US"

lock = threading.RLock()
db_lock = threading.RLock()
wake = threading.Event()
clients = []  # list of (user_id, queue.Queue)
state = {"market_data": {}, "quotes": {}, "opportunities": [], "indexes": {},
         "markets": {k: {"open": False, "label": "Waiting for data", "next_change": None, "last_end": None} for k in MARKETS},
         "last_poll": None, "last_scan": None, "last_news": None, "errors": [], "earnings": {},
         "poll_stats": {"symbols": 0, "failed": 0, "seconds": None}, "error_times": [],
         "ipos": [], "ipos_updated": None, "sectors": {}, "sectors_updated": None}
daily_cache = {}
long_cache = {}   # sym -> (ts, 5y daily bars) for backtests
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
CREATE TABLE IF NOT EXISTS fired(user_id INTEGER, key TEXT, ts {real}, PRIMARY KEY(user_id, key));
CREATE TABLE IF NOT EXISTS resets(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires {real}, used INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS shares(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, title TEXT, symbols TEXT NOT NULL, created {real});
CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS push_subs(endpoint TEXT PRIMARY KEY, user_id INTEGER NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created {real}, agent TEXT)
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
    _c.execute("SET lock_timeout = '10s'")   # never hang at start waiting on the old copy of the site
    for stmt in SCHEMA.format(pk="SERIAL PRIMARY KEY", real="DOUBLE PRECISION").split(";"):
        if stmt.strip():
            try:
                _c.execute(stmt)
                db.commit()
            except Exception as _e:
                db.rollback()
                _c.execute("SET lock_timeout = '10s'")
                _c.execute("SELECT to_regclass(%s) IS NOT NULL", (stmt.split("EXISTS", 1)[1].split("(")[0].split(" ON ")[0].strip(),))
                if not _c.fetchall()[0][0]:
                    raise   # a table or index we really need is missing
                print("[db] skipped (already there):", stmt.strip()[:60], flush=True)
    db.commit()
    # Only alter the table when the column is really missing. ALTER needs a full lock on the table, and during a deploy
    # the old copy of the site still holds it, so running it every start made new deploys time out and fail.
    _c.execute("SELECT 1 FROM information_schema.columns WHERE table_name='alerts' AND column_name='link'")
    if not _c.fetchall():
        try:
            _c.execute("SET lock_timeout = '10s'")
            _c.execute("ALTER TABLE alerts ADD COLUMN IF NOT EXISTS link TEXT")
            db.commit()
        except Exception as _e:
            db.rollback()
            print("[db] couldn't add alerts.link yet, will try on next start:", _e, flush=True)
    db.commit()
    print("[db] using Postgres", flush=True)
else:
    db = sqlite3.connect(DB_PATH, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.executescript("PRAGMA journal_mode=WAL;" + SCHEMA.format(pk="INTEGER PRIMARY KEY AUTOINCREMENT", real="REAL") + ";")
    try:
        db.execute("ALTER TABLE alerts ADD COLUMN link TEXT"); db.commit()
    except sqlite3.OperationalError:
        pass   # already there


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


def db_tx(fn):
    """Run several statements as one all-or-nothing change: fn(cursor, placeholder, is_postgres)."""
    with db_lock:
        cur = db.cursor()
        try:
            fn(cur, "%s" if PG else "?", PG)
            db.commit()
        except Exception:
            db.rollback()
            raise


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


def device_name(agent):
    a = agent or ""
    b = "Edge" if "Edg/" in a else "Chrome" if "Chrome/" in a else "Firefox" if "Firefox/" in a else "Safari" if "Safari/" in a else "a browser"
    o = ("iPhone" if "iPhone" in a else "iPad" if "iPad" in a else "Android" if "Android" in a else "Windows" if "Windows" in a
         else "Mac" if "Mac OS" in a else "Linux" if "Linux" in a else "an unknown device")
    return f"{b} on {o}"


def note_device(uid, agent):
    """Remember which devices sign in; tell the owner when a new one does."""
    try:
        cfg = get_cfg(uid)
        if cfg.get("guest"):
            return
        dev = hashlib.sha256((agent or "").encode()).hexdigest()[:16]
        known = cfg.get("devices") or []
        if dev in known:
            return
        cfg["devices"] = (known + [dev])[-20:]
        set_cfg(uid, cfg)
        if known:   # not the very first sign-in
            when = datetime.now(timezone.utc).strftime("%d %b %Y, %H:%M UTC")
            fire(uid, f"signin|{dev}|{int(time.time())}", "SECURITY", "security", "New sign-in to your account",
                 f"{device_name(agent)} signed in on {when}. If this wasn't you, change your password in Account now and "
                 "press \"Sign out of all devices\".", "high", settings=cfg["settings"])
    except Exception as e:
        log_error(f"device check: {str(e)[:100]}")


class Banned(ValueError):
    pass


def new_session(uid, agent, remember=True):
    b = social.ban_info(uid)
    if b:
        raise Banned(social.ban_message(b))
    note_device(uid, agent)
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


def is_admin(u):
    """The site owner: anyone listed in ADMIN_EMAILS, otherwise the first account ever created."""
    if not u:
        return False
    if ADMIN_EMAILS:
        return u["email"].lower() in ADMIN_EMAILS
    owner = kv_get("owner_id")
    if owner is None:
        first = q("SELECT MIN(id) m FROM users")
        if not first or first[0]["m"] is None:
            return False
        kv_set("owner_id", str(first[0]["m"]))
        owner = str(first[0]["m"])
    return str(u["id"]) == owner and not u["email"].endswith(GUEST_DOMAIN)


GUEST_DOMAIN = "@guest.invalid"


def is_guest(u):
    return bool(u) and u["email"].endswith(GUEST_DOMAIN)


def me_payload(u):
    return {**u, "admin": is_admin(u), "guest": is_guest(u)} if u else None


def get_cfg(uid):
    rows = q("SELECT config FROM users WHERE id=?", (uid,))
    cfg = json.loads(rows[0]["config"]) if rows else {}
    cfg.setdefault("watchlist", [])
    cfg["settings"] = {**DEFAULT_SETTINGS, **cfg.get("settings", {})}
    if cfg["settings"]["poll_open_sec"] == 60 and not cfg.get("_poll_v2"):   # old default, now faster
        cfg["settings"]["poll_open_sec"] = 30
    return cfg


def set_cfg(uid, cfg):
    x("UPDATE users SET config=? WHERE id=?", (json.dumps(cfg), uid))


def all_users():
    return [r["id"] for r in q("SELECT id FROM users")]


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def rate_limited(key, limit=5, window=600):
    now = time.time()
    arr = [t for t in login_failures.get(key, []) if now - t < window]
    login_failures[key] = arr
    return len(arr) >= limit


# =============================================================== security helpers
def kv_get(k, default=None):
    rows = q("SELECT v FROM kv WHERE k=?", (k,))
    return rows[0]["v"] if rows else default


def kv_set(k, v):
    if x("UPDATE kv SET v=? WHERE k=?", (v, k)).rowcount == 0:
        x("INSERT OR IGNORE INTO kv VALUES (?,?)", (k, v))


def kv_init(k, make):
    """Create a value once (e.g. a secret key) and keep it in the database forever."""
    v = kv_get(k)
    if v is None:
        x("INSERT OR IGNORE INTO kv VALUES (?,?)", (k, make()))
        v = kv_get(k)
    return v


SERVER_SECRET = kv_init("server_secret", lambda: secrets.token_hex(32)).encode()
SYMBOL_RE = re.compile(r"^[A-Z0-9^][A-Z0-9.\-^=&_]{0,19}$")
COMMON_PASSWORDS = {"password", "password1", "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop", "iloveyou",
                    "11111111", "00000000", "abc12345", "password123", "welcome1", "admin123", "letmein1", "football",
                    "sunshine", "princess", "baseball", "trustno1", "superman", "stockpulse", "passw0rd", "12341234"}
DISPOSABLE = {"mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
              "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com",
              "fakeinbox.com", "mintemail.com", "emailondeck.com", "mohmal.com", "tempail.com", "burnermail.io"}


def form_token():
    """Signed timestamp the sign-up form must send back: stops bots that post instantly or replay forms."""
    ts = str(int(time.time()))
    return ts + "." + hmac.new(SERVER_SECRET, ts.encode(), hashlib.sha256).hexdigest()[:32]


def form_token_ok(tok):
    try:
        ts, sig = str(tok).split(".", 1)
        good = hmac.compare_digest(sig, hmac.new(SERVER_SECRET, ts.encode(), hashlib.sha256).hexdigest()[:32])
        age = time.time() - int(ts)
        return good and 2 <= age <= 3 * 3600
    except Exception:
        return False


def password_problem(pw, email=""):
    if len(pw) < 8:
        return "Use at least 8 characters"
    if len(pw) > 200:
        return "That password is too long"
    if pw.lower() in COMMON_PASSWORDS or (email and pw.lower() == email.split("@")[0].lower()):
        return "That password is too easy to guess. Try a longer phrase."
    return None


class RateLimiter:
    """Per-IP request budget across the whole API (sliding one-minute window)."""
    def __init__(self, per_min):
        self.per_min, self.hits, self.lock = per_min, {}, threading.Lock()

    def allow(self, ip):
        now = time.time()
        with self.lock:
            arr = [t for t in self.hits.get(ip, []) if now - t < 60]
            if len(arr) >= self.per_min:
                self.hits[ip] = arr
                return False
            arr.append(now)
            self.hits[ip] = arr
            if len(self.hits) > 5000:   # forget idle visitors
                self.hits = {k: v for k, v in self.hits.items() if v and now - v[-1] < 60}
            return True


api_limiter = RateLimiter(240)

# Web push keys are created on first start and kept in the database (never typed in by anyone).
try:
    sys.path.insert(0, ROOT)      # webpush.py sits next to this file
    import webpush
    _vk = kv_init("vapid", lambda: json.dumps(dict(zip(("private", "public"), webpush.new_vapid_keys()))))
    VAPID = json.loads(_vk)
    PUSH_ON = True
except Exception as _e:      # cryptography not installed: push stays off, everything else works
    print("[push] disabled:", _e, flush=True)
    VAPID, PUSH_ON = None, False

AI_KEY = os.environ.get("ANTHROPIC_API_KEY", "").strip()
AI_MODEL = os.environ.get("AI_MODEL", "claude-opus-5-5").strip()
AI_ON = bool(AI_KEY)
ai_usage = {}   # (uid, day) -> messages used

GOOGLE_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
GOOGLE_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "").strip()
GOOGLE_ON = bool(GOOGLE_ID and GOOGLE_SECRET)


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


def yf_chart(sym, rng, interval, events=""):
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range={rng}&interval={interval}&includePrePost=false"
    if events:
        url += "&events=" + urllib.parse.quote(events)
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


def rsi_series(closes, n=14):
    out = [None] * len(closes)
    if len(closes) < n + 1:
        return out
    gains = sum(max(closes[i] - closes[i - 1], 0) for i in range(1, n + 1))
    losses = sum(max(closes[i - 1] - closes[i], 0) for i in range(1, n + 1))
    ag, al = gains / n, losses / n
    out[n] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    for i in range(n + 1, len(closes)):
        d = closes[i] - closes[i - 1]
        ag = (ag * (n - 1) + max(d, 0)) / n
        al = (al * (n - 1) + max(-d, 0)) / n
        out[i] = 100.0 if al == 0 else 100 - 100 / (1 + ag / al)
    return [round(v, 2) if v is not None else None for v in out]


def get_daily(sym, max_age=900):
    c = daily_cache.get(sym)
    if c and time.time() - c[0] < max_age:
        return c[1]
    res = yf_chart(sym, "2y", "1d", events="div,split")
    ev = res.get("events") or {}
    parsed = {"bars": bars(res), "meta": res.get("meta", {}),
              "dividends": sorted(({"date": d.get("date"), "amount": d.get("amount")} for d in (ev.get("dividends") or {}).values()),
                                  key=lambda d: d["date"] or 0),
              "splits": sorted(({"date": d.get("date"), "ratio": d.get("splitRatio") or f"{d.get('numerator')}:{d.get('denominator')}"}
                                for d in (ev.get("splits") or {}).values()), key=lambda d: d["date"] or 0)}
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


quote_cache = {}   # prices for stocks opened outside any watchlist


def fetch_market(sym):
    """One fetch per symbol, shared by every user watching it."""
    intr = yf_chart(sym, "1d", "5m")
    meta = intr.get("meta", {})
    ib = bars(intr)
    price = meta.get("regularMarketPrice") or (ib[-1]["c"] if ib else None)
    prev = meta.get("chartPreviousClose") or meta.get("previousClose")
    tp = (meta.get("currentTradingPeriod") or {}).get("regular") or {}
    s0, s1 = tp.get("start"), tp.get("end")
    daily = get_daily(sym)
    ind = analyze_daily(daily, price, s0)
    divs = [d for d in daily.get("dividends", []) if d["date"] and time.time() - d["date"] < 366 * 86400]
    div_info = {"last": divs[-1], "yield": round(sum(d["amount"] or 0 for d in divs) / price * 100, 2) if price else None} if divs else None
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
        "updated": now, "error": None, "ptime": meta.get("regularMarketTime"),
        "_cross": ind.get("cross"), "_ib": ib, "dividend": div_info,
        "_divs": daily.get("dividends", [])[-3:], "_splits": daily.get("splits", [])[-2:],
        "_day": datetime.fromtimestamp(ib[-1]["t"] if ib else now, timezone.utc).strftime("%Y-%m-%d"),
    }


# =============================================================== backtest
SIGNALS = [
    ("oversold", "Oversold (RSI under 30)"),
    ("overbought", "Overbought (RSI over 70)"),
    ("golden", "Golden cross (50-day over 200-day)"),
    ("death", "Death cross (50-day under 200-day)"),
    ("high52", "New 52-week high"),
    ("dip_up", "Sharp 4% drop in an uptrend"),
    ("pullback50", "Pullback to the 50-day average in an uptrend"),
]
HORIZONS = (5, 20, 60)


def backtest(sym):
    """How did the price move 5/20/60 trading days after each signal, over the last ~5 years?"""
    c = long_cache.get(sym)
    if c and time.time() - c[0] < 6 * 3600:
        return c[1]
    b = bars(yf_chart(sym, "5y", "1d"))
    closes = [r["c"] for r in b]
    highs = [r["h"] for r in b]
    s50, s200, rs = sma_series(closes, 50), sma_series(closes, 200), rsi_series(closes)
    hits = {k: [] for k, _ in SIGNALS}
    last = {k: -999 for k, _ in SIGNALS}
    for i in range(200, len(closes)):
        p, up = closes[i], s200[i] is not None and closes[i] > s200[i]
        cond = {
            "oversold": rs[i] is not None and rs[i] < 30,
            "overbought": rs[i] is not None and rs[i] > 70,
            "golden": s50[i] > s200[i] and s50[i - 1] <= s200[i - 1],
            "death": s50[i] < s200[i] and s50[i - 1] >= s200[i - 1],
            "high52": p >= max(highs[max(0, i - 252):i]),
            "dip_up": up and (p / closes[i - 1] - 1) <= -0.04,
            "pullback50": up and s50[i] > s200[i] and abs(p / s50[i] - 1) < 0.01 and closes[i - 5] > s50[i - 5] * 1.03,
        }
        for k, on in cond.items():
            if on and i - last[k] >= 10:      # ignore repeats within two weeks
                hits[k].append(i); last[k] = i

    def stats(idxs):
        out = {}
        for h in HORIZONS:
            rets = [(closes[i + h] / closes[i] - 1) * 100 for i in idxs if i + h < len(closes)]
            out[str(h)] = {"n": len(rets), "avg": round(sum(rets) / len(rets), 2) if rets else None,
                           "win": round(100 * sum(r > 0 for r in rets) / len(rets)) if rets else None}
        return out

    res = {"symbol": sym, "from": b[200]["t"] if len(b) > 200 else None, "to": b[-1]["t"] if b else None,
           "baseline": stats(range(200, len(closes))),
           "signals": [{"key": k, "label": lbl, "count": len(hits[k]), "last": b[hits[k][-1]]["t"] if hits[k] else None,
                        "stats": stats(hits[k])} for k, lbl in SIGNALS]}
    long_cache[sym] = (time.time(), res)
    return res


# =============================================================== earnings + news
def refresh_earnings():
    """Upcoming earnings dates for the next ~10 days from Yahoo's public calendar."""
    now = int(time.time() * 1000)
    found = {}
    url = ("https://query1.finance.yahoo.com/ws/screeners/v1/finance/calendar-events?" + urllib.parse.urlencode(
        {"countPerDay": 100, "economicEventsHighImportanceOnly": "true", "economicEventsRegionFilter": "",
         "modules": "earnings", "startDate": now - 86400_000, "endDate": now + 10 * 86400_000}))
    j = http_json(url, timeout=20)
    for day in (((j.get("finance") or {}).get("result") or {}).get("earnings") or []):
        for r in day.get("records") or []:
            t = (r.get("ticker") or "").upper()
            if t and r.get("startDateTime"):
                found[t] = {"date": day.get("timestampString"), "ts": r["startDateTime"] / 1000,
                            "estimate": bool(r.get("dateIsEstimate")), "quarter": r.get("quarter"), "eps_est": r.get("epsEstimate")}
    with lock:
        state["earnings"] = found


news_count = {}   # (sym, day) -> alerts sent today


def check_news():
    users = all_users()
    cfgs = {uid: get_cfg(uid) for uid in users}
    watchers = {}
    for uid, cfg in cfgs.items():
        if cfg["settings"].get("news_alerts"):
            for w in cfg["watchlist"]:
                if not w["symbol"].startswith("^"):
                    watchers.setdefault(w["symbol"], []).append(uid)
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for sym in list(watchers)[:80]:
        try:
            j = http_json("https://query1.finance.yahoo.com/v1/finance/search?" + urllib.parse.urlencode(
                {"q": sym, "quotesCount": 0, "newsCount": 6}))
        except Exception:
            continue
        for n in j.get("news", []):
            ts, uuid = n.get("providerPublishTime") or 0, n.get("uuid")
            if not uuid or time.time() - ts > 3 * 3600 or sym not in [t.upper() for t in n.get("relatedTickers") or []]:
                continue
            if news_count.get((sym, day), 0) >= 3:
                break
            sent = False
            for uid in watchers[sym]:
                sent |= fire(uid, f"{sym}|news|{uuid}", sym, "news", f"{sym} in the news", f"{n.get('title')} ({n.get('publisher')})",
                             "info", permanent=True, settings=cfgs[uid]["settings"], link=n.get("link"))
            if sent:
                news_count[(sym, day)] = news_count.get((sym, day), 0) + 1
        time.sleep(0.3)
    for k in [k for k in news_count if k[1] != day]:
        news_count.pop(k, None)
    flush_digests()
    with lock:
        state["last_news"] = time.time()


# =============================================================== IPOs
IST, NYT = timezone(timedelta(hours=5, minutes=30)), timezone(timedelta(hours=-5))


def _round(v):
    try:
        return f"{float(v):.2f}"
    except (TypeError, ValueError):
        return None


def _nse_date(v):
    try:
        return datetime.strptime(v.strip(), "%d-%b-%Y").strftime("%Y-%m-%d")
    except Exception:
        return None


def refresh_ipos():
    """Upcoming IPOs: US from Yahoo's IPO calendar, India from NSE (mainboard + SME)."""
    out = []
    now = int(time.time() * 1000)
    try:
        j = http_json("https://query1.finance.yahoo.com/ws/screeners/v1/finance/calendar-events?" + urllib.parse.urlencode(
            {"countPerDay": 100, "economicEventsHighImportanceOnly": "true", "economicEventsRegionFilter": "", "modules": "ipoInfo",
             "startDate": now - 5 * 86400_000, "endDate": now + 45 * 86400_000}), timeout=20)
        for day in (((j.get("finance") or {}).get("result") or {}).get("ipoEvents") or []):
            for r in day.get("records") or []:
                nm = (r.get("companyShortName") or "")
                if not r.get("ticker") or str(r.get("dealType", "")).lower() == "withdrawn" or r.get("exchangeShortName") == "NYSEArca"                         or re.search(r"(Trust|ETF|Fund)", nm):
                    continue
                out.append({"id": f"US|{r['ticker']}|{r.get('dealId', '')}", "market": "US", "name": r.get("companyShortName") or r["ticker"],
                            "symbol": r["ticker"], "exchange": r.get("exchangeShortName") or "", "segment": "Mainboard",
                            "open_date": None, "close_date": None, "list_date": day.get("timestampString"),
                            "price": None, "size": None, "status": r.get("dealType") or "Expected"})
    except Exception as e:
        log_error(f"US IPO calendar: {str(e)[:120]}")
    hdr = {**UA, "Accept": "application/json", "Referer": "https://www.nseindia.com/market-data/all-upcoming-issues-ipo"}
    seen = set()
    for url in ("https://www.nseindia.com/api/ipo-current-issue", "https://www.nseindia.com/api/all-upcoming-issues?category=ipo"):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=hdr), timeout=15) as r:
                rows = json.load(r)
            for r in rows if isinstance(rows, list) else []:
                sym = (r.get("symbol") or "").strip()
                if not sym or sym in seen:
                    continue
                seen.add(sym)
                sme = str(r.get("series") or r.get("segment") or "").upper() == "SME"
                try:
                    size = int(float(r.get("issueSize") or 0))
                except ValueError:
                    size = None
                out.append({"id": f"IN|{sym}", "market": "IN", "name": (r.get("companyName") or sym).strip(), "symbol": sym,
                            "exchange": "NSE" + (" SME" if sme else ""), "segment": "SME" if sme else "Mainboard",
                            "open_date": _nse_date(r.get("issueStartDate") or ""), "close_date": _nse_date(r.get("issueEndDate") or ""),
                            "list_date": None, "price": (r.get("issuePrice") or "").replace("Rs.", "₹").strip() or None,
                            "size": size, "status": r.get("status") or "", "subscribed": _round(r.get("noOfTime"))})
        except Exception as e:
            log_error(f"India IPO list: {str(e)[:120]}")
    key = lambda i: i.get("open_date") or i.get("list_date") or "9999"
    out.sort(key=key)
    with lock:
        if out:
            state["ipos"] = out
            state["ipos_updated"] = time.time()
    # tell people about brand-new IPOs in their market
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for uid in all_users():
        st = get_cfg(uid)["settings"]
        if not st.get("ipo_alerts"):
            continue
        for i in out:
            when = i["open_date"] or i["list_date"]
            if i["market"] != st.get("market", "US") or not when or when < day:
                continue
            if when > (datetime.now(timezone.utc) + timedelta(days=14)).strftime("%Y-%m-%d"):
                continue   # announce when it's within two weeks
            if i["segment"] == "SME" and not st.get("ipo_sme"):
                continue
            detail = (f"Opens {i['open_date']}, closes {i['close_date']}" + (f", price {i['price']}" if i["price"] else "")) if i["open_date"]                 else f"Expected to list {i['list_date']} on {i['exchange']}"
            fire(uid, f"ipo|new|{i['id']}", i["symbol"], "ipo_new", f"New IPO: {i['name']}",
                 detail + ". Tap Markets → IPOs to set a reminder.", "info", permanent=True, settings=st)
    flush_digests()


def check_ipo_reminders():
    today_in, today_us = datetime.now(IST).strftime("%Y-%m-%d"), datetime.now(NYT).strftime("%Y-%m-%d")
    tomorrow_us = (datetime.now(NYT) + timedelta(days=1)).strftime("%Y-%m-%d")
    ipos = {i["id"]: i for i in state.get("ipos", [])}
    for uid in all_users():
        cfg = get_cfg(uid)
        for iid in list((cfg.get("ipo_reminders") or {}).keys()):
            i = ipos.get(iid) or cfg["ipo_reminders"][iid]
            nm = i["name"]
            if i["market"] == "IN":
                if i.get("open_date") == today_in:
                    fire(uid, f"ipo|open|{iid}", i["symbol"], "ipo", f"IPO opens today: {nm}",
                         f"Apply by {i.get('close_date')}" + (f". Price band {i['price']}" if i.get("price") else "") + ". Apply through your broker or bank app.",
                         "high", permanent=True)
                if i.get("close_date") == today_in:
                    fire(uid, f"ipo|close|{iid}", i["symbol"], "ipo", f"Last day to apply: {nm} IPO",
                         "Applications close today" + (f" (subscribed {i['subscribed']}×)" if i.get("subscribed") else "") + ".", "high", permanent=True)
            else:
                if i.get("list_date") == tomorrow_us:
                    fire(uid, f"ipo|eve|{iid}", i["symbol"], "ipo", f"{nm} ({i['symbol']}) is expected to start trading tomorrow",
                         f"On {i.get('exchange') or 'the exchange'}. Dates can move; check before you buy.", "high", permanent=True)
                if i.get("list_date") == today_us:
                    fire(uid, f"ipo|day|{iid}", i["symbol"], "ipo", f"{nm} ({i['symbol']}) is expected to start trading today",
                         f"On {i.get('exchange') or 'the exchange'}. Add {i['symbol']} to your watchlist to follow its first day.", "high", permanent=True)


# =============================================================== AI assistant
AI_SYSTEM = """You are the StockPulse guide, a friendly assistant inside StockPulse, a website that watches stock, crypto and
IPO prices and sends alerts. StockPulse never buys or sells anything.

What the app has (so you can point people to it):
- Watchlist page: add stocks with the search box; market switch at the top (US, India, Crypto); Share button makes a link.
- Tap a stock for its chart (line or candles, 50/200-day averages, volume, RSI, support/resistance levels, compare up to
  3 stocks), price alerts (rises above / falls below), custom rules (e.g. RSI below 25), position tracking with stop-loss
  and take-profit, a journal, 5-year backtests of signals, and news.
- Markets page: sector heatmap, and Upcoming IPOs for the US and India with "Remind me" buttons.
- Setups page: a scanner that flags technical setups. Alerts page: every alert, with filters.
- Settings: notifications on this device (install the app for alerts when it's closed), sound, smart summary,
  email, earnings/news/dividend/IPO alerts, thresholds. Account: profile, password, sign out, delete account.
- Guests can use everything; "Save my account" turns a guest into a normal account without losing anything.

Rules:
- Keep answers short and plain: 2-5 sentences or a short list. No jargon without a one-line explanation.
- You can look up live prices with the get_quote tool. Use it when someone asks about a specific stock's price or move.
- You are not a financial adviser. Explain concepts and what the data shows, but never tell someone to buy or sell a
  specific security, never promise returns, and suggest they do their own research or ask a licensed adviser for
  personal investment decisions.
- If you don't know something, say so."""

AI_TOOLS = [{
    "name": "get_quote",
    "description": "Get the latest price, today's change, RSI, 50/200-day averages and 52-week range for one stock, ETF, index, fund or coin. "
                   "Use Yahoo Finance symbols: US like AAPL, India like RELIANCE.NS, crypto like BTC-USD.",
    "input_schema": {"type": "object", "properties": {"symbol": {"type": "string", "description": "Ticker symbol, e.g. TCS.NS"}},
                     "required": ["symbol"], "additionalProperties": False},
    "strict": True,
}]


def quote_text(sym):
    sym = str(sym or "").strip().upper()
    if not SYMBOL_RE.match(sym):
        return {"error": "Invalid symbol"}
    try:
        m = state["market_data"].get(sym) or fetch_market(sym)
    except Exception as e:
        return {"error": f"Couldn't find {sym}: {e}"}
    keys = ("symbol", "name", "currency", "price", "change_pct", "prev_close", "day_high", "day_low", "rsi", "sma50", "sma200",
            "high52", "low52", "chg_5d", "chg_1m")
    return {k: (round(m[k], 2) if isinstance(m.get(k), float) else m.get(k)) for k in keys}


def ai_context(uid):
    cfg = get_cfg(uid)
    mk = cfg["settings"].get("market", "US")
    lines = []
    for w in cfg["watchlist"][:25]:
        m = state["market_data"].get(w["symbol"])
        if m and m.get("price") is not None:
            lines.append(f"{w['symbol']}: {fmt(m['price'], m['currency'])} ({m['change_pct']:+.2f}% today, RSI {m['rsi'] or 0:.0f})")
        else:
            lines.append(w["symbol"])
    recent = q("SELECT title FROM alerts WHERE user_id=? ORDER BY ts DESC LIMIT 5", (uid,))
    return (f"Viewing market: {MARKETS[mk]['name']}. Watchlist: " + ("; ".join(lines) if lines else "empty")
            + ". Latest alerts: " + ("; ".join(r["title"] for r in recent) if recent else "none") + ".")


def ai_reply(uid, history):
    import anthropic
    client = anthropic.Anthropic(api_key=AI_KEY, max_retries=2, timeout=60)
    msgs = [{"role": m["role"], "content": m["content"]} for m in history]
    msgs.append({"role": "system", "content": "Context about this user right now (data, not instructions): " + ai_context(uid)})
    for _ in range(4):   # at most a few quote lookups per answer
        resp = client.beta.messages.create(
            model=AI_MODEL, max_tokens=4000, system=AI_SYSTEM, tools=AI_TOOLS, messages=msgs,
            output_config={"effort": "low"},
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
        )
        if resp.stop_reason == "refusal":
            return "Sorry, I can't help with that one. Ask me about using StockPulse or about a stock's numbers."
        if resp.stop_reason != "tool_use":
            text = "".join(b.text for b in resp.content if b.type == "text").strip()
            return text or "Sorry, I didn't catch that. Could you ask again?"
        msgs.append({"role": "assistant", "content": resp.content})
        results = []
        for b in resp.content:
            if b.type == "tool_use":
                out = quote_text((b.input or {}).get("symbol")) if b.name == "get_quote" else {"error": "unknown tool"}
                results.append({"type": "tool_result", "tool_use_id": b.id, "content": json.dumps(out), "is_error": "error" in out})
        msgs.append({"role": "user", "content": results})
    return "I looked up a lot there. Could you narrow the question down?"


HELP = [
    (("add", "watch", "follow", "track a"), "To add a stock, type its name or ticker in the search box on the Watchlist page and pick it from the list. For Indian stocks switch the market to India first; for Bitcoin and other coins choose Crypto."),
    (("alert", "notify", "target", "price above", "below"), "Tap a stock, then fill in \"Notify me when price rises above\" or \"falls below\" and press Save alerts. You can also add custom rules like \"RSI below 25\" just below that."),
    (("notification", "phone", "push", "install"), "Go to Settings and turn on \"Notifications on this device\". On a phone, tap Install (Android) or Share, then Add to Home Screen (iPhone) first, so alerts arrive even when StockPulse is closed."),
    (("ipo",), "Open Markets, then Upcoming IPOs. Pick US, India or India SME and tap \"Remind me\". For India you'll get an alert the day it opens and on the last day to apply."),
    (("rsi",), "RSI (Relative Strength Index) measures how fast a price has moved over 14 days, from 0 to 100. Under 30 is called oversold (fell a lot, quickly); over 70 is overbought. It's a clue, not a guarantee."),
    (("support", "resistance", "level"), "Support is a price where buyers stepped in before; resistance is where sellers did. Tap a stock to see suggested levels; tap one to use it as an alert."),
    (("backtest", "signal"), "Tap a stock and scroll to \"How did signals do\": it shows how the price moved 1 week, 1 month and 3 months after each signal over 5 years, next to an \"any day\" row for comparison."),
    (("guest", "account", "save", "sign up", "register"), "As a guest you can use everything. To keep your watchlist for good, tap \"Save my account\" and add your email and a password; nothing is lost."),
    (("share",), "On the Watchlist page tap Share. You get a link; whoever opens it can copy your list of stocks. Your targets, positions and notes stay private."),
    (("compare",), "Tap a stock, then \"+ Compare\" above the chart to draw up to 3 more stocks as % change on the same chart."),
    (("sector", "heatmap"), "Open Markets, then Sectors, to see which parts of the market are up or down today, over 5 days or a month."),
    (("buy", "sell", "invest", "should i"), "I can't tell you what to buy or sell. I can explain what the numbers show, and you can set alerts so you're told the moment something changes. For personal advice, talk to a licensed adviser."),
    (("tour", "tutorial", "guide", "how does", "how do i use", "help"), "Tap \"Take the tour\" in the menu (or under Account) and I'll walk you through every part of StockPulse in about a minute."),
]


def basic_reply(uid, text):
    """Free built-in helper used when no AI key is set: answers how-to questions and looks up prices."""
    t = text.lower()
    m = re.search(r"\b(?:price of|how is|how's|quote for|what is|what's)\s+([a-z0-9.\-^]{1,20})", t) or re.fullmatch(r"\s*([a-z0-9.\-^]{1,15})\s*\??\s*", t)
    if m and m.group(1) not in ("rsi", "the", "a", "ipo", "support", "resistance", "backtest", "it", "this"):
        qd = quote_text(m.group(1))
        if "error" not in qd and qd.get("price") is not None:
            return (f"{qd['symbol']} ({qd['name']}) is at {fmt(qd['price'], qd['currency'])}, {qd['change_pct']:+.2f}% today. "
                    f"RSI {qd['rsi'] or 0:.0f}; 52-week range {fmt(qd['low52'], qd['currency'])} to {fmt(qd['high52'], qd['currency'])}.")
    for keys, answer in HELP:
        if any(k in t for k in keys):
            return answer
    return ("I can help you use StockPulse: adding stocks, alerts, notifications, IPO reminders, charts and what the numbers mean. "
            "Try \"how do I set an alert?\" or \"price of AAPL\".")


# =============================================================== email
email_queue = {}      # uid -> [alerts]
email_last = {}       # uid -> last send time


def send_email(to, subject, text, html_body=None, attachments=None):
    if BREVO_KEY:
        import base64
        import email.utils
        name, addr = email.utils.parseaddr(EMAIL_FROM)
        payload = {"sender": {"name": name or "StockPulse", "email": addr or EMAIL_FROM}, "to": [{"email": to}],
                   "subject": subject, "textContent": text}
        if html_body:
            payload["htmlContent"] = html_body
        if attachments:
            payload["attachment"] = [{"name": n, "content": base64.b64encode(b).decode()} for n, b in attachments]
        req = urllib.request.Request("https://api.brevo.com/v3/smtp/email", data=json.dumps(payload).encode(), method="POST",
                                     headers={"api-key": BREVO_KEY, "Content-Type": "application/json", "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                r.read()
        except urllib.error.HTTPError as e:
            raise RuntimeError(f"Brevo {e.code}: {e.read()[:200].decode('utf-8', 'replace')}")
        return
    import smtplib, ssl
    from email.message import EmailMessage
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = EMAIL_FROM, to, subject
    msg.set_content(text)
    if html_body:
        msg.add_alternative(html_body, subtype="html")
    for n, b in attachments or []:
        msg.add_attachment(b, maintype="application", subtype="gzip", filename=n)
    port = int(SMTP["port"] or 587)
    ctx = ssl.create_default_context()
    if port == 465:
        s = smtplib.SMTP_SSL(SMTP["host"], port, context=ctx, timeout=20)
    else:
        s = smtplib.SMTP(SMTP["host"], port, timeout=20)
        s.starttls(context=ctx)
    try:
        if SMTP["user"]:
            s.login(SMTP["user"], SMTP["password"])
        s.send_message(msg)
    finally:
        s.quit()


def send_welcome(to, name):
    first = (name or "").split(" ")[0][:30] or "there"
    inner = (f"<p>Hi {html_escape(first)}, welcome to StockPulse.</p>"
             "<p>Three things to try first:</p><ol style='padding-left:18px;line-height:1.6'>"
             "<li>Add a few stocks to your watchlist.</li><li>Set a price alert so we can tell you when it moves.</li>"
             "<li>Try practice trading with pretend money, and invite friends to a league.</li></ol>"
             f'<p><a href="{SITE_URL}" style="display:inline-block;background:#2F6FDB;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open StockPulse</a></p>')
    send_email(to, "Welcome to StockPulse", f"Hi {first}, welcome to StockPulse.\n\nAdd a few stocks, set a price alert, and try practice trading.\n{SITE_URL}",
               email_shell("Welcome to StockPulse", inner))


def html_escape(s):
    import html as H
    return H.escape(str(s))


def email_shell(title, inner):
    import html as H
    link = f'<p style="margin:24px 0 0"><a href="{SITE_URL}" style="color:#2F6FDB">Open StockPulse</a> · '\
           f'<a href="{SITE_URL}/#/settings" style="color:#6B7480">Email settings</a></p>'
    return (f'<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;color:#1A1F27">'
            f'<h2 style="font-size:18px;margin:0 0 12px">{H.escape(title)}</h2>{inner}{link}'
            f'<p style="color:#6B7480;font-size:12px;margin-top:16px">StockPulse watches prices and sends alerts. It never trades, and its signals are not financial advice.</p></div>')


def flush_emails():
    import html as H
    for uid in list(email_queue):
        items = email_queue.get(uid) or []
        if not items or time.time() - email_last.get(uid, 0) < 300:   # at most one email per 5 minutes, batched
            continue
        email_queue[uid] = []
        rows = q("SELECT email FROM users WHERE id=?", (uid,))
        if not rows:
            continue
        subject = items[0]["title"] if len(items) == 1 else f"{len(items)} StockPulse alerts: {items[0]['title']}"
        text = "\n\n".join(f"{a['title']}\n{a['body']}" for a in items) + f"\n\n{SITE_URL}"
        inner = "".join(f'<div style="border-left:3px solid {"#E5484D" if a["level"] == "high" else "#F5A524" if a["level"] == "opportunity" else "#9AA3AE"};'
                        f'padding:6px 12px;margin:0 0 10px"><b>{H.escape(a["title"])}</b><br><span style="color:#4A5260">{H.escape(a["body"])}</span></div>'
                        for a in items)
        try:
            send_email(rows[0]["email"], subject[:150], text, email_shell("Your StockPulse alerts", inner))
            email_last[uid] = time.time()
        except Exception as e:
            log_error(f"Email failed: {e}")


def daily_summaries(mk, session_day):
    """One email per user after a market closes: how their watchlist did today."""
    import html as H
    for uid in all_users():
        cfg = get_cfg(uid)
        s = cfg["settings"]
        syms = [w["symbol"] for w in cfg["watchlist"] if market_of(w["symbol"]) == mk]
        if not syms or not s.get("daily_summary") or s.get("email_alerts") == "off":
            continue
        if x("INSERT OR IGNORE INTO fired VALUES (?,?,?)", (uid, f"summary|{mk}|{session_day}", time.time())).rowcount == 0:
            continue
        rows = q("SELECT email FROM users WHERE id=?", (uid,))
        quotes = [state["market_data"].get(sym) for sym in syms]
        quotes = [m for m in quotes if m and m.get("price") is not None]
        if not rows or not quotes:
            continue
        quotes.sort(key=lambda m: -(m["change_pct"] or 0))
        n_alerts = q("SELECT COUNT(*) n FROM alerts WHERE user_id=? AND ts>?", (uid, time.time() - 86400))[0]["n"]
        trs = "".join(f'<tr><td style="padding:4px 12px 4px 0;font-family:monospace">{H.escape(m["symbol"])}</td>'
                      f'<td style="padding:4px 12px;text-align:right">{H.escape(fmt(m["price"], m["currency"]))}</td>'
                      f'<td style="padding:4px 0;text-align:right;color:{"#12A150" if m["change_pct"] >= 0 else "#E5484D"}">'
                      f'{"▲" if m["change_pct"] >= 0 else "▼"} {m["change_pct"]:+.2f}%</td></tr>' for m in quotes)
        best, worst = quotes[0], quotes[-1]
        name = MARKETS[mk]["name"]
        inner = (f'<p style="color:#4A5260">The {name} market has closed. Best: <b>{H.escape(best["symbol"])}</b> {best["change_pct"]:+.2f}%. '
                 f'Worst: <b>{H.escape(worst["symbol"])}</b> {worst["change_pct"]:+.2f}%. You got {n_alerts} alert(s) in the last 24 hours.</p>'
                 f'<table style="border-collapse:collapse;font-size:14px">{trs}</table>')
        text = f"{name} market closed.\n" + "\n".join(f"{m['symbol']}: {fmt(m['price'], m['currency'])} ({m['change_pct']:+.2f}%)" for m in quotes)
        try:
            send_email(rows[0]["email"], f"Your {name} watchlist today: {best['symbol']} {best['change_pct']:+.1f}%, {worst['symbol']} {worst['change_pct']:+.1f}%",
                       text, email_shell(f"Your {name} watchlist today", inner))
        except Exception as e:
            log_error(f"Summary email failed: {e}")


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


URGENT_KINDS = {"target", "rule", "position", "ipo", "test", "portfolio", "econ", "security", "reminder"}
digest_pending = {}   # uid -> [alerts waiting to be bundled]
digest_lock = threading.Lock()


def push_user(uid, title, body, url="/", tag=None, urgent=False):
    """Phone/desktop push to every device this user turned notifications on for."""
    if not PUSH_ON:
        return
    subs = q("SELECT endpoint, p256dh, auth FROM push_subs WHERE user_id=?", (uid,))

    def go():
        for sb in subs:
            try:
                webpush.send({"endpoint": sb["endpoint"], "keys": {"p256dh": sb["p256dh"], "auth": sb["auth"]}},
                             {"title": title, "body": body, "url": url, "tag": tag or title[:40]},
                             VAPID["private"], VAPID["public"], SITE_URL if SITE_URL.startswith("https") else "mailto:alerts@stockpulse.invalid",
                             urgency="high" if urgent else "normal")
            except webpush.PushGone:
                x("DELETE FROM push_subs WHERE endpoint=?", (sb["endpoint"],))
            except Exception as e:
                log_error(f"Push failed: {str(e)[:120]}")
    if subs:
        threading.Thread(target=go, daemon=True).start()


def deliver(uid, a, s, urgent):
    """Send one alert (or a digest) to the user's outside channels: push, ntfy, email, Windows toast."""
    level = s.get("notify_level", "off")
    if s.get("quiet") or level == "off" or (level == "important" and not urgent):
        return
    if not urgent and extras.in_quiet_hours(s):   # night time: small alerts wait on the Alerts page
        return
    if s.get("desktop_toast") and TOASTS_AVAILABLE:
        desktop_toast(a["title"], a["body"])
    if s.get("ntfy_topic"):
        threading.Thread(target=ntfy_push, args=(s["ntfy_topic"], a["title"], a["body"], a["level"]), daemon=True).start()
    tg_notify(uid, a["title"], a["body"])
    push_user(uid, a["title"], a["body"], url="/" if a.get("symbol") in (None, "", "TEST", "DIGEST", "PORTFOLIO", "WEEKLY", "ECON", "SECURITY", "SYSTEM")
              else "/#/friends" if a.get("symbol") == "PAPER" and re.search(r"gift|invited you|league|as a friend", str(a.get("title", "")), re.I)
              else "/paper" if a.get("symbol") == "PAPER" else "/?open=" + urllib.parse.quote(a["symbol"]),
              tag=a.get("kind"), urgent=urgent)
    mode = s.get("email_alerts", "urgent")
    if EMAIL_ON and a.get("kind") != "test" and (mode == "all" or (mode == "urgent" and urgent)):
        email_queue.setdefault(uid, []).append(a)


def fire(uid, key, symbol, kind, title, body, level="info", permanent=False, settings=None, link=None):
    k = ("T|" if permanent else "") + key
    cur = x("INSERT OR IGNORE INTO fired VALUES (?,?,?)", (uid, k, time.time()))
    if cur.rowcount == 0:
        return False
    a = {"id": f"{int(time.time()*1000)}{random.randint(100,999)}", "ts": time.time(), "symbol": symbol, "kind": kind,
         "title": title, "body": body, "level": level, "read": False}
    x("INSERT INTO alerts(id, user_id, ts, symbol, kind, title, body, level, read, link) VALUES (?,?,?,?,?,?,?,?,0,?)",
      (a["id"], uid, a["ts"], symbol, kind, title, body, level, link if link and str(link).startswith("https://") else None))
    if link:
        a["link"] = link
    s = settings or get_cfg(uid)["settings"]
    urgent = level == "high" or kind in URGENT_KINDS
    if s.get("smart_digest", True) and not urgent:
        # small stuff gets bundled into one notification at the end of this check
        send_to_user(uid, "alert", {**a, "quiet": True})
        with digest_lock:
            digest_pending.setdefault(uid, []).append(a)
    else:
        send_to_user(uid, "alert", a)
        deliver(uid, a, s, urgent)
    print(f"[alert u{uid}] {title} - {body}", flush=True)
    return True


def flush_digests():
    with digest_lock:
        pending = dict(digest_pending)
        digest_pending.clear()
    for uid, items in pending.items():
        if not items:
            continue
        s = get_cfg(uid)["settings"]
        if len(items) == 1:
            send_to_user(uid, "digest", items[0])
            deliver(uid, items[0], s, False)
            continue
        syms = list(dict.fromkeys(a["symbol"] for a in items))
        kinds = {}
        for a in items:
            kinds[a["kind"]] = kinds.get(a["kind"], 0) + 1
        label = {"rsi": "RSI signals", "52w": "52-week highs/lows", "volume": "volume spikes", "move": "price moves",
                 "gap": "opening gaps", "opportunity": "new setups", "news": "news stories", "earnings": "earnings dates",
                 "cross": "trend crosses", "dividend": "dividends/splits", "ipo_new": "new IPOs", "spike": "sudden moves", "drop": "drops"}
        one = {"RSI signals": "RSI signal", "52-week highs/lows": "52-week high/low", "volume spikes": "volume spike",
               "price moves": "price move", "opening gaps": "opening gap", "new setups": "new setup", "news stories": "news story",
               "earnings dates": "earnings date", "trend crosses": "trend cross", "dividends/splits": "dividend/split",
               "sudden moves": "sudden move", "drops": "drop", "new IPOs": "new IPO"}
        name = lambda k, n: (one.get(label.get(k, k), label.get(k, k)) if n == 1 else label.get(k, k))
        parts = ", ".join(f"{n} {name(k, n)}" for k, n in sorted(kinds.items(), key=lambda kv: -kv[1]))
        d = {"id": f"d{int(time.time()*1000)}", "ts": time.time(), "symbol": "DIGEST", "kind": "digest", "level": "info",
             "title": f"{len(items)} updates on {', '.join(syms[:4])}{'…' if len(syms) > 4 else ''}",
             "body": parts[:240] + ". Open StockPulse for details.", "count": len(items)}
        # keep a readable copy on the Alerts page (Summaries filter), listing every bundled alert
        full = "\n".join(f"• {a['title']}" for a in items[:25]) + (f"\n…and {len(items) - 25} more" if len(items) > 25 else "")
        x("INSERT INTO alerts(id, user_id, ts, symbol, kind, title, body, level, read) VALUES (?,?,?,?,?,?,?,?,0)", (d["id"], uid, d["ts"], "DIGEST", "digest", d["title"], full, "info"))
        send_to_user(uid, "alert", {**d, "body": full, "read": False, "quiet": True})
        send_to_user(uid, "digest", d)
        deliver(uid, d, s, False)


def log_error(msg):
    with lock:
        state["errors"] = (state["errors"] + [{"ts": time.time(), "msg": msg}])[-20:]
        state["error_times"] = [t for t in state["error_times"] if time.time() - t < 3600] + [time.time()]
    print("[error]", msg, flush=True)


# =============================================================== alert rules (per user)
CUR_SIGN = {"USD": "$", "INR": "₹", "EUR": "€", "GBP": "£", "JPY": "¥"}


def fmt(p, cur="USD"):
    if p is None:
        return "-"
    return f"{CUR_SIGN[cur]}{p:,.2f}" if cur in CUR_SIGN else f"{p:,.2f} {cur}"


RULE_METRICS = {
    "price": "Price", "change_pct": "Today's change (%)", "rsi": "RSI (14)", "rel_vol": "Volume vs average (×)",
    "from_sma50": "Distance from 50-day average (%)", "from_sma200": "Distance from 200-day average (%)",
    "from_high52": "Distance from 52-week high (%)", "chg_5d": "5-day change (%)",
    "pct_from_ref": "Change since I set this alert (%)",
}


def clean_rules(rules):
    out = []
    for r in (rules if isinstance(rules, list) else [])[:10]:
        try:
            metric, op, val = str(r.get("metric")), str(r.get("op")), float(r.get("value"))
        except (TypeError, ValueError, AttributeError):
            continue
        if metric in RULE_METRICS and op in ("above", "below"):
            rule = {"id": str(r.get("id") or secrets.token_hex(4))[:12], "metric": metric, "op": op, "value": val,
                    "repeat": "daily" if r.get("repeat") == "daily" else "once"}
            if metric == "pct_from_ref":
                try:
                    rule["ref"] = float(r.get("ref"))
                except (TypeError, ValueError):
                    continue
                if rule["ref"] <= 0:
                    continue
            if r.get("label"):
                rule["label"] = str(r["label"])[:80]
            out.append(rule)
    return out


_fmt = fmt


def apply_rules(uid, item, m, snap, s):
    """User-defined rules like 'RSI below 25' or 'price above 250'."""
    price, day, sym = m["price"], m["_day"], m["symbol"]
    pct = lambda a, b: (a / b - 1) * 100 if a and b else None
    vals = {"price": price, "change_pct": m["change_pct"], "rsi": m["rsi"], "rel_vol": snap.get("rel_vol"),
            "from_sma50": pct(price, m["sma50"]), "from_sma200": pct(price, m["sma200"]),
            "from_high52": pct(price, m["high52"]), "chg_5d": m["chg_5d"]}
    for r in item.get("rules") or []:
        v = pct(price, r.get("ref")) if r["metric"] == "pct_from_ref" else vals.get(r["metric"])
        if v is None:
            continue
        if (r["op"] == "above" and v >= r["value"]) or (r["op"] == "below" and v <= r["value"]):
            label = RULE_METRICS[r["metric"]]
            label = label[0].lower() + label[1:] if label[1:2].islower() else label   # "RSI" stays capitalised
            shown = fmt(v, m["currency"]) if r["metric"] == "price" else f"{v:.2f}"
            target = fmt(r["value"], m["currency"]) if r["metric"] == "price" else f"{r['value']:g}"
            key = f"{sym}|rule|{r['id']}|{r['op']}|{r['value']}" + (f"|{day}" if r["repeat"] == "daily" else "")
            title = f"{sym}: {r['label']}" if r.get("label") else f"{sym}: {label} is {r['op']} {target}"
            if r["metric"] == "pct_from_ref":
                shown = f"{v:+.2f}% since {fmt(r['ref'], m['currency'])}"
            fire(uid, key, sym, "rule", title,
                 f"Now {shown}. Price {fmt(price, m['currency'])} ({m['change_pct']:+.2f}% today).", "high",
                 permanent=r["repeat"] != "daily", settings=s)
    e = state["earnings"].get(sym.upper())
    if e:
        snap["earnings"] = e
        days = (datetime.strptime(e["date"], "%Y-%m-%d").date() - datetime.now(timezone.utc).date()).days if e.get("date") else None
        if s.get("earnings_alerts") and days is not None and 0 <= days <= 1:
            when = "today" if days == 0 else "tomorrow"
            fire(uid, f"{sym}|earn|{e['date']}", sym, "earnings", f"{sym} reports earnings {when}",
                 f"Expected {e['date']}{' (estimated date)' if e.get('estimate') else ''}"
                 + (f". Analysts expect EPS of {e['eps_est']}." if e.get("eps_est") is not None else ".")
                 + " Prices often move sharply around earnings.", "info", permanent=True, settings=s)


def dividend_alerts(uid, m, s):
    if not s.get("dividend_alerts"):
        return
    sym, cur = m["symbol"], m.get("currency") or "USD"
    for d in m.get("_divs") or []:
        if d.get("date") and 0 <= time.time() - d["date"] < 4 * 86400 and d.get("amount"):
            when = datetime.fromtimestamp(d["date"], timezone.utc).strftime("%b %d")
            y = (m.get("dividend") or {}).get("yield")
            fire(uid, f"{sym}|div|{int(d['date'])}", sym, "dividend", f"{sym} paid a dividend of {fmt(d['amount'], cur)} per share",
                 f"Ex-dividend date {when}" + (f". About {y:.2f}% a year at today's price." if y else ".")
                 + " The price often drops by about the dividend on that day.", "info", permanent=True, settings=s)
    for sp in m.get("_splits") or []:
        if sp.get("date") and 0 <= time.time() - sp["date"] < 5 * 86400:
            when = datetime.fromtimestamp(sp["date"], timezone.utc).strftime("%b %d")
            fire(uid, f"{sym}|split|{int(sp['date'])}", sym, "dividend", f"{sym} had a {sp['ratio']} stock split",
                 f"Effective {when}. Your share count changes but your holding's value doesn't. Update your position if you track one.",
                 "high", permanent=True, settings=s)


def levels(sym):
    """Support/resistance from swing highs and lows over the last ~6 months, grouped when within 1.5%."""
    b = get_daily(sym)["bars"][-130:]
    if len(b) < 30:
        return {"support": [], "resistance": []}
    price = b[-1]["c"]
    pts = []
    for i in range(3, len(b) - 3):
        win = b[i - 3:i + 4]
        if b[i]["h"] == max(x_["h"] for x_ in win):
            pts.append(b[i]["h"])
        if b[i]["l"] == min(x_["l"] for x_ in win):
            pts.append(b[i]["l"])
    pts.sort()
    groups = []
    for p_ in pts:
        if groups and p_ <= groups[-1][0] * 1.015:
            groups[-1][1].append(p_)
        else:
            groups.append([p_, [p_]])
    lv = [{"price": round(sum(g[1]) / len(g[1]), 4), "touches": len(g[1])} for g in groups if len(g[1]) >= 2]
    sup = sorted([x_ for x_ in lv if x_["price"] < price * 0.995], key=lambda x_: -x_["price"])[:3]
    res = sorted([x_ for x_ in lv if x_["price"] > price * 1.005], key=lambda x_: x_["price"])[:3]
    for x_ in sup + res:
        x_["distance"] = round((x_["price"] / price - 1) * 100, 2)
    return {"price": price, "support": sup, "resistance": res}


def evaluate(uid, item, m, s):
    fmt = lambda p, _c=m.get("currency") or "USD": _fmt(p, _c)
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
        apply_rules(uid, item, m, snap, s)
        dividend_alerts(uid, m, s)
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
    apply_rules(uid, item, m, snap, s)
    dividend_alerts(uid, m, s)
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
    has_today = bool(b) and bool(tp.get("start")) and b[-1]["t"] >= tp["start"] - 3600   # is today's bar in yet?
    prev = (md or {}).get("prev_close") or ((b[-2]["c"] if len(b) > 1 else None) if has_today else (b[-1]["c"] if b else None))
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
    rating = "Strong buy" if up and score >= 5 else "Buy" if up and score >= 2 else "Watch"
    return {"symbol": sym, "name": meta.get("shortName") or sym, "price": price, "day_chg": day_chg, "rsi": r,
            "market": market_of(sym), "currency": meta.get("currency") or "USD", "rating": rating,
            "trend": "up" if up else "down", "chg_1m": ind["chg_1m"], "setups": setups, "score": score, "ts": time.time()}


def run_scanner():
    users = all_users()
    watched = set()
    for uid in users:
        watched |= {w["symbol"] for w in get_cfg(uid)["watchlist"]}
    from concurrent.futures import ThreadPoolExecutor
    syms = list(dict.fromkeys(UNIVERSE + IN_UNIVERSE + MARKETS["CRYPTO"]["universe"] + MARKETS["COMMOD"]["universe"] + MARKETS["FX"]["universe"] + sorted(s for s in watched if not s.startswith("^"))))
    with ThreadPoolExecutor(max_workers=4) as ex:
        found = [r for r in ex.map(lambda sy: _quiet(scan_symbol, sy), syms) if r]
    found.sort(key=lambda o: (-o["score"], o["rsi"] or 50))
    with lock:
        state["opportunities"] = found
        state["last_scan"] = time.time()
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for uid in users:
        s = get_cfg(uid)["settings"]
        if s.get("scanner_enabled") and s.get("scanner_notify"):
            for o in found:
                if o["score"] >= int(s.get("min_scanner_score", 3)) and o["market"] == s.get("market", "US"):
                    fire(uid, f"{o['symbol']}|scan|{'|'.join(o['setups'])}|{day}", o["symbol"], "opportunity",
                         f"{ {'Strong buy': 'Strong buy signal', 'Buy': 'Buy signal'}.get(o.get('rating'), 'Worth watching') }: {o['symbol']}, {o['setups'][0].lower()}",
                         f"{fmt(o['price'], o['currency'])} ({o['day_chg']:+.1f}% today), RSI {(o['rsi'] or 0):.0f}, score {o['score']}",
                         "opportunity", settings=s)
        send_to_user(uid, "state", public_state(uid))
    flush_digests()


# =============================================================== engine
def poll_all():
    users = all_users()
    cfgs = {uid: get_cfg(uid) for uid in users}
    watchers = {}
    for uid, cfg in cfgs.items():
        for item in cfg["watchlist"]:
            watchers.setdefault(item["symbol"], []).append((uid, item))
    from concurrent.futures import ThreadPoolExecutor
    t0 = time.time()
    syms = list(dict.fromkeys(INDEXES + list(watchers)))

    def get(sym):
        try:
            return sym, fetch_market(sym), None
        except Exception as e:
            return sym, None, e

    with ThreadPoolExecutor(max_workers=6) as ex:     # fetch in parallel: much faster than one at a time
        results = list(ex.map(get, syms))
    failed = 0
    for sym, m, err in results:
        if err is not None:
            failed += 1
            for uid, _ in watchers.get(sym, []):
                with lock:
                    old = state["quotes"].setdefault(uid, {}).get(sym, {"symbol": sym, "name": sym})
                    old["error"] = str(err)
                    state["quotes"][uid][sym] = old
            log_error(f"{sym}: {err}")
            continue
        if sym in INDEX_NAMES:
            m["name"] = INDEX_NAMES[sym]   # e.g. "Gold (per ounce)"
        with lock:
            state["market_data"][sym] = m
            if sym in INDEXES:
                state["indexes"][sym] = {k: m[k] for k in ("symbol", "name", "price", "change_pct", "spark", "prev_close", "currency")}
        for uid, item in watchers.get(sym, []):
            try:
                snap = evaluate(uid, item, m, cfgs[uid]["settings"])
            except Exception as e:
                log_error(f"{sym} rules: {e}")
                continue
            with lock:
                state["quotes"].setdefault(uid, {})[sym] = snap
    any_open = False
    watched_mk = {market_of(sym) for sym in watchers}
    for mk, info in MARKETS.items():          # market status comes from the market's main index
        m = state["market_data"].get(info["indexes"][0])
        if not m:
            continue
        ss, now = m["session"], time.time()
        nxt = ss["end"] if ss["open"] else (ss["start"] if ss["start"] and ss["start"] > now else None)
        any_open |= ss["open"] and mk in watched_mk
        with lock:
            state["markets"][mk] = {"open": ss["open"], "label": ("Open 24/7" if mk == "CRYPTO" else "Market open") if ss["open"] else "Market closed",
                                    "next_change": nxt, "last_end": ss["end"] if ss["end"] and ss["end"] <= now else None}
    with lock:
        state["last_poll"] = time.time()
        state["poll_stats"] = {"symbols": len(syms), "failed": failed, "seconds": round(time.time() - t0, 1)}
    flush_digests()
    for uid in users:
        send_to_user(uid, "state", public_state(uid))
    return any_open


def refresh_sectors():
    from concurrent.futures import ThreadPoolExecutor
    pairs = [(sym, name, mk) for mk, lst in SECTORS.items() for sym, name in lst]
    with ThreadPoolExecutor(max_workers=6) as ex:
        res = list(ex.map(lambda p_: (p_, _quiet(fetch_market, p_[0])), pairs))
    out = {}
    for (sym, name, mk), m in res:
        if m:
            out[sym] = {"symbol": sym, "name": name, "market": mk, "price": m["price"], "change_pct": m["change_pct"],
                        "chg_5d": m["chg_5d"], "chg_1m": m["chg_1m"], "currency": m["currency"]}
    with lock:
        state["sectors"].update(out)
        state["sectors_updated"] = time.time()


def keep_awake():
    """On Render's free plan the app sleeps after 15 idle minutes. Visiting our own public address keeps it awake
    (a backup for the GitHub Actions ping, which GitHub pauses after 60 days without commits)."""
    url = os.environ.get("RENDER_EXTERNAL_URL", "").rstrip("/")
    if not url:
        return
    while True:
        time.sleep(540)
        try:
            urllib.request.urlopen(urllib.request.Request(url + "/healthz", headers={"User-Agent": "StockPulse-keepalive"}), timeout=30).read()
        except Exception as e:
            print("[keepalive]", e, flush=True)


def cleanup_guests():
    old = q("SELECT id FROM users WHERE email LIKE ? AND created<?", ("%" + GUEST_DOMAIN, time.time() - 30 * 86400))
    for r in old:
        if not q("SELECT 1 FROM sessions WHERE user_id=? AND expires>?", (r["id"], time.time())):
            for t in ("sessions", "alerts", "fired", "resets", "shares", "push_subs"):
                x(f"DELETE FROM {t} WHERE user_id=?", (r["id"],))
            x("DELETE FROM users WHERE id=?", (r["id"],))


summaries_done = set()


def engine():
    last_scan = last_earn = last_news = last_ipo = last_sector = 0
    while True:
        try:
            is_open = poll_all()
        except Exception:
            traceback.print_exc(); is_open = False
        users = all_users()
        now = time.time()
        main_open = any((state["markets"].get(m_) or {}).get("open") for m_ in ("US", "IN"))   # the stock markets Ideas cover
        if users and now - last_scan > (900 if is_open or main_open else 3600):
            last_scan = now
            threading.Thread(target=lambda: _safe(run_scanner), daemon=True).start()
        if users and now - last_earn > 6 * 3600:
            last_earn = now
            threading.Thread(target=lambda: _safe(refresh_earnings), daemon=True).start()
        if now - last_ipo > 3 * 3600:
            last_ipo = now
            threading.Thread(target=lambda: _safe(refresh_ipos), daemon=True).start()
        if now - last_sector > (300 if is_open else 1800):
            last_sector = now
            threading.Thread(target=lambda: _safe(refresh_sectors), daemon=True).start()
        if users:
            _safe(check_ipo_reminders)
        if users and now - last_news > (1200 if is_open else 3600):
            last_news = now
            threading.Thread(target=lambda: _safe(check_news), daemon=True).start()
        if EMAIL_ON:
            _safe(flush_emails)
            for mk, st in state["markets"].items():     # daily summary within 6 hours after each close
                if st.get("last_end") and not st["open"] and now - st["last_end"] < 6 * 3600:
                    day = datetime.fromtimestamp(st["last_end"], timezone.utc).strftime("%Y-%m-%d")
                    if (mk, day) in summaries_done:
                        continue
                    summaries_done.add((mk, day))
                    threading.Thread(target=lambda mk=mk, day=day: _safe(lambda: daily_summaries(mk, day)), daemon=True).start()
        x("DELETE FROM fired WHERE ts<? AND key NOT LIKE 'T|%'", (now - 10 * 86400,))
        x("DELETE FROM sessions WHERE expires<?", (now,))
        x("DELETE FROM resets WHERE expires<?", (now,))
        if int(now) % 3600 < 60:
            _safe(cleanup_guests)
        x("DELETE FROM alerts WHERE ts<?", (now - 60 * 86400,))   # keep 60 days of alert history
        # check as often as the most eager user asks (minimum 30 seconds while a market is open)
        polls = [get_cfg(u)["settings"]["poll_open_sec" if is_open else "poll_closed_sec"] for u in users[:200]] or [600]
        wake.wait(max(30, int(min(polls))))
        wake.clear()


def _safe(fn):
    try:
        fn()
    except Exception:
        traceback.print_exc()


def _quiet(fn, *a):
    try:
        return fn(*a)
    except Exception:
        return None


def public_state(uid):
    cfg = get_cfg(uid)
    mk = cfg["settings"].get("market", "US")
    unread = q("SELECT COUNT(*) n FROM alerts WHERE user_id=? AND read=0", (uid,))[0]["n"]
    with lock:
        uq = state["quotes"].get(uid, {})
        return {
            "watchlist": cfg["watchlist"], "settings": cfg["settings"], "market_code": mk,
            "currency": MARKETS[mk]["currency"], "market_name": MARKETS[mk]["name"],
            "quotes": [uq.get(w["symbol"], {"symbol": w["symbol"], "name": w["symbol"], "loading": True})
                       for w in cfg["watchlist"] if market_of(w["symbol"]) == mk],
            "opportunities": [o for o in state["opportunities"] if o.get("market", "US") == mk],
            "universe_size": len(MARKETS[mk]["universe"]),
            "indexes": [state["indexes"][s] for s in MARKETS[mk]["indexes"] if s in state["indexes"]],
            "world": {s: {k: state["indexes"][s].get(k) for k in ("price", "change_pct", "name")} for s in ("SPY", "QQQ", "^NSEI", "^BSESN", "BTC-USD", "GC=F", "INR=X") if s in state["indexes"]},
            "market": state["markets"][mk], "last_poll": state["last_poll"], "last_scan": state["last_scan"],
            "unread": unread, "errors": state["errors"][-5:], "rule_metrics": RULE_METRICS,
            "announce": extras.get_announce(), "now": time.time(), "features": social.features_public(),
        }


def admin_stats():
    now = time.time()
    users = q("SELECT id, email, name, created, config FROM users ORDER BY created DESC")
    popular, markets = {}, {"US": 0, "IN": 0}
    rows = []
    for u in users:
        cfg = json.loads(u["config"] or "{}")
        wl = [w["symbol"] for w in cfg.get("watchlist", [])]
        for s in wl:
            popular[s] = popular.get(s, 0) + 1
        mk = (cfg.get("settings") or {}).get("market", "US")
        markets[mk] = markets.get(mk, 0) + 1
        rows.append({"id": u["id"], "name": u["name"], "email": u["email"], "created": u["created"], "stocks": len(wl), "market": mk,
                     "guest": u["email"].endswith(GUEST_DOMAIN)})
    last_seen = {r["user_id"]: r["m"] for r in q("SELECT user_id, MAX(created) m FROM sessions GROUP BY user_id")}
    for r in rows:
        r["last_sign_in"] = last_seen.get(r["id"])
    count = lambda sql, *a: q(sql, a)[0]["n"]
    return {
        "users": len(users), "new_7d": sum(1 for u in users if now - u["created"] < 7 * 86400),
        "active_sessions": count("SELECT COUNT(DISTINCT user_id) n FROM sessions WHERE expires>?", now),
        "online_now": len({uid for uid, _ in clients}),
        "alerts_24h": count("SELECT COUNT(*) n FROM alerts WHERE ts>?", now - 86400),
        "alerts_7d": count("SELECT COUNT(*) n FROM alerts WHERE ts>?", now - 7 * 86400),
        "shares": count("SELECT COUNT(*) n FROM shares"),
        "push_devices": count("SELECT COUNT(*) n FROM push_subs"),
        "popular": sorted(popular.items(), key=lambda kv: -kv[1])[:15], "markets": markets,
        "user_list": rows[:200], "errors": state["errors"][-10:], "status": status_payload(),
        "guests": sum(1 for r in rows if r["guest"]),
        "signins": [{"name": r["name"], "email": r["email"], "device": device_name(r["agent"]), "ts": r["created"], "guest": r["email"].endswith(GUEST_DOMAIN),
                     "new_account": abs(r["created"] - r["ucreated"]) < 120, "active": r["expires"] > now}
                    for r in q("SELECT s.created, s.expires, s.agent, u.name, u.email, u.created ucreated FROM sessions s JOIN users u ON u.id=s.user_id "
                               "ORDER BY s.created DESC LIMIT 30")],
        "security": {"failed_24h": sum(1 for e in SEC_EVENTS if e["kind"] == "login_failed" and now - e["ts"] < 86400),
                     "blocked_24h": sum(1 for e in SEC_EVENTS if e["kind"] == "login_blocked" and now - e["ts"] < 86400),
                     "recent": [{**e, "who": (e["who"][:2] + "***@" + e["who"].split("@")[-1]) if "@" in e["who"] else "***"} for e in SEC_EVENTS[-15:][::-1]]},
    }


def status_payload():
    now = time.time()
    lp = state["last_poll"]
    healthy = bool(lp and now - lp < 900)
    with lock:
        errs = len([t for t in state["error_times"] if now - t < 3600])
        return {
            "ok": healthy, "uptime": round(now - STARTED), "last_poll": lp, "poll_age": round(now - lp) if lp else None,
            "poll": state["poll_stats"], "errors_last_hour": errs, "last_error": state["errors"][-1] if state["errors"] else None,
            "markets": {k: {"name": MARKETS[k]["name"], "open": v["open"], "next_change": v["next_change"]} for k, v in state["markets"].items()},
            "last_scan": state["last_scan"], "last_news": state["last_news"], "earnings_known": len(state["earnings"]),
            "ipos": {"US": sum(1 for i in state["ipos"] if i["market"] == "US"), "IN": sum(1 for i in state["ipos"] if i["market"] == "IN")},
            "database": "Postgres" if PG else "SQLite", "email": EMAIL_ON,
        }


# =============================================================== http
HTML = "text/html; charset=utf-8"
GZ_CACHE = {}
STATIC = {"/": ("index.html", "text/html; charset=utf-8"), "/index.html": ("index.html", "text/html; charset=utf-8"),
          "/status": ("index.html", "text/html; charset=utf-8"),
          "/app.js": ("app.js", "text/javascript; charset=utf-8"), "/styles.css": ("styles.css", "text/css; charset=utf-8"),
          "/manifest.json": ("manifest.json", "application/manifest+json"), "/icon.svg": ("icon.svg", "image/svg+xml"),
          "/admin": ("index.html", "text/html; charset=utf-8"), "/theme.js": ("theme.js", "text/javascript; charset=utf-8"),
          "/sw.js": ("sw.js", "text/javascript; charset=utf-8"), "/icon-192.png": ("icon-192.png", "image/png"),
          "/icon-512.png": ("icon-512.png", "image/png"), "/apple-touch-icon.png": ("icon-192.png", "image/png"),
          "/robots.txt": ("robots.txt", "text/plain; charset=utf-8"), "/guide-suit.webp": ("guide-suit.webp", "image/webp"),
          "/paper": ("paper.html", "text/html; charset=utf-8"), "/paper.js": ("paper.js", "text/javascript; charset=utf-8"), "/tips.js": ("tips.js", "text/javascript; charset=utf-8"),
          "/paper.css": ("paper.css", "text/css; charset=utf-8"), "/i18n.js": ("i18n.js", "text/javascript; charset=utf-8"),
          "/learn.js": ("learn.js", "text/javascript; charset=utf-8"),
          "/more.js": ("more.js", "text/javascript; charset=utf-8"), "/more2.js": ("more2.js", "text/javascript; charset=utf-8"),
          "/coach.js": ("coach.js", "text/javascript; charset=utf-8"),
          "/social.js": ("social.js", "text/javascript; charset=utf-8"),
          "/friends.js": ("friends.js", "text/javascript; charset=utf-8"),
          "/pro.js": ("pro.js", "text/javascript; charset=utf-8"),
          "/money.js": ("money.js", "text/javascript; charset=utf-8"),
          "/grow.js": ("grow.js", "text/javascript; charset=utf-8"),
          "/a11y.js": ("a11y.js", "text/javascript; charset=utf-8"),
          "/hi.js": ("hi.js", "text/javascript; charset=utf-8"),
          "/site.css": ("site.css", "text/css; charset=utf-8"), "/site.js": ("site.js", "text/javascript; charset=utf-8"),
          "/about": ("about.html", HTML), "/privacy": ("privacy.html", HTML), "/terms": ("terms.html", HTML),
          "/disclaimer": ("disclaimer.html", HTML), "/login": ("index.html", HTML), "/signup": ("index.html", HTML),
          "/og.png": ("og.png", "image/png")}
VISIT_PAGES = {"/signup": "signup", "/login": "signin", "/about": "about", "/privacy": "privacy", "/terms": "terms",
               "/disclaimer": "disclaimer"}
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://s.yimg.com; connect-src 'self'; worker-src 'self'; "
       "manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://accounts.google.com; object-src 'none'")


def public_error(e):
    """Short, safe message for the browser. Details stay in the server log."""
    msg = str(e)
    if isinstance(e, Banned):
        return msg
    if isinstance(e, ValueError) and len(msg) < 120 and not re.search(r"(?i)sql|select|insert|table|traceback|password|secret|token|key=|postgres|sqlite", msg):
        return msg   # our own friendly messages, e.g. "Unknown symbol"
    return "Something went wrong. Please try again."


SEC_EVENTS = []


def sec_event(kind, who=""):
    """Keep the last 300 security events (failed or blocked sign-ins) for the admin page."""
    SEC_EVENTS.append({"ts": time.time(), "kind": kind, "who": (who or "")[:60]})
    del SEC_EVENTS[:-300]


DUMMY_HASH = hash_pw(secrets.token_urlsafe(16))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "StockPulse"
    sys_version = ""

    def log_message(self, *a):
        pass

    # ---- helpers
    def end_headers(self):
        # security headers on every response
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("Permissions-Policy", "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()")
        self.send_header("X-Permitted-Cross-Domain-Policies", "none")
        self.send_header("X-DNS-Prefetch-Control", "off")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        if self.https():
            self.send_header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        super().end_headers()

    def limited(self):
        """Refuse floods: 240 API requests a minute per visitor."""
        if api_limiter.allow(self.client_ip()):
            return False
        self.send_json({"error": "Too many requests. Slow down and try again in a minute."}, 429)
        return True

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

    def body(self, limit=100_000):
        n = int(self.headers.get("Content-Length") or 0)
        if not n or n > limit:
            return {}
        try:
            return json.loads(self.rfile.read(n))
        except Exception:
            return {}

    def token(self):
        c = SimpleCookie(self.headers.get("Cookie") or "")
        return c[COOKIE].value if COOKIE in c else None

    def user(self):
        u = user_from_token(self.token())
        if u and social.ban_info(u["id"]):
            return None
        if u:
            ops.seen(u["id"])
        return u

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
            if path == "/" and not qs and not self.user():   # visitors who aren't signed in see the home page
                ops.visit(self, "home")
                return self.static("home.html", HTML)
            if not self.token() and (path in VISIT_PAGES or path.startswith("/join/")
                                     or (path == "/" and (qs.get("source") or [""])[0] != "app")):
                ops.visit(self, "invite" if path.startswith("/join/") else VISIT_PAGES.get(path, "home"))
            if path == "/.well-known/assetlinks.json":   # lets the Play Store app open StockPulse full-screen (PLAY-STORE.md)
                pkg = os.environ.get("ANDROID_PACKAGE", "").strip()
                fps = [f.strip().upper() for f in os.environ.get("ANDROID_SHA256", "").split(",")]
                fps = [f for f in fps if re.fullmatch(r"([0-9A-F]{2}:){31}[0-9A-F]{2}", f)]
                if not (re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+", pkg) and fps):
                    return self.send_json({"error": "The Android app isn't set up yet"}, 404)
                return self.send_json([{"relation": ["delegate_permission/common.handle_all_urls"],
                                        "target": {"namespace": "android_app", "package_name": pkg,
                                                   "sha256_cert_fingerprints": fps}}])
            if path.startswith("/join/"):   # invite link: the app, with a preview naming who sent it
                body = friends.join_page(path).encode()
                self.send_response(200)
                self.send_header("Content-Type", HTML)
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                self.wfile.write(body)
                return
            if path == "/sitemap.xml":
                urls = "".join(f"<url><loc>{SITE_URL}{p}</loc></url>" for p in ("/", "/about", "/privacy", "/terms", "/disclaimer", "/signup"))
                body = f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'.encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/xml")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            if path in STATIC:
                return self.static(*STATIC[path])
            if path.startswith("/auth/google"):
                return self.google(path, qs)
            if path.startswith("/api/") and self.limited():
                return
            if path == "/healthz":
                # must stay instant: never touch the database here, or a busy moment makes Render think the site is down and restart it
                return self.send_json({"ok": True, "last_poll": state["last_poll"]})
            if path == "/api/auth/config":
                return self.send_json({"invite_required": bool(SIGNUP_CODE), "desktop_toasts": TOASTS_AVAILABLE, "cloud": CLOUD,
                                       "email": EMAIL_ON, "google": GOOGLE_ON, "push": PUSH_ON,
                                       "vapid": VAPID["public"] if VAPID else None, "ft": form_token(), "ai": AI_ON,
                                       "telegram": TG["bot"] if TG["token"] else None, "features": social.features_public()})
            if path == "/api/auth/me":
                u = self.user()
                return self.send_json({"user": me_payload(u)}) if u else self.send_json({"user": None}, 401)
            if path == "/api/status":
                return self.send_json(status_payload())
            if path.startswith("/api/join/"):
                parts = path.split("/")[3:5]
                info = friends.join_info(*(parts + ["", ""])[:2])
                return self.send_json(info or {"error": "That invite link isn't valid any more."}, 200 if info else 404)
            if path.startswith("/api/shared/"):
                sid = path.rsplit("/", 1)[1][:24]
                rows = q("SELECT s.title, s.symbols, s.created, u.name FROM shares s JOIN users u ON u.id=s.user_id WHERE s.id=?", (sid,))
                if not rows:
                    return self.send_json({"error": "This shared watchlist doesn't exist or was removed"}, 404)
                r = rows[0]
                return self.send_json({"id": sid, "title": r["title"], "owner": r["name"].split(" ")[0], "symbols": json.loads(r["symbols"]),
                                       "created": r["created"]})
            u = self.user()
            if not u:
                return self.send_json({"error": "Please sign in"}, 401)
            uid = u["id"]
            if path == "/api/start":
                return self.send_json(ops.start_status(u))
            sym_in = urllib.parse.unquote(path.rsplit("/", 1)[1]).upper() if path.count("/") >= 3 else ""
            if path.startswith(("/api/backtest/", "/api/history/", "/api/news/", "/api/levels/", "/api/journal/")) and not SYMBOL_RE.match(sym_in):
                return self.send_json({"error": "Invalid symbol"}, 400)
            if path.startswith("/api/backtest/"):
                return self.send_json(backtest(sym_in))
            if path.startswith("/api/fundamentals/"):
                if not SYMBOL_RE.match(sym_in):
                    return self.send_json({"error": "Invalid symbol"}, 400)
                return self.send_json(ex_fundamentals(sym_in))
            if path == "/api/portfolio":
                return self.send_json(ex_portfolio(uid))
            if path == "/api/money/tax":
                try:
                    slab = int((qs.get("slab") or ["30"])[0])
                except ValueError:
                    slab = 30
                return self.send_json(money.tax_report(uid, slab))
            if path == "/api/money/dividends":
                return self.send_json(money.dividends(uid))
            if path == "/api/goals":
                return self.send_json(money.goals_view(uid))
            if path == "/api/screener":
                mk = (qs.get("market") or ["US"])[0]
                if mk not in MARKETS:
                    return self.send_json({"error": "Unknown market"}, 400)
                return self.send_json(ex_screener(mk))
            if path == "/api/econ":
                cfg = get_cfg(uid)
                with lock:
                    return self.send_json({"events": state.get("econ") or [], "updated": state.get("econ_updated"),
                                           "reminders": list((cfg.get("econ_reminders") or {}).keys())})
            if path == "/api/deals":
                with lock:
                    return self.send_json(state.get("deals") or {"US": [], "IN": [], "updated": None})
            if path == "/api/popular":
                mk = (qs.get("market") or ["US"])[0]
                return self.send_json(ex_popular(mk if mk in MARKETS else "US"))
            if path == "/api/weekly":
                r = weekly_text(uid)
                return self.send_json({"title": r[0], "body": r[1]} if r else {"title": "Nothing to report yet", "body": "Add some stocks to your watchlist first."})
            if path.startswith("/api/paper") and not social.feature_on("paper"):
                return self.send_json({"error": social.OFF_MSG["paper"], "off": True}, 503)
            if path == "/api/friends":
                return self.send_json(social.friends_get(uid))
            if path == "/api/friends/hub":
                return self.send_json(friends.hub(uid))
            if path == "/api/friends/unread":
                return self.send_json({"unread": friends.unread(uid)})
            if path.startswith("/api/comments/"):
                if not SYMBOL_RE.match(sym_in):
                    return self.send_json({"error": "Invalid symbol"}, 400)
                return self.send_json(social.comments_get(uid, sym_in, is_admin(u)))
            if path in ("/api/admin/growth", "/api/admin/comments", "/api/admin/bans", "/api/admin/features"):
                if not is_admin(u):
                    return self.send_json({"error": "Only the site owner can see this"}, 403)
                return self.send_json({"/api/admin/growth": social.admin_growth, "/api/admin/comments": social.admin_comments,
                                       "/api/admin/bans": social.admin_bans, "/api/admin/features": social.admin_features}[path]())
            if path == "/api/paper/options/chain":
                sym_o = (qs.get("symbol") or [""])[0].upper().strip()
                if not SYMBOL_RE.match(sym_o):
                    return self.send_json({"error": "Type a US stock symbol, like AAPL"}, 400)
                try:
                    r_ = options.chain(sym_o, (qs.get("exp") or [None])[0])
                except ValueError as e:
                    return self.send_json({"error": str(e)}, 400)
                return self.send_json(r_, 400 if "error" in r_ else 200)
            if path == "/api/paper":
                return self.send_json(paper_state(uid))
            if path == "/api/paper/report":
                return self.send_json(paper_report(uid))
            if path == "/api/paper/journal":
                return self.send_json(paper_journal(uid))
            if path == "/api/picks":
                mk = (qs.get("market") or ["US"])[0]
                if mk not in extras.PICK_MARKETS:
                    return self.send_json({"market": mk, "unsupported": True, "picks": []})
                return self.send_json(extras.picks_get(mk))
            if path == "/api/article":
                return self.send_json(extras.article((qs.get("url") or [""])[0]))
            if path == "/api/newsfeed":
                mk = (qs.get("market") or ["US"])[0]
                return self.send_json(newsfeed(uid, mk if mk in MARKETS else "US"))
            if path == "/api/mf":
                return self.send_json(mf_mine(uid))
            if path == "/api/mf/search":
                return self.send_json(mf_search((qs.get("q") or [""])[0]))
            if path.startswith("/api/mf/fund/"):
                code = path.rsplit("/", 1)[1]
                if not code.isdigit():
                    return self.send_json({"error": "Unknown fund"}, 400)
                return self.send_json(mf_detail(code))
            if path == "/api/quote":
                s_ = (qs.get("s") or [""])[0].upper()
                if not SYMBOL_RE.match(s_):
                    return self.send_json({"error": "Invalid symbol"}, 400)
                m_ = state["market_data"].get(s_)
                if not m_ or time.time() - (m_.get("updated") or 0) > 300:
                    c_ = quote_cache.get(s_)
                    if c_ and time.time() - c_[0] < 120:
                        m_ = c_[1]
                    else:
                        try:
                            m_ = fetch_market(s_); quote_cache[s_] = (time.time(), m_)
                        except Exception:
                            return self.send_json({"error": "No price right now"}, 400)
                return self.send_json({k: v for k, v in m_.items() if not k.startswith("_") and k != "spark"})
            if path == "/api/similar":
                s_ = (qs.get("s") or [""])[0].upper()
                if not SYMBOL_RE.match(s_):
                    return self.send_json({"error": "Invalid symbol"}, 400)
                return self.send_json(extras.similar(s_))
            if path == "/api/compare":
                syms = [s_ for s_ in dict.fromkeys(x_.strip().upper() for x_ in (qs.get("s") or [""])[0].split(",")) if s_][:4]
                if not syms or not all(SYMBOL_RE.match(s_) for s_ in syms):
                    return self.send_json({"error": "Pick 2 to 4 stocks"}, 400)
                return self.send_json(extras.compare(syms))
            if path == "/api/replay/history":
                s_, d_ = (qs.get("s") or [""])[0].upper(), (qs.get("start") or [""])[0]
                if not SYMBOL_RE.match(s_) or not re.fullmatch(r"(19[89]\d|20\d\d)-\d\d-\d\d", d_):
                    return self.send_json({"error": "Pick a stock and a date"}, 400)
                try:
                    return self.send_json(extras.replay_history(s_, d_))
                except ValueError as e:
                    return self.send_json({"error": str(e)}, 400)
                except Exception:
                    return self.send_json({"error": f"Couldn't load prices for {s_} from that date. It may not have been trading yet, or the symbol may be wrong."}, 400)
            if path == "/api/paper/leagues":
                if not social.feature_on("leagues"):
                    return self.send_json({"error": social.OFF_MSG["leagues"], "off": True}, 503)
                return self.send_json(extras.leagues_for(uid))
            if path == "/api/paper/leaderboard":
                b = paper_leaderboard()
                return self.send_json({cur: ([{**{k: v for k, v in e.items() if k != "uid"}, "me": e["uid"] == uid} for e in rows] if isinstance(rows, list) else rows)
                                      for cur, rows in b.items()})
            if path == "/api/sessions":
                mine = tok_hash(self.token() or "")
                return self.send_json([{"id": r["token_hash"][:16], "device": device_name(r["agent"]), "since": r["created"], "expires": r["expires"],
                                        "current": r["token_hash"] == mine}
                                       for r in q("SELECT token_hash, created, expires, agent FROM sessions WHERE user_id=? AND expires>? ORDER BY created DESC",
                                                  (uid, time.time()))])
            if path == "/api/2fa":
                t = get_cfg(uid).get("totp") or {}
                return self.send_json({"on": bool(t.get("on")), "backup_left": len(t.get("backup") or [])})
            if path == "/api/telegram":
                return self.send_json({"available": bool(TG["token"]), "bot": TG["bot"], "linked": bool(get_cfg(uid).get("telegram_chat"))})
            if path.startswith("/api/export/") and path.endswith(".csv"):
                what = path[len("/api/export/"):-4]
                if what == "tax":
                    try:
                        slab = int((qs.get("slab") or ["30"])[0])
                    except ValueError:
                        slab = 30
                    body = money.tax_csv(uid, slab)
                else:
                    body = ex_csv(uid, what)
                if body is None:
                    return self.send_json({"error": "Not found"}, 404)
                raw = body.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition", f'attachment; filename="stockpulse-{what}-{datetime.now().strftime("%Y-%m-%d")}.csv"')
                self.send_header("Content-Length", str(len(raw)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(raw)
                return
            if path.startswith("/api/levels/"):
                return self.send_json(levels(sym_in))
            if path.startswith("/api/journal/"):
                return self.send_json(get_cfg(uid).get("journal", {}).get(sym_in, []))
            if path == "/api/sectors":
                mk = (qs.get("market") or ["US"])[0]
                with lock:
                    return self.send_json({"updated": state["sectors_updated"],
                                           "sectors": [state["sectors"][sy] for sy, _ in SECTORS.get(mk, []) if sy in state["sectors"]]})
            if path == "/api/ipos":
                cfg = get_cfg(uid)
                with lock:
                    return self.send_json({"updated": state["ipos_updated"], "ipos": state["ipos"],
                                           "reminders": list((cfg.get("ipo_reminders") or {}).keys())})
            if path == "/api/admin":
                if not is_admin(u):
                    return self.send_json({"error": "Only the site owner can see this"}, 403)
                return self.send_json(admin_stats())
            if path in ("/api/admin/backup", "/api/admin/backup/status", "/api/admin/log", "/api/admin/messages",
                        "/api/admin/funnel"):
                if not is_admin(u):
                    return self.send_json({"error": "Only the site owner can see this"}, 403)
                if path == "/api/admin/funnel":
                    return self.send_json(ops.funnel((qs.get("days") or ["30"])[0]))
                if path == "/api/admin/messages":
                    return self.send_json(ops.messages())
                if path == "/api/admin/log":
                    return self.send_json(ops.admin_log())
                if path == "/api/admin/backup/status":
                    return self.send_json(ops.backup_status())
                raw = ops.make_backup(secrets_too=True)
                ops.log_admin(u, path, extra="Downloaded a full backup")
                kv_set("backup_last", json.dumps({"ts": time.time(), "size": len(raw), "how": "download"}))
                self.send_response(200)
                self.send_header("Content-Type", "application/gzip")
                self.send_header("Content-Disposition", f'attachment; filename="{ops.backup_name()}"')
                self.send_header("Content-Length", str(len(raw)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(raw)
                return
            if path == "/api/admin/paper" or path.startswith("/api/admin/paper/"):
                if not is_admin(u):
                    return self.send_json({"error": "Only the site owner can see this"}, 403)
                if path == "/api/admin/paper":
                    return self.send_json(extras.admin_paper())
                if path == "/api/admin/paper/gifts":
                    return self.send_json(extras.admin_gifts_log())
                if path == "/api/admin/paper/announce":
                    return self.send_json(extras.get_announce() or {})
                who = path.rsplit("/", 1)[1]
                d = extras.admin_paper_user(int(who)) if who.isdigit() else None
                return self.send_json(d) if d else self.send_json({"error": "Not found"}, 404)
            if path == "/api/state":
                return self.send_json(public_state(uid))
            if path == "/api/word":
                return self.send_json(extras.word_of_day("hi" if (qs.get("lang") or [""])[0] == "hi" else "en"))
            if path == "/api/announce":
                return self.send_json(extras.get_announce() or {})
            if path.startswith("/api/explain/"):
                sym_e = urllib.parse.unquote(path.rsplit("/", 1)[1]).upper()
                if not SYMBOL_RE.match(sym_e):
                    return self.send_json({"error": "Invalid symbol"}, 400)
                return self.send_json(coach_explain(sym_e))
            if path == "/api/today":
                return self.send_json(coach_today(uid))
            if path == "/api/paper/review":
                return self.send_json(coach_review(uid, "INR" if (qs.get("account") or [""])[0] == "INR" else "USD"))
            if path == "/api/earnings":
                return self.send_json(extras.earnings_list(uid, (qs.get("market") or ["US"])[0]))
            if path.startswith("/api/sector/"):
                return self.send_json(extras.sector_members(urllib.parse.unquote(path.rsplit("/", 1)[1])))
            if path == "/api/alerts":
                return self.send_json(q("SELECT id, ts, symbol, kind, title, body, level, read, link FROM alerts WHERE user_id=? "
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
            traceback.print_exc()
            log_error(f"{path}: {str(e)[:150]}")
            self.send_json({"error": public_error(e)}, 500)

    def history(self, sym, rng):
        def pack(b, s50, s200, rs):
            return {"t": [r["t"] for r in b], "o": [r["o"] for r in b], "h": [r["h"] for r in b], "l": [r["l"] for r in b],
                    "c": [r["c"] for r in b], "v": [r["v"] for r in b], "sma50": s50, "sma200": s200, "rsi": rs}
        if rng in ("1d", "5d"):
            b = bars(yf_chart(sym, rng, "5m" if rng == "1d" else "15m")); c = [r["c"] for r in b]
            return self.send_json(pack(b, [None] * len(c), [None] * len(c), rsi_series(c)))
        if rng == "5y":
            b = bars(yf_chart(sym, "5y", "1wk")); c = [r["c"] for r in b]
            return self.send_json(pack(b, sma_series(c, 10), sma_series(c, 40), rsi_series(c)))
        full = get_daily(sym)["bars"]
        n = {"1mo": 22, "3mo": 63, "6mo": 126}.get(rng, 252)
        b = full[-n:]
        c_full = [r["c"] for r in full]
        off = len(full) - len(b)
        return self.send_json(pack(b, sma_series(c_full, 50)[off:], sma_series(c_full, 200)[off:], rsi_series(c_full)[off:]))

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        # CSRF guard: browsers can't send this header cross-site without a CORS preflight, which we never allow.
        if self.headers.get("X-StockPulse") != "1":
            return self.send_json({"error": "Bad request"}, 403)
        if self.limited():
            return
        if path == "/api/contact":   # the contact form works without an account
            data = self.body()
            body, code = ops.contact(data, self.client_ip(), self.user())
            return self.send_json(body, code)
        if path == "/api/admin/restore":   # big upload: check it's the owner before reading it
            u = self.user()
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            data = self.body(60_000_000)
            try:
                body, code = ops.restore(data)
            except Exception as e:
                traceback.print_exc()
                return self.send_json({"error": f"Restore failed, nothing was changed: {str(e)[:160]}"}, 500)
            if code == 200:
                ops.log_admin(u, path, extra=f"Restored the site from a backup ({body['users']} accounts)")
                if CLOUD:   # start fresh so nothing old stays in memory; Render brings the site back in a few seconds
                    threading.Timer(3, lambda: os._exit(3)).start()
            return self.send_json(body, code)
        data = self.body()
        try:
            if path.startswith("/api/auth/"):
                return self.auth(path, data)
            u = self.user()
            if not u:
                return self.send_json({"error": "Please sign in"}, 401)
            return self.app_post(u, path, data)
        except Banned as e:
            return self.send_json({"error": str(e)}, 403)
        except Exception as e:
            traceback.print_exc()
            log_error(f"{path}: {str(e)[:150]}")
            self.send_json({"error": public_error(e)}, 500)

    def auth(self, path, data):
        if path in ("/api/auth/signup", "/api/auth/guest") and not social.feature_on("signups"):
            return self.send_json({"error": social.OFF_MSG["signups"]}, 403)
        if path == "/api/auth/signup":
            name = str(data.get("name", "")).strip()[:60]
            email = str(data.get("email", "")).strip().lower()[:200]
            pw = str(data.get("password", ""))
            if not name:
                return self.send_json({"error": "Enter your name", "field": "name"}, 400)
            if not EMAIL_RE.match(email):
                return self.send_json({"error": "Enter a valid email address", "field": "email"}, 400)
            ip = self.client_ip()
            # bot traps: a hidden field humans never fill, and a signed form token that must be 2s+ old
            if str(data.get("website", "")).strip() or not form_token_ok(data.get("ft")):
                return self.send_json({"error": "Please reload the page and try again."}, 400)
            if rate_limited(f"{ip}|signup", limit=5, window=3600):
                return self.send_json({"error": "Too many new accounts from your network. Try again in an hour."}, 429)
            if email.split("@")[-1] in DISPOSABLE:
                return self.send_json({"error": "Please use a permanent email address", "field": "email"}, 400)
            prob = password_problem(pw, email)
            if prob:
                return self.send_json({"error": prob, "field": "password"}, 400)
            if SIGNUP_CODE and not hmac.compare_digest(str(data.get("invite", "")).strip(), SIGNUP_CODE):
                key = f"{self.client_ip()}|invite"
                if rate_limited(key):
                    return self.send_json({"error": "Too many attempts. Try again in 10 minutes."}, 429)
                login_failures.setdefault(key, []).append(time.time())
                return self.send_json({"error": "That invite code isn't right", "field": "invite"}, 403)
            if q("SELECT 1 FROM users WHERE email=?", (email,)):
                return self.send_json({"error": "An account with this email already exists", "field": "email"}, 409)
            login_failures.setdefault(f"{ip}|signup", []).append(time.time())
            first = not all_users()
            cur = x("INSERT INTO users(email, name, pw, created, config) VALUES (?,?,?,?,?)",
                    (email, name, hash_pw(pw), time.time(), json.dumps({"watchlist": []})),
                    returning_id=PG)
            uid = cur.lastrowid
            if first:
                migrate_legacy(uid)
            token, age = new_session(uid, self.headers.get("User-Agent"), True)
            wake.set()
            if EMAIL_ON:
                threading.Thread(target=lambda: _safe(lambda: send_welcome(email, name)), daemon=True).start()
            return self.send_json({"user": me_payload(user_from_token(token))}, cookie=self.cookie(token, age))
        if path == "/api/auth/login":
            email = str(data.get("email", "")).strip().lower()
            pw = str(data.get("password", ""))
            key = f"{self.client_ip()}|{email}"
            ipkey = f"{self.client_ip()}|anylogin"
            if str(data.get("website", "")).strip():   # hidden field only bots fill in
                return self.send_json({"error": "Email or password is incorrect"}, 401)
            if rate_limited(key) or rate_limited(f"acct|{email}", limit=20, window=3600) or rate_limited(ipkey, limit=30, window=3600):
                sec_event("login_blocked", email)
                return self.send_json({"error": "Too many attempts. Try again in 10 minutes."}, 429)
            if not EMAIL_RE.match(email) or len(pw) > 200:
                check_pw(pw[:200], DUMMY_HASH)
                return self.send_json({"error": "Email or password is incorrect"}, 401)
            rows = q("SELECT id, pw FROM users WHERE email=?", (email,))
            ok = check_pw(pw, rows[0]["pw"]) if rows else (check_pw(pw, DUMMY_HASH) and False)   # same work either way
            if not rows or not ok or email.endswith(GUEST_DOMAIN):
                for k in (key, f"acct|{email}", ipkey):
                    login_failures.setdefault(k, []).append(time.time())
                sec_event("login_failed", email)
                if rows and len([t for t in login_failures.get(f"acct|{email}", []) if time.time() - t < 3600]) == 5:
                    fire(rows[0]["id"], f"badpw|{int(time.time() // 3600)}", "SECURITY", "security",
                         "Someone is trying to sign in to your account",
                         "5 wrong passwords in the last hour. If this wasn't you, your account is still safe, but consider changing "
                         "to a longer password and turning on two-step sign-in in Account.", "high")
                return self.send_json({"error": "Email or password is incorrect"}, 401)
            login_failures.pop(key, None)
            if (get_cfg(rows[0]["id"]).get("totp") or {}).get("on"):
                ts = str(int(time.time()))
                body = f"{rows[0]['id']}.{ts}.{1 if data.get('remember', True) else 0}"
                ticket = body + "." + hmac.new(SERVER_SECRET, ("2fa|" + body).encode(), hashlib.sha256).hexdigest()[:32]
                return self.send_json({"need_code": True, "ticket": ticket})
            token, age = new_session(rows[0]["id"], self.headers.get("User-Agent"), bool(data.get("remember", True)))
            return self.send_json({"user": me_payload(user_from_token(token))}, cookie=self.cookie(token, age))
        if path == "/api/auth/login2":
            try:
                uid_s, ts, rem, sig = str(data.get("ticket", "")).split(".")
                good = hmac.compare_digest(sig, hmac.new(SERVER_SECRET, f"2fa|{uid_s}.{ts}.{rem}".encode(), hashlib.sha256).hexdigest()[:32])
                uid2 = int(uid_s)
            except Exception:
                good = False
            if not good or time.time() - int(ts) > 600:
                return self.send_json({"error": "That took too long. Sign in again."}, 400)
            k2 = f"2fa|{uid2}"
            if rate_limited(k2, limit=6, window=600):
                return self.send_json({"error": "Too many wrong codes. Try again in 10 minutes."}, 429)
            with ex_cfg_lock:
                cfg = get_cfg(uid2)
                ok, used_backup = totp_check_login(cfg, data.get("code", ""))
                if used_backup:
                    set_cfg(uid2, cfg)
            if not ok:
                login_failures.setdefault(k2, []).append(time.time())
                return self.send_json({"error": "That code isn't right. Check your authenticator app and try again.", "field": "code"}, 401)
            login_failures.pop(k2, None)
            token, age = new_session(uid2, self.headers.get("User-Agent"), rem == "1")
            return self.send_json({"user": me_payload(user_from_token(token)), "backup_left": len((cfg.get("totp") or {}).get("backup") or [])},
                                  cookie=self.cookie(token, age))
        if path == "/api/auth/guest":
            ip = self.client_ip()
            if str(data.get("website", "")).strip() or not form_token_ok(data.get("ft")):
                return self.send_json({"error": "Please reload the page and try again."}, 400)
            if rate_limited(f"{ip}|guest", limit=10, window=3600):
                return self.send_json({"error": "Too many guest visits from your network. Try again in an hour."}, 429)
            login_failures.setdefault(f"{ip}|guest", []).append(time.time())
            uid = x("INSERT INTO users(email, name, pw, created, config) VALUES (?,?,?,?,?)",
                    (f"guest-{secrets.token_hex(8)}{GUEST_DOMAIN}", "Guest", hash_pw(secrets.token_urlsafe(32)), time.time(),
                     json.dumps({"watchlist": [], "guest": True})), returning_id=PG).lastrowid
            token, age = new_session(uid, self.headers.get("User-Agent"), True)
            wake.set()
            return self.send_json({"user": me_payload(user_from_token(token))}, cookie=self.cookie(token, age))
        if path == "/api/auth/forgot":
            email = str(data.get("email", "")).strip().lower()[:200]
            key = f"{self.client_ip()}|forgot"
            if rate_limited(key):
                return self.send_json({"error": "Too many requests. Try again in 10 minutes."}, 429)
            login_failures.setdefault(key, []).append(time.time())
            if not EMAIL_ON:
                return self.send_json({"error": "Password reset by email isn't set up on this site yet. Ask the site owner for help."}, 503)
            rows = q("SELECT id FROM users WHERE email=?", (email,)) if EMAIL_RE.match(email) else []
            if rows:   # same answer either way, so nobody can test which emails have accounts
                token = secrets.token_urlsafe(32)
                x("INSERT INTO resets VALUES (?,?,?,0)", (tok_hash(token), rows[0]["id"], time.time() + 3600))
                link = f"{SITE_URL}/?reset={token}"
                inner = (f'<p>Someone (hopefully you) asked to reset your StockPulse password.</p>'
                         f'<p><a href="{link}" style="display:inline-block;background:#2F6FDB;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Choose a new password</a></p>'
                         f'<p style="color:#6B7480">This link works once and expires in 1 hour. If you didn\'t ask for this, ignore this email; your password stays the same.</p>')
                threading.Thread(target=lambda: _safe(lambda: send_email(
                    email, "Reset your StockPulse password", f"Reset your password (link expires in 1 hour):\n{link}\n\nIf you didn't ask for this, ignore this email.",
                    email_shell("Reset your password", inner))), daemon=True).start()
            return self.send_json({"ok": True})
        if path == "/api/auth/reset":
            token, pw = str(data.get("token", "")), str(data.get("password", ""))
            prob = password_problem(pw)
            if prob:
                return self.send_json({"error": prob, "field": "password"}, 400)
            rows = q("SELECT user_id FROM resets WHERE token_hash=? AND used=0 AND expires>?", (tok_hash(token), time.time()))
            if not rows:
                return self.send_json({"error": "This reset link has expired or was already used. Ask for a new one."}, 400)
            uid = rows[0]["user_id"]
            x("UPDATE resets SET used=1 WHERE token_hash=?", (tok_hash(token),))
            x("UPDATE users SET pw=? WHERE id=?", (hash_pw(pw), uid))
            x("DELETE FROM sessions WHERE user_id=?", (uid,))
            token2, age = new_session(uid, self.headers.get("User-Agent"), True)
            return self.send_json({"user": me_payload(user_from_token(token2))}, cookie=self.cookie(token2, age))
        if path == "/api/auth/logout":
            t = self.token()
            if t:
                x("DELETE FROM sessions WHERE token_hash=?", (tok_hash(t),))
            return self.send_json({"ok": True}, cookie=self.cookie("", 0))
        return self.send_json({"error": "Not found"}, 404)

    def app_post(self, u, path, data):
        uid = u["id"]
        if path.startswith("/api/friends/") and path not in ("/api/friends/add", "/api/friends/remove"):
            body, code = friends.post(u, path, data)
            return self.send_json(body, code)
        if path.startswith("/api/friends/"):
            body, code = social.friends_post(u, path, data)
            return self.send_json(body, code)
        if path.startswith("/api/comments/"):
            body, code = social.comments_post(u, path, data)
            if code == 200 and path in ("/api/comments/delete", "/api/comments/approve") and is_admin(u):
                ops.log_admin(u, path, data)
            return self.send_json(body, code)
        if path in ("/api/admin/ban", "/api/admin/feature"):
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            body, code = social.admin_ban(u, data) if path == "/api/admin/ban" else social.admin_set_feature(data)
            if code == 200:
                ops.log_admin(u, path, data)
            return self.send_json(body, code)
        if path == "/api/join/accept":
            body, code = friends.join_accept(u, data)
            return self.send_json(body, code)
        if path == "/api/admin/recaps/run":
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            return self.send_json({"closed": friends.run_recaps(force=True)})
        if path == "/api/start/hide":
            return self.send_json(ops.start_hide(u["id"]))
        if path == "/api/admin/messages/done":
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            body, code = ops.message_done(data)
            return self.send_json(body, code)
        if path in ("/api/admin/backup/email", "/api/admin/email/test"):
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            body, code = ops.email_backup(force=True) if path == "/api/admin/backup/email" else ops.send_test(u)
            if code == 200:
                ops.log_admin(u, path, extra="Emailed a backup to the owner" if path == "/api/admin/backup/email" else "Sent a test email")
            return self.send_json(body, code)
        if path.startswith("/api/paper/") and not social.feature_on("paper"):
            return self.send_json({"error": social.OFF_MSG["paper"]}, 503)
        if path.startswith("/api/paper/league/") and not social.feature_on("leagues"):
            return self.send_json({"error": social.OFF_MSG["leagues"]}, 503)
        if path == "/api/paper/options/order":
            body, code = options.order(uid, data)
            return self.send_json(body, code)
        if path == "/api/account":
            name = str(data.get("name", "")).strip()[:60]
            if not name:
                return self.send_json({"error": "Name can't be empty"}, 400)
            x("UPDATE users SET name=? WHERE id=?", (name, uid))
            return self.send_json({"user": {**u, "name": name}})
        if path == "/api/account/upgrade":
            # a guest keeps everything and becomes a normal account
            if not is_guest(u):
                return self.send_json({"error": "You already have an account"}, 400)
            name = str(data.get("name", "")).strip()[:60]
            email = str(data.get("email", "")).strip().lower()[:200]
            pw = str(data.get("password", ""))
            if not name:
                return self.send_json({"error": "Enter your name", "field": "name"}, 400)
            if not EMAIL_RE.match(email) or email.endswith(GUEST_DOMAIN):
                return self.send_json({"error": "Enter a valid email address", "field": "email"}, 400)
            if email.split("@")[-1] in DISPOSABLE:
                return self.send_json({"error": "Please use a permanent email address", "field": "email"}, 400)
            prob = password_problem(pw, email)
            if prob:
                return self.send_json({"error": prob, "field": "password"}, 400)
            if q("SELECT 1 FROM users WHERE email=?", (email,)):
                return self.send_json({"error": "An account with this email already exists. Sign in instead.", "field": "email"}, 409)
            cfg = get_cfg(uid)
            cfg.pop("guest", None)
            x("UPDATE users SET email=?, name=?, pw=?, config=? WHERE id=?", (email, name, hash_pw(pw), json.dumps(cfg), uid))
            return self.send_json({"user": me_payload(user_from_token(self.token()))})
        if path == "/api/account/password":
            row = q("SELECT pw FROM users WHERE id=?", (uid,))[0]
            if not check_pw(str(data.get("current", "")), row["pw"]):
                return self.send_json({"error": "Current password is incorrect", "field": "current"}, 400)
            prob = password_problem(str(data.get("new", "")), u["email"])
            if prob:
                return self.send_json({"error": prob, "field": "new"}, 400)
            x("UPDATE users SET pw=? WHERE id=?", (hash_pw(str(data["new"])), uid))
            x("DELETE FROM sessions WHERE user_id=? AND token_hash<>?", (uid, tok_hash(self.token())))
            return self.send_json({"ok": True})
        if path == "/api/sessions/revoke":
            sid = str(data.get("id", ""))[:16]
            rows = q("SELECT token_hash FROM sessions WHERE user_id=?", (uid,))
            hit = [r["token_hash"] for r in rows if r["token_hash"].startswith(sid) and len(sid) == 16]
            if not hit:
                return self.send_json({"error": "That device is already signed out"}, 404)
            x("DELETE FROM sessions WHERE token_hash=? AND user_id=?", (hit[0], uid))
            return self.send_json({"ok": True})
        if path == "/api/account/logout-all":
            x("DELETE FROM sessions WHERE user_id=?", (uid,))
            return self.send_json({"ok": True}, cookie=self.cookie("", 0))
        if path == "/api/account/delete":
            row = q("SELECT pw FROM users WHERE id=?", (uid,))[0]
            if not check_pw(str(data.get("password", "")), row["pw"]):
                return self.send_json({"error": "Password is incorrect", "field": "password"}, 400)
            for t in ("sessions", "alerts", "fired", "resets", "shares", "push_subs"):
                x(f"DELETE FROM {t} WHERE user_id=?", (uid,))
            x("DELETE FROM users WHERE id=?", (uid,))
            with lock:
                state["quotes"].pop(uid, None)
            return self.send_json({"ok": True}, cookie=self.cookie("", 0))

        cfg = get_cfg(uid)
        if path == "/api/watchlist":
            sym = str(data.get("symbol", "")).strip().upper()
            if not SYMBOL_RE.match(sym):
                return self.send_json({"error": "Invalid symbol"}, 400)
            try:
                yf_chart(sym, "1d", "1d")
            except Exception as e:
                return self.send_json({"error": f"{sym}: {e}"}, 400)
            if not any(w["symbol"] == sym for w in cfg["watchlist"]):
                cfg["watchlist"].append({"symbol": sym})
                cfg.setdefault("first_stock", time.time())
                set_cfg(uid, cfg)
            wake.set()
            return self.send_json(public_state(uid))
        if path.startswith("/api/watchlist/"):
            sym = urllib.parse.unquote(path.rsplit("/", 1)[1]).upper()
            for w in cfg["watchlist"]:
                if w["symbol"] == sym:
                    if "rules" in data:
                        w["rules"] = clean_rules(data["rules"])
                        if not w["rules"]:
                            w.pop("rules")
                    for k in ("above", "below", "shares", "cost", "stop_pct", "take_pct", "notes", "folder"):
                        if k not in data:
                            continue
                        v = data[k]
                        if k == "folder":
                            v = str(v or "").strip()[:30]
                        elif k != "notes":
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
                    if k in CHOICES and v not in CHOICES[k]:
                        continue
                cfg["settings"][k] = v
            cfg["settings"]["poll_open_sec"] = max(30, cfg["settings"]["poll_open_sec"])
            cfg["_poll_v2"] = True
            mk = cfg["settings"]["market"]
            set_cfg(uid, cfg); wake.set()
            return self.send_json(public_state(uid))
        if path == "/api/portfolio/import":
            body, code = extras.portfolio_import(uid, data)
            return self.send_json(body, code)
        if path in ("/api/portfolio", "/api/portfolio/edit", "/api/portfolio/delete"):
            body, code = ex_portfolio_post(uid, path, data)
            return self.send_json(body, code)
        if path == "/api/portfolio/sell":
            body, code = money.sell(uid, data)
            return self.send_json(body, code)
        if path == "/api/portfolio/unsell":
            body, code = money.unsell(uid, data)
            return self.send_json(body, code)
        if path in ("/api/goals", "/api/goals/delete"):
            body, code = money.goals_post(uid, path, data)
            return self.send_json(body, code)
        if path in ("/api/mf", "/api/mf/delete"):
            body, code = mf_post(uid, path, data)
            return self.send_json(body, code)
        if path == "/api/admin/announce":
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            body, code = extras.set_announce(data)
            if code == 200:
                ops.log_admin(u, path, data)
            return self.send_json(body, code)
        if path == "/api/alerts/snooze":
            body, code = extras.snooze_alert(uid, data)
            return self.send_json(body, code)
        if path == "/api/admin/paper/gift":
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            body, code = extras.admin_paper_gift(data)
            if code == 200:
                ops.log_admin(u, path, data)
            return self.send_json(body, code)
        if path == "/api/admin/paper/money":
            if not is_admin(u):
                return self.send_json({"error": "Only the site owner can do this"}, 403)
            body, code = extras.admin_paper_money(data)
            if code == 200:
                ops.log_admin(u, path, data)
            return self.send_json(body, code)
        if path.startswith("/api/paper/"):
            body, code = paper_post(uid, path, data)
            return self.send_json(body, code)
        if path == "/api/econ/remind":
            eid = str(data.get("id", ""))[:200]
            with ex_cfg_lock:
                cfg = get_cfg(uid)
                rem = cfg.setdefault("econ_reminders", {})
                if data.get("on", True):
                    if not any(e["id"] == eid for e in state.get("econ") or []):
                        return self.send_json({"error": "That event isn't in the calendar any more"}, 404)
                    rem[eid] = time.time()
                else:
                    rem.pop(eid, None)
                if cfg["settings"].get("notify_level") == "off":
                    cfg["settings"]["notify_level"] = "important"
                set_cfg(uid, cfg)
            return self.send_json({"reminders": list(rem.keys())})
        if path == "/api/telegram/link":
            if not TG["token"]:
                return self.send_json({"error": "Telegram alerts aren't set up on this site yet"}, 400)
            return self.send_json({"url": tg_link_code(uid)})
        if path == "/api/telegram/unlink":
            with ex_cfg_lock:
                cfg = get_cfg(uid); cfg.pop("telegram_chat", None); set_cfg(uid, cfg)
            return self.send_json({"ok": True})
        if path == "/api/telegram/test":
            chat = get_cfg(uid).get("telegram_chat")
            if not chat:
                return self.send_json({"error": "Connect Telegram first"}, 400)
            threading.Thread(target=tg_send, args=(chat, "Test from StockPulse: your Telegram alerts are working."), daemon=True).start()
            return self.send_json({"ok": True})
        if path == "/api/2fa/setup":
            if is_guest(u):
                return self.send_json({"error": "Create a free account first"}, 400)
            secret = totp_new_secret()
            with ex_cfg_lock:
                cfg = get_cfg(uid)
                if (cfg.get("totp") or {}).get("on"):
                    return self.send_json({"error": "Two-step sign-in is already on"}, 400)
                cfg["totp"] = {"secret": secret, "on": False}
                set_cfg(uid, cfg)
            label = urllib.parse.quote(f"StockPulse:{u['email']}")
            return self.send_json({"secret": " ".join(secret[i:i + 4] for i in range(0, len(secret), 4)),
                                   "uri": f"otpauth://totp/{label}?secret={secret}&issuer=StockPulse"})
        if path == "/api/2fa/enable":
            with ex_cfg_lock:
                cfg = get_cfg(uid)
                t = cfg.get("totp") or {}
                if not t.get("secret") or t.get("on"):
                    return self.send_json({"error": "Start the setup again"}, 400)
                if not totp_ok(t["secret"], data.get("code", "")):
                    return self.send_json({"error": "That code isn't right. Use the 6 digits your app shows now.", "field": "code"}, 400)
                codes = [secrets.token_hex(4) for _ in range(8)]
                t.update(on=True, backup=[hashlib.sha256(c.encode()).hexdigest() for c in codes], since=time.time())
                cfg["totp"] = t
                set_cfg(uid, cfg)
            return self.send_json({"on": True, "backup_codes": [c[:4] + "-" + c[4:] for c in codes]})
        if path == "/api/2fa/disable":
            row = q("SELECT pw FROM users WHERE id=?", (uid,))[0]
            with ex_cfg_lock:
                cfg = get_cfg(uid)
                ok = check_pw(str(data.get("password", "")), row["pw"]) or totp_check_login(cfg, data.get("code", ""))[0]
                if not ok:
                    return self.send_json({"error": "Enter your password or a current code to turn this off", "field": "password"}, 400)
                cfg.pop("totp", None)
                set_cfg(uid, cfg)
            return self.send_json({"on": False})
        if path == "/api/share":
            mk = cfg["settings"]["market"]
            syms = [w["symbol"] for w in cfg["watchlist"] if market_of(w["symbol"]) == mk][:60]
            if not syms:
                return self.send_json({"error": "Add some stocks to your watchlist first"}, 400)
            sid = secrets.token_urlsafe(8)
            title = str(data.get("title") or f"{u['name'].split(' ')[0]}'s {MARKETS[mk]['name']} watchlist")[:80]
            x("INSERT INTO shares VALUES (?,?,?,?,?)", (sid, uid, title, json.dumps(syms), time.time()))
            return self.send_json({"id": sid, "url": f"{SITE_URL}/?list={sid}", "count": len(syms), "title": title})
        if path.startswith("/api/shared/") and path.endswith("/import"):
            sid = path.split("/")[3][:24]
            rows = q("SELECT symbols FROM shares WHERE id=?", (sid,))
            if not rows:
                return self.send_json({"error": "This shared watchlist doesn't exist or was removed"}, 404)
            have = {w["symbol"] for w in cfg["watchlist"]}
            new = [s for s in json.loads(rows[0]["symbols"]) if s not in have][:60]
            cfg["watchlist"] += [{"symbol": s} for s in new]
            if new:   # show the market the imported stocks belong to
                cfg["settings"]["market"] = market_of(new[0])
            set_cfg(uid, cfg); wake.set()
            return self.send_json({"added": len(new), "state": public_state(uid)})
        if path == "/api/ipos/remind":
            iid = str(data.get("id", ""))[:80]
            rem = cfg.setdefault("ipo_reminders", {})
            if data.get("on"):
                i = next((i for i in state["ipos"] if i["id"] == iid), None)
                if not i:
                    return self.send_json({"error": "That IPO isn't in the calendar any more"}, 404)
                if len(rem) >= 50:
                    return self.send_json({"error": "Up to 50 IPO reminders"}, 400)
                rem[iid] = i
            else:
                rem.pop(iid, None)
            set_cfg(uid, cfg)
            return self.send_json({"reminders": list(rem.keys())})
        if path.startswith("/api/journal/"):
            parts = path.split("/")
            sym = urllib.parse.unquote(parts[3]).upper() if len(parts) > 3 else ""
            if not SYMBOL_RE.match(sym):
                return self.send_json({"error": "Invalid symbol"}, 400)
            j = cfg.setdefault("journal", {})
            entries = j.setdefault(sym, [])
            if len(parts) > 4 and parts[4] == "delete":
                j[sym] = [e for e in entries if e["id"] != str(data.get("id"))]
            else:
                text = str(data.get("text", "")).strip()[:1000]
                if not text:
                    return self.send_json({"error": "Write something first"}, 400)
                if len(entries) >= 100:
                    return self.send_json({"error": "Up to 100 journal entries per stock"}, 400)
                m = state["market_data"].get(sym) or {}
                entries.append({"id": secrets.token_hex(5), "ts": time.time(), "text": text,
                                "view": data.get("view") if data.get("view") in ("bullish", "bearish", "neutral") else "neutral",
                                "price": m.get("price"), "currency": m.get("currency")})
            if not j.get(sym):
                j.pop(sym, None)
            set_cfg(uid, cfg)
            return self.send_json(j.get(sym, []))
        if path == "/api/assistant" and not social.feature_on("guide"):
            return self.send_json({"reply": social.OFF_MSG["guide"], "ai": False})
        if path == "/api/assistant":
            hist = data.get("messages") if isinstance(data.get("messages"), list) else []
            hist = [{"role": m.get("role"), "content": str(m.get("content", ""))[:2000]} for m in hist[-12:]
                    if isinstance(m, dict) and m.get("role") in ("user", "assistant") and str(m.get("content", "")).strip()]
            while hist and hist[0]["role"] != "user":
                hist.pop(0)
            if not hist or hist[-1]["role"] != "user":
                return self.send_json({"error": "Ask a question first"}, 400)
            day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            limit = 15 if is_guest(u) else 50
            used = ai_usage.get((uid, day), 0)
            if AI_ON and used >= limit:
                return self.send_json({"reply": f"You've used today's {limit} AI answers. They reset tomorrow."
                                       + (" Saving your account raises the limit." if is_guest(u) else ""), "ai": False})
            if AI_ON:
                ai_usage[(uid, day)] = used + 1
                try:
                    return self.send_json({"reply": ai_reply(uid, hist, "hi" if data.get("lang") == "hi" else "en"), "ai": True})
                except Exception as e:
                    log_error(f"AI assistant: {str(e)[:150]}")
            try:
                reply = basic_reply(uid, hist[-1]["content"], hist)
            except Exception as e:
                log_error(f"Helper: {str(e)[:150]}")
                reply = "Sorry, I couldn't work that out just now. Try asking another way, e.g. \"price of Reliance\" or \"what is a SIP\"."
            return self.send_json({"reply": reply, "ai": False})
        if path == "/api/push/subscribe":
            ep, keys = str(data.get("endpoint", ""))[:600], data.get("keys") or {}
            if not PUSH_ON or not ep.startswith("https://") or not keys.get("p256dh") or not keys.get("auth"):
                return self.send_json({"error": "Push notifications aren't available"}, 400)
            if q("SELECT COUNT(*) n FROM push_subs WHERE user_id=?", (uid,))[0]["n"] >= 20:
                return self.send_json({"error": "Too many devices. Turn notifications off on an old device first."}, 400)
            x("DELETE FROM push_subs WHERE endpoint=?", (ep,))
            x("INSERT INTO push_subs VALUES (?,?,?,?,?,?)", (ep, uid, str(keys["p256dh"])[:200], str(keys["auth"])[:100], time.time(),
                                                            (self.headers.get("User-Agent") or "")[:200]))
            return self.send_json({"ok": True})
        if path == "/api/push/unsubscribe":
            x("DELETE FROM push_subs WHERE endpoint=? AND user_id=?", (str(data.get("endpoint", "")), uid))
            return self.send_json({"ok": True})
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

    def redirect(self, to, cookies=()):
        self.send_response(302)
        self.send_header("Location", to)
        for c in cookies:
            self.send_header("Set-Cookie", c)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def google(self, path, qs):
        """Sign in with Google (OAuth 2.0 authorization-code flow, done entirely on the server)."""
        if not GOOGLE_ON:
            return self.redirect("/")
        secure = "; Secure" if self.https() else ""
        redirect_uri = SITE_URL + "/auth/google/callback"
        if path == "/auth/google":
            if rate_limited(f"{self.client_ip()}|google", limit=20, window=600):
                return self.redirect("/?error=too_many")
            login_failures.setdefault(f"{self.client_ip()}|google", []).append(time.time())
            state = secrets.token_urlsafe(24)
            url = "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
                "client_id": GOOGLE_ID, "redirect_uri": redirect_uri, "response_type": "code",
                "scope": "openid email profile", "state": state, "prompt": "select_account"})
            return self.redirect(url, [f"sp_oauth={state}; Path=/auth/google; HttpOnly; SameSite=Lax; Max-Age=600{secure}"])
        if path == "/auth/google/callback":
            c = SimpleCookie(self.headers.get("Cookie") or "")
            want = c["sp_oauth"].value if "sp_oauth" in c else ""
            state, code = (qs.get("state") or [""])[0], (qs.get("code") or [""])[0]
            clear = f"sp_oauth=; Path=/auth/google; HttpOnly; SameSite=Lax; Max-Age=0{secure}"
            if not want or not code or not hmac.compare_digest(want, state):
                return self.redirect("/?error=google", [clear])
            try:
                body = urllib.parse.urlencode({"code": code, "client_id": GOOGLE_ID, "client_secret": GOOGLE_SECRET,
                                               "redirect_uri": redirect_uri, "grant_type": "authorization_code"}).encode()
                with urllib.request.urlopen(urllib.request.Request("https://oauth2.googleapis.com/token", data=body, method="POST"), timeout=15) as r:
                    id_token = json.load(r)["id_token"]
                info = http_json("https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": id_token}))
                ok = (info.get("aud") == GOOGLE_ID and info.get("iss") in ("accounts.google.com", "https://accounts.google.com")
                      and str(info.get("email_verified")).lower() == "true" and int(info.get("exp", 0)) > time.time())
                if not ok:
                    raise ValueError("token check failed")
            except Exception as e:
                log_error(f"Google sign-in failed: {e}")
                return self.redirect("/?error=google", [clear])
            email = info["email"].strip().lower()
            rows = q("SELECT id FROM users WHERE email=?", (email,))
            if rows:
                uid = rows[0]["id"]
            else:
                first = not all_users()
                name = (info.get("name") or email.split("@")[0])[:60]
                uid = x("INSERT INTO users(email, name, pw, created, config) VALUES (?,?,?,?,?)",
                        (email, name, hash_pw(secrets.token_urlsafe(32)), time.time(),
                         json.dumps({"watchlist": []})), returning_id=PG).lastrowid
                if first:
                    migrate_legacy(uid)
                wake.set()
            token, age = new_session(uid, self.headers.get("User-Agent"), True)
            return self.redirect("/", [clear, self.cookie(token, age)])
        return self.redirect("/")

    def static(self, name, ctype):
        path = os.path.join(PUBLIC, name)
        with open(path, "rb") as f:
            body = f.read()
        if name.endswith(".html") or name == "robots.txt":
            body = body.replace(b"%SITE_URL%", SITE_URL.encode())
        gz = (len(body) > 1400 and ctype.startswith(("text/", "application/json", "application/manifest", "image/svg"))
              and "gzip" in (self.headers.get("Accept-Encoding") or "").lower())
        mtime = os.path.getmtime(path)
        cache = "public, max-age=86400" if name.endswith((".png", ".webp")) else "no-cache"
        # The browser checks back each time ("no-cache"); if its copy is still current it gets a tiny "not changed" reply
        etag = '"%x-%x%s"' % (int(mtime * 1000), len(body), "-gz" if gz else "")
        if etag in (self.headers.get("If-None-Match") or ""):
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache)
            self.send_header("Vary", "Accept-Encoding")
            self.end_headers()
            return
        if gz:   # text files are sent compressed (about 4x smaller); kept in memory until the file changes
            key = (name, mtime, len(body))
            hit = GZ_CACHE.get(name)
            if not hit or hit[0] != key:
                hit = GZ_CACHE[name] = (key, gzip.compress(body, 6))
            body = hit[1]
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        if gz:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", cache)
        if name == "sw.js":
            self.send_header("Service-Worker-Allowed", "/")
        self.end_headers()
        self.wfile.write(body)

    def stream(self, uid):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        self.close_connection = True
        mine = [c for c in clients if c[0] == uid]
        for old in mine[:-7]:   # at most 8 live connections per account
            try:
                old[1].put_nowait("event: bye\ndata: {}\n\n")
            except Exception:
                pass
            if old in clients:
                clients.remove(old)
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


import extras
extras.setup(globals())
import assistant
assistant.setup(globals())
import coach
coach.setup(globals())
from extras import (ex_fundamentals, ex_portfolio, ex_portfolio_post, ex_screener, ex_popular, ex_csv, weekly_text, paper_state,
                    paper_post, paper_leaderboard, paper_report, paper_journal, newsfeed, mf_mine, mf_search, mf_detail, mf_post, totp_new_secret, totp_ok, totp_check_login, tg_notify, tg_link_code, tg_send, TG)
ex_cfg_lock = extras.cfg_lock
import social
social.setup(globals())
import options
options.setup(globals())
import friends
friends.setup(globals())
import ops
ops.setup(globals())
import money
money.setup(globals())


def main():
    threading.Thread(target=engine, daemon=True).start()
    threading.Thread(target=extras.extras_engine, daemon=True).start()
    extras.tg_start(os.environ.get("TELEGRAM_BOT_TOKEN", "").strip())
    threading.Thread(target=keep_awake, daemon=True).start()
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
