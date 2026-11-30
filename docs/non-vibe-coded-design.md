# What makes a site look "vibe coded" — and the StockPulse rules that avoid it

*Written 30 Nov 2026 from MindStudio's article "How to avoid vibe-coded landing pages" (Luis Chavez-Mattos, 23 Oct 2026), then applied to StockPulse and StockPulse Paper.*

---

## 1. What the article actually says

The article is mostly about **process**, not pixels. Its core idea:

> AI design tools produce **defaults, not decisions**. If you ship the first thing a tool generates, you ship the statistical average of every page it was trained on, and visitors can tell.

It names four visual tells:

| Tell | What it looks like | Why it reads as generic |
|---|---|---|
| **The formula hero** | Big bold headline, a subheadline repeating it, a gradient or blob background, one centered button | It is the most common page shape in AI training data |
| **The icon-card grid** | 3–4 identical boxes: icon, bold word, one sentence | Same layout everywhere; no rhythm, no hierarchy |
| **The safe sans-serif** | One neutral font for everything | Says nothing about the product |
| **Purple-to-blue gradients** | Gradient backgrounds and buttons | Seen on thousands of AI-made sites |

And its fixes:

1. **Treat the first version as a draft.** Push it like you would push a junior designer.
2. **Explore before committing.** Try several directions side by side.
3. **Feed it real context.** Real product screenshots, real customer language, your positioning and references.
4. **Review critically.** Study AI-made pages so you recognise the patterns, then avoid them.
5. **Be specific.** A page's job is to give concrete reasons to believe the product is real and different.

> **Honest note:** the article gives no font sizes, colour counts, spacing scale, shadow or animation rules. Everything in section 2 that goes beyond the four tells and five fixes is standard design practice I added to make the article usable. Section 2 marks each rule: **[article]** or **[practice]**.

---

## 2. Definition: a non-vibe-coded site, visually

A site is *not* vibe coded when every visible choice can be explained by the product itself rather than by "that's what these sites look like".

### Identity
- **[article]** Fonts and colours come from what the product *is*, not from the default palette of the tool.
- **[practice]** You can describe the look in one sentence that only fits this product.

### Typography
- **[article]** Not a single "safe" sans-serif for everything.
- **[practice]** A deliberate pairing, each face with one job: one for headlines, one for reading, one for data.
- **[practice]** Few sizes, used consistently. Body text at 15–16 px or larger.

### Colour
- **[article]** No purple-to-blue (or any decorative) gradients.
- **[practice]** Every colour has a written role (action, up, down, warning, surface). Data colours (green/red) are never used as decoration.
- **[practice]** Flat surfaces. Emphasis comes from a border, a rule line or type weight, not from a glow or gradient.

### Layout and rhythm
- **[article]** No hero formula; no grid of identical icon cards.
- **[practice]** Sections differ in shape according to their content: lists for lists, tables for numbers, one big number when one number matters.
- **[practice]** Left-aligned reading by default. Centering is for empty states and dialogs only.

### Imagery and icons
- **[article]** Real product screenshots instead of stock illustrations or mockups.
- **[practice]** One consistent line-icon set. **No emoji as icons**: they render differently on every device and are a common AI tell.

### Words
- **[article]** Real customer language instead of generic value props ("Supercharge your workflow").
- **[practice]** Concrete examples with real names, numbers and currencies: "Tell me when TCS falls below ₹3,900", not "Smart alerts".

---

## 3. StockPulse design decisions

**One-sentence identity:** *a financial newspaper's front page crossed with a trading terminal.* It's calm, editorial headlines over precise, monospaced numbers.

### Type (three faces, three jobs)
| Role | Font | Used for |
|---|---|---|
| Headlines | **Newsreader** (serif, 600) | Page titles, the sign-in headline, article titles, dialog titles, the briefing title |
| Reading and interface | **IBM Plex Sans** | Body text, buttons, labels, tables |
| Data | **IBM Plex Mono** | Tickers, prices and numbers in charts |

Why: a serif headline gives the editorial, "market paper" voice. IBM Plex was designed for clear, technical interfaces, and its mono version keeps digits aligned in tables. Together they say "financial and precise" in a way Inter-only never did.

### Colour roles
| Token | Role | Never used for |
|---|---|---|
| `--primary` (blue) | Things you can click, and the selected state | Decoration |
| `--up` / `--down` | Price going up or down, gains or losses | Backgrounds, branding |
| `--signal` (amber) | Warnings, earnings days, streaks | Buttons |
| Practice site teal | Marks everything that is pretend money | The real-money site's buttons |
| `--surface` / `--line` | Flat panels and hairline borders | |

No gradients except inside charts, where the fill under the price line *is* data.

### Surfaces
Flat panels with 1 px hairline borders. A highlighted panel gets a **3 px accent rule on the left**, not a gradient or glow.

### Icons
One line-icon set, 1.75 px stroke, 18 px. Badges and medals use these icons or plain numbers; **no emoji**.

### Imagery
The sign-in page shows a **real StockPulse alert feed and watchlist**, built from the app's own components, instead of a generic drawn chart.

### Copy
Examples use real tickers, real currencies and the words people use: "Tell me if Reliance drops 5%", "TCS reports results today".

---

## 4. Audit: what changed

| Where | Before (tell) | After |
|---|---|---|
| Sign-in page | Formula hero + 4 icon bullets + illustrated chart | Specific headline, a real alert feed and watchlist snapshot, concrete examples |
| Whole site | Inter only | Newsreader + IBM Plex Sans + IBM Plex Mono |
| Morning briefing | Blue-to-white gradient box | Flat panel, left accent rule, serif title |
| Install / practice pop-ups | Gradient banners | Flat panel, accent rule |
| Practice-trade box in stock panel | Teal gradient | Flat panel, teal left rule |
| Practice dashboard "Total value" | Gradient card | Flat card, teal top rule, larger number |
| Weekly challenge banner | Amber gradient | Flat panel, amber left rule |
| Badges | Emoji (🎯 💰 🛡️ …) | Line icons in a ring; earned ones get the accent colour |
| Leaderboard | 🥇 🥈 🥉 | Rank numbers in gold, silver and bronze rings |
| Report | 🏆 Best, 💧 Worst | Words with up/down colour |
| Economic calendar | Flag emoji | Country code tags (US, IN, EU…) |
| Practice sign-in page | Generic tick list | Real dashboard numbers snapshot, specific copy |

---

## 5. Review checklist (use before shipping any new page)

- [ ] Could this page belong to any other product? If yes, make it more specific.
- [ ] Is there a gradient that isn't data? Remove it.
- [ ] Is there a row of 3–4 identical icon cards? Use a list, a table or one strong example instead.
- [ ] Any emoji used as an icon? Replace it with the line-icon set.
- [ ] Headline in Newsreader, body in Plex Sans, numbers in Plex Mono?
- [ ] Does every colour on the page have a role from the table above?
- [ ] Does the copy include a real example (a ticker, an amount, a date)?
- [ ] Is anything centered that is meant to be read? Left-align it.
- [ ] Did you look at the first version and push it at least once?
