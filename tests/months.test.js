// Months that start on another day than the 1st. The sample is the one of the other tests, cut up anew: from the 23rd to the 22nd.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL, Figures, round3 } from '../js/figures.js';
import { say } from '../js/outbox.js';
import { PANELS } from '../js/panels.js';
import { game, goals, starLine, starTile } from '../js/play.js';
import { badges, dayLog, freeLog, pace, points, reachable, records, standing, stars, thisWeek } from '../js/rules.js';
import { activity, today, trends } from '../js/screens.js';
import { limitChange, SET_PANELS } from '../js/set.js';
import { D, K, sample } from './sample.js';

const OCT = K(2026, 10), NOV = K(2026, 11), DEC = K(2026, 12), JAN = K(2027, 1), FEB = K(2027, 2);
const F = (change = {}, waits) => new Figures(sample({ starts: 23, ...change }), waits);
const lineOf = (f, day) => dayLog(f).find(x => x.day === day);
function on(change = {}, s = {}, waits) {
  const f = F(change, waits); f.build = 1;
  const S = { part: 'spending', scope: ALL, period: 'month', month: f.month, year: Math.floor(f.month / 12), picked: f.month % 12 + 1, chart: 'line', list: 'cats', more: false, cat: null, card: ALL, q: '', shown: 0, buy: null, naming: false, typed: '300', from: 'next', later: [], others: false, ask: null, pick: null, name: '', text: '', ...s };
  return { f, s: S, sync: { at: 1, state: 'idle', today: true, day: '3 Jan', time: '10:00', problem: '', failed: false, refused: false, pair: { since: 0 } }, look: 'auto', build: 1, month: f.month, after: [], do() {}, goal: starLine, stars: starTile, game, box: { waiting: [], told: [], sending: false, error: '', kept: true } };
}
const words = html => html.replace(/<span class="vh">[^<]*<\/span>/g, '').replace(/<span class="nb">([^<]*)<\/span>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ \./g, '.').trim();
const gone = title => ({ edit: a => { const start = { 'Nov 2026': D(2026, 11, 1), 'Dec 2026': D(2026, 12, 1), 'Jan 2027': D(2027, 1, 1) }[title]; a.cards[0].months = a.cards[0].months.filter(m => m.start !== start); a.differs = [{ card: '1001', month: title, rows: null, sheet: 100 }]; } });

test('a purchase counts in the month its day lies in, whatever tab it stands in', () => {
  const f = F(); assert.equal(f.month, JAN); assert.deepEqual([OCT, NOV, DEC, JAN].map(k => f.total('1001', k)), [320, 90, 235.125, 341.625]); assert.deepEqual([DEC, JAN].map(k => f.total('2001', k)), [1, 10.5]); assert.equal(f.total(ALL, JAN), 352.125);
  assert.equal(round3([OCT, NOV, DEC, JAN].reduce((s, k) => s + f.total(ALL, k), 0)), round3(sample().cards.flatMap(c => c.months.flatMap(m => m.rows)).reduce((s, r) => s + r[3], 0)), 'none is lost and none counts twice');
  assert.equal(f.total('1001', JAN, 'Travel and hotels'), 324.875, 'bought on 28 December'); assert.deepEqual(f.byCategory('1001', DEC).map(c => [c.cat, c.amt]), [['To confirm', 230], ['Food delivery', 5.125]]); assert.deepEqual(f.years(ALL), [2026, 2027]);
  const line = F({ edit: a => { a.cards[0].months[0].rows.push([null, 0, 'NO DATE', 1, '', '', ''], [D(2027, 5, 1), 0, 'WRONG MONTH', 2, '', '', 'General']); } }); assert.deepEqual([line.total('1001', OCT), line.total('1001', NOV)], [321, 92], 'one without a date counts on the first day of its tab, one with a date outside of it on the last');
});
test('the days of the running month go over the turn of the year', () => {
  const f = F(), days = f.days('1001', JAN); assert.equal(days.length, 12, '23 December to 3 January'); assert.deepEqual([days[5], days[9], days[11]], [324.875, 4.5, 12.25]); assert.equal(f.running('1001', JAN).at(-1), 341.625); assert.equal(f.days('1001', NOV).length, 31); assert.equal(f.days('1001', DEC).length, 30);
  assert.equal(pace(f), 320 * 12 / 31); assert.equal(f.known('1001', FEB), 0); assert.equal(F({ to: D(2026, 12, 30), edit: a => a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }) }).known('1001', JAN), 8, 'the sheets go up to 30 December');
});
test('the 22nd is the last day of a month, and the 23rd the first of the next', () => {
  const at = (y, m, d) => F({ today: D(y, m, d), edit: a => { a.limit.list = [[D(2026, 1, 1), 300]]; } });
  const last = at(2027, 1, 22), next = at(2027, 1, 23); assert.equal(last.month, JAN); assert.equal(next.month, FEB); assert.equal(dayLog(last).at(-1).over, 1); assert.equal(dayLog(next).at(-1).share, 300 / 31, 'a whole new share'); assert.equal(standing(last).label, 'Over the limit'); assert.equal(standing(next).label, 'On plan');
  assert.equal(last.closed('1001', JAN), false, 'it still runs on its last day'); assert.equal(next.closed('1001', JAN), true); assert.equal(at(2026, 12, 31).month, at(2027, 1, 1).month, 'nothing begins on 1 January');
  assert.match(words(today(on({ today: D(2027, 1, 22) }))), /January 23 Dec – 22 Jan .* Days left 0/); assert.match(words(today(on({ today: D(2027, 1, 23) }))), /February 23 Jan – 22 Feb .* Days left 30/);
});
test('the month in which the sheets begin is known only in part: no stars, no kept days, in no average and no record', () => {
  const f = F(); assert.equal(f.begins('1001'), D(2026, 10, 1)); assert.deepEqual([OCT, NOV, DEC, JAN].map(k => f.cut('1001', k)), [true, false, false, false]); assert.equal(f.closed('1001', OCT), false); assert.equal(standing(f, OCT).label, 'Slightly over', 'what is known is enough for that'); assert.equal(stars(f, OCT), 0); assert.deepEqual([NOV, DEC].map(k => stars(f, k)), [3, 3]);
  assert.equal(f.usual('1001'), (90 + 235.125) / 2); assert.equal(f.usual('1001', DEC), 90); assert.equal(f.usual('1001', NOV), null); assert.equal(dayLog(f)[0].day, D(2026, 10, 23)); assert.deepEqual(records(f)[0], ['Lowest month', 'November 2026, 90.000']); assert.equal(standing(F({ edit: a => { a.cards[0].months[0].rows.length = 1; } }), OCT).label, 'Not complete', '50.000 so far as is known');
  assert.equal(F({ edit: a => { a.cards[0].months[0].rows = [[D(2026, 10, 30), 600, 'KORTA', 5, '', '', 'General']]; } }).first('1001'), NOV, 'nothing at all is known of October'); assert.equal(F({ starts: 1 }).cut('1001', OCT), false, 'a tab begins on the 1st, and so does the month');
});
test('kept days, points and stars, worked out by hand', () => {
  const f = F(), log = dayLog(f), oct = lineOf(f, D(2026, 11, 5)), dec = lineOf(f, D(2026, 11, 30)); assert.deepEqual([oct.left, oct.over, oct.spend, oct.kept], [290, 18, 80, false], '10.000 were spent by then, and 5 to 22 November are 18 days'); assert.deepEqual([dec.left, dec.over, dec.kept], [300, 23, false]);
  assert.deepEqual(log.filter(x => x.kept === false).map(x => x.day), [D(2026, 11, 5), D(2026, 11, 30), D(2026, 12, 2), D(2026, 12, 28), D(2027, 1, 1), D(2027, 1, 3)]); const p = points(f); assert.equal(p.kept, 30 + 28 + 9); assert.equal(p.stars, 6);
  const t = log.at(-1); assert.deepEqual([t.aim.what, t.left, t.over], ['the two-star mark', 22.625, 20], '352 less 329.375, for 3 to 22 January'); assert.deepEqual(reachable(f), { stars: 2, text: '2 stars if it stays under 352: 10.375 left' });
  assert.equal(new Set(log.map(x => x.day)).size, log.length); assert.ok(log.every((x, i) => !i || x.day === log[i - 1].day + 1), 'one line for every day'); assert.equal(thisWeek(f).label, 'Sun 3 Jan \u2013 Sat 9 Jan', 'a week stays a week');
});
test('days without the goal category follow the calendar of the sheets, not the months', () => {
  assert.equal(freeLog(F())[0].day, D(2026, 10, 1), 'each day the sheets know of counts'); assert.deepEqual(freeLog(F()), freeLog(F({ starts: 1 })));
  assert.ok(freeLog(F(gone('Nov 2026'))).every(x => x.day < D(2026, 11, 1) || x.day > D(2026, 11, 30))); assert.equal(thisWeek(F({ today: D(2026, 10, 9), edit: a => { a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2026, 11, 1)); }); } })).last, null, 'the week before 4 October began before the sheets');
});
test('badges name the day of the month, not the 15th', () => {
  const b = badges(F(), 0).find(x => /^Under even pace/.test(x.title)); assert.deepEqual([b.title, b.got, b.text], ['Under even pace on day 15', true, '6 Nov 2026'], '80.000 up to 6 November, against 145.161'); assert.equal(badges(F({ starts: 1 }), 0).find(x => /^Under even pace/.test(x.title)).title, 'Under even pace on the 15th');
  assert.deepEqual(badges(F(), 0).filter(x => /within/.test(x.title)).map(x => [x.title, x.got, x.text]), [['A month within the limit', true, 'November 2026'], ['Two months within, in a row', true, 'December 2026']]);
});
test('a tab that is missing takes both months that have days in it', () => {
  const f = F(gone('Nov 2026')); assert.deepEqual([OCT, NOV, DEC, JAN].map(k => f.lost('1001', k)), [false, true, true, false]); assert.deepEqual([NOV, DEC].map(k => stars(f, k)), [0, 0]); assert.equal(f.usual('1001'), null); assert.ok(dayLog(f).every(x => x.k === JAN));
  const g = F(gone('Dec 2026')); assert.deepEqual([NOV, DEC, JAN].map(k => g.lost('1001', k)), [false, true, true]); assert.equal(standing(g).label, 'Not known'); assert.equal(reachable(g).text, 'Not known while the tab for December is missing.');
  const t = words(today(on(gone('Dec 2026')))); assert.match(t, /January 23 Dec – 22 Jan \? Not known The file of this card has no tab for December, so it is not known what is left of the limit of 320\./); assert.match(t, /Not known, because the tab for December is missing\./); assert.doesNotMatch(t, /On plan|Slightly/); assert.match(t, /Card 1001 has no tab for Dec 2026/);
  for (const [k, there] of [[NOV, false], [DEC, true], [JAN, true]]) assert.equal(/no tab for Dec 2026/.test(words(trends(on(gone('Dec 2026'), { scope: '1001', month: k })))), there); const year = y => /no tab for Dec 2026/.test(words(trends(on(gone('Dec 2026'), { period: 'year', year: y, picked: y === 2026 ? 11 : 1 })))); assert.deepEqual([year(2026), year(2027)], [true, true], 'its last days are in January 2027');
  const odd = { edit: a => { a.differs = [{ card: '1001', month: 'Dec 2026', rows: 360, sheet: 361 }]; } }; assert.match(words(today(on(odd))), /Card 1001, tab Dec 2026: the purchases add up to 360\.000, but the sheet's own total says 361\.000\./);
  const both = F({ edit: a => { a.cards[0].months = a.cards[0].months.slice(0, 2); a.differs = [{ card: '1001', month: 'Jan 2027', rows: null, sheet: 1 }, { card: '1001', month: 'Dec 2026', rows: null, sheet: 1 }]; } }); assert.equal(reachable(both).text, 'Not known while the tabs for December and January are missing.');
});
test('a tab that holds a month of the budget says which days it means, and only its own month is not known without it', () => {
  const dec = { edit: a => { gone('Dec 2026').edit(a); a.differs[0].days = [D(2026, 11, 23), D(2026, 12, 22)]; } }, f = F(dec); assert.deepEqual([NOV, DEC, JAN].map(k => f.lost('1001', k)), [false, true, false]); assert.notEqual(standing(f).label, 'Not known');
  const free = freeLog(f).map(x => x.day); assert.ok(free.includes(D(2026, 11, 22)) && free.includes(D(2026, 12, 23)) && !free.some(d => d > D(2026, 11, 22) && d < D(2026, 12, 23)), 'the days before and after it count'); const old = freeLog(F(gone('Dec 2026'))).map(x => x.day); assert.ok(old.includes(D(2026, 11, 30)) && !old.some(d => d >= D(2026, 12, 1) && d <= D(2026, 12, 31)), 'without them it is a month of the calendar');
  assert.match(words(today(on(dec))), /Card 1001 has no tab for Dec 2026/); assert.ok(!/no tab for Dec 2026/.test(words(trends(on(dec, { scope: '1001', month: JAN }))))); assert.ok(/no tab for Dec 2026/.test(words(trends(on(dec, { scope: '1001', month: DEC })))));
});
test('the averages of a card take only months that lie wholly in what its sheet counts', () => {
  const more = a => { a.cards[1].from = D(2026, 10, 1); a.cards[1].until = D(2026, 12, 31); a.cards[1].months.unshift({ start: D(2026, 10, 1), rows: [[D(2026, 10, 2), 0, 'X', 9, '', '', 'General'], [D(2026, 10, 25), 0, 'X', 4, '', '', 'General']] }); }, f = F({ edit: more });
  assert.deepEqual([f.card('2001').from, f.card('2001').until], [NOV, DEC]); assert.equal(f.usual('2001'), (4 + 1) / 2, 'October began on 23 September'); assert.equal(F().usual('2001'), null, 'from December on, by the calendar: the first whole month is the running one');
});
test('a limit counts from the first day of its month, or from the day it was set when that is later', () => {
  const at = (y, m, d) => Date.UTC(y, m - 1, d, 8), f = (today, ...waits) => F({ today, edit: a => { a.limit.list = [[D(2026, 1, 1), 300]]; } }, waits), LIMIT = { what: 'limit', start: D(2027, 1, 1), limit: 400 };
  const a = f(D(2026, 12, 29), { ...LIMIT, at: at(2026, 12, 29) }); assert.equal(a.limit(), 400); assert.deepEqual([23, 28, 29].map(d => a.limit(JAN, D(2026, 12, d))), [300, 300, 400]); assert.equal(a.limit(DEC), 300); assert.equal(a.coming(), null);
  const b = f(D(2026, 12, 29), { ...LIMIT, start: D(2027, 2, 1), at: at(2026, 12, 29) }); assert.equal(b.limit(), 300); assert.deepEqual(b.coming(), [FEB, 400]); assert.equal(f(D(2027, 1, 23), { ...LIMIT, start: D(2027, 2, 1), at: at(2026, 12, 29) }).limit(), 400);
  const c = f(D(2026, 12, 23), { ...LIMIT, start: D(2026, 12, 1), at: at(2026, 12, 22) }); assert.equal(c.limit(DEC), 400, 'set on the 22nd for December too'); assert.equal(f(D(2026, 12, 23), { ...LIMIT, start: D(2026, 12, 1), at: at(2026, 12, 23) }).limit(DEC), 300, 'on the 23rd December is over'); assert.deepEqual([1, 2].map(n => f(D(2026, 12, 24), { ...LIMIT, at: at(2026, 12, 23) }, { ...LIMIT, limit: 500, at: at(2026, 12, 24) }).limit(JAN, D(2026, 12, 22 + n))), [400, 500]);
});
test('a limit that was set late in a calendar month, before the owner chose another start, does not judge the month that was over by then', () => {
  const list = [[D(2026, 1, 1), 300], [D(2026, 12, 1), 250, D(2026, 12, 26)]], f = F({ edit: a => { a.limit.list = list; } }); assert.deepEqual([NOV, DEC, JAN].map(k => f.limit(k)), [300, 300, 250], '"December too" was said on 26 December, and December ended on the 22nd'); assert.deepEqual([25, 26].map(d => f.limit(JAN, D(2026, 12, d))), [300, 250]);
  const by = starts => new Figures(sample({ starts, edit: a => { a.limit.list = list; } })); assert.deepEqual([NOV, DEC].map(k => by(1).limit(k)), [300, 250], 'by the calendar it is the limit of December'); assert.deepEqual([NOV, DEC].map(k => by(5).limit(k)), [300, 250], 'December runs from the 5th to 4 January here');
  const own = F({ edit: a => { a.limit.list = [[D(2026, 1, 1), 300], [D(2027, 1, 1), 280, D(2026, 12, 28)], [D(2027, 2, 1), 260, D(2027, 1, 3)]]; } }); assert.deepEqual([DEC, JAN, FEB].map(k => own.limit(k)), [300, 280, 260], 'those that were set since then stay where they are'); assert.equal(F({ edit: a => { a.limit.list = [[D(2026, 1, 1), 300], [D(2026, 12, 1), 250]]; } }).limit(DEC), 250, 'and so does a line without a day, which somebody wrote into the list by hand');
});
test('where two limits count for a month, it is the one that counts in the sheets, also when the owner chose another start since', () => {
  const by = (starts, ...list) => new Figures(sample({ starts, edit: a => { a.limit.list = [[D(2026, 1, 1), 300, D(2026, 12, 2)], ...list]; } })), two = [[D(2026, 12, 1), 250, D(2026, 12, 26)], [D(2027, 1, 1), 280, D(2026, 12, 20)]];
  assert.deepEqual([DEC, JAN, FEB].map(k => by(1, ...two).limit(k)), [250, 280, 280], '280 from January on was said first, then 250 for December'); assert.deepEqual([DEC, JAN, FEB].map(k => by(23, ...two).limit(k)), [300, 280, 280], 'January has its own, whatever was said later for December'); assert.equal(by(23, ...two).coming(), null);
  const late = [[D(2026, 11, 1), 250, D(2026, 12, 5)]]; assert.deepEqual([OCT, NOV, DEC, JAN].map(k => by(10, ...late).limit(k)), [300, 250, 250, 250], 'said on 5 December for the month that had begun on 10 November'); assert.deepEqual([OCT, NOV, DEC, JAN].map(k => by(23, ...late).limit(k)), [300, 300, 250, 250], 'November ended on the 22nd, before it was said');
  assert.equal(by(23, [D(2026, 12, 1), 310, D(2026, 12, 24)], [D(2026, 12, 1), 210, D(2027, 1, 4)]).limit(JAN), 210, 'the later of two for one month'); assert.deepEqual([OCT, DEC, JAN].map(k => by(23).limit(k)), [300, 300, 300], 'the first line covers everything before it, whenever it was written');
});
test('a limit that waits while the owner chooses another start of the months counts at once when it was set for the month that ran', () => {
  const at = Date.UTC(2026, 11, 28, 8), f = (starts, ...waits) => new Figures(sample({ starts, today: D(2026, 12, 28), edit: a => { a.limit.list = [[D(2026, 1, 1), 300]]; } }), waits), q = (start, starts) => ({ what: 'limit', start, limit: 250, starts, at });
  assert.equal(f(1, q(D(2027, 1, 1), 23)).limit(), 250, '"January too", said while January ran since the 23rd'); assert.equal(f(1, q(D(2027, 1, 1), 1)).limit(), 300, '"From 1 January"'); assert.deepEqual(f(1, q(D(2027, 2, 1), 23)).coming(), [FEB, 250], '"From 23 January" stays with the month of its name');
  assert.equal(f(23, q(D(2026, 12, 1), 1)).limit(), 250); assert.equal(f(23, q(D(2026, 12, 1), 1)).limit(DEC), 300, 'December was over on the 22nd'); assert.equal(f(23, q(D(2027, 1, 1), 1)).limit(), 250, 'January runs already'); assert.equal(f(23, q(D(2027, 1, 1))).limit(), 250, 'so it is with one from an app that did not say it');
});
test('what goes to the sheets is the 1st of the month with that name, and it says from which day it counts', () => {
  const c = on(); assert.deepEqual(limitChange(c.f, { typed: '250', from: 'next' }), { what: 'limit', start: D(2027, 2, 1), limit: 250, starts: 23 }); assert.deepEqual(limitChange(c.f, { typed: '250', from: 'now' }), { what: 'limit', start: D(2027, 1, 1), limit: 250, starts: 23 });
  assert.equal(say({ what: 'limit', start: D(2027, 2, 1), limit: 250, starts: 23 }), 'Limit 250.000 from 23 Jan'); assert.equal(say({ what: 'limit', start: D(2027, 2, 1), limit: 250 }), 'Limit 250.000 from 1 Feb', 'one that has waited since before');
  const t = words(SET_PANELS.limit(c)); assert.match(t, /January is 23 Dec – 22 Jan\./); assert.match(t, /From 23 January January too/); assert.match(words(SET_PANELS.limit({ ...c, month: FEB })), /February is 23 Jan – 22 Feb\. .*From 23 February February too/); assert.match(t, /of your last 2 months/, 'October is not one of them');
});
test('Today says from when to when, and when a new limit starts', () => {
  const t = words(today(on({ edit: a => { a.limit.list.push([D(2027, 2, 1), 280]); } }))); assert.match(t, /Card 1001 · January 23 Dec – 22 Jan ! Slightly over 21\.625 over/); assert.match(t, /Days left 19/); assert.match(t, /A new limit of 280\.000 starts on 23 January\./); assert.match(t, /Even pace today 123\.871/);
  assert.match(words(today(on({ to: D(2027, 1, 2), edit: a => { a.cards[0].months.at(-1).rows.pop(); } }))), /Even pace by 2 Jan 113\.548/); assert.match(words(today(on({ to: D(2026, 12, 30), edit: a => a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }) }))), /Even pace by 30 Dec 82\.581/);
});
test('Trends shows the dates of a month, and compares it with the one before', () => {
  const t = words(trends(on())); assert.match(t, /Jan 2027 23 Dec – 22 Jan 23 Dec – 3 Jan · spent so far/); assert.match(t, /more than December by the same day/); assert.match(words(trends(on({}, { month: DEC }))), /Dec 2026 23 Nov – 22 Dec spent in December/);
  const l = words(trends(on({}, { part: 'limit' }))); assert.match(l, /At this rate ≈ 883 by 22 Jan/); assert.match(l, /The limit was passed on 28 Dec, day 6 of 31\./); assert.match(words(trends(on({}, { part: 'limit', month: DEC }))), /Finished at 235\.125 64\.875 left Passed the limit Not passed/);
  assert.match(words(trends(on({}, { cat: 'Groceries', scope: '1001' }))), /January 23 Dec – 22 Jan Card 1001/); assert.match(words(trends(on({}, { period: 'year' }))), /January so far 23 Dec – 22 Jan 352\.125/);
});
test('while a tab of the running month is missing, Trends promises nothing about the limit', () => {
  const l = words(trends(on(gone('Dec 2026'), { part: 'limit' }))); assert.match(l, /\? Not known/); assert.doesNotMatch(l, /has not been passed|At this rate|≈/); assert.doesNotMatch(words(trends(on(gone('Dec 2026'), { scope: '1001' }))), /by the same day/, 'and nothing is more or less than before');
  assert.match(words(trends(on(gone('Jan 2027'), { part: 'limit' }))), /The limit was passed on 28 Dec, day 6 of 31, at the latest\./);
});
test('a year of which nothing is known says so', () => {
  const c = on(gone('Dec 2026'), { period: 'year', scope: '1001' }), html = trends(c), t = words(html); assert.match(t, /2027 since 23 Dec not known/); assert.match(t, /Card 1001 has no tab for Dec 2026/); assert.doesNotMatch(html, /NaN|undefined|id="chart"|data-act="open"/); assert.match(html, /data-act="year" data-v="-1"\s+aria-label="Earlier year"/, 'the year before can still be opened');
  assert.match(words(trends(on(gone('Dec 2026'), { period: 'year', scope: '1001', part: 'limit' }))), /2027 since 23 Dec not known/); assert.match(words(trends(on(gone('Jan 2027'), { starts: 1, period: 'year', scope: '1001' }))), /2027/);
});
test('a year says from which day to which it goes, when its months do not go by the calendar', () => {
  const y = (change, year) => /(20\d\d) (since \d+ [A-Z][a-z]{2}|\d+ [A-Z][a-z]{2} – \d+ [A-Z][a-z]{2}) (?=OMR)/.exec(words(trends(on(change, { period: 'year', year, picked: year === 2026 ? 11 : 1 }))))?.[2];
  assert.equal(y({}, 2026), '1 Oct – 22 Dec', 'from the first day the sheets know'); assert.equal(y({}, 2027), 'since 23 Dec'); assert.equal(y({ today: D(2028, 1, 5) }, 2027), '23 Dec – 22 Dec'); assert.equal(y({ starts: 5 }, 2026), 'since 1 Oct'); assert.equal(y({ starts: 1 }, 2026), undefined); assert.equal(y({ starts: 1 }, 2027), undefined);
});
test('of the month in which the sheets begin, every screen says from when on it is known', () => {
  const m = words(trends(on({}, { month: OCT, scope: '1001' }))); assert.match(m, /Oct 2026 23 Sep – 22 Oct 1–22 Oct only/); assert.match(m, /The sheets begin on 1 October, so what was spent from 23 September until then is missing here\./); assert.doesNotMatch(m, /usual month/);
  const late = a => { a.cards[1].months = [{ start: D(2026, 12, 1), rows: [[D(2026, 12, 9), 0, 'KORTA', 5, '', '', 'General']] }]; }; assert.match(words(trends(on({ edit: late }, { month: DEC, scope: '2001' }))), /The sheet of card 2001 begins on 1 December, so what was spent from 23 November until then is missing here\./, 'the sheets of the other card begin earlier'); assert.match(words(trends(on({}, { month: OCT }))), /The sheets begin on 1 October/);
  const l = words(trends(on({ edit: a => { a.cards[0].months[0].rows.length = 1; } }, { month: OCT, part: 'limit' }))); assert.match(l, /\? Not complete/); assert.match(l, /From 1 Oct 50\.000 Passed the limit Not known Stars ★★★ known from 1 Oct/); assert.match(l, /As far as the sheets go, the limit was not passed\./); assert.doesNotMatch(l, /left of 300|250\.000 left/);
  assert.match(words(trends(on({}, { month: OCT, part: 'limit' }))), /The limit was passed on 20 Oct, day 28 of 30, at the latest\./); assert.doesNotMatch(words(trends(on({}, { month: NOV, scope: '1001' }))), /by the same day/, 'the month before is not known');
  const y = words(trends(on({}, { period: 'year', year: 2026, picked: 10, part: 'limit' }))); assert.match(y, /October 23 Sep – 22 Oct 320\.000 · 20\.000 over/); assert.match(y, /2 of 2 complete months within the limit/, 'October has ended as well, but it is only known in part'); assert.match(words(trends(on({}, { period: 'year', year: 2026, picked: 10, scope: '1001' }))), /October 23 Sep – 22 Oct 320\.000 · from 1 Oct only/);
  assert.match(goals(on({}, { year: 2026 })), /aria-label="October 2026: known from 1 Oct\. Open it"><b>Oct\?<\/b>/); assert.match(words(goals(on({}, { year: 2026 }))), /A question mark stands for a month that the sheets do not have in full\./); assert.doesNotMatch(words(goals(on())), /question mark/); assert.doesNotMatch(words(goals(on(gone('Dec 2026')))), /in reach/, 'not while a tab of it is missing'); const g = words(goals(on())); assert.match(g, /Those of January \(23 Dec – 22 Jan\) are only in reach\./);
});
test('while the month in which the sheets begin still runs, nothing is promised and nothing is judged', () => {
  const first = { today: D(2026, 10, 9), edit: a => { a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2026, 11, 1)); }); a.cards[0].months[0].rows.length = 1; } }, c = on(first), f = c.f, t = words(today(c));
  assert.equal(f.month, OCT); assert.equal(standing(f).label, 'Not complete'); assert.deepEqual(reachable(f), { stars: 0, text: 'No stars for October, because it began on 23 September and the sheets only on 1 October.' }); assert.deepEqual([dayLog(f).length, dayLog(f)[0].kept, points(f).total], [1, null, 0]);
  assert.match(t, /250\.000 left/); assert.match(t, /The sheets begin on 1 October\. What was spent from 23 September until then is not in them\./); assert.match(t, /Not known, because October began on 23 September and the sheets only on 1 October\./); assert.match(words(trends(on(first, { part: 'limit' }))), /At this rate – by 22 Oct/); assert.doesNotMatch(words(trends(on(first, { part: 'limit' }))), /has not been passed|≈/);
  assert.equal(standing(F({ ...first, edit: a => { first.edit(a); a.cards[0].months[0].rows[0][3] = 400; } })).label, 'Over the limit', 'that much is certain');
});
test('purchases stand under their own day, with the year of that day', () => {
  const t = words(activity(on())); assert.match(t, /Monday 28 Dec 2026/); assert.match(t, /Friday 1 Jan 4\.500/); assert.match(words(activity(on({ today: D(2026, 12, 29), edit: a => { a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }); } }))), /Yesterday 324\.875 .*Wednesday 2 Dec 35\.125/, 'on 29 December the month is called January 2027, but no day of 2026 needs its year');
});
test('the panels say how a month runs', () => {
  assert.match(words(PANELS.scope(on())), /January so far, 23 Dec – 22 Jan/); assert.match(words(PANELS.settings(on())), /A month starts on the 23rd/); assert.match(words(PANELS.rules(on())), /Month It runs from the 23rd to the 22nd, and has the name of the month it ends in: January is 23 Dec – 22 Jan\. Which day it starts on stands in the file of card 1001, on the tab Trends\./);
  assert.match(words(PANELS.rules(on({ starts: 5 }))), /from the 5th to the 4th, and has the name of the month it begins in: December is 5 Dec – 4 Jan\./); assert.doesNotMatch(words(PANELS.rules(on({ starts: 1 }))), /It runs from/); assert.match(words(PANELS.settings(on({ starts: 1 }))), /A month starts on the 1st/);
  assert.match(words(PANELS.scope(on({ today: D(2027, 6, 1) }))), /Card 2001 Nothing since 2 Jan 0\.000/); assert.match(words(PANELS.scope(on({ edit: a => { a.cards[1].months = []; } }))), /Card 2001 Nothing so far 0\.000/);
});
test('no screen breaks, whatever the day a month starts on and whatever day it is', () => {
  for (const starts of [1, 2, 15, 16, 17, 23, 28]) for (const day of [D(2026, 10, 1), D(2026, 10, 22), D(2026, 10, 23), D(2026, 12, 31), D(2027, 1, 1), D(2027, 1, 16), D(2027, 2, 28)]) for (const s of [{}, { part: 'limit' }, { chart: 'bars' }, { period: 'year' }, { period: 'year', part: 'limit' }, { cat: 'Groceries' }, { scope: '2001' }]) {
    const c = on({ starts, today: day, edit: a => { a.cards.forEach(x => { x.months = x.months.filter(m => m.start <= day); x.months.forEach(m => { m.rows = m.rows.filter(r => r[0] <= day); }); }); } }, s), all = [today, activity, goals, trends].map(v => words(v({ ...c, after: [] }))).join(' ') + words(PANELS.limit(c)) + words(PANELS.rules(c)) + words(PANELS.scope(c));
    assert.ok(!/NaN|undefined|null|Infinity|−0\.000/.test(all), `${starts} ${day} ${JSON.stringify(s)}: ${/.{60}(NaN|undefined|null|Infinity|−0\.000).{20}/.exec(all)?.[0]}`);
  }
});
