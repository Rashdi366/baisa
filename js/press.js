// A button that is touched gives way. This is not left to :active, because Safari on the iPhone shows that only to pages that listen for touches,
// and then keeps showing it while the finger scrolls. A scroll that begins ends the press here, and so does a finger that wanders off.
const FAR = 10, LATER = 70;                                                       // points; milliseconds a line in a list waits, so that it does not flash when a finger only starts to scroll

export function showPresses(page = globalThis) {
  let now = null;
  const letGo = () => { if (!now) return; clearTimeout(now.wait); delete now.button.dataset.down; now = null; };
  const show = () => { now.button.dataset.down = ''; };
  page.addEventListener('pointerdown', e => {
    letGo();
    const button = e.target.closest?.('button');
    if (!button || button.disabled || e.button > 0) return;
    now = { button, x: e.clientX, y: e.clientY };
    if (button.classList.contains('li')) now.wait = setTimeout(show, LATER); else show();
  }, true);
  page.addEventListener('pointermove', e => { if (now && Math.hypot(e.clientX - now.x, e.clientY - now.y) > FAR) letGo(); }, true);
  for (const end of ['pointerup', 'pointercancel']) page.addEventListener(end, letGo, true);
}
