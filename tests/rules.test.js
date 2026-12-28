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
  const g = gone('Jan 2027', D(2027, 1, 1)); assert.deepEqual([dayLog(g).at(-1).today, dayLog(g).at(-1).aim, dayLog(g).at(-1).kept], [true, null, null]); assert.equal(reachable(g).stars, 0); assert.equal(g.usual('1001'), fig().usual('1001'));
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
  const all = n => ({ sure: n, n, seen: 7 }); assert.deepEqual(thisWeek(fig()), { kept: { sure: 0, n: 0, seen: 0 }, free: { sure: 0, n: 1, seen: 0 }, last: { kept: all(6), free: all(6) }, label: 'Sun 3 Jan \u2013 Sat 9 Jan' }, 'on Sunday only today belongs to it: 12.250 is over the share, but nothing was delivered');
  assert.equal(thisWeek(fig({ today: D(2027, 1, 2) })).label, 'Sun 27 Dec \u2013 Sat 2 Jan'); assert.deepEqual(thisWeek(fig({ today: D(2027, 1, 2), edit: a => a.cards[0].months.at(-1).rows.pop() })).kept, { sure: 5, n: 6, seen: 6 }, 'five days are over, today may still become the sixth');
  assert.equal(thisWeek(only({ '2027-01': [[1, 5]] }, { more: a => { a.cards[1].months = []; } })).last, null, 'nothing is known about a week before the first month');
});
test('days the sheets have not reached count neither for nor against', () => {
  const f = fig({ to: D(2026, 12, 30), edit: a => a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }) }), log = dayLog(f);
  assert.deepEqual(log.slice(-2).map(x => [x.day, x.kept]), [[D(2026, 12, 29), true], [D(2027, 1, 3), null]], 'the 30th was still running when the sheets stopped, nothing is known about the days after it, and today has no verdict');
  assert.deepEqual([log.at(-1).share, log.at(-1).spend], [320 / 29, 0]); assert.equal(points(f).kept, 85); assert.equal(freeLog(f).at(-1).day, D(2026, 12, 29));
  const kept = runs(log, 'kept'), w = thisWeek(f); assert.deepEqual([kept.now, kept.to], [1, D(2026, 12, 29)], 'today does not lengthen it'); assert.deepEqual([w.kept, w.free], [{ sure: 0, n: 0, seen: 0 }, { sure: 0, n: 0, seen: 0 }]); assert.deepEqual(w.last, { kept: { sure: 2, n: 2, seen: 3 }, free: { sure: 3, n: 3, seen: 3 } }, 'Sunday to Tuesday are known');
});
test('the first morning of a month: a whole new share, and the month before gets its stars', () => {
  const f = fig({ today: D(2027, 2, 1) }), jan = K(2027, 1); assert.equal(f.month, K(2027, 2)); assert.equal(dayLog(f).at(-1).share, 320 / 28); assert.equal(stars(f, jan), 3); assert.equal(points(f).stars, 8); assert.equal(standing(f).label, 'On plan'); assert.equal(standing(f, jan).label, 'Within the limit'); assert.match(reachable(f).text, /3 stars if February stays within 320/);
  const g = fig({ today: D(2027, 2, 1), to: D(2027, 1, 31) }); assert.equal(stars(g, jan), 0, 'the sheets have not gone past January yet'); assert.equal(points(g).stars, 5); assert.equal(standing(g, jan).label, 'Not complete'); assert.equal(records(g)[0][1], 'November 2026, 280.000'); assert.equal(round3(g.usual(g.main)), round3((330 + 280 + 360) / 3), 'and the usual month leaves it out, as the sheets do');
});
test('what is earned stays earned: with the sheets cut off at any day there is never more than with all of them', () => {
  const months = { '2026-10': [[1, 5], [3, 90, 'Food delivery'], [20, 120]], '2026-11': [[2, 60], [9, 45], [28, 180]], '2026-12': [[4, 30, 'Food delivery'], [17, 200], [29, 12], [31, 95]], '2027-01': [[1, 9], [2, 14], [8, 100]] }, last = D(2027, 1, 10);
  const at = (to, today) => only(Object.fromEntries(Object.entries(months).map(([k, rows]) => { const [y, m] = k.split('-').map(Number); return [k, rows.filter(r => D(y, m, r[0]) <= to)]; })), { today, to });
  const earned = f => new Set(badges(f, 1).filter(b => b.got).map(b => b.title)), full = at(last, last), p = points(full), all = earned(full), longest = runs(dayLog(full).filter(x => !x.today), 'kept').best, sure = new Map(dayLog(full).map(x => [x.day, x.kept])), clean = new Map(freeLog(full).map(x => [x.day, x.free]));
  assert.ok(p.total > 0 && all.size > 5); let most = 0;
  for (let to = D(2026, 10, 1); to <= last; to++) for (const today of [to, to + 1, last]) {
    const f = at(to, today), q = points(f), where = `sheets to ${to}, opened ${today}`; most = Math.max(most, q.total);
    for (const k of ['kept', 'weeks', 'stars', 'total']) assert.ok(q[k] <= p[k], `${where}: ${k} ${q[k]} of ${p[k]}`);
    for (const b of earned(f)) assert.ok(all.has(b), `${where}: ${b}`);
    assert.ok(runs(dayLog(f).filter(x => !x.today), 'kept').best <= longest, where);
    for (const x of dayLog(f)) { if (!x.today) assert.equal(x.kept, sure.get(x.day), `${where}: day ${x.day}`); else if (to < today) assert.equal(x.kept, null, where); }
    for (const x of freeLog(f)) if (!x.today) assert.equal(x.free, clean.get(x.day), `${where}: day ${x.day}`); else assert.equal(to, today, where);
  }
  assert.equal(most, p.total, 'and all of it is there on the last day');
});
test('a month in which the tab of one card is missing says nothing about the goal category, and no run goes over it', () => {
  const f = fig({ edit: a => { a.cards[1].months = a.cards[1].months.filter(m => m.start !== D(2026, 11, 1)); a.differs = [{ card: '2001', month: 'Nov 2026', rows: null, sheet: '#REF!' }]; } });
  assert.ok(freeLog(f).every(x => x.day < D(2026, 11, 1) || x.day >= D(2026, 12, 1))); const r = runs(freeLog(f), 'free'); assert.deepEqual([r.best, r.end], [29, D(2026, 10, 30)], '2 to 30 October, not on into December'); assert.equal(points(f).stars, 5, 'the main card is all there');
});
test('a limit set in the middle of a month does not judge the days before it again', () => {
  const jan = D(2026, 1, 1), dec = d => D(2026, 12, d), at = (...list) => only({ '2026-12': [[1, 9], [2, 9.6], [20, 5]] }, { today: dec(21), more: a => { a.limit.list = list; } }), kept = f => dayLog(f).filter(x => !x.today).map(x => x.kept), first = [jan, 300, dec(10)];
  const was = at(first), low = at(first, [dec(1), 30, dec(20)]), twice = at(first, [dec(1), 150, dec(19)], [dec(1), 30, dec(20)]), always = at([jan, 30, jan]);
  assert.ok(kept(was).every(Boolean)); assert.deepEqual(kept(low), [...kept(was).slice(0, 19), false], '18.600 were spent before the 20th: 11.400 over 12 days is 0.950, and 5.000 were spent');
  assert.deepEqual([1, 10, 19, 20].map(d => lineOf(low, dec(d)).aim.value), [300, 300, 300, 30], 'the days before the first line was written take the limit it names'); assert.deepEqual([18, 19, 20].map(d => lineOf(twice, dec(d)).aim.value), [300, 150, 30]); assert.equal(kept(always)[0], false);
  assert.deepEqual([was, low, twice, always].map(f => f.limit()), [300, 30, 30, 30], 'the month as a whole goes by its last limit'); assert.equal(low.limit(K(2026, 11)), 300);
  assert.deepEqual([was, low, always].map(f => badges(f, 0).find(b => b.title === 'Under even pace on the 15th').got), [true, true, false], '18.600 against 145.161 and 14.516');
  const waits = new Figures(sample({ today: dec(21), edit: a => { a.limit.list = [first]; } }), [{ what: 'limit', start: dec(1), limit: 30 }]); assert.deepEqual([waits.limit(), waits.limit(waits.month, dec(20)), waits.limit(waits.month, dec(21))], [30, 300, 30], 'also while it waits on the phone');
  const again = new Figures(sample({ today: dec(21), edit: a => { a.limit.list = [first, [dec(1), 280, dec(12)]]; } }), [{ what: 'limit', start: dec(1), limit: 30 }]); assert.deepEqual([11, 12, 20, 21].map(d => again.limit(again.month, dec(d))), [300, 280, 280, 30], 'and the one from earlier this month stays for its days');
});
test('a run is made of days that follow each other', () => {
  const days = (...d) => d.map(([day, kept]) => ({ day, kept })); assert.deepEqual(runs(days([1, true], [2, true], [5, true], [6, null]), 'kept'), { now: 1, best: 2, end: 2, first: {}, to: 5 }, 'nothing is known about the 3rd and the 4th, and the 6th has no verdict'); assert.equal(runs(days([1, true], [2, true], [3, true]), 'kept').first[3], 3);
});
test('two months in a row need a month before', () => {
  const two = f => badges(f, 0).find(b => /^Two months/.test(b.title)).got; assert.equal(two(only({ '2026-12': [[1, 50]] })), false, 'December is the first month there is'); assert.equal(two(only({ '2026-11': [[1, 50]], '2026-12': [[1, 50]] })), true);
});
test('exactly the limit is not past it: the day is measured against nothing left of it', () => {
  const f = only({ '2027-01': [[1, 320]] }), t = lineOf(f, D(2027, 1, 3)); assert.deepEqual([t.aim.what, t.left, t.share, t.kept], ['the limit', 0, 0, true]); assert.equal(reachable(f).stars, 3);
  const g = only({ '2027-01': [[1, 352]] }); assert.deepEqual([lineOf(g, D(2027, 1, 3)).aim.what, reachable(g).stars], ['the two-star mark', 2]);
});
test('the goal category is found whatever its capitals, and a name the sheets do not have counts for nothing', () => {
  const at = goal => fig({ edit: a => { a.goal = goal; } }); assert.equal(at(' food DELIVERY ').goal, 'Food delivery'); assert.deepEqual(freeLog(at('FOOD DELIVERY')), freeLog(fig()));
  for (const g of ['Food', '', null, 'To confirm']) { const f = at(g); assert.equal(f.goal, ''); assert.deepEqual(freeLog(f), []); assert.equal(badges(f, 0).length, 9); }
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
  const n = badges(only({ '2027-01': [[1, 5], [3, 90]] }, { today: D(2027, 1, 4) }), 0), u = Object.fromEntries(n.map(x => [x.title, [x.got, x.text]])); assert.deepEqual(u['3 kept days in a row'], [false, '2 of 3']); assert.deepEqual(u['15 kept days in one month'], [false, '2 of 15']); assert.deepEqual(u['Every shop sorted'], [true, 'for now']);
});
test('records', () => { assert.deepEqual(records(fig()), [['Lowest month', 'November 2026, 280.000'], ['Longest run of kept days', '26, 6 Nov \u2013 1 Dec 2026'], ['Most kept days in a month', '29, October 2026']]); });
test('a very first day, with nothing yet', () => {
  const f = only({ '2027-01': [[3, 2]] }, { today: D(2027, 1, 3) }), g = fig({ today: D(2027, 1, 1), to: D(2027, 1, 1), edit: a => { a.cards.forEach(c => { c.months = []; }); } });
  for (const x of [f, g]) { assert.ok(Number.isFinite(points(x).total)); assert.equal(badges(x, 0).length, 11); assert.equal(records(x).length, 3); assert.ok(dayLog(x).at(-1).today); thisWeek(x); reachable(x); }
  assert.equal(firstDay(g.first(g.main)), D(2027, 1, 1));
});
test('without a goal category nothing is counted for it', () => { const f = fig({ edit: a => { a.goal = ''; } }); assert.deepEqual(freeLog(f), []); assert.ok(badges(f, 0).every(b => !/without/.test(b.title))); assert.equal(thisWeek(f).free.n, 0); });
