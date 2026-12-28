import assert from 'node:assert/strict';
import test from 'node:test';
import { Figures, round3 } from '../js/figures.js';
import { badges, dayLog, freeLog, level, pace, points, reachable, records, runs, standing, stars, startOf, thisWeek } from '../js/rules.js';
import { firstDay } from '../js/time.js';
import { D, K, sample } from './sample.js';

const fig = change => new Figures(sample(change)), lineOf = (f, day) => dayLog(f).find(x => x.day === day);
/** The main card with other purchases: { '2026-12': [[day, amount], …] }. */
const only = (months, opt = {}) => fig({ ...opt, edit(a) { a.cards[0].months = Object.keys(months).sort().map(k => { const [y, m] = k.split('-').map(Number), start = D(y, m, 1); return { start, rows: months[k].map(([d, amt, cat]) => [start + d - 1, 600, 'X', amt, '', '', cat || 'Groceries']) }; }); a.cards[1].months = []; opt.more?.(a); } });

test('a month against its limit: within, slightly over, over, and the mark of a running month', () => {
  const f = fig(); assert.deepEqual([K(2026, 10), K(2026, 11), K(2026, 12)].map(k => standing(f, k).label), ['Slightly over', 'Within the limit', 'Over the limit']);      // 330 is exactly 10% over 300
  assert.equal(standing(f).label, 'On plan'); assert.equal(pace(f), 320 * 3 / 31);
  assert.equal(standing(only({ '2027-01': [[1, 40]] })).label, 'Ahead of pace'); assert.equal(standing(only({ '2027-01': [[1, 320]] })).label, 'Ahead of pace', 'exactly the limit is not over it'); assert.equal(standing(only({ '2027-01': [[1, 320.001]] })).label, 'Slightly over'); assert.equal(standing(only({ '2027-01': [[1, 352.001]] })).label, 'Over the limit');
});
test('stars: 3 within, 2 when slightly over, 1 below the usual month, none above it', () => {
  const f = fig(); assert.deepEqual([K(2026, 10), K(2026, 11), K(2026, 12)].map(k => stars(f, k)), [2, 3, 0]);
  const g = only({ '2026-09': [[1, 500]], '2026-10': [[1, 400]], '2026-11': [[1, 450]], '2026-12': [[1, 449.999]] }); assert.deepEqual([9, 10, 11, 12].map(m => stars(g, K(2026, m))), [0, 1, 0, 1], 'the first month has nothing to be below; the third is exactly its usual month');
});
test('the share of a day is what is left, divided by the days left, and worked out again every morning', () => {
  const f = fig(), oct = d => lineOf(f, D(2026, 10, d));
  assert.equal(oct(1).share, 300 / 31); assert.equal(oct(1).kept, false); assert.equal(oct(2).share, 250 / 30); assert.equal(oct(2).kept, true, 'nothing spent'); assert.equal(round3(oct(20).share), round3(250 / 12)); assert.equal(oct(20).kept, false);
  assert.deepEqual([oct(21).aim.what, oct(21).aim.value, round3(oct(21).share)], ['the two-star mark', 330, round3(10 / 11)], 'once the limit is passed the next star counts');
  assert.deepEqual([oct(31).share, oct(31).spend, oct(31).kept], [10, 10, true], 'spending exactly the share keeps the day');
});
test('after the last star only a day without spending counts, and it always does', () => {
  const f = fig(); assert.deepEqual([lineOf(f, D(2026, 12, 29)).aim, lineOf(f, D(2026, 12, 29)).share, lineOf(f, D(2026, 12, 29)).kept], [null, 0, true]);
  const g = only({ '2026-11': [[1, 600]], '2026-12': [[1, 400], [2, 10], [3, 300], [4, 1]] }, { today: D(2026, 12, 5) }), dec = d => lineOf(g, D(2026, 12, d));
  assert.deepEqual([dec(2).aim.what, dec(2).aim.value, round3(dec(2).share)], ['your usual month', 600, round3(200 / 30)]); assert.equal(dec(4).aim, null); assert.equal(dec(4).kept, false); assert.equal(dec(5).kept, true);
});
test('a refund can keep a day, and never makes a share negative', () => {
  const f = only({ '2027-01': [[1, 5], [2, -50], [3, 1]] }); assert.equal(lineOf(f, D(2027, 1, 2)).kept, true); assert.equal(lineOf(f, D(2027, 1, 3)).share, 365 / 29); assert.ok(dayLog(f).every(x => x.share >= 0));
});
test('points: 10 a kept day, 50 a good week, 100 a star; today does not count before it is over', () => {
  const f = fig(); assert.deepEqual(points(f), { kept: 89, weeks: 13, stars: 5, total: 2040 }); assert.equal(level(2040).n, 3); assert.equal(dayLog(f).at(-1).today, true);
  const next = fig({ today: D(2027, 1, 4) }); assert.equal(points(next).kept, 89, '3 January was not kept: 12.250 against 10.879');
});
test('a month whose tab is missing gives no stars, no kept days and no records', () => {
  const gone = (title, start) => fig({ edit: a => { a.cards[0].months = a.cards[0].months.filter(m => m.start !== start); a.differs = [{ card: '1001', month: title, rows: null, sheet: '#REF!' }]; } }), all = points(fig());
  const f = gone('Nov 2026', D(2026, 11, 1)); assert.equal(standing(f, K(2026, 11)).label, 'Not known'); assert.equal(stars(f, K(2026, 11)), 0); assert.equal(points(f).stars, all.stars - 3); assert.ok(dayLog(f).every(x => x.k !== K(2026, 11))); assert.equal(records(f)[0][1], 'October 2026, 330.000'); assert.deepEqual(badges(f, 0).filter(b => /within the limit|below your usual/.test(b.title)).map(b => b.got), [false, false]);
  const g = gone('Jan 2027', D(2027, 1, 1)); assert.deepEqual([dayLog(g).at(-1).today, dayLog(g).at(-1).known, dayLog(g).at(-1).kept], [true, false, false]); assert.equal(reachable(g).stars, 0); assert.equal(g.usual('1001'), fig().usual('1001'));
});
test('on the last day a month is still running', () => {
  const f = fig({ today: D(2027, 1, 31), to: D(2027, 1, 31) }); assert.equal(standing(f).label, 'On plan'); assert.equal(standing(only({ '2027-01': [[31, 320.001]] }, { today: D(2027, 1, 31) })).label, 'Slightly over');
});
test('levels', () => { assert.deepEqual([0, 299, 300, 899, 900, 4800].map(p => level(p).n), [0, 0, 1, 1, 2, 5]); assert.deepEqual(level(4800), { n: 5, from: 4500, next: 6300 }); assert.equal(startOf(6), 6300); });
test('runs go over the turn of the month and of the year', () => {
  const f = fig(), done = dayLog(f).filter(x => !x.today), kept = runs(done, 'kept'); assert.deepEqual([kept.best, kept.end, kept.now], [26, D(2026, 12, 1), 5]);
  assert.deepEqual([kept.first[3], kept.first[7], kept.first[14]], [D(2026, 10, 4), D(2026, 10, 8), D(2026, 10, 15)]);
  const free = runs(freeLog(f), 'free'); assert.deepEqual([free.best, free.end, free.now], [31, D(2026, 12, 1), 2]);
});
test('the week runs from Sunday to Saturday, also across the year', () => {
  assert.deepEqual(thisWeek(fig()), { kept: 0, free: 1, lastKept: 6, lastFree: 6, hadLast: true, label: 'Sun 3 Jan \u2013 Sat 9 Jan' });
  assert.equal(thisWeek(fig({ today: D(2027, 1, 2) })).label, 'Sun 27 Dec \u2013 Sat 2 Jan'); assert.equal(thisWeek(fig({ today: D(2027, 1, 2), edit: a => a.cards[0].months.at(-1).rows.pop() })).kept, 6);
});
test('days the sheets have not reached count neither for nor against', () => {
  const f = fig({ to: D(2026, 12, 30), edit: a => a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }) }), log = dayLog(f);
  assert.deepEqual(log.slice(-2).map(x => [x.day, x.known]), [[D(2026, 12, 30), true], [D(2027, 1, 3), false]], 'nothing about 31 December to 2 January, and today is not known yet');
  assert.deepEqual([log.at(-1).share, log.at(-1).spend], [320 / 29, 0]); assert.equal(points(f).kept, 86); assert.equal(freeLog(f).at(-1).day, D(2026, 12, 30));
});
test('the first morning of a month: a whole new share, and the month before gets its stars', () => {
  const f = fig({ today: D(2027, 2, 1), to: D(2027, 1, 31) }); assert.equal(f.month, K(2027, 2)); assert.equal(dayLog(f).at(-1).share, 320 / 28); assert.equal(stars(f, K(2027, 1)), 3); assert.equal(points(f).stars, 8); assert.equal(standing(f).label, 'On plan'); assert.match(reachable(f).text, /3 stars if February stays within 320/);
});
test('a new limit counts from its own month; a finished month keeps the one it had', () => {
  const f = fig({ edit: a => { a.limit.list.push([D(2027, 1, 1), 100]); } }); assert.equal(f.limit(K(2027, 1)), 100); assert.equal(f.limit(K(2026, 12)), 300); assert.equal(stars(f, K(2026, 11)), 3); assert.equal(lineOf(f, D(2027, 1, 1)).share, 100 / 31);
});
test('what is still in reach this month, in words', () => {
  const at = (total, more) => reachable(only({ '2026-12': [[1, 500]], '2027-01': [[1, total]] }, { more })).text;
  assert.equal(at(100), '3 stars if January stays within 320'); assert.equal(at(330), '2 stars if it stays under 352: 22.000 left'); assert.equal(at(400), '1 star if it stays under your usual month, 500.000: 100.000 left'); assert.equal(at(500), 'No stars this month. February starts fresh.');
});
test('badges say when they were earned, with the year once it is over, or how far they are', () => {
  const b = badges(fig(), 2), t = Object.fromEntries(b.map(x => [x.title, [x.got, x.text]])); assert.equal(b.length, 11);
  assert.deepEqual(t['3 kept days in a row'], [true, '4 Oct 2026']); assert.deepEqual(t['15 kept days in one month'], [true, 'October 2026']); assert.deepEqual(t['Under even pace on the 15th'], [true, '15 Oct 2026']); assert.deepEqual(t['A month below your usual'], [true, 'November 2026']); assert.deepEqual(t['A month within the limit'], [true, 'November 2026']); assert.deepEqual(t['Two months within, in a row'], [false, 'not yet']); assert.deepEqual(t['7 days without food delivery'], [true, '8 Oct 2026']); assert.deepEqual(t['Every shop sorted'], [false, '2 to go']);
  const n = badges(only({ '2027-01': [[1, 5], [3, 90]] }, { today: D(2027, 1, 4) }), 0), u = Object.fromEntries(n.map(x => [x.title, [x.got, x.text]])); assert.deepEqual(u['3 kept days in a row'], [false, '2 of 3']); assert.deepEqual(u['15 kept days in one month'], [false, '2 of 15']); assert.deepEqual(u['Every shop sorted'], [true, 'done']);
});
test('records', () => { assert.deepEqual(records(fig()), [['Lowest month', 'November 2026, 280.000'], ['Longest run of kept days', '26, 6 Nov \u2013 1 Dec 2026'], ['Most kept days in a month', '29, October 2026']]); });
test('a very first day, with nothing yet', () => {
  const f = only({ '2027-01': [[3, 2]] }, { today: D(2027, 1, 3) }), g = fig({ today: D(2027, 1, 1), to: D(2027, 1, 1), edit: a => { a.cards.forEach(c => { c.months = []; }); } });
  for (const x of [f, g]) { assert.ok(Number.isFinite(points(x).total)); assert.equal(badges(x, 0).length, 11); assert.equal(records(x).length, 3); assert.ok(dayLog(x).at(-1).today); thisWeek(x); reachable(x); }
  assert.equal(firstDay(g.first(g.main)), D(2027, 1, 1));
});
test('without a goal category nothing is counted for it', () => { const f = fig({ edit: a => { a.goal = ''; } }); assert.deepEqual(freeLog(f), []); assert.equal(badges(f, 0)[8].got, false); assert.equal(thisWeek(f).free, 0); });
