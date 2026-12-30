import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL, Figures } from '../js/figures.js';
import { PANELS } from '../js/panels.js';
import { goals } from '../js/play.js';
import { activity, notes, today, trends } from '../js/screens.js';
import { D, K, sample } from './sample.js';

/** What the app hands to a screen. Charts are drawn later, on a real page, so here they stay undrawn. */
function on(change = {}, s = {}, sync = {}) {
  const f = new Figures(sample(change)); f.build = 1;
  const S = { part: 'spending', scope: ALL, period: 'month', month: f.month, year: Math.floor(f.month / 12), picked: f.month % 12 + 1, chart: 'line', list: 'cats', more: false, cat: null, card: ALL, q: '', shown: 0, buy: null, naming: false, ...s };
  return { f, s: S, sync: { at: 1, state: 'idle', today: true, day: '3 Jan', time: '10:00', problem: '', failed: false, refused: false, pair: { since: 0 }, ...sync }, look: 'auto', build: 1, after: [], do() {}, box: { waiting: [], sending: false, error: '', kept: true } };
}
const words = html => html.replace(/<span class="vh">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ \./g, '.').trim();

test('Today: what is left of the limit that counts this month', () => {
  const t = words(today(on())); assert.match(t, /Card 1001 · January/); assert.match(t, /303\.250 left/); assert.match(t, /Limit 320\.000/); assert.match(t, /Spent 16\.750/); assert.match(t, /Days left 28/); assert.match(t, /On plan/);
});
test('Today: over the limit it says by how much, and the state has a word', () => {
  const t = words(today(on({ today: D(2026, 12, 28) }))); assert.match(t, /60\.000 over/); assert.match(t, /Over the limit/); assert.match(t, /Limit 300\.000/); assert.doesNotMatch(t, /-\d|−/);
});
test('Trends: the month, the month before and the way back in time', () => {
  const c = on({}, { month: K(2026, 11) }), t = words(trends(c)); assert.match(t, /OMR 281\.000/); assert.match(t, /spent in November/); assert.match(t, /To confirm 2 purchases 201\.000/); assert.match(t, /Groceries 1 purchase 80\.000/); assert.equal(c.after.length, 1, 'one chart to draw');
});
test('Trends: a month without any purchase, a card that ended, the first month of all', () => {
  assert.match(words(trends(on({}, { scope: '2001', month: K(2026, 12) }))), /Nothing spent in December/);
  assert.match(trends(on({}, { month: K(2026, 10) })), /data-act="month" data-v="-1" disabled/);
  assert.match(trends(on()), /data-act="month" data-v="1" disabled/);
});
test('Trends, Limit: each month is measured against its own limit', () => {
  assert.match(words(trends(on({}, { part: 'limit', month: K(2026, 10) }))), /30\.000 above 300 ! Slightly over/);
  assert.match(words(trends(on({}, { part: 'limit', month: K(2026, 11) }))), /20\.000 left of 300 ✓ Within the limit/);
  assert.match(words(trends(on({}, { part: 'limit', month: K(2026, 12) }))), /60\.000 above 300 ✕ Over the limit/);
  assert.match(words(trends(on({}, { part: 'limit' }))), /303\.250 left of 320 ✓ On plan/);
});
test('Trends, Year: the months within the limit are counted with the limit they had', () => {
  assert.match(words(trends(on({}, { part: 'limit', period: 'year', year: 2026 }))), /970\.000 1 of 3 months within the limit/);
  const jan = words(trends(on({}, { part: 'limit', period: 'year', year: 2027, picked: 1 }))); assert.match(jan, /January so far/); assert.doesNotMatch(jan, /within the limit/, 'no month of this year has finished');
  assert.match(words(trends(on({ today: D(2026, 12, 28) }, { part: 'limit', period: 'year', year: 2026, picked: 12 }))), /1 of 2 complete months within the limit/, 'the running month has not made it yet');
  assert.match(words(trends(on({ to: D(2026, 12, 30) }, { part: 'limit', period: 'year', year: 2026, picked: 12 }))), /1 of 2 complete months within the limit/, 'and one the sheets have not read to its end has not either');
});
test('Activity: by day, with refunds as such, and the search goes over names and categories', () => {
  const t = words(activity(on())); assert.match(t, /Today 12\.250/); assert.match(t, /Yesterday 10\.500/); assert.match(t, /Monday 28 Dec 2026/); assert.match(t, /\+ ?20\.000/);
  assert.match(words(activity(on({}, { q: 'korta' }))), /4 purchases, 238\.000 in all/); assert.match(words(activity(on({}, { q: 'subscr' }))), /1 purchase, 3\.500 in all/); assert.match(words(activity(on({}, { q: 'green' }))), /3 purchases and 1 refund, 362\.250 in all/, 'a refund is not a purchase'); assert.match(words(activity(on({}, { q: 'nothing like it' }))), /No purchase matches/);
});
test('a purchase opens with everything the sheet says about it', () => {
  const c = on(); c.s.buy = c.f.rows.find(r => r.shop === 'SOFTBOX').id; const t = words(PANELS.buy(c)); for (const w of ['Softbox', 'SOFTBOX', 'Sat 2 Jan 2027, 08:20', 'Debit card 2001', 'Subscriptions', 'USD 9.00', 'OMR amount estimated']) assert.ok(t.includes(w), w);
  c.s.buy = 'gone'; assert.match(words(PANELS.buy(c)), /no longer in the app/);
});
test('names from the bank are shown as text and never as markup', () => {
  const bad = '<img src=x onerror=alert(1)>"\'&', c = on({ edit: a => { a.cards[0].months.at(-1).rows[0][2] = bad; a.cards[0].months.at(-1).rows[0][5] = bad; a.cards[0].months.at(-1).rows[0][6] = bad; a.status.problem = bad; a.status.to -= 5; a.cards.forEach(x => { x.to -= 5; }); } });
  c.s.buy = c.f.rows.find(r => r.shop === bad).id;
  for (const html of [today(c), trends(c), activity(c), PANELS.buy(c), PANELS.settings(c), trends({ ...c, s: { ...c.s, list: 'shops', more: true } }), trends({ ...c, after: [], s: { ...c.s, cat: bad } })]) { assert.ok(!/<img src=x/i.test(html)); assert.ok(!/="[^"]*<img/i.test(html)); }
});
test('sheets that lag behind: which card, how far, and not before the first hour of the day is over', () => {
  const at = (change, minute = 600) => words(notes(on({ ...change, edit: a => { a.now.minute = minute; change.edit?.(a); } })));
  assert.match(at({ edit: a => { a.cards[1].to = D(2026, 12, 28); } }), /The sheet of card 2001 goes up to 28 Dec only, so later purchases are missing here\.$/); assert.match(at({ to: D(2026, 12, 28) }), /The sheets go up to 28 Dec only, so later purchases are missing here\.$/, 'the script itself ran today');
  assert.match(at({ to: D(2026, 12, 28), edit: a => { a.status.update = D(2026, 12, 31) + 0.5; } }), /go up to 28 Dec only, .* The email script last ran on 31 Dec\.$/); assert.match(at({ to: D(2026, 12, 28), edit: a => { a.status = { update: null, mail: null, to: null, problem: '' }; } }), /go up to 28 Dec only, so later purchases are missing here\.$/);
  const night = { to: D(2027, 1, 2), edit: a => { a.status.update = D(2027, 1, 2) + 1435 / 1440; } }; assert.equal(at(night, 5).trim(), ''); assert.match(at(night, 60), /go up to 2 Jan, 23:55 only/); assert.match(at({ to: D(2027, 1, 1) }, 5), /go up to 1 Jan only/); assert.equal(at({}).trim(), '');
});
test('a month the sheets have not finished never looks finished', () => {
  const s = { part: 'limit', month: K(2026, 11) }, short = { today: D(2026, 12, 2), to: D(2026, 11, 29), edit: a => { a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2026, 12, 1)); }); a.cards[0].months.at(-1).rows.pop(); } }, t = words(trends(on(short, s)));
  assert.match(t, /\? Not complete/); assert.match(t, /So far 80\.000 220\.000 left/); assert.match(t, /Passed the limit Not so far/); assert.match(t, /As far as the sheets go, the limit was not passed\./); assert.doesNotMatch(t, /Within the limit|Finished at/);
  const u = words(trends(on(short, { month: K(2026, 11), scope: '1001' }))); assert.match(u, /1\u201329 Nov \u00b7 spent so far/); assert.doesNotMatch(u, /a usual month/); assert.match(words(trends(on({}, s))), /Within the limit/);
});
test('what the sheets have not reached is said, and old figures say from when they are', () => {
  const t = words(today(on({ to: D(2027, 1, 1) }))); assert.match(t, /The sheets go up to 1 Jan only, so later purchases are missing here\./);
  for (const screen of [today, trends, activity]) {
    const at = sync => words(screen(on({}, {}, sync))), offline = { failed: true, problem: 'No connection.' };
    assert.doesNotMatch(at({}), /These figures are from/); assert.match(at(offline), /No connection\. These figures are from 10:00\. Try again/); assert.doesNotMatch(screen(on({}, {}, offline)), /note ask bad/, 'red only when they are from another day');
    assert.match(at({ ...offline, today: false }), /No connection\. These figures are from 3 Jan, 10:00\./); assert.match(screen(on({}, {}, { today: false })), /note ask bad/); assert.match(at({ today: false }), /These figures are from 3 Jan, 10:00\. Try again/);
    assert.doesNotMatch(at({ today: false, state: 'busy' }), /These figures are from/, 'not while the first try is under way'); assert.match(at({ ...offline, today: false, state: 'busy' }), /These figures are from 3 Jan, 10:00\. Trying/);
    assert.match(at({ failed: true, refused: true, problem: 'No longer valid.' }), /No longer valid\. These figures are from 10:00\. Enter a new code/); assert.match(words(screen(on({ to: D(2027, 1, 1) }))), /go up to 1 Jan only/);
  }
  assert.match(words(today(on({}, {}, { today: false, state: 'busy' }))), /Sunday 3 January · updating/);
  assert.match(words(today(on({ to: D(2026, 12, 30), edit: a => { a.status.update = D(2026, 12, 30) + 0.5; a.status.problem = 'The mailbox is full'; } }))), /The sheets go up to 30 Dec, 12:00 only, so later purchases are missing here\. The email script says: The mailbox is full\./);
});
test('figures of another day are not called today\'s', () => {
  const t = words(activity(on({}, {}, { today: false }))); assert.doesNotMatch(t, /Today|Yesterday/); assert.match(t, /Sunday 3 Jan 12\.250/); assert.match(words(today(on({}, {}, { today: false }))), /Latest See all \S+ Green Basket 3 Jan · Groceries · 1001/);
});
test('Latest names the day, because no heading does', () => {
  const t = words(today(on())); assert.match(t, /Green Basket Today 08:00 · Groceries · 1001/); assert.match(t, /Softbox Yesterday · Subscriptions · 2001/); assert.match(t, /Quickbite 1 Jan · Food delivery · 1001/);
});
test('where a sheet says something else than its purchases, the total says so too', () => {
  const list = [{ card: '2001', month: 'Jan 2027', rows: 10.5, sheet: 11 }, { card: '1001', month: 'Dec 2026', rows: null, sheet: 360 }, { card: '1001', month: 'Oct 2026', rows: 330, sheet: '#REF!' }, { card: '2001', month: 'Sep 2026', rows: null, sheet: '#REF!' }], wrong = { edit: a => { a.differs = list; } };
  const t = words(today(on(wrong))); assert.match(t, /Card 2001, Jan 2027: the purchases add up to 10\.500, but the sheet's own total says 11\.000\./); assert.match(t, /Card 1001 has no tab for Dec 2026, although its Summary lists that month with 360\.000\. The app has to leave it out\./); assert.match(t, /2 more months do not match either/); assert.doesNotMatch(t, /REF/);
  const at = s => words(trends(on(wrong, s))); assert.match(at({}), /sheet's own total says 11\.000/); assert.doesNotMatch(at({ scope: '1001' }), /own total|no tab/); assert.match(at({ month: K(2026, 12) }), /no tab for Dec 2026/); assert.match(at({ month: K(2026, 10), part: 'limit' }), /own total says #REF!/); assert.doesNotMatch(at({ month: K(2026, 11) }), /own total|no tab/);
  assert.match(at({ period: 'year', year: 2026 }), /no tab for Dec 2026.*Oct 2026.*1 more month does not match either/); assert.doesNotMatch(at({ period: 'year', year: 2027, scope: '1001' }), /own total|no tab/);
});
test('a month whose tab is missing is not one without spending', () => {
  const gone = no => ({ edit: a => { const c = a.cards.find(x => x.no === no); c.months = c.months.filter(m => m.start !== D(2026, 12, 1)); a.differs = [{ card: no, month: 'Dec 2026', rows: null, sheet: '#REF!' }]; } });
  const limit = words(trends(on(gone('1001'), { part: 'limit' }))); assert.match(limit, /Month before \u2013/); assert.doesNotMatch(limit, /December by now/);
  for (const s of [{ scope: '1001' }, { scope: ALL }, { scope: '1001', cat: 'Groceries' }]) assert.doesNotMatch(trends(on(gone('1001'), s)).replace(/Card 1001 has no tab for Dec 2026[^<]*/g, ''), /December/, JSON.stringify(s));
  assert.match(words(trends(on(gone('2001'), { scope: '1001' }))), /less than December by the same day/, 'the other card has its own'); assert.match(words(trends(on({}, { part: 'limit' }))), /December by now 35\.125/);
});
test('the first days of a month, before the sheets have got to it', () => {
  const late = { to: D(2026, 12, 30), edit: a => { a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }); } }, t = words(today(on(late)));
  assert.match(t, /\? Not known yet 320\.000 left/); assert.doesNotMatch(t, /On plan|below average|above average/); assert.match(t, /Both cards January 0\.000/); const l = words(trends(on(late, { part: 'limit' }))); assert.match(l, /\? Not known yet/); assert.match(l, /Nothing of January has been read yet\./); assert.doesNotMatch(l, /has not been passed|On plan|Nothing spent/); assert.match(words(trends(on(late))), /Nothing of January has been read yet\./);
});
test('Today leads to every purchase, whatever was searched for before', () => {
  assert.match(today(on()), /data-act="all" aria-label="See all purchases"/);
});
test('a month whose tab is missing is not called good', () => {
  const c = on({ edit: a => { a.cards[0].months.pop(); a.differs = [{ card: '1001', month: 'Jan 2027', rows: null, sheet: '#REF!' }]; } }); assert.match(words(today(c)), /\? Not known/); assert.doesNotMatch(words(today({ ...c, after: [] })), /On plan/); assert.equal(c.f.lost('2001', c.f.month), false);
});
test('a sheet that does not say how far it goes is named', () => {
  assert.match(words(today(on({ edit: a => { a.cards[1].to = null; } }))), /The sheet of card 2001 does not say up to which day it is complete/); assert.match(words(trends(on({ edit: a => { a.cards.forEach(c => { c.to = null; }); } }))), /The sheets of cards 1001, 2001 do not say up to which day they are complete/);
});
test('a purchase without a shop name has words in every place', () => {
  const bare = { edit: a => { a.cards[0].months.at(-1).rows.push([D(2027, 1, 3), 620, '', 95.5, '', '', 'To confirm']); } }, c = on(bare), id = c.f.rows.find(r => r.shop === '').id;
  assert.match(words(today(c)), /No shop name Today 10:20 · To confirm · 1001/); assert.match(words(trends(c)), /The largest purchase is 95\.500, without a shop name, on 3 Jan, card 1001\./); assert.match(words(trends(on(bare, { list: 'shops' }))), /No shop name 1 purchase/);
  c.s.buy = id; assert.match(PANELS.buy(c), /<h2 id="sheetTitle" tabindex="-1">No shop name<\/h2><span class="amt"/); assert.match(words(activity(on(bare, { q: 'no shop' }))), /1 purchase, 95\.500/);
});
test('a large refund does not make a category larger than the month', () => {
  const t = words(trends(on({ edit: a => { a.cards[0].months.at(-1).rows.push([D(2027, 1, 3), 630, 'X', -24, '', '', 'Travel and hotels']); } }, { scope: '1001' }))); assert.match(t, /OMR −7\.250/); assert.match(t, /Groceries is the largest: 12\.250, 73% of the month/);
});
test('a year that has finished shows its own average', () => {
  const more = { edit: a => { a.cards[0].months.unshift({ start: D(2026, 1, 1), rows: [[D(2026, 1, 2), 0, 'X', 230, '', '', 'General']] }); } }; assert.match(words(trends(on(more, { scope: '1001', period: 'year', year: 2026 }))), /OMR 1,200\.000 average month 100\.000/);
});
test('on the last day of a month it is still running', () => {
  const c = change => on({ today: D(2026, 11, 30), edit: a => { a.cards.forEach(x => { x.months = x.months.filter(m => m.start < D(2026, 12, 1)); }); } }, change); assert.match(words(trends(c({ part: 'limit' }))), /Even pace today 300\.000 20\.000 under it/); assert.doesNotMatch(words(trends(c({ part: 'limit' }))), /Finished at/); assert.match(words(today(c())), /Even pace today 300\.000 Days left 0/);
});
test('a limit of nothing breaks no figure', () => {
  const zero = { edit: a => { a.limit.list = [[D(2026, 1, 1), 0]]; } }; for (const c of [on(zero), on(zero, { part: 'limit' }), on(zero, { part: 'limit', period: 'year' }), on({ edit: a => { zero.edit(a); a.cards[0].months = []; } }, { part: 'limit' })]) assert.ok(!/NaN|Infinity|undefined/.test(words(today({ ...c, after: [] })) + today({ ...c, after: [] }) + words(trends(c))));
});
test('the panel with the cards and the settings', () => {
  const t = words(PANELS.scope(on())); assert.match(t, /Both cards ✓/); assert.match(t, /Limit 320 a month 16\.750/); assert.match(t, /No limit 10\.500/); assert.match(words(PANELS.settings(on())), /Version app 1, bridge 1/);
  const c = on(); assert.doesNotMatch(words(PANELS.settings(c)), /Phone tab/, 'an older bridge does not say which phone this is'); c.f.phone = 2; assert.match(words(PANELS.settings(c)), /On the Phone tab Phone 2/);
});
/** In the spreadsheet no other card has a tick, so only the main one comes along. */
const alone = { edit: a => { a.cards = a.cards.slice(0, 1); } }, WAYS = [{}, { month: K(2026, 11) }, { chart: 'bars' }, { list: 'shops' }, { cat: 'Groceries' }, { period: 'year', year: 2027, picked: 1 }, { period: 'year', year: 2026, picked: 11 }, { part: 'limit' }, { part: 'limit', month: K(2026, 10) }, { part: 'limit', period: 'year', year: 2026, picked: 12 }];
test('with the main card alone, Trends says the same as with that card chosen among several', () => {
  for (const scope of [ALL, '1001']) for (const s of WAYS) assert.equal(trends(on(alone, { ...s, scope })), trends(on({}, { ...s, scope: '1001' })), scope + JSON.stringify(s));
  const gone = { edit: a => { alone.edit(a); a.cards[0].months = a.cards[0].months.filter(m => m.start !== D(2026, 12, 1)); a.differs = [{ card: '1001', month: 'Dec 2026', rows: null, sheet: 360 }]; } }; assert.match(words(trends(on(gone, { month: K(2026, 12) }))), /OMR 0\.000 .* not known/, 'nothing is known of a month without a tab');
});
test('with the main card alone, nothing speaks of all cards or of other ones', () => {
  const more = { later: [], others: true, ask: null, pick: 'Groceries', name: 'KORTA', text: 'KORTA', typed: '300', from: 'next' }, c = (s, change = alone) => { const x = on(change, { ...more, ...s }); x.s.buy = x.f.rows[0].id; return x; };
  const all = change => [today(c({}, change)), goals(c({}, change)), activity(c({}, change)), activity(c({ card: '1001', q: 'korta' }, change)), ...Object.values(PANELS).map(p => p(c({}, change))), ...WAYS.map(s => trends(c(s, change)))].join('\n'), odd = /all one|all cards|other cards|on the others|together|2001/i;
  assert.doesNotMatch(all(), odd); assert.match(all({}), odd);
  assert.doesNotMatch(today(c()), /data-act="trend" data-v="all"/); assert.doesNotMatch(activity(c()), /class="chips"/); assert.match(activity(c({}, {})), /class="chips"/); assert.match(words(PANELS.scope(c())), /^Which cards January so far Card 1001 \u2713 Limit 320 a month 16\.750 Which cards the app shows is chosen in your spreadsheet, on the Phone tab\.$/);
  assert.match(words(PANELS.sort(c())), /1 shop to go on card 1001 Korta/); assert.match(words(PANELS.settings(c())), /Shops without a category On card 1001 1/); assert.match(words(PANELS.limit(c())), /For card 1001\. /);
});
test('where to choose the cards stands with the cards, and what counts for the goal is what the app shows', () => {
  assert.match(words(PANELS.scope(on())), /Card 2001 No limit 10\.500 Which cards the app shows is chosen in your spreadsheet, on the Phone tab\.$/); assert.match(words(PANELS.goal(on())), /on any card in the app, count towards/); assert.match(words(PANELS.rules(on())), /Nothing bought in that category on any card in the app\./);
});
test('every panel has one title, and can be pulled away by it', () => {
  const c = on(); Object.assign(c.s, { buy: c.f.rows[0].id, typed: '300', from: 'next', later: [], others: false, ask: null, pick: 'Groceries', name: 'KORTA', text: 'KORTA' });
  for (const [name, panel] of Object.entries(PANELS)) { const html = panel(c); assert.equal(html.split('id="sheetTitle"').length, 2, name); assert.match(html, /class="(txtop )?pull"/, name); }
});
test('nothing breaks in the first hour of a new year, before any purchase', () => {
  const bare = { today: D(2027, 1, 1), edit: a => { a.now.minute = 2; a.cards.forEach(c => { c.months = c.months.filter(m => m.start < D(2027, 1, 1)); }); a.cards.forEach(c => { c.to = D(2026, 12, 31); }); } };
  for (const s of [{}, { part: 'limit' }, { period: 'year', year: 2027, picked: 1 }, { period: 'year', year: 2027, picked: 12, part: 'limit' }, { scope: '2001' }, { cat: 'Groceries' }]) { const c = on(bare, s); assert.ok(!/NaN|undefined|null|Infinity/.test(words(trends(c)) + words(today({ ...c, after: [] })) + words(activity({ ...c, after: [] }))), JSON.stringify(s)); }
  assert.match(words(today(on(bare))), /320\.000 left/); assert.equal(on(bare).f.month, K(2027, 1));
});
test('Today says in one note what waits, why, and from when the figures are, and its button is the one that helps', () => {
  const at = (sync, box) => { const c = on({}, {}, sync); Object.assign(c.box, box); const html = today(c), from = html.split('class="vt">Today')[1].split('<section')[0]; return { t: words(from), n: from.split('class="note').length - 1, does: [...from.matchAll(/data-act="(send|refresh|newcode)"/g)].map(m => m[1]).join() }; };
  const one = [{ words: 'Korta is Bills', problem: '' }], gone = { failed: true, problem: 'No connection. Try again when the phone is online.' }, no = { failed: true, refused: true, problem: 'This pairing is no longer valid. Get a new code on the Phone tab of your spreadsheet.' };
  let a = at(gone, { waiting: one, error: gone.problem }); assert.equal(a.n, 1); assert.equal(a.does, 'send'); assert.match(a.t, /1 change is not in your sheets yet: Korta is Bills\. No connection\. This phone keeps it and tries again each time you open Baisa\. These figures are from 10:00\. Save now/);
  a = at(no, { waiting: one, error: 'No connection.' }); assert.equal(a.n, 1); assert.equal(a.does, 'newcode'); assert.match(a.t, /This pairing is no longer valid\. This phone keeps it until you have entered a new code\. These figures are from 10:00\. Enter a new code/); assert.doesNotMatch(a.t, /No connection/);
  a = at({}, { waiting: one, error: 'Google is busy.' }); assert.equal(a.n, 1); assert.doesNotMatch(a.t, /These figures/);
  a = at(gone, {}); assert.equal(a.n, 1); assert.equal(a.does, 'refresh'); assert.match(a.t, /These figures are from 10:00\. Try again/); a = at(no, {}); assert.equal(a.does, 'newcode'); a = at({ today: false }, {}); assert.match(a.t, /from 3 Jan, 10:00/); a = at({}, {}); assert.equal(a.n, 0); a = at({ today: false, state: 'busy' }, {}); assert.equal(a.n, 0);
  const c = on({}, {}, gone); Object.assign(c.box, { waiting: one }); assert.match(words(trends(c)), /These figures are from 10:00/, 'on the other screens it stays');
});
test('every screen says what became of a change, and what waits, whatever the owner is looking at', () => {
  const c = on(); c.box = { ...c.box, told: [{ q: { what: 'shop', text: 'KORTA', category: 'Bills' }, text: 'The list is full.', done: false }], waiting: [{ words: 'Pebble is Bills', problem: '', back: false, tried: true }] };
  for (const [name, view] of Object.entries({ today, trends, activity, goals })) { const t = words(view(c)); assert.match(t, /Not saved: Korta is Bills\. The list is full\. OK/, name); assert.match(t, /1 change is not in your sheets yet: Pebble is Bills\./, name); }
});
