// Shops that still have no category: which to ask about, and what a new rule would reach.
import { nameless, TO_CONFIRM } from './figures.js';

const up = s => s.replace(/\s+/g, ' ').trim().toUpperCase(), letters = s => (s.match(/\p{L}/gu) || []).length;

/** With a # for every number that may be another one the next time, such as that of an order or a terminal. A short one, as in 7 ELEVEN or CAFE 21, belongs to the name. */
const unnumbered = s => s.replace(/[A-Z0-9]*\d[A-Z0-9]*/g, w => (/^[A-Z]{3,}\d{3,}$/.test(w) ? w.replace(/\d+$/, '#') : w.match(/\d/g).length > 2 ? '#' : w));
/** What tells one shop from another: its name, whatever such numbers are in it. DELIVERY 4471 and DELIVERY 5519 are the same shop. */
export function shopKey(name) { const key = up(name), t = unnumbered(key); return letters(t) > 2 ? t : key; }

/** Whether a purchase is at the shop of this name, or at one that a rule with this text would reach. */
export const isAt = (f, name) => r => r.shop.toUpperCase().includes(name.toUpperCase()) || shopKey(f.nameOf(r.shop)) === shopKey(name) || shopKey(r.shop) === shopKey(name);

/** What is typed for a rule, as it is written into the sheets. They compare letter for letter, so a double space in the middle counts. */
export const asRule = text => text.trim().toUpperCase();
/** Why a text cannot be a rule, or nothing when it can. */
export function unfit(text) {
  const t = asRule(text);
  return t.length < 2 ? 'Type at least two letters.' : 'NO NAME'.includes(t) ? 'That would catch every purchase that comes without a shop name as well. Type more of the name.' : '';
}
/** The purchases a rule would reach: only those that have no category yet, because the sheets take the first line that fits and a new one goes last. */
export function reached(f, text) { const t = asRule(text); return unfit(t) ? [] : f.rows.filter(r => r.cat === TO_CONFIRM && r.shop.toUpperCase().includes(t)); }
/** The purchases that have their category from a line of the app, so that they change with it. */
export const under = (f, [text, category]) => f.rows.filter(r => r.cat === category && r.shop.toUpperCase().includes(text.toUpperCase()));

/**
 * The text to begin a rule with. It must stand in every spelling of the bank letter for letter, or the rule would never work: the shop's name if it does, and otherwise the longest part of it that does.
 * A number that may change is left out, or the next purchase there would be asked about again. But only when what is left does not fit other shops as well.
 */
export function ruleText(f, name) {
  const key = shopKey(name), mine = f.rows.filter(r => r.cat === TO_CONFIRM && shopKey(f.nameOf(r.shop)) === key), all = [...new Set(mine.map(r => r.shop.toUpperCase()))], names = [up(name), ...all.map(s => s.trim())], fits = t => !unfit(t) && t.length <= 60 && all.every(s => s.includes(t));
  if (key !== up(name)) {
    const changes = new Set(mine.map(r => up(f.nameOf(r.shop)))).size > 1, parts = names.map(n => unnumbered(n).split('#').map(t => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')));
    const alone = t => { const other = f.rows.filter(r => r.shop.toUpperCase().includes(t) && shopKey(f.nameOf(r.shop)) !== key); return !other.some(r => r.cat === TO_CONFIRM) && new Set(other.map(r => r.cat)).size < 2; };
    const part = parts.flatMap(([front, ...rest]) => (letters(front) > 2 ? [front] : changes ? rest.filter(t => letters(t) > 2).slice(0, 1) : [])).find(t => fits(t) && alone(t));      // a number in front is mostly the branch, and stays the same
    if (part) return part;
  }
  const w = up(name).split(' ');
  return names.find(fits) || w.flatMap((x, i) => w.slice(i).map((y, n) => w.slice(i, i + n + 1).join(' '))).filter(fits).sort((a, b) => b.length - a.length)[0] || up(name).slice(0, 60);
}

/** Every shop without a category, one entry per shop: those of the main card first, then the largest amounts. own: what of it was paid with the main card. left: the owner wants it left as it is. Purchases without a name are not among them, because a rule for them would catch every such purchase from then on. */
export const unsorted = f => f.keep('unsorted', () => {
  const out = new Map(), left = new Set(f.skipped.map(shopKey));
  f.rows.forEach(r => {
    if (r.cat !== TO_CONFIRM || nameless(r.shop)) return;
    const name = f.nameOf(r.shop), key = shopKey(name), o = out.get(key) || { key, name, n: 0, amt: 0, own: 0, last: 0, cards: new Set(), left: false };
    if (left.has(key) || left.has(shopKey(r.shop))) o.left = true;                     // only this shop, not every name that happens to contain it
    if (r.amt > 0) o.n++; o.amt += r.amt; if (r.card === f.main) o.own += r.amt; o.last = Math.max(o.last, r.day); o.cards.add(r.card); out.set(key, o);
  });
  return [...out.values()].map(o => ({ ...o, main: o.cards.has(f.main), cards: f.cards.map(c => c.no).filter(no => o.cards.has(no)) })).sort((a, b) => b.main - a.main || b.amt - a.amt || (a.key < b.key ? -1 : 1));
});
/** The shops to ask about. */
export const waiting = f => f.keep('waiting', () => unsorted(f).filter(x => !x.left));
export const namelessRows = f => f.rows.filter(r => r.cat === TO_CONFIRM && nameless(r.shop));

/** The rule the app made for this purchase, if it did: [text, category]. Only such a rule can be changed from the app. */
export const ruleFor = (f, r) => f.named.find(n => n[1] === r.cat && r.shop.toUpperCase().includes(n[0].toUpperCase())) || null;
