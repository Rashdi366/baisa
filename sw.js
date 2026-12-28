// Keeps the app's own files on the phone, so it opens at once and without a connection.
// All files of one version are stored together and served together. Figures never come through here: the bridge is another address.
// Every file is listed with its fingerprint. The host may still hand out an older copy for some minutes after a release: such a copy is refused,
// the version before stays in use, and the phone tries again the next time. tools/release.mjs writes this list and the number.
const BUILD = 3;
const FILES = {
  './': 'sha256-FGATAfnA8KqREikT2U1MpebX5Cs7cGNkoRi93ztfqNQ=',
  'index.html': 'sha256-FGATAfnA8KqREikT2U1MpebX5Cs7cGNkoRi93ztfqNQ=',
  'manifest.webmanifest': 'sha256-a/LaIVghlwz5d6WZHECtXAY6YPWfDZmozI1lz8OS5xQ=',
  'css/app.css': 'sha256-bwPzAhpMxodd6T/Y9iwZwrFjafFTRCQSeBZj/RI0X64=',
  'js/bridge.js': 'sha256-xmr5iIGBRdiBFmucWSGJmlAPZh8juYm+wx9ALiN9Xr0=',
  'js/build.js': 'sha256-FtqGG9bWvsIyF5C/Py8r2vkIZ3d60mW7ihbuHAK9m7M=',
  'js/charts.js': 'sha256-LVO5lQJdroifN93Fd3ro//IFcLw28kgvPzkMXtZx1Xo=',
  'js/check.js': 'sha256-us2YUaF04qpT2oiQoHMWynWSk5aTMKceWe4f5wvcvtU=',
  'js/figures.js': 'sha256-pKS8LYQxm3vwKFyksnxYWceiQqDN3rwaJ9wDqJx1HyQ=',
  'js/format.js': 'sha256-Y88HxTEcXwmjjRgl95DgxEf0ZiIEHBW6Lum9kFJefKs=',
  'js/look.js': 'sha256-ovqFC+rb1+1uzq5KHE/KkndRlhXUn7+86SjveywnRxk=',
  'js/main.js': 'sha256-yn5iHmpP/L/WcA3E4AzwsCv40LsJmBuklxM7T4BJCB4=',
  'js/panels.js': 'sha256-DJfT+tTjtew73E/AfyNFPhcMufuDXAi0e02fIQTbNGg=',
  'js/phone.js': 'sha256-F2ydOh6OqoUi/BggVpcH9jPrq9Q9nojv5yawZ4uEEJs=',
  'js/play.js': 'sha256-/S8qbgT/RVdPxQrwaJOPmQd9Dm+LBqHcenymWDCyGpA=',
  'js/rules.js': 'sha256-qOsUQt3IhFpF22uUbdgAXzga+uS5jVtqcUIpvzlaqzc=',
  'js/screens.js': 'sha256-RE81374Q7npBXwijlbI5R+NL7OUTtrekaeHRZ7BM0x0=',
  'js/shops.js': 'sha256-+taz3kv/5O6D0wtyJ2B6nUh+ZwjYTL2L8+BvjzVfAxc=',
  'js/store.js': 'sha256-ULV/A7c1XJF1RK5KG1zeE20mowmPGpA4blI01fXBRDg=',
  'js/sync.js': 'sha256-AXajozIF7Wt7fJ3K/GNxusT1R+G6RQ2DgqqlzG2tWwY=',
  'js/time.js': 'sha256-hSzS29Z12HLhTqy/dvtg0jL9Wbw/j8VljUT0oeGVApQ=',
  'js/ui.js': 'sha256-wX4z5NBIV4BJJe1ERZAX1c+CVt4JvheqqmcukuXpTOU=',
  'js/update.js': 'sha256-N59H5RjQ88g4+Z3On50tUZuCgQOO9Xymra4DnmS6IQU=',
  'js/welcome.js': 'sha256-pOPZuwpkC+0VXeGA9sgljra7fnqybn/mHp8uhkmYJqQ=',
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
