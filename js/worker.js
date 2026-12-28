// The page's side of sw.js: it keeps the app's own files on the phone and brings in new versions.

/** onNew(apply) is called when a newer version is ready. apply() switches to it and loads the page again. */
export async function startWorker(onNew) {
  if (!('serviceWorker' in navigator)) return;
  let had = !!navigator.serviceWorker.controller, turned = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) { had = true; return; }                   // the very first version only takes its place, nothing to reload. The next one does count, also in the same session
    if (turned) return;
    turned = true; location.reload();
  });
  let reg;
  try { reg = await navigator.serviceWorker.register('sw.js', { scope: './' }); } catch { return; }
  const ready = () => { if (reg.waiting && navigator.serviceWorker.controller) onNew(() => reg.waiting?.postMessage('use the new version')); };
  const follow = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(); });
  ready(); follow(reg.installing);                      // one may have been on its way before this line
  reg.addEventListener('updatefound', () => follow(reg.installing));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { /* offline: next time */ }); });
}

/** True when every file of this version is stored on the phone, so the app opens without a connection. What is missing is fetched first. */
export function filesKept(wait = 8000) {
  const w = globalThis.navigator?.serviceWorker?.controller;
  if (!w) return Promise.resolve(false);
  return new Promise(done => {
    const line = new MessageChannel(), timer = setTimeout(() => done(false), wait);
    line.port1.onmessage = e => { clearTimeout(timer); done(e.data === true); };
    w.postMessage('is everything stored', [line.port2]);
  });
}
