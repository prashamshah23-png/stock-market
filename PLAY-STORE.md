# Putting StockPulse on the Google Play Store

The Play Store app is a thin Android wrapper (a "Trusted Web Activity") around the website, so every
update to the website shows up in the app straight away. You only rebuild the app to change its icon,
name or version.

Everything on the website side is ready: the app manifest, the icons, offline mode, and the
`/.well-known/assetlinks.json` file that lets the app open full-screen without a browser bar.

## What you need

- A **Google Play developer account** (one-time fee of US $25) at <https://play.google.com/console>.
  Google asks for ID and a payment card, so you have to make this yourself.
- About an hour, plus Google's review time (usually a few days).

## 1. Build the app (about 10 minutes)

1. Open <https://www.pwabuilder.com> and enter `https://stockpulse-lzht.onrender.com`.
2. Click **Package for stores**, then **Android**, then **Generate package**. In the options:
   - **Package ID**: for example `com.stockpulse.app`. You can never change it later.
   - **App name** and **Launcher name**: `StockPulse`.
   - **Start URL**: `/?source=app` (this opens the "Your day at a glance" summary).
   - **Signing key**: *Create new*.
3. Download the zip. Inside are the app (`.aab`), a test version (`.apk`), `assetlinks.json` and
   your **signing key** with its passwords (`signing.keystore`, `signing-key-info.txt`).

   **Keep the signing key and its passwords safe and private.** You need them for every update,
   and nobody can replace them if they're lost.

## 2. Link the app to the website (5 minutes)

1. Open `assetlinks.json` from the zip. Copy the `package_name` and the long
   `sha256_cert_fingerprints` value (it looks like `14:6D:E9:…`).
2. In Render, open the StockPulse service, then **Environment**, and add two variables:
   - `ANDROID_PACKAGE` = the package name
   - `ANDROID_SHA256` = the fingerprint
3. Save, then deploy. Check that
   <https://stockpulse-lzht.onrender.com/.well-known/assetlinks.json> shows them. The owner page
   (Health → Android app link) also says "Set up".

## 3. Upload it to Google Play

1. In Play Console, choose **Create app**: name StockPulse, app (not game), free.
2. Under **Test and release → Testing → Internal testing**, create a release and upload the `.aab`.
3. Google signs the app again with its own key. Open the **App signing** page (under App integrity),
   copy the **SHA-256 certificate fingerprint** of the *app signing key*, and add it to
   `ANDROID_SHA256` in Render after a comma, so both are there:
   `first:fingerprint,second:fingerprint`. Without this, the app shows a browser bar at the top.
4. Install the internal test on your phone and check that it opens full-screen.

New personal developer accounts must also run a **closed test** with a group of testers (at the
time of writing, at least 12 people for 14 days) before the app can go to everyone. Play Console
shows the current rule on its dashboard.

## 4. Store listing and forms

- **Short description** (80 letters): `Stock, IPO and crypto alerts for India and the US, with practice trading.`
- **Full description**: describe the watchlist alerts, portfolio with India tax report, goals and
  dividends, practice trading with pretend money, friends and leagues, and the guide. Say clearly that
  StockPulse doesn't place real trades or give personal financial advice.
- **App icon**: `public/icon-512.png`. **Feature graphic**: 1024 × 500 (make one in Canva).
- **Screenshots**: at least 2 phone screenshots of the app.
- **Privacy policy**: `https://stockpulse-lzht.onrender.com/privacy`
- **Account deletion**: people can delete their account in the app under Account → Delete my account.
  Give `https://stockpulse-lzht.onrender.com/#/account` as the web link.
- **Data safety**: the app collects name and email (for the account), and what people enter
  (watchlists, portfolio entries, practice trades). Nothing is sold or used for ads. Data is
  encrypted in transit (HTTPS), and people can ask for it to be deleted.
- **Ads**: no. **Target audience**: 18 and over.
- **Financial features**: StockPulse shows market information and lets people practise with
  pretend money. It doesn't move real money or place real trades.

## Updating the app later

Website changes need nothing here. To change the app itself (icon, name), build a new package on
PWABuilder **with the same package ID and the same signing key**, raise the version number, and
upload it as a new release.
