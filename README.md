# Baisa

A small web app for the iPhone's Home Screen: card spending against a monthly limit, with trends and a game of kept days.

Plain web files. No framework, nothing to build, no outside parts, no trackers.

## Where the figures are

Not here. This repository holds the empty app only: no figures, no card, no shop, no key and no address of a spreadsheet.

The owner's figures live in their own Google Sheets. A small script there, the bridge, answers the app. The app learns the bridge's address and a key from a pairing code that its owner pastes in once, and keeps both on that phone only. Two phones can be connected at the same time, each with a code of its own. Without a pairing code the app shows its pairing screen and nothing else.

## Files

| File | What it does |
|---|---|
| `index.html`, `css/app.css` | The page and its look, dark and light |
| `js/` | The app, one module per job. `main.js` starts it, `update.js` brings in new versions |
| `sw.js` | Keeps the app's files on the phone, so it opens without a connection |
| `manifest.webmanifest`, `icons/` | Name, icon and start-up pictures. `tools/icons.py` draws them |
| `tests/` | `npm test` |

## A new version

```
node tools/release.mjs --next
npm test
```

The first line raises the build number and writes the list of files with their fingerprints into `sw.js`. Then push. A phone looks for a new version whenever the app is opened or comes back to the front, fetches it in the background and switches at once, unless something is open or being typed. Then it switches when the app is left.

The host may hand out older copies for about ten minutes after a push. A phone that gets such a mix refuses it, keeps the version it has and tries again the next time.

## A note for the owner of the repository

All pages under one `github.io` name share one storage in the browser, and that is where the pairing code is kept. Do not publish other pages with scripts from elsewhere under the same account.
