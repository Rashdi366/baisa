// Shops that still have no category: which to ask about, and what a new rule would reach.
import { nameless, TO_CONFIRM } from './figures.js';

const up = s => s.replace(/\s+/g, ' ').trim().toUpperCase();

/** The purchases a rule would reach: only those that have no category yet, because the sheets take the first line that fits and a new one goes last. */
export function reached(f, text) { const t = up(text); return t.length < 3 ? [] : f.rows.filter(r => r.cat === TO_CONFIRM && up(r.shop).includes(t)); }

/** The shops to ask about, one entry per shop: those of the main card first, then the largest amounts. Purchases without a name are left out, because a rule for them would catch every such purchase from then on. */
export function waiting(f) {
  const out = new Map(), left = new Set(f.skipped.map(up));
  f.rows.forEach(r => {
    if (r.cat !== TO_CONFIRM || nameless(r.shop)) return;
    const name = f.nameOf(r.shop), key = up(name);
    if (left.has(key) || left.has(up(r.shop))) return;                                 // only this shop, not every name that happens to contain it
    const o = out.get(key) || { key, name, n: 0, amt: 0, last: 0, cards: new Set() };
    if (r.amt > 0) o.n++; o.amt += r.amt; o.last = Math.max(o.last, r.day); o.cards.add(r.card); out.set(key, o);
  });
  return [...out.values()].map(o => ({ ...o, main: o.cards.has(f.main), cards: f.cards.map(c => c.no).filter(no => o.cards.has(no)) })).sort((a, b) => b.main - a.main || b.amt - a.amt || (a.key < b.key ? -1 : 1));
}
export const namelessRows = f => f.rows.filter(r => r.cat === TO_CONFIRM && nameless(r.shop));

/** The rule the app made for this purchase, if it did: [text, category]. Only such a rule can be changed from the app. */
export const ruleFor = (f, r) => f.named.find(n => n[1] === r.cat && up(r.shop).includes(up(n[0]))) || null;
