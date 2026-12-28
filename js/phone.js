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
