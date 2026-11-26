# StockPulse

A stock alert website that runs on your PC and notifies you when something happens.

**Start it:** double-click `Start StockPulse.bat` (it also starts by itself when you log in to Windows). The dashboard is at http://localhost:8765.
Alerts keep coming as Windows pop-ups while the minimized StockPulse window is open, even if the browser is closed.

## Accounts
- Create an account on first visit. The **first** account automatically gets the watchlist, settings and alert history from the old single-user version.
- Every account has its own watchlist, price targets, positions, settings, alert history and notification channels.
- Passwords are stored as salted PBKDF2-SHA256 hashes in `data/stockpulse.db` (SQLite). Sessions are HttpOnly cookies (30 days with "keep me signed in").
- The Account page lets you rename, change your password (signs out other devices), sign out everywhere, or delete the account.
- The site only listens on this computer (127.0.0.1). To let other devices on your Wi-Fi use it, start it with `HOST=0.0.0.0`. Only do that on a network you trust, because it uses plain HTTP.

## Design
The look follows `DESIGN.md` (colors, type, spacing, components). It's dark by default, and there's a light theme toggle in the sidebar.

## What it alerts on
- Your own price targets (above / below)
- Every ±3% step in the day's move (adjustable)
- Sudden surges/plunges within 15 minutes
- Drops from the day's high, opening gaps
- RSI oversold / overbought
- New 52-week highs / lows
- Golden / death crosses (50-day vs 200-day average)
- Unusual volume
- Stop-loss / take-profit levels on positions you enter
- New "opportunity" setups from a scanner of ~55 major stocks and ETFs

## Notifications
- Windows pop-ups (on by default)
- Browser notifications + sound (click "Enable notifications")
- Phone push (optional): install the free **ntfy** app, subscribe to a random topic, and paste that topic in Settings

Data comes from Yahoo Finance's public feed (some exchanges are delayed). StockPulse never trades. Its signals are not financial advice.
