// A small made-up answer of the bridge. Every total in the tests can be checked by hand.
import { dayOf } from '../js/time.js';

export const D = dayOf;
/** months: { '2026-12': [[day of the month, minute, shop, amount, category, charged, note], …] } */
const card = (no, kind, main, to, from, months) => ({
  no, kind, main, to, from,
  months: Object.keys(months).sort().map(k => { const [y, m] = k.split('-').map(Number), start = D(y, m, 1); return { start, rows: months[k].map(r => [start + r[0] - 1, r[1], r[2], r[3], r[5] || '', r[6] || '', r[4]]) }; })
});

export function sample(change = {}) {
  const today = change.today ?? D(2027, 1, 3), to = change.to ?? today;
  const a = {
    ok: true, build: 1, seen: 'x', now: { day: today, minute: 600 },
    cards: [
      card('1001', 'Credit', true, to, null, {
        '2026-10': [[1, 600, 'QUICKBITE', 50, 'Food delivery'], [20, 700, 'GREEN BASKET', 270, 'Groceries'], [31, 800, 'QUICKBITE', 10, 'Food delivery']],                    // 330
        '2026-11': [[5, 600, 'GREEN BASKET', 100, 'Groceries'], [5, 660, 'GREEN BASKET', -20, 'Groceries', '', 'Reversal'], [30, 600, 'KORTA', 200, 'To confirm']],          // 280
        '2026-12': [[2, 600, 'QUICKBITE', 5.125, 'Food delivery'], [2, 720, 'KORTA', 30, 'To confirm'], [28, 900, 'SEAVIEW HOTEL', 324.875, 'Travel and hotels']],          // 360
        '2027-01': [[1, 610, 'QUICKBITE', 4.5, 'Food delivery'], [3, 480, 'GREEN BASKET', 12.25, 'Groceries']]                                                                // 16.75
      }),
      card('2001', 'Debit', false, to, D(2026, 12, 1), {
        '2026-11': [[30, 1000, 'KORTA AL K', 1, 'To confirm']],
        '2027-01': [[2, 500, 'KORTA AL K', 7, 'To confirm'], [2, 500, 'SOFTBOX', 3.5, 'Subscriptions', 'USD 9.00', 'OMR amount estimated']]
      })
    ],
    names: { 'KORTA AL K': 'KORTA' },
    limit: { slight: 0.1, list: [[D(2026, 1, 1), 300], [D(2027, 1, 1), 320]] },
    categories: ['Food delivery', 'Groceries', 'Subscriptions', 'Travel and hotels', 'To confirm'],
    goal: 'Food delivery', skipped: [], named: [], last: null,
    status: { update: today + 0.4, mail: today, to, problem: 'None' }, differs: []
  };
  if (change.starts !== undefined) a.starts = change.starts;                                                  // the day on which a month starts. A bridge from before that says nothing about it
  if (change.edit) change.edit(a);
  return a;
}
/** The month with the name of this one. */
export const K = (y, m) => y * 12 + m - 1;
