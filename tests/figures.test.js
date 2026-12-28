import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL, Figures, nameless, NO_NAME, round3 } from '../js/figures.js';
import { pace, standing } from '../js/rules.js';
import { D, K, sample } from './sample.js';

const F = change => new Figures(sample(change));

test('totals by month, card and category', () => {
  const f = F();
  assert.deepEqual([K(2026, 10), K(2026, 11), K(2026, 12), K(2027, 1)].map(k => f.total('1001', k)), [330, 280, 360, 16.75]);
  assert.equal(f.total(ALL, K(2027, 1)), 27.25); assert.equal(f.total('2001', K(2026, 12)), 0); assert.equal(f.total('1001', K(2026, 11), 'Groceries'), 80);
  assert.deepEqual(f.byCategory('1001', K(2026, 11)).map(c => [c.cat, c.amt, c.n]), [['To confirm', 200, 1], ['Groceries', 80, 1]]);
  assert.deepEqual(f.byCategory(ALL, 2026, true).map(c => [c.cat, c.amt]), [['Groceries', 350], ['Travel and hotels', 324.875], ['To confirm', 231], ['Food delivery', 65.125]]);
  assert.deepEqual(f.years(ALL), [2026, 2027]); assert.equal(f.first('1001'), K(2026, 10)); assert.equal(f.main, '1001');
});

test('a shop under two spellings of the bank is one shop', () => {
  assert.deepEqual(F().byShop(ALL, K(2026, 11)).map(s => [s.name, s.amt, s.n]), [['KORTA', 201, 2], ['GREEN BASKET', 80, 1]]);
});

test('days: a finished month has all its days, the running one only the days that are known', () => {
  const f = F();
  assert.equal(f.days('1001', K(2026, 11)).length, 30); assert.deepEqual(f.days('1001', K(2027, 1)), [4.5, 0, 12.25]); assert.deepEqual(f.running('1001', K(2027, 1)), [4.5, 4.5, 16.75]);
  assert.equal(f.running('1001', K(2026, 12)).at(-1), 360); assert.equal(f.known('1001', K(2027, 2)), 0);
});

test('days after "complete up to" are unknown, not empty', () => {
  const f = F({ to: D(2026, 12, 30), edit: a => a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }) });
  assert.equal(f.month, K(2027, 1)); assert.equal(f.known('1001', K(2027, 1)), 0); assert.equal(f.known('1001', K(2026, 12)), 30); assert.deepEqual(f.days('1001', K(2027, 1)), []);
  assert.equal(f.total('1001', K(2027, 1)), 0); assert.equal(standing(f).label, 'Not known yet', 'a month nothing has been read of is not on plan'); assert.equal(standing(f).key, 'warn'); assert.equal(f.reach(ALL), D(2026, 12, 30));
  // a purchase that is there although the date lags behind counts its day
  const g = F({ to: D(2027, 1, 1) }); assert.equal(g.known('1001', K(2027, 1)), 3); assert.equal(g.known(ALL, K(2027, 1)), 3);
});

test('one file that lags behind does not make the others look finished', () => {
  const f = F({ edit: a => { a.cards[1].to = D(2027, 1, 2); } });
  assert.equal(f.reach('1001'), D(2027, 1, 3)); assert.equal(f.reach('2001'), D(2027, 1, 2)); assert.equal(f.reach(ALL), D(2027, 1, 2));
});

test('the usual month is worked out as in the sheets', () => {
  const f = F();
  assert.equal(round3(f.usual('1001')), round3((330 + 280 + 360) / 3)); assert.equal(f.usual('1001', K(2026, 10)), null); assert.equal(f.usual('1001', K(2026, 12)), 305);
  assert.equal(f.usual('2001'), 0, 'counts from the month the sheet names, empty months included'); assert.equal(round3(f.usual(ALL)), round3((330 + 281 + 360) / 3));
  // a card that stopped is measured by the months in which it was used
  assert.equal(F({ edit: a => { a.cards[1].from = D(2026, 11, 1); a.cards[1].until = D(2026, 11, 30); } }).usual('2001'), 1); assert.equal(F({ edit: a => { a.cards[1].from = D(2026, 9, 1); } }).usual('2001'), 0.25);
  // never more than the eleven months before
  const g = F({ today: D(2028, 6, 10), edit: a => { a.cards[0].months.push({ start: D(2028, 5, 1), rows: [[D(2028, 5, 2), 0, 'X', 110, '', '', 'General']] }); } });
  assert.equal(g.usual('1001'), 10);
});

test('a finished year is averaged over its own months, January included', () => {
  const f = F({ edit: a => { a.cards[0].months.unshift({ start: D(2026, 1, 1), rows: [[D(2026, 1, 2), 0, 'X', 230, '', '', 'General']] }); } });
  assert.equal(f.average('1001', K(2026, 1), K(2026, 12)), 100, '1,200 over twelve months'); assert.equal(round3(f.usual('1001')), round3(970 / 11), 'the sheets look at the eleven months before this one');
  assert.equal(f.average('1001', K(2027, 1), K(2027, 12)), null, 'no month of the running year has finished yet');
});

test('a sheet that does not say up to which day it is complete', () => {
  const f = F({ edit: a => { a.cards[1].to = null; } }); assert.equal(f.reach('2001'), D(2027, 1, 2), 'its last purchase'); assert.equal(f.reach(ALL), D(2027, 1, 3), 'the others still say how far they are'); assert.deepEqual(f.cards.map(c => c.unsure), [false, true]);
  const g = F({ edit: a => { a.cards.forEach(c => { c.to = null; }); a.cards[1].months = []; } }); assert.equal(g.reach('1001'), D(2027, 1, 3)); assert.equal(g.reach('2001'), D(2026, 12, 31), 'without any purchase nothing of this month is known'); assert.equal(g.known('2001', K(2027, 1)), 0);
});

test('a purchase with a date still to come is in the total, and the line ends there too', () => {
  const f = F({ edit: a => { a.cards[0].months.at(-1).rows.push([D(2027, 1, 9), 0, 'X', 2, '', '', 'General']); } }); assert.equal(f.total('1001', K(2027, 1)), 18.75); assert.deepEqual(f.running('1001', K(2027, 1)), [4.5, 4.5, 18.75]);
});

test('a purchase without a shop name says so', () => {
  const f = F(); for (const s of ['', '  ', 'NO NAME', 'No name.', '***']) { assert.ok(nameless(s), s); assert.equal(f.nameOf(s), NO_NAME); }
  for (const s of ['KORTA', 'NO NAME CAFE', '\u0645\u0637\u0639\u0645', '7']) { assert.ok(!nameless(s), s); assert.equal(f.nameOf(s), s); }
});

test('the last day of a month still belongs to it', () => {
  const f = F({ today: D(2026, 11, 30), edit: a => { a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2026, 12, 1)); }); } }); assert.equal(f.month, K(2026, 11)); assert.equal(standing(f).label, 'On plan'); assert.equal(standing(f, K(2026, 10)).label, 'Slightly over');
});

test('a limit that waits on the phone counts from the day it was set, exactly as in the sheets later', () => {
  const at = (y, m, d) => Date.UTC(y, m - 1, d, 8), f = c => new Figures(sample(), [].concat(c)), LIMIT = { what: 'limit', start: D(2027, 1, 1), limit: 400 };
  assert.deepEqual(f({ ...LIMIT, start: D(2026, 12, 1), at: at(2027, 1, 2) }).limits.filter(l => l[1] === 400), [[K(2027, 1), 400, D(2027, 1, 2)]], 'never for a month that had ended when it was set'); assert.deepEqual(f({ ...LIMIT, start: D(2026, 12, 1), at: at(2026, 12, 31) }).limits.filter(l => l[1] === 400), [[K(2026, 12), 400, D(2026, 12, 31)]]);
  const a = f({ ...LIMIT, at: at(2027, 1, 2) }); assert.equal(a.today, D(2027, 1, 3)); assert.deepEqual([1, 2, 3].map(d => a.limit(K(2027, 1), D(2027, 1, d))), [320, 400, 400]); assert.equal(a.limit(), 400);
  const b = f([{ ...LIMIT, at: at(2027, 1, 2) }, { ...LIMIT, limit: 280, at: at(2027, 1, 3) }]); assert.deepEqual([1, 2, 3].map(d => b.limit(K(2027, 1), D(2027, 1, d))), [320, 400, 280]);
  const c = f({ ...LIMIT, at: at(2026, 12, 30) }); assert.deepEqual([1, 2, 3].map(d => c.limit(K(2027, 1), D(2027, 1, d))), [400, 400, 400], 'from 1 January, set in December'); assert.equal(c.limit(K(2026, 12)), 300);
  for (const odd of [undefined, 5]) { const g = f({ ...LIMIT, at: odd }); assert.deepEqual([1, 2, 3].map(d => g.limit(K(2027, 1), D(2027, 1, d))), [320, 320, 400], 'without a time that can be, from today'); }
});
test('a finished month keeps the limit it had', () => {
  const f = F(); assert.equal(f.limit(K(2026, 12)), 300); assert.equal(f.limit(), 320); assert.equal(f.limit(K(2025, 1)), 300); assert.equal(f.coming(), null);
  const g = F({ today: D(2026, 12, 31) }); assert.deepEqual(g.coming(), [K(2027, 1), 320]); assert.equal(g.limit(), 300);
});

test('where a month stands', () => {
  const f = F(); assert.deepEqual([K(2026, 10), K(2026, 11), K(2026, 12), K(2027, 1)].map(k => standing(f, k).key), ['serious', 'good', 'crit', 'good']);
  assert.equal(standing(f, K(2026, 11)).label, 'Within the limit'); assert.equal(standing(f).label, 'On plan'); assert.equal(round3(pace(f)), round3(320 * 3 / 31));
  assert.equal(standing(F({ edit: a => { a.cards[0].months.at(-1).rows.push([D(2027, 1, 3), 700, 'X', 20, '', '', 'General']); } })).key, 'warn');
  const edge = F({ edit: a => { a.limit.list = [[D(2026, 1, 1), 280]]; } }); assert.equal(standing(edge, K(2026, 11)).key, 'good', 'exactly at the limit is within it');
});

test('odd lines in a sheet do not break anything', () => {
  const f = F({ edit: a => { a.cards[0].months[0].rows.push([null, 0, 'NO DATE', 1, '', '', ''], [D(2027, 5, 1), 0, 'WRONG MONTH', 2, '', '', 'General']); } });
  assert.equal(f.total('1001', K(2026, 10)), 333); assert.equal(f.running('1001', K(2026, 10)).at(-1), 333, 'the days add up to the month, wherever the line belongs');
});

test('what waits on this phone lies on top of the figures', () => {
  const f = new Figures(sample(), [{ what: 'shop', text: 'KORTA', category: 'Groceries' }, { what: 'limit', start: D(2027, 2, 1), limit: 250 }, { what: 'goal', category: 'Groceries' }, { what: 'skip', text: 'X' }]);
  assert.equal(f.byCategory(ALL, K(2027, 1)).find(c => c.cat === 'To confirm'), undefined); assert.equal(f.total(ALL, K(2027, 1), 'Groceries'), 19.25);
  assert.deepEqual(f.coming(), [K(2027, 2), 250]); assert.equal(f.goal, 'Groceries'); assert.deepEqual(f.skipped, ['X']);
});
test('a purchase is still the same one when others arrive before it, also when it was made twice', () => {
  const twice = a => { const r = a.cards[1].months.at(-1).rows; r.push(r[1].slice()); }, f = new Figures(sample({ edit: twice })), mine = f.rows.filter(r => r.shop === 'SOFTBOX'); assert.equal(mine.length, 2); assert.notEqual(mine[0].id, mine[1].id); assert.equal(new Set(f.rows.map(r => r.id)).size, f.rows.length);
  const later = new Figures(sample({ edit: a => { twice(a); a.cards[0].months[0].rows.unshift([D(2026, 10, 1), 5, 'NEW SHOP', 1, '', '', 'Groceries']); } })); for (const r of mine) { assert.equal(later.row(r.id).shop, 'SOFTBOX'); assert.equal(later.row(r.id).i, r.i + 1); } assert.equal(later.row('gone'), undefined);
});
