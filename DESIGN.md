# StockPulse design system

Direction: **"Night desk"**. A calm, dark-first trading desk where the numbers are the hero and color only ever means something.
Built from patterns in: Webull's dark trading UI (surface scale, tabular numbers, sparkline + delta chip rows),
the "Midnight Terminal" trading template (hairline-separated blotter, one cool accent),
Mercury/Stripe (restraint, right-aligned tabular figures, color = state only),
Brex (exception-first: show what needs attention, hide what's on track),
and the 2026 dark-dashboard guide (surface steps instead of shadows, off-white text, 6-8% gridlines).

## Color

Tokens are CSS variables in `public/styles.css`. Dark is the default; light uses the same names.

| Token | Dark | Light | Role |
|---|---|---|---|
| `--bg` | `#0B0E13` | `#F3F5F8` | Page |
| `--surface` | `#11151C` | `#FFFFFF` | Cards, sidebar, panels |
| `--surface-2` | `#171C24` | `#F7F9FB` | Hover rows, inputs, chips |
| `--surface-3` | `#1E2530` | `#EDF0F4` | Pressed, selected row, tooltips |
| `--line` | `#232A35` | `#E2E6EC` | Hairline borders and row rules |
| `--grid` | `rgba(255,255,255,.06)` | `rgba(15,23,42,.06)` | Chart gridlines |
| `--text` | `#E6E8EB` | `#0F1621` | Headings, values |
| `--text-2` | `#9AA3AE` | `#56606E` | Labels, names, captions |
| `--text-3` | `#6B7480` | `#8A93A0` | Axis labels, disabled, timestamps |
| `--primary` | `#5AA2FF` | `#1F6FEB` | Buttons, links, focus ring, active nav |
| `--on-primary` | `#04111F` | `#FFFFFF` | Text on primary |
| `--signal` | `#F5A524` | `#B86E00` | **The accent**: alerts, price targets, unread dot |
| `--up` | `#2BD47D` | `#0E9F5B` | Gains only |
| `--down` | `#F0576A` | `#D6334A` | Losses only (also errors) |
| `--up-fill` / `--down-fill` | 14% of up/down | 12% | Chip backgrounds, area fills |

Rules: green/red never decorate. Every colored number also carries a sign or arrow (▲ ▼) so it still reads for color-blind users.
No gradients except the chart's 14%→0 area fill. All text pairs meet 4.5:1 (`--text-2` on `--surface` = 6.9:1 dark).

## Typography

- **Inter** (UI, numbers with `font-variant-numeric: tabular-nums`), fallback `system-ui, Segoe UI`.
- **JetBrains Mono** only for tickers and timestamps, so symbols read as codes.

| Step | Size / line | Weight | Use |
|---|---|---|---|
| display | 32 / 1.1 | 700 | Big price in the detail view, portfolio value |
| h1 | 22 / 1.25 | 650 | Page titles |
| h2 | 16 / 1.3 | 600 | Panel titles |
| body | 15 / 1.5 | 400 | Text, forms |
| row | 14 / 1.3 | 500-650 | Table rows, prices |
| meta | 13 / 1.4 | 400 | Secondary info |
| label | 11 / 1 | 600, +0.06em, uppercase | Column heads, stat labels |

## Spacing, shape, depth

- 4px base: 4, 8, 12, 16, 20, 24, 32, 48. Page gutter 24px desktop, 16px mobile. Content max 1440px.
- Radius: 4 (chips), 8 (buttons, inputs), 12 (panels), 16 (modals/auth card).
- Depth comes from stepping surfaces up, plus a 1px `--line` border. Only floating things (menus, tooltips, drawer, toasts) get a shadow: `0 12px 32px rgba(0,0,0,.45)`.
- Motion: price changes tint the number for 600ms; nothing pulses except the live dot. 150ms ease for hovers, 220ms for the drawer.

## Components

- **Buttons**: primary (filled `--primary`), secondary (`--surface-2` + border), quiet (text only), danger (red text). Height 36, radius 8. Focus: 2px `--primary` ring offset 2px. Disabled: 45% opacity.
- **Inputs**: `--surface-2` fill, 1px border, 40px tall; focus border `--primary`; error border + helper text in `--down`.
- **Watchlist row** (the product's spine): ticker (mono) over name · sparkline 96×32 with a dashed prev-close line · price right-aligned · delta chip (filled 14% up/down tint) · RSI · signal chips. 60px tall, hairline rule, hover `--surface-2`.
- **Stat tile**: label (11px uppercase) over a display-size number with a delta.
- **Alert item**: 3px left border in level color (signal / down / primary), title, body, time. Unread = `--surface-2` fill + signal dot.
- **Chips**: 22px tall, radius 4, 12px text; tinted fill for up/down/signal, outline for neutral.
- **Navigation**: left sidebar (240px) on desktop with icon + label, active item has a `--primary` bar; bottom tab bar on mobile (<760px).
- **Auth card**: centered 400px panel on `--bg` with a quiet chart-line illustration in SVG.

## Icons & imagery

One stroke icon set (Lucide-style, 1.75px stroke, 18px), inline SVG. No emoji in the UI, no photos, no stock illustrations. The data and charts are the imagery.
