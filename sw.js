// Keeps the app's own files on the phone, so it opens at once and without a connection.
// All files of one version are stored together and served together. Figures never come through here: the bridge is another address.
// Every file is listed with its fingerprint. The host may still hand out an older copy for some minutes after a release: such a copy is refused,
// the version before stays in use, and the phone tries again the next time. tools/release.mjs writes this list and the number.
const BUILD = 8;
const FILES = {
  './': 'sha256-FGATAfnA8KqREikT2U1MpebX5Cs7cGNkoRi93ztfqNQ=',
  'index.html': 'sha256-FGATAfnA8KqREikT2U1MpebX5Cs7cGNkoRi93ztfqNQ=',
  'manifest.webmanifest': 'sha256-a/LaIVghlwz5d6WZHECtXAY6YPWfDZmozI1lz8OS5xQ=',
  'css/app.css': 'sha256-dx6kOr20jQIvoFcZusUhB99pWaSX8yEw/Sw47QSHLTk=',
  'js/bridge.js': 'sha256-Bct+xQV+27pAWy08ZcdQGxbw61GqGvKHBfze/OMGNvY=',
  'js/build.js': 'sha256-xKoz3byDz6EiWf0c4Ka6Hjzks5nVM9TfRI2xGTMvbC0=',
  'js/charts.js': 'sha256-14QIZZ32kTh9EI4lI3VNP85LvtyWPVeJseFfzaAwekg=',
  'js/check.js': 'sha256-us2YUaF04qpT2oiQoHMWynWSk5aTMKceWe4f5wvcvtU=',
  'js/figures.js': 'sha256-91tsL6/QxCA49a3KICqhR7v+KGq3kYYR8BjXOGAIbb4=',
  'js/format.js': 'sha256-Y88HxTEcXwmjjRgl95DgxEf0ZiIEHBW6Lum9kFJefKs=',
  'js/look.js': 'sha256-ovqFC+rb1+1uzq5KHE/KkndRlhXUn7+86SjveywnRxk=',
  'js/main.js': 'sha256-FskbPyedT2A/kEZVKfVXC7qVRByGB+YjyMGGaMHgcJg=',
  'js/outbox.js': 'sha256-YMprFM1XYt4cyQL38gZWV6diZ/+Y4s29ktTdC1XGl4k=',
  'js/panels.js': 'sha256-xrCzJGe1szl5zyTmFMUZ/eyhxjtnvZCkya5spAja+Nc=',
  'js/phone.js': 'sha256-lMYkk1ajxWI1QA1vL80dWwI0eoepw8eSG9tLPiy6tq8=',
  'js/play.js': 'sha256-APiLJDeuckNs0q73uumMOKRnG5HP6Jep8C/QdxLLqug=',
  'js/press.js': 'sha256-vh3iBDkYSII+Wrngxjf6ujBmpocNqBhQ+v4OkqyxNZ8=',
  'js/rules.js': 'sha256-YxFUeFuiQpWUJLDWDJEOVVLk4C+iGiPhgSSc7MFUano=',
  'js/screens.js': 'sha256-W3CM7f7GsC0emCKNnMY4Vos1LhMTtqlczMx9t+Wi00E=',
  'js/set.js': 'sha256-vBff6K4jjQvYSmVcDF2mHM+47aemnNjUa+e6aotT6U8=',
  'js/shops.js': 'sha256-/51YA6/Ndp+Xppq3rEAO9/EFxTNvN1MvSbfg3utjJPY=',
  'js/store.js': 'sha256-ULV/A7c1XJF1RK5KG1zeE20mowmPGpA4blI01fXBRDg=',
  'js/sync.js': 'sha256-Pc9cuQacQFb/QueU6mec1CIiBB5LuKB9aqzxTm5Tlf0=',
  'js/time.js': 'sha256-cr7XAAvofZGsQS1u3uBQocUbyndTllzVDYv6VMUL8pM=',
  'js/ui.js': 'sha256-JYzHuEOb9slpPict/UfrVo4gpacZ08nojfYaiaY2g1Q=',
  'js/update.js': 'sha256-N59H5RjQ88g4+Z3On50tUZuCgQOO9Xymra4DnmS6IQU=',
  'js/welcome.js': 'sha256-meyVM4TbkloKqAybZ2kjdl+Jjgti2NvB2WrmoLwL+kM=',
  'js/worker.js': 'sha256-ZpDE9RaGT72kRAqnW7eM8IY7n2S1nS6VLevTAQvLWIc=',
  'icons/apple-touch-icon.png': 'sha256-blb9DYPNtumVo9WjdbVNkFrpqAvoDm4mWby1Rqps9LE=',
  'icons/icon-192.png': 'sha256-27GyL39UuLY9sRINGN+ppKeiWwQeMMQQ6P1Kob/GMOM=',
  'icons/icon-512.png': 'sha256-l73QJo9TupUtkJ6yZ0+Qi9mHRomO1CyRZ7ENUy6KkY0='
};
const CACHE = 'baisa-' + BUILD;

const fresh = f => new Request(f, { cache: 'reload', integrity: FILES[f] });                // past the browser's own copy, which may be ten minutes old

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(Object.keys(FILES).map(fresh)))); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(n => n.startsWith('baisa-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

/** Fetches again what is no longer stored, for example after the phone has cleared some space. */
async function complete() {
  const c = await caches.open(CACHE), names = Object.keys(FILES), have = await Promise.all(names.map(f => c.match(f)));
  await c.addAll(names.filter((f, i) => !have[i]).map(fresh));
}

self.addEventListener('message', e => {
  if (e.data === 'use the new version') self.skipWaiting();
  if (e.data === 'is everything stored') e.waitUntil(complete().then(() => true, () => false).then(ok => e.ports[0]?.postMessage(ok)));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    try {
      const c = await caches.open(CACHE);
      const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('index.html') : undefined);
      if (hit) return hit;
    } catch { /* the store cannot be read: ask the network instead */ }
    return fetch(e.request);
  })());
});
