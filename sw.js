// Keeps the app's own files on the phone, so it opens at once and without a connection.
// All files of one version are stored together and served together. Figures never come through here: the bridge is another address.
// Every file is listed with its fingerprint. The host may still hand out an older copy for some minutes after a release: such a copy is refused,
// the version before stays in use, and the phone tries again the next time. tools/release.mjs writes this list and the number.
const BUILD = 2;
const FILES = {
  './': 'sha256-tGo2Y7qSvca6gcjH9VrGwmC3EUk+lROIWF/O72oQ2n8=',
  'index.html': 'sha256-tGo2Y7qSvca6gcjH9VrGwmC3EUk+lROIWF/O72oQ2n8=',
  'manifest.webmanifest': 'sha256-a/LaIVghlwz5d6WZHECtXAY6YPWfDZmozI1lz8OS5xQ=',
  'css/app.css': 'sha256-zbzQMBpCUYI2TGY+27HEHi7P3yJKUWtOtIhzv2ACWY4=',
  'js/bridge.js': 'sha256-xmr5iIGBRdiBFmucWSGJmlAPZh8juYm+wx9ALiN9Xr0=',
  'js/build.js': 'sha256-rOs4cSbkkZMdjFqKzVYu3kTdcQ27f5JiInowKZyqUfE=',
  'js/charts.js': 'sha256-LVO5lQJdroifN93Fd3ro//IFcLw28kgvPzkMXtZx1Xo=',
  'js/check.js': 'sha256-us2YUaF04qpT2oiQoHMWynWSk5aTMKceWe4f5wvcvtU=',
  'js/figures.js': 'sha256-2bz7QKOqrVSLzmhKW4p+vnM7WN7xvXN5AT0pVUJ5CDs=',
  'js/format.js': 'sha256-Y88HxTEcXwmjjRgl95DgxEf0ZiIEHBW6Lum9kFJefKs=',
  'js/look.js': 'sha256-ovqFC+rb1+1uzq5KHE/KkndRlhXUn7+86SjveywnRxk=',
  'js/main.js': 'sha256-YdsIRt/TNt7eIXlAQ5VPCPimS+z/fjH2Y3HmBiQY7nM=',
  'js/panels.js': 'sha256-LHqCehh1YIBZuXWn7FHwtBCNszz7eUkTBBB+v4vBG/Q=',
  'js/phone.js': 'sha256-F2ydOh6OqoUi/BggVpcH9jPrq9Q9nojv5yawZ4uEEJs=',
  'js/rules.js': 'sha256-bLgcTlN5z1NhI5AmURz8XNXRlAy8RGDhhq+icEd2Qgc=',
  'js/screens.js': 'sha256-+nK0dXmYWl/T/Y5am7Gu1j9bWxB7REMohUUHQj5j0BU=',
  'js/store.js': 'sha256-ULV/A7c1XJF1RK5KG1zeE20mowmPGpA4blI01fXBRDg=',
  'js/sync.js': 'sha256-AXajozIF7Wt7fJ3K/GNxusT1R+G6RQ2DgqqlzG2tWwY=',
  'js/time.js': 'sha256-hSzS29Z12HLhTqy/dvtg0jL9Wbw/j8VljUT0oeGVApQ=',
  'js/ui.js': 'sha256-ODXFTFpbEWNhRa+uaWQ/bUxx6aSMDOArwGfbta6B4F4=',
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
