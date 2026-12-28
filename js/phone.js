// What the app needs to know about the phone it runs on.

/** Opened from the Home Screen, without Safari around it. */
export const isStandalone = () => globalThis.navigator?.standalone === true || !!globalThis.matchMedia?.('(display-mode: standalone)').matches;

/** An iPhone or iPad. A new iPad calls itself a Mac, but a Mac has no touch screen. */
export const isApple = () => /iPhone|iPod|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);

/**
 * True when the app fills the screen as it should. Upright, there are two good cases: the page starts under the clock, so it is lower than the screen and has
 * nothing to keep free; or it reaches behind the clock, so it is as high as the screen and knows how much to keep free. Some versions of iOS mix the two, and then
 * a strip stays empty at the bottom. Phones without a home button also have a home bar to keep free. full: height of the screen in points.
 */
export function screenFits({ width, height, full, top, bottom }) {
  if (width > height) return true;                                              // on its side: nothing to compare with
  return (top > 0 ? height >= full - 1 : height < full - 1) && (bottom > 0 || full < 800);
}

/** How far the clock and the home bar reach into the screen, in points. */
export function insets() {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.append(p);
  const s = getComputedStyle(p), n = k => Math.round(parseFloat(s[k]) || 0);
  const out = { top: n('paddingTop'), right: n('paddingRight'), bottom: n('paddingBottom'), left: n('paddingLeft') };
  p.remove();
  return out;
}

/** How large the owner likes text, as set on the iPhone: 1 is normal. Safari tells it through the size of its own body text, 17 points when nothing was changed. */
export function textScale() {
  if (!isApple() || !globalThis.CSS?.supports?.('font', '-apple-system-body')) return 1;
  const p = document.createElement('p'); p.style.cssText = 'font:-apple-system-body;position:fixed;visibility:hidden'; document.body.append(p);
  const size = parseFloat(getComputedStyle(p).fontSize) || 17; p.remove();
  return Math.max(0.9, Math.min(1.35, Math.round(size / 17 * 100) / 100));
}

/**
 * Some versions of iOS leave an app from the Home Screen too short once the keyboard has closed. Taking it off the page for an instant makes the phone measure again.
 * restore() puts back what that loses.
 */
export function mendHeight(app, keep) {
  const best = new Map(), typing = () => !!document.activeElement?.matches?.('input, textarea'), note = () => { if (!typing()) best.set(innerWidth, Math.max(best.get(innerWidth) || 0, innerHeight)); };
  note(); addEventListener('resize', note);
  document.addEventListener('focusout', e => {
    if (!e.target.matches?.('input, textarea')) return;
    setTimeout(() => { if (typing()) return; if (scrollY) scrollTo(0, 0); if ((best.get(innerWidth) || 0) - innerHeight <= 4) return; const restore = keep(); app.style.display = 'none'; void app.offsetHeight; app.style.display = ''; restore(); }, 140);
  });
}
