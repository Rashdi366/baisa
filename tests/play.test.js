import assert from 'node:assert/strict';
import test from 'node:test';
import { Figures } from '../js/figures.js';
import { badge, game, goals, rulesPanel, starLine, starTile } from '../js/play.js';
import { D, K, sample } from './sample.js';

const ctx = (change, s = {}) => ({ f: new Figures(sample(change)), s: { year: 2027, ...s }, sync: { state: 'idle', today: true, day: '3 Jan', time: '20:00', problem: '' } }), words = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const buys = (c, amt, d = 3) => ({ ...c, edit(a) { const m = a.cards[0].months.at(-1); m.rows = m.rows.filter(r => r[0] !== D(2027, 1, d)); if (amt != null) m.rows.push([D(2027, 1, d), 480, 'GREEN BASKET', amt, '', '', 'Groceries']); c?.edit?.(a); } });

test("today's share in every state: room left, used up, not known yet, measured against the next star, nothing left", () => {
  const say = change => words(game(ctx(change)));
  assert.match(say(buys({}, 2)), /Safe to spend today 10 \.879 Spent 2\.000 so far, 8\.879 to go\. Stay under it and the day is kept\./);
  assert.match(say(), /Today's share was 10 \.879 Spent 12\.250 so far, 1\.371 over it\./); assert.doesNotMatch(say(), /Safe to spend/, 'nothing is safe to spend once it is used up');
  assert.match(say({ to: D(2027, 1, 2), edit: a => { a.cards[0].months.at(-1).rows.pop(); } }), /Safe to spend today 10 \.879 At most\. Purchases after 2 Jan are not in the sheets yet\./);
  assert.match(say(buys({ edit: a => a.cards[0].months.at(-1).rows.push([D(2027, 1, 2), 500, 'X', 330, '', '', 'Bills']) }, 0.5)), /measured against the two-star mark, 352\.000\./);
  assert.match(say(buys({ edit: a => a.cards[0].months.at(-1).rows.push([D(2027, 1, 2), 500, 'X', 900, '', '', 'Bills']) }, null)), /Nothing left for today January is past its last star, so only a day without spending counts as kept\. Nothing spent today so far\./);
});
test('figures from another day speak of that day, and the note about them stands on this tab too', () => {
  const c = ctx(buys({}, 2)); c.sync = { ...c.sync, today: false, failed: true, problem: 'No connection.' };
  const t = words(game(c)); assert.match(t, /Safe to spend on 3 Jan 10 \.879/); assert.match(t, /That week/); assert.match(t, /counting that day if it holds/); assert.doesNotMatch(t, /today|this week/i); assert.match(words(goals(c)), /Goals How it works No connection\. These figures are from 3 Jan, 20:00\./);
  assert.match(words(game({ ...ctx(buys({ edit: a => a.cards[0].months.at(-1).rows.push([D(2027, 1, 2), 500, 'X', 900, '', '', 'Bills']) }, null)), sync: c.sync })), /Nothing left for 3 Jan .* Nothing spent that day so far\./);
  assert.match(words(game({ ...ctx(), sync: c.sync })), /That day's share was 10 \.879/);
});
test('a month whose tab is missing is not known, and earns nothing', () => {
  const gone = (title, start) => ({ edit: a => { a.cards[0].months = a.cards[0].months.filter(m => m.start !== start); a.differs = [{ card: '1001', month: title, rows: null, sheet: '#REF!' }]; } });
  const nov = ctx(gone('Nov 2026', D(2026, 11, 1)), { year: 2026 }), jan = ctx(gone('Jan 2027', D(2027, 1, 1)));
  assert.match(goals(nov), /November 2026: not known\. Open it"><b>Nov\?<\/b>/); assert.equal(starTile(nov, K(2026, 11))[2], 'not known'); assert.match(words(game(jan)), /Safe to spend today Not known, because the tab for January is missing\./); assert.match(words(starLine(jan)), /Not known while the tab for January is missing\./);
  for (const c of [nov, jan]) assert.doesNotMatch(words(game(c) + goals(c)), /NaN|undefined|null|Infinity/);
});
test('the runs and the week', () => {
  const t = words(game(ctx())); assert.match(t, /0 kept days in a row/); assert.match(t, /2 days without food delivery, counting today so far/); assert.match(t, /Best: 26 days, up to 1 Dec 2026/); assert.match(t, /Keep 5 days 0 of 5/); assert.match(t, /Last week: 6 kept days, 6 without food delivery\. A week with 5 kept days is worth 50 points\./);
  assert.match(words(game(ctx(buys({}, null)))), /6 kept days in a row, counting today if it holds/);
});
test('days the sheets have not reached are drawn as not known, in both rows for the same seven days', () => {
  const c = ctx({ edit: a => { a.cards[1].to = D(2027, 1, 1); } }), rows = [...game(c).matchAll(/class="dots" role="img" aria-label="([^"]*)"/g)].map(m => m[1]), days = r => r.split(', ').map(x => x.split(':')[0]);
  assert.equal(rows.length, 2); assert.deepEqual(days(rows[0]), days(rows[1])); assert.equal(rows[0], 'Monday: not kept, Tuesday: kept, Wednesday: kept, Thursday: kept, Friday: kept, Saturday: kept, Sunday: not kept so far');
  assert.equal(rows[1], 'Monday: without food delivery, Tuesday: without food delivery, Wednesday: without food delivery, Thursday: without food delivery, Friday: not known yet, Saturday: not known yet, Sunday: not known yet'); assert.match(words(game(c)), /29 days without food delivery, up to 31 Dec 2026/);
  const t = words(game(ctx({ to: D(2026, 12, 29), edit: a => { a.cards.forEach(x => { x.months = x.months.filter(m => m.start < D(2027, 1, 1)); }); } }))); assert.match(t, /Last week: 1 of 2 known days kept, 2 of 2 known days without food delivery\./); assert.match(t, /0 kept days in a row, up to 28 Dec/); assert.doesNotMatch(t, /counting today/);
  assert.match(words(game(ctx({ to: D(2026, 12, 27), edit: a => { a.cards.forEach(x => { x.months = x.months.filter(m => m.start < D(2027, 1, 1)); }); } }))), /Last week is not known yet\./);
});
test('a goal of the week gets its tick when the days are over, not before', () => {
  const at = (day, amt) => words(game(ctx({ today: D(2027, 1, day), edit: a => { a.cards[0].months.at(-1).rows = [[D(2027, 1, day), 480, 'QUICKBITE', amt, '', '', 'Food delivery']]; a.cards[1].months.at(-1).rows = []; } })));
  assert.match(at(7, 0), /Keep 5 days 5 of 5 with today 4 days without food delivery \u2713 4 of 4 /); assert.match(at(7, 90), /Keep 5 days 4 of 5 4 days/); assert.match(at(8, 1), /Keep 5 days \u2713 5 of 5 4 days without food delivery \u2713 5 days /); assert.match(at(9, 90), /Keep 5 days \u2713 6 days /);
});
test('stars of the running month are outlines, and nothing is said twice', () => {
  const c = ctx(), html = goals(c); assert.match(html, /class="node s0 now"[^>]*><b>Jan<\/b><span class="stars" role="img" aria-label="3 of 3 stars in reach">\u2606\u2606\u2606<i><\/i>/); assert.match(words(html), /Those of January are only in reach\./); assert.doesNotMatch(words(goals(ctx({}, { year: 2026 }))), /only in reach/);
  assert.match(starLine(c), /^<div class="gl"><span aria-hidden="true">/); assert.doesNotMatch(words(html), /not yet: not yet/); assert.match(words(html), /Two months within, in a row not yet/);
  assert.match(words(goals(ctx(buys({}, null)))), /6 kept days in a row, counting today if it holds/, 'said on this tab as well');
});
test('a month before this one that the sheets have not finished is not complete yet', () => {
  const c = ctx({ to: D(2026, 12, 31), edit: a => { a.cards.forEach(x => { x.months = x.months.filter(m => m.start < D(2027, 1, 1)); }); } }, { year: 2026 }); assert.match(goals(c), /December 2026: not complete yet\. Open it"><b>Dec\?<\/b>/); assert.equal(starTile(c, K(2026, 12))[2], 'not complete yet');
});
test('without a goal category nothing about it is shown', () => {
  const c = ctx({ edit: a => { a.goal = 'Something else'; } }), t = words(game(c) + goals(c) + rulesPanel(c)); assert.doesNotMatch(t, /without (?!spending)/i); assert.match(t, /Badges \d of 9/); assert.match(t, /Last week: 6 kept days\. /);
});
test('the rules work out today\'s share with its own figures', () => {
  assert.match(words(rulesPanel(ctx(buys({}, 2)))), /that day included\. Today: 315\.500, divided by 29, is 10\.879\./); const far = { edit: a => a.cards[0].months.at(-1).rows.push([D(2027, 1, 2), 500, 'X', 330, '', '', 'Bills']) }; assert.match(words(rulesPanel(ctx(buys(far, 0.5)))), /Today: 17\.500 up to the two-star mark, divided by 29, is 0\.603\./);
  assert.doesNotMatch(words(rulesPanel(ctx({ to: D(2027, 1, 2) }))), /Today: \d/, 'not while today is unknown');
});
test('the Goals tab: level, twelve months with their stars, eleven badges, records', () => {
  const html = goals(ctx()), t = words(html); assert.match(t, /Level 3 2,040 points · 960 to level 4/); assert.match(t, /89 kept days · 13 good weeks · 5 stars/); assert.match(t, /Badges 9 of 11/);
  assert.equal(html.match(/class="node/g).length, 12); assert.match(html, /data-act="against" data-v="24324"[^>]*aria-label="January 2027: 3 of 3 stars in reach\. Open it"/); assert.equal(html.match(/data-act="against"/g).length, 1, 'the months to come cannot be opened');
  const last = goals(ctx({}, { year: 2026 })); assert.equal(last.match(/data-act="against"/g).length, 3); assert.match(last, new RegExp(`data-v="${K(2026, 11)}" aria-label="November 2026: 3 of 3 stars\\. Open it"`));
});
test('small parts: the level at the top, the star line, the star tile', () => {
  assert.match(badge(ctx()), /aria-label="Level 3\. Open goals"/); assert.match(words(starLine(ctx())), /3 stars if January stays within 320/); assert.deepEqual([K(2026, 10), K(2026, 11), K(2026, 12)].map(k => starTile(ctx(), k)[2]), ['slightly over', 'within the limit', 'none']);
});
test('the rules in words carry the figures of the rules', () => { const t = words(rulesPanel(ctx())); assert.match(t, /Kept day 10 points/); assert.match(t, /Good week 50 points 5 or more/); assert.match(t, /up to 10%/); assert.match(t, /level 5 at 4,500/); });
test('names from the sheets never become code, and nothing odd is shown without a goal category or without any purchase', () => {
  const evil = '<img src=x onerror=alert(1)>', c = ctx({ edit: a => { a.goal = evil; } }); for (const h of [game(c), goals(c), rulesPanel(c)]) assert.ok(!h.includes('<img src=x'));
  for (const edit of [a => { a.goal = ''; }, a => { a.cards.forEach(x => { x.months = []; }); }]) for (const h of [game(ctx({ edit })), goals(ctx({ edit })), rulesPanel(ctx({ edit })), starLine(ctx({ edit })), badge(ctx({ edit }))]) assert.doesNotMatch(words(h), /NaN|undefined|null|Infinity|without \./);
});
