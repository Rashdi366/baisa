// Keeps the app's own files on the phone, so it opens at once and without a connection.
// All files of one version are stored together and served together. Figures never come through here: the bridge is another address.
// Every file is listed with its fingerprint. The host may still hand out an older copy for some minutes after a release: such a copy is refused,
// the version before stays in use, and the phone tries again the next time. tools/release.mjs writes this list and the number.
const BUILD = 1;
const FILES = {
  './': 'sha256-LnuI8ux0/AmD/0qju94LQPrVc0OXTpQigG3gNzy9QV8=',
  'index.html': 'sha256-LnuI8ux0/AmD/0qju94LQPrVc0OXTpQigG3gNzy9QV8=',
  'manifest.webmanifest': 'sha256-a/LaIVghlwz5d6WZHECtXAY6YPWfDZmozI1lz8OS5xQ=',
  'css/app.css': 'sha256-CGZczYn10NQdKCo6WX1wlogCkat1k+PbCsY68AqotZI=',
  'js/bridge.js': 'sha256-6bRtYExtw5OJlrlXxHO+ws9y9irj4RDWDPNT4RXnMyI=',
  'js/build.js': 'sha256-WjcT747rK3eKg1IpKaoa+LIZ6eulE266dT0qyJrHhdQ=',
  'js/check.js': 'sha256-y4Dmstm98fMYVwyRhUiRfu2/AiKHfX/jpbGR41mpKww=',
  'js/main.js': 'sha256-er9zOv3jXBf8YYZn6G1Seym2fRiYa0/22Q2INyMSdL8=',
  'js/phone.js': 'sha256-F2ydOh6OqoUi/BggVpcH9jPrq9Q9nojv5yawZ4uEEJs=',
  'js/store.js': 'sha256-ULV/A7c1XJF1RK5KG1zeE20mowmPGpA4blI01fXBRDg=',
  'js/ui.js': 'sha256-ODXFTFpbEWNhRa+uaWQ/bUxx6aSMDOArwGfbta6B4F4=',
  'js/update.js': 'sha256-VEQ8Hgt/c7zl8krxm+SW7YbSzcfJO5/H0RaqtbX1uYo=',
  'js/welcome.js': 'sha256-9+Kfd6yYBdIhKOFbkNiKFMqF1BDJrQ2DGhUqctBMW2c=',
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
