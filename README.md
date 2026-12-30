# RotBlock

YouTube, Instagram and LinkedIn without Shorts, Reels or the endless feed.

Live: **https://rotblock.vercel.app**

## What came next: Parole

RotBlock was my first try at cutting down on scrolling. I moved on to
[Parole](https://github.com/Toyman123/parole) because I think it's the better idea:

- **RotBlock blocks the same things no matter why you opened the app.** Parole asks what you have to do
  today and why you want the app, then decides. Sometimes you have a good reason.
- **On iPhone, RotBlock only works in Safari.** You have to install an extension and delete the real apps.
  Parole is a native app designed to lock the real apps through Apple's Screen Time.
- **RotBlock depends on how other sites are built.** When YouTube, Instagram or LinkedIn change their
  pages, its filters can break. Parole doesn't touch their pages.

Parole isn't finished: its real app locking is written but not yet tested on a phone. RotBlock still works
as a web app, and it's where I learned React Native and Expo.

## How it works

RotBlock is an Expo (React Native) app that ships two ways:

- **iPhone (web app + Safari blocker).** The app is a home-screen web app. Blocking is done by a
  Safari userscript (`public/rotblock.user.js`) run by the free
  [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) app. Tapping an app in RotBlock
  hands the link to Safari with your current filters attached (`#rb=...`).
- **Native build (Android / TestFlight).** Opens each site in RotBlock's own WebView and injects the
  same filter engine — no browser bar.

Both use one filter engine (`src/lib/engine.ts`) and one set of rules (`src/lib/platforms.ts`).

## What it blocks

| App       | Filters |
|-----------|---------|
| YouTube   | Shorts (open as normal videos), home feed, recommendations, comments |
| Instagram | Reels tab, shared Reels, Explore, home feed, or "messages only" |
| LinkedIn  | Feed, promoted posts, red badges, or "messages only" |

## Adult-site lock (iPhone)

Home → **Block adult sites**. The blocking is done by iPhone's own Screen Time filter ("Limit Adult
Websites"). RotBlock makes up the Screen Time passcode, walks you through typing it with decoy digits,
then forgets it. To get it back you ask, and wait 24 hours.

- `server/lock.mjs` (`/api/lock`) seals the passcode with AES-256-GCM and keeps time. It stores nothing;
  the phone holds sealed text it can't read. Test with `npm test`.
- It needs a `LOCK_SECRET` environment variable in Vercel. **Never change or delete it**: every existing
  lock is sealed with it, and without it people can't recover their Screen Time passcode.
- `public/rotblock-filter.mobileconfig` is an optional extra: CleanBrowsing's adult filter as the phone's
  DNS. It covers other apps too, but iOS lets you remove it without a passcode.

Limits: it can't filter what's inside apps (X, Reddit...), and adding an Apple Account for passcode
recovery, or erasing the phone, gets around the wait.

## iPhone setup

1. Open https://rotblock.vercel.app in Safari → Share → **Add to Home Screen**.
2. Install **Userscripts** from the App Store and open it once.
3. Settings → Apps → Safari → Extensions → Userscripts → on, All Websites → Allow.
4. In Safari go to **rotblock.vercel.app/install** → puzzle piece → Userscripts → **Install**.
5. Delete the real YouTube / Instagram / LinkedIn apps so links open in Safari.

## Development

```bash
npm install
npx expo start            # dev server (scan QR with Expo Go)
npx tsc --noEmit          # typecheck
npx eslint src            # lint
npm run build:web         # build blocker + static web app into dist/
npm run deploy:web        # build and publish to Vercel
```

Project layout:

- `src/app/` — screens (Expo Router): home/stats/settings, filters, setup guide, native browser
- `src/lib/` — filter engine, platform rules, store, launch + blocker detection
- `server/lock.mjs` — 24-hour lock for the Screen Time passcode
- `scripts/build-userscript.mts` — builds the Safari blocker from the shared engine
- `scripts/postexport.mjs` — moves font assets out of `node_modules/` (Vercel skips that folder)
- `public/` — web shell, icons, manifest, Vercel config

## Photos and fonts

Photos are CC0 from Wikimedia Commons, run through Lumi Cam's film looks: "Sweden (ZVsPI1s2w0U)" by
Christian Widell, "Cheering concertgoers" by Ezra Jeffrey, "Three friends by train tracks" by
Priscilla Du Preez, "Kick, Push" by Sean Pollock and "Skateboarder in front of couch" by Jeremy Thomas.
IM Fell DW Pica, Host Grotesk and Courier Prime are under the SIL Open Font License.
