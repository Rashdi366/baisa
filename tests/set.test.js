import assert from 'node:assert/strict';
import test from 'node:test';
import { Figures } from '../js/figures.js';
import { asked, asTyped, choices, first, heard, limitChange, nameIt, outcomes, press, reachText, SET_PANELS, stillHere, toSort, typed, unsaved, unused } from '../js/set.js';
import { calendarStart } from '../js/time.js';
import { D, sample } from './sample.js';

const box = { waiting: [], told: [], sending: false, error: '', kept: true };
const C = (s = {}, { edit, changes, more } = {}) => ({ f: new Figures(sample({ edit }), changes), s: { typed: '300', from: 'next', later: [], others: false, ask: null, pick: null, name: '', text: '', naming: false, ...s }, box, ...more });
const extra = rows => a => a.cards[1].months.at(-1).rows.push(...rows.map(r => [D(2027, 1, 3), 700, r[0], r[1], '', '', r[2] || 'To confirm']));
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const keys = (from, list) => list.reduce(press, from);

test('the keypad writes an amount as one would', () => {
  assert.equal(keys('', ['2', '5', '0']), '250'); assert.equal(keys('', ['0', '7']), '7'); assert.equal(keys('', ['.', '5']), '0.5'); assert.equal(keys('12', ['.', '1', '2', '3', '4']), '12.123'); assert.equal(keys('1.2', ['.']), '1.2'); assert.equal(keys('', ['1', '2', '3', '4', '5', '6']), '12345'); assert.equal(keys('25', ['del', 'del', 'del']), '');
  assert.equal(typed({ typed: '' }), 0); assert.equal(typed({ typed: '.' }), 0); assert.equal(typed({ typed: '280.5' }), 280.5); assert.equal(asTyped(1300), '1300'); assert.equal(asTyped(312.5), '312.500');
});
test('the change for a limit starts on the first of a month, and none is sent when nothing changes', () => {
  const c = C(), m = c.f.month, now = c.f.limit(); assert.equal(limitChange(c.f, { typed: String(now), from: 'next' }), null); assert.equal(limitChange(c.f, { typed: String(now), from: 'now' }), null);
  assert.deepEqual(limitChange(c.f, { typed: '250', from: 'next' }), { what: 'limit', start: calendarStart(m + 1), limit: 250, starts: 1 }); assert.deepEqual(limitChange(c.f, { typed: '250.5', from: 'now' }), { what: 'limit', start: calendarStart(m), limit: 250.5, starts: 1 });
  const d = C({}, { changes: [{ what: 'limit', start: calendarStart(m + 1), limit: 250 }] }); assert.deepEqual(d.f.coming(), [m + 1, 250]); assert.equal(limitChange(d.f, { typed: '250', from: 'next' }), null); assert.equal(limitChange(d.f, { typed: String(now), from: 'next' }).limit, now, 'back to the old one'); assert.equal(limitChange(d.f, { typed: String(now), from: 'now' }).start, calendarStart(m), 'this takes back the one to come');
  assert.equal(C({}, { changes: [{ what: 'limit', start: calendarStart(m + 1), limit: 250 }, { what: 'limit', start: calendarStart(m + 1), limit: now }] }).f.coming(), null); assert.equal(C({}, { changes: [{ what: 'limit', start: calendarStart(m + 1), limit: 250 }, { what: 'limit', start: calendarStart(m), limit: 320 }] }).f.coming(), null);
});
test('just after midnight on the 1st the panel speaks of the month that has begun, although the figures are still those of the last one', () => {
  const c = C({ typed: '100', from: 'now' }), m = c.f.month; assert.deepEqual(limitChange(c.f, c.s, m + 1), { what: 'limit', start: calendarStart(m + 1), limit: 100, starts: 1 }); assert.deepEqual(limitChange(c.f, { typed: '100', from: 'next' }, m + 1), { what: 'limit', start: calendarStart(m + 2), limit: 100, starts: 1 });
  assert.match(plain(SET_PANELS.limit(c)), /From 1 February January too/); assert.match(plain(SET_PANELS.limit({ ...c, month: m + 1 })), /From 1 March February too/);
  const d = C({}, { changes: [{ what: 'limit', start: calendarStart(m + 1), limit: 250 }] }); assert.equal(limitChange(d.f, { typed: '250', from: 'now' }, m + 1), null, 'the one that was to come has begun'); assert.equal(d.f.coming(m + 1), null);
});
test('a choice that seems to change nothing goes all the same when the sheets may say something else by now', () => {
  const c = C(), now = String(c.f.limit()); for (const from of ['next', 'now']) { assert.equal(limitChange(c.f, { typed: now, from }), null); assert.equal(limitChange(c.f, { typed: now, from }, c.f.month, false).limit, +now); }
});
test('a limit that was to come and that the sheet has not used is told once, whatever else was set in the meantime', () => {
  const at = (list, { month = 12, missed = null } = {}) => new Figures(sample({ edit: a => { a.now.day = month === 12 ? D(2026, 12, 20) : D(2027, 1, 2); a.limit.list = list; a.limit.missed = missed; } })), FIRST = [D(2026, 1, 1), 300], PLAN = [D(2027, 1, 1), 250], TYPED = [D(2027, 1, 1), 330], was = at([FIRST, PLAN]), is = at([FIRST, TYPED], { month: 1, missed: PLAN });
  assert.deepEqual(unused(was, is), { q: { what: 'limit', start: D(2027, 1, 1), limit: 250, starts: 1 }, how: 'Not used', done: true, text: 'Another limit, 330.000, was typed into your sheet in the meantime, and that one counts.' });
  assert.equal(unused(is, is), null, 'told before'); assert.equal(unused(at([FIRST]), is), null, 'this phone never knew of it'); assert.equal(unused(at([FIRST, [D(2027, 1, 1), 260]]), is), null, 'nor of this one'); assert.equal(unused(was, at([FIRST, TYPED], { month: 1 })), null, 'the bridge says nothing of it: changed in the app'); assert.equal(unused(was, at([FIRST, PLAN])), null, 'still to come');
  const old = sample({ edit: a => { a.limit.list = [FIRST, TYPED]; delete a.limit.missed; } }); assert.equal(unused(was, new Figures(old)), null, 'figures of an older kind');
  assert.equal(outcomes([unused(was, is)])[0], 'Not used: Limit 250.000 from 1 Jan. Another limit, 330.000, was typed into your sheet in the meantime, and that one counts.');
});
test('the panel says what the limit would have meant', () => {
  const c = C({ typed: '300' }), t = plain(SET_PANELS.limit(c)); assert.match(t, /At 300, \d+ of your last \d+ months? would have been within/); assert.doesNotMatch(t, /NaN|undefined/); assert.match(SET_PANELS.limit(C({ typed: '' })), /data-act="setlimit" data-v="\d+" disabled/); assert.ok(SET_PANELS.limit(c).includes(`data-act="setlimit" data-v="${c.f.month}"`), 'the button knows the month that the panel names, so it means that one after midnight too'); assert.match(SET_PANELS.limit(C({ typed: '' })), /class="vh">0\.000/);
});
test('the panel counts complete months only, and none that is not known', () => {
  const at = (edit, typed = '300') => plain(SET_PANELS.limit(C({ typed }, { edit }))); assert.match(at(), /At 300, 1 of your last 3 months would have been within the limit and 1 slightly over\./);
  assert.match(at(a => { a.cards[0].months = a.cards[0].months.filter(m => m.start !== D(2026, 11, 1)); a.differs = [{ card: '1001', month: 'Nov 2026', rows: null, sheet: '#REF!' }]; }), /At 300, 0 of your last 2 months would have been within the limit and 1 slightly over\./, 'no tab is not nothing spent');
  assert.match(at(a => { a.cards.forEach(c => { c.to = D(2026, 12, 30); }); }), /At 300, 1 of your last 2 months/, 'the sheets have not read December to its end');
});
test('what waits on Today is counted for the main card alone', () => {
  assert.match(plain(toSort(C())), /1 shop to sort 230\.000 on card 1001/, 'the shop was also used with the other card, for 8.000');
});
test('a remark of the sheets stands as long as the app shows what it is about', () => {
  const f = C({}, { edit: a => { a.cards[1].months.at(-1).rows.push([D(2027, 1, 3), 700, 'STORE 5521', 4, '', '', 'To confirm']); } }).f, alone = C({}, { edit: a => { a.cards.length = 1; } }).f, on = (q, text = 'It has a line of its own.') => [stillHere(f, { q, text }), stillHere(alone, { q, text })], shop = text => ({ what: 'shop', text, category: 'Bills' }), skip = text => ({ what: 'skip', text });
  for (const [text, both] of [['The file of card 2001 has a line for it that was typed by hand, and it stays as it is: Travel and hotels.', false], ['The file of cards 1001 and 2001 has a line for it.', false], ['The line for it in the file of card 2001 has been changed by hand since then, so it stays as it is.', false], ['The file of card 1001 has a line for it.', true], ['The list on a Categories tab is full (row 2001).', true]]) assert.deepEqual(on(shop('KORTA'), text), [true, both], text);
  assert.deepEqual([stillHere(f, { q: shop('KORTA'), text: 'The file of cards 1001, 0204 and 2001 has a line for it.' }), stillHere(f, { q: {}, text: 'The file of card 0204 could not be read.' })], [false, false], 'one that is not there');
  for (const q of [shop('SOFTBOX'), shop('softb'), skip('SOFTBOX'), skip('STORE 9999'), { what: 'drop', of: 'x', name: 'Softbox is Bills', about: 'name SOFTBOX' }, { what: 'undo', of: 'x', name: 'SOFTBOX is Bills' }, { what: 'undo', of: 'x', name: 'SOFTBOX stays as it is' }]) assert.deepEqual(on(q), [true, false], JSON.stringify(q));
  for (const q of [shop('KORTA'), skip('KORTA AL K'), { what: 'limit', start: 46388, limit: 250 }, { what: 'goal', category: 'Groceries' }, { what: 'undo', of: 'x', name: 'Limit 250.000 from Jan 2027' }, { what: 'undo', of: 'x', name: 'Goal category Groceries' }, { what: 'drop', of: 'x', name: 'Limit 250.000 from 1 Jan', about: 'limit' }]) assert.deepEqual(on(q), [true, q.text !== 'KORTA AL K'], JSON.stringify(q));
});
test('the queue asks about the main card first and goes on with the others only when told', () => {
  const o = { edit: extra([['OSPREY SUR', 4], ['BIG TRADING', 900]]) }; assert.equal(asked(C({}, o)).name, 'KORTA'); assert.equal(asked(C({ later: ['KORTA'] }, o)), null); assert.equal(asked(C({ later: ['KORTA'], others: true }, o)).name, 'BIG TRADING'); assert.equal(asked(C({ others: true, ask: 'OSPREY SUR' }, o)).name, 'OSPREY SUR', 'it stays with the shop that was asked about');
  assert.match(plain(SET_PANELS.sort(C({}, o))), /1 shop to go on card 1001/); assert.match(plain(SET_PANELS.sort(C({ later: ['KORTA'] }, o))), /That is all for now 1 shop you put off/); const done = plain(SET_PANELS.sort(C({}, { ...o, changes: [{ what: 'shop', text: 'KORTA', category: 'Bills' }] }))); assert.match(done, /All sorted Every shop on card 1001 has a category now\. On the other card there are 2 shops without one\. Go on with them/);
  assert.match(plain(SET_PANELS.sort(C({}, { ...o, changes: [{ what: 'skip', text: 'KORTA' }] }))), /All sorted Nothing is left to sort on card 1001\. 1 shop stays without a category, as you chose\. On the other card there are 2 shops/); assert.match(plain(SET_PANELS.sort(C({ others: true }, { ...o, changes: ['KORTA', 'OSPREY SUR', 'BIG TRADING'].map(text => ({ what: 'skip', text })) }))), /Nothing is left to sort\. 3 shops stay without a category, as you chose\. Done/);
  assert.match(plain(toSort(C({}, o))), /1 shop to sort .* on card 1001, 2 on the other card/); assert.equal(toSort(C({}, { ...o, changes: [{ what: 'shop', text: 'KORTA', category: 'Bills' }] })), '', 'nothing on Today once the main card is sorted');
});
test('before saving it says how far the rule reaches', () => {
  const c = C({ pick: 'Groceries', name: 'KORTA', text: 'KORTA' }, { edit: extra([['KORTA CAFE', 4]]) }), t = plain(SET_PANELS.name(c)); assert.match(t, /5 purchases on 2 cards get this category, and every new one from now on, on every card\. It also fits Korta Cafe\. Purchases that have a category keep it\./); assert.doesNotMatch(SET_PANELS.name(c), /id="saveName"[^>]*disabled/);
  for (const [text, want] of [['K', /at least two/], ['', /at least two/], ['name', /without a shop name/], ['NOWHERE', /No purchase without a category/]]) { assert.match(reachText(c.f, { ...c.s, text }), want); assert.match(SET_PANELS.name({ ...c, s: { ...c.s, text } }), /id="saveName"[^>]*disabled/); }
});
test('a purchase can be named when it has no category, and changed only when the app named it', () => {
  const c = C({}, { edit: extra([['NO NAME', 4]]) }), row = n => c.f.rows.find(r => r.shop === n); assert.match(nameIt(c, row('KORTA')), /Give it a category/); assert.match(nameIt(c, row('NO NAME')), /sent no shop name/); assert.equal(nameIt(c, c.f.rows.find(r => r.cat !== 'To confirm')), '');
  const d = C({ naming: true }, { changes: [{ what: 'shop', text: 'KORTA', category: 'Bills' }] }); const change = nameIt(d, d.f.rows.find(r => r.shop === 'KORTA')); assert.match(change, /data-act="rename"/); assert.match(change, /This changes 4 purchases in the app: every one whose name contains KORTA/);
});
test('names from the bank stay text, wherever they are shown', () => {
  const evil = '<img src=x onerror=alert(1)>', c = C({ others: true, pick: 'Bills', name: evil, text: evil, ask: evil.toUpperCase() }, { edit: extra([[evil, 4]]) }); for (const html of [SET_PANELS.sort(c), SET_PANELS.name(c), nameIt({ ...c, s: { ...c.s, naming: true } }, c.f.rows.find(r => r.shop === evil)), unsaved({ box: { ...box, waiting: [{ words: evil, problem: evil }] } }), choices({ ...c, box: { ...box, waiting: [{ words: evil, problem: evil }] } })]) assert.doesNotMatch(html, /<img/i);
});
test('what is not in the sheets yet is said, and not while it is on its way', () => {
  const w = [{ words: 'Korta is Bills', problem: '' }]; assert.equal(unsaved({ box }), ''); assert.equal(unsaved({ box: { ...box, waiting: w, sending: true } }), ''); assert.match(plain(unsaved({ box: { ...box, waiting: w, error: 'No connection. Try again when the phone is online.' } })), /1 change is not in your sheets yet: Korta is Bills\. No connection\. This phone keeps it and tries again each time you open Baisa\./); assert.match(plain(unsaved({ box: { ...box, waiting: w, kept: false } })), /no room/);
  const c = plain(choices(C({}, { more: { box: { ...box, waiting: [{ words: 'Korta is Bills', problem: 'Service unavailable' }] } } }))); assert.match(c, /Not in your sheets yet Korta is Bills Service unavailable\. Do not save Save now/);
});
test('when it may be in the sheets and only the answer got lost, nothing else is claimed', () => {
  const wait = [{ words: 'Korta is Bills', problem: '', tried: true, maybe: true }], c = C({ others: true }, { more: { box: { ...box, waiting: wait, error: 'Your spreadsheet took too long to answer. Try again.' } } });
  assert.match(plain(unsaved(c)), /1 change is not confirmed yet: Korta is Bills\. Your spreadsheet took too long to answer\./); assert.match(plain(choices(c)), /Not confirmed yet Korta is Bills/); assert.match(plain(SET_PANELS.sort(c)), /1 not confirmed yet/); for (const t of [unsaved(c), choices(c), SET_PANELS.sort(c)]) assert.doesNotMatch(t, /not in your sheets/i);
});
test('two cards are both cards and the other card, three are all cards and the others', () => {
  const at = n => { const o = { edit: a => { extra([['OSPREY SUR', 4], ['BIG TRADING', 900]])(a); if (n === 3) a.cards.push({ ...a.cards[1], no: '3003', months: [] }); } }, c = C({ others: true }, o); assert.equal(c.f.cards.length, n); return [toSort(c), SET_PANELS.sort(c), SET_PANELS.sort(C({}, { ...o, changes: [{ what: 'shop', text: 'KORTA', category: 'Bills' }] })), SET_PANELS.limit(c), choices(c)].map(plain).join(' | '); };
  const two = at(2), three = at(3); for (const t of [/, 2 on the other card /, /3 shops to go on both cards/, /On the other card there are 2 shops without one/, /The other card has no limit\./, /On both cards in the app 3/]) { assert.match(two, t); assert.doesNotMatch(three, t); }
  for (const t of [/, 2 on the others /, /3 shops to go on all cards/, /On the other cards there are 2 shops without one/, /The other cards have no limit\./, /On all cards in the app 3/]) { assert.match(three, t); assert.doesNotMatch(two, t); }
});
test('the queue says how far the saving is, without holding up the next question', () => {
  const at = (n, sending, more = {}) => plain(SET_PANELS.sort(C({ others: true, ...more.s }, { more: { box: { waiting: Array.from({ length: n }, (_, i) => ({ words: `Shop ${i} is Bills`, problem: '' })), sending, error: '', kept: true } } })));
  assert.match(at(0, false), /shops? to go on both cards The|shops? to go on both cards [A-Z]/); assert.doesNotMatch(at(0, false), /saving|not in your sheets/); assert.match(at(2, true), /to go on both cards \u00b7 saving 2\u2026/); assert.match(at(2, false), /to go on both cards \u00b7 2 not in your sheets yet/);
});
test('undo is offered only when the figures have every change, so it never takes back an older one', () => {
  const at = more => plain(choices(C({}, { edit: a => { a.last = { id: 'change-0001', what: 'KORTA is Bills' }; }, more: { box: { ...box, ...more } } })));
  assert.match(at({}), /Undo the last change KORTA is Bills/); assert.doesNotMatch(at({ behind: true }), /Undo/); assert.doesNotMatch(at({ waiting: [{ words: 'Pebble is Bills', problem: '' }] }), /Undo/);
});
test('with a refused code, trying again would not help, so a new one is offered wherever a change waits', () => {
  const wait = { ...box, waiting: [{ words: 'Korta is Bills', problem: '' }] }, does = html => [...html.matchAll(/data-act="(send|newcode)"/g)].map(m => m[1]).join();
  for (const [refused, act] of [[false, 'send'], [true, 'newcode']]) { const c = C({}, { more: { box: wait, sync: { refused, problem: 'This pairing is no longer valid. Get a new code.' } } }); assert.equal(does(choices(c)), act); assert.equal(does(unsaved(c)), act); }
});
test('while it is tried again the note stays, and nothing can be given up or sent twice', () => {
  const w = (n, more = {}) => ({ ...box, waiting: Array.from({ length: n }, (_, i) => ({ words: `Shop ${i} is Bills`, problem: 'Service unavailable', tried: true, back: false, ...more })) });
  assert.match(plain(unsaved({ box: w(1) })), /1 change is not in your sheets yet: Shop 0 is Bills\. Service unavailable\. This phone keeps it/, 'with a full stop behind what Google says'); assert.match(plain(unsaved({ box: { ...w(1), sending: true } })), /Shop 0 is Bills\. Trying again\u2026 Save now/); assert.match(unsaved({ box: { ...w(1), sending: true } }), /data-act="send" disabled/);
  const at = b => choices(C({}, { more: { box: b } })); assert.match(plain(at(w(1))), /Do not save Save now/); assert.match(plain(at(w(3))), /Do not save these 3 Save now/); assert.match(plain(at(w(1, { back: true }))), /Stop trying Try now/); assert.match(plain(at(w(1, { back: true, stays: true }))), /Service unavailable\. Try now/, 'a giving up cannot be given up'); assert.doesNotMatch(at(w(1, { back: true, stays: true })), /data-act="drop"/); assert.match(plain(at({ ...box, waiting: [...w(1).waiting, ...w(1, { back: true, stays: true }).waiting] })), /Do not save Save now/); assert.match(at({ ...w(3), sending: true }), /data-act="drop" disabled/); assert.equal(first('Service unavailable'), 'Service unavailable.'); assert.equal(first('One. Two.'), 'One.'); assert.equal(first(''), '');
});
test('what the sheets turned down is named with its reason until it has been read', () => {
  const shop = (text, category = 'Bills') => ({ what: 'shop', text, category }), no = q => ({ q, text: 'The list is full.', done: false });
  assert.deepEqual(outcomes([no(shop('KORTA')), no(shop('PEBBLE', 'Health'))]), ['Not saved: Korta is Bills, Pebble is Health. The list is full.']); assert.deepEqual(outcomes(['A', 'B', 'C', 'D', 'E'].map(t => no(shop(t + ' SHOP')))), ['Not saved: A Shop is Bills, B Shop is Bills, C Shop is Bills and 2 more. The list is full.']);
  assert.deepEqual(outcomes([{ q: shop('KORTA'), text: 'One file has its own line', done: true }, { q: { what: 'undo', of: 'x', name: 'Limit 250' }, text: 'It stays.', done: false }, { q: { what: 'drop', of: 'x', name: 'Pebble is Bills' }, text: 'One line stays.', done: true }]), ['Saved: Korta is Bills. One file has its own line.', 'Not taken back: Limit 250. It stays.', 'Taken back: Pebble is Bills. One line stays.']);
  assert.equal(heard({ box }), ''); const html = heard({ box: { ...box, told: [no(shop('<img src=x>'))] } }); assert.match(html, /data-act="seen"/); assert.match(html, /note bad/); assert.doesNotMatch(html, /<img/i); assert.doesNotMatch(heard({ box: { ...box, told: [{ ...no(shop('KORTA')), done: true }] } }), /bad/);
  const again = C({}, { more: { box: { ...box, told: [no(shop('KORTA', 'Gifts'))] } } }); assert.match(plain(SET_PANELS.sort(again)), /Gifts was not saved for it\. The list is full\./, 'where it is asked about again'); assert.doesNotMatch(plain(SET_PANELS.sort(C({}, { more: { box: { ...box, told: [no(shop('PEBBLE'))] } } }))), /was not saved/);
});
test('a category that only some card files have is not offered, and the owner learns why', () => {
  const o = partly => ({ edit: a => { a.partly = partly; } }), at = p => plain(SET_PANELS.sort(C({}, o(p)))); assert.match(at(['Gifts']), /Gifts is missing in some card files, so it cannot be chosen here/); assert.match(at(['Gifts', 'Tools', 'Pets']), /Gifts, Tools and Pets are missing/); assert.match(at(['A', 'B', 'C', 'D']), /4 categories are missing/); assert.doesNotMatch(at([]), /missing/); assert.doesNotMatch(at(['To confirm']), /missing/); assert.doesNotMatch(plain(SET_PANELS.goal(C())), /missing/);
});
