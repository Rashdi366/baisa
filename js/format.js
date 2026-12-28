// Numbers and names as people read them.
import { esc } from './ui.js';

export const CURRENCY = 'OMR';
const group = s => s.replace(/\B(?=(\d{3})+$)/g, ',');

/** 1234.5 is "1,234.500". A minus sign, not a hyphen. */
export function fmt(n, places = 3) {
  const p = Math.abs(n).toFixed(places).split('.');
  return (n < 0 && +Math.abs(n).toFixed(places) !== 0 ? '\u2212' : '') + group(p[0]) + (places ? '.' + p[1] : '');
}
/** A round amount without its decimals: 300, but 312.500. */
export const fmtShort = n => fmt(n, Math.abs(n - Math.round(n)) > 0.0004 ? 3 : 0);

/** An amount with small decimals. In lists a refund shows as +, in green. VoiceOver reads it in one piece, not the decimals by themselves. */
export function amount(n, { currency = false, list = false } = {}) {
  const p = Math.abs(n).toFixed(3).split('.'), back = list && n < 0, sign = back ? '+' : n < 0 ? '\u2212' : '', whole = group(p[0]);
  return `<span class="amt${back ? ' in' : ''}" role="img" aria-label="${currency ? CURRENCY + ' ' : ''}${back ? 'refund ' : sign}${whole}.${p[1]}">${currency ? `<span class="c">${CURRENCY}</span>` : ''}${sign}${whole}<span class="f">.${p[1]}</span></span>`;
}

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A shop the bank writes in capitals, made readable: "GREEN BASKET" becomes "Green Basket". Names with small letters stay as they are. */
export const nice = s => (/[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s\-/*.+&(])([a-z])/g, (x, a, b) => a + b.toUpperCase()));
export const niceHtml = s => esc(nice(s));
