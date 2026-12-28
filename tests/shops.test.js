import assert from 'node:assert/strict';
import test from 'node:test';
import { Figures, nameless } from '../js/figures.js';
import { asRule, namelessRows, reached, ruleFor, ruleText, shopKey, under, unfit, unsorted, waiting } from '../js/shops.js';
import { D, sample } from './sample.js';

const F = (edit, changes) => new Figures(sample({ edit }), changes);
const more = rows => a => a.cards[1].months.at(-1).rows.push(...rows.map(r => [D(2027, 1, 3), 700, r[0], r[1], '', '', r[2] || 'To confirm']));

test('each shop is asked about once, whatever the bank calls it on each card', () => {
  assert.deepEqual(waiting(F()).map(s => [s.name, s.n, s.amt, s.main, s.cards]), [['KORTA', 4, 238, true, ['1001', '2001']]]);
});
test('shops of the main card come first, then the largest', () => {
  assert.deepEqual(waiting(F(more([['OSPREY SUR', 4], ['BIG TRADING', 900]]))).map(s => s.name), ['KORTA', 'BIG TRADING', 'OSPREY SUR']);
});
test('purchases without a name are not asked about, but counted', () => {
  const f = F(more([['NO NAME', 9], ['no name ', 1]])); assert.deepEqual(waiting(f).map(s => s.name), ['KORTA']); assert.equal(namelessRows(f).length, 2); assert.ok(nameless('NO NAME')); assert.ok(!nameless('NO NAME CAFE'));
});
test('a shop that was left as it is does not come back, on any card', () => {
  const f = F(a => { a.skipped = ['Korta']; more([['OSPREY SUR', 4]])(a); }); assert.deepEqual(waiting(f).map(s => s.name), ['OSPREY SUR']);
  assert.deepEqual(waiting(F(null, [{ what: 'skip', text: 'KORTA' }])), []);
  assert.deepEqual(waiting(F(a => { a.skipped = ['KORTA']; more([['KORTA CAFE', 4], ['OSPREY SUR', 1]])(a); })).map(s => s.name), ['KORTA CAFE', 'OSPREY SUR'], 'only this shop, not every name that contains it'); assert.deepEqual(waiting(F(a => { a.skipped = ['osprey sur']; more([['OSPREY SUR', 4]])(a); })).map(s => s.name), ['KORTA'], 'typed by hand as the bank writes it');
});
test('a rule reaches every purchase without a category whose name contains it, and no other', () => {
  const f = F(more([['KORTA BRANCH', 3], ['KORTA CAFE', 5, 'Eating out']])); assert.equal(reached(f, 'korta').length, 5); assert.equal(reached(f, 'KORTA B').length, 1); assert.equal(reached(f, 'QUICK').length, 0); assert.equal(reached(f, 'KO').length, 5, 'some shops have only two letters'); assert.equal(reached(f, 'K').length, 0, 'one letter would fit almost anything');
});
test('a rule is compared letter for letter, as the sheets do it, so it never promises what they will not find', () => {
  const f = F(a => { more([['BLUE  HARBOUR', 3]])(a); a.names['BLUE  HARBOUR'] = 'BLUE HARBOUR'; }); assert.equal(reached(f, 'BLUE HARBOUR').length, 0); assert.equal(reached(f, 'blue  harbour ').length, 1); assert.equal(asRule('  blue  harbour '), 'BLUE  HARBOUR');
});
test('the text a rule begins with stands in every spelling of the shop, so that naming it always works', () => {
  const text = (rows, name, names = {}) => { const f = F(a => { more(rows.map(r => [r, 5]))(a); Object.assign(a.names, names); }), t = ruleText(f, name); assert.equal(reached(f, t).filter(r => rows.includes(r.shop)).length, rows.length, t); return t; };
  assert.equal(text(['KORTA SUR'], 'KORTA', { 'KORTA SUR': 'KORTA' }), 'KORTA'); assert.equal(text(['BLUE  HARBOUR'], 'BLUE HARBOUR', { 'BLUE  HARBOUR': 'BLUE HARBOUR' }), 'BLUE  HARBOUR', 'with the two spaces of the bank');
  assert.equal(text(['BLUE  HARBOUR TRADING', 'BLUE HARBOUR TRADING'], 'BLUE HARBOUR TRADING', { 'BLUE  HARBOUR TRADING': 'BLUE HARBOUR TRADING' }), 'HARBOUR TRADING', 'both spellings have this');
  const long = 'A VERY LONG NAME OF A SHOP THAT GOES ON AND ON UNTIL NOBODY READS IT ANY MORE'; assert.ok(text([long], long).length <= 60); assert.equal(text(['X'.repeat(70)], 'X'.repeat(70)), 'X'.repeat(60));
});
test('once named, a shop is no longer asked about', () => {
  const f = F(null, [{ what: 'shop', text: 'KORTA', category: 'Groceries' }]); assert.deepEqual(waiting(f), []); const r = f.rows.find(x => x.shop === 'KORTA AL K'); assert.equal(r.cat, 'Groceries'); assert.deepEqual(ruleFor(f, r), ['KORTA', 'Groceries']); assert.equal(ruleFor(f, f.rows.find(x => x.shop === 'GREEN BASKET')), null);
});
test('another category for a shop named in the app reaches what the first one reached', () => {
  const f = F(more([['KORTA BRANCH', 3], ['QUICK KORTA', 5, 'Bills']]), [{ what: 'shop', text: 'KORTA', category: 'Groceries' }, { what: 'shop', text: 'korta', category: 'Health' }]);
  assert.deepEqual([...new Set(f.rows.filter(r => r.shop.includes('KORTA')).map(r => r.cat))].sort(), ['Bills', 'Health']); assert.deepEqual(f.named, [['KORTA', 'Health']]);
});

// ── numbers in a name ───────────────────────────────────────────────────────

test('a number that changes from purchase to purchase does not make another shop', () => {
  for (const [a, b] of [['DELIVERY 4471', 'delivery  5519'], ['ORDER*88213', 'ORDER*90001'], ['MART1204', 'MART1377'], ['PAY*A1B2C3D4 X', 'PAY*Z9Y8X7W6 X'], ['1204 GREEN STATION', '1310 GREEN STATION']]) assert.equal(shopKey(a), shopKey(b), a);
  for (const [a, b] of [['7 ELEVEN', '9 ELEVEN'], ['CAFE 21', 'CAFE 22'], ['12345', '12346'], ['AB 1234', 'AB 1235'], ['4471', 'DELIVERY 4471'], ['DELIVERY', 'DELIVERY 4471']]) assert.notEqual(shopKey(a), shopKey(b), a);
  const f = F(more([['DELIVERY 4471', 3], ['DELIVERY 5519', 4], ['DELIVERY', 5]])); assert.deepEqual(waiting(f).map(s => [s.key, s.n, s.amt]), [['KORTA', 4, 238], ['DELIVERY #', 2, 7], ['DELIVERY', 1, 5]]);
});
test('the text to begin with leaves out a number that may change, so the next purchase there is not asked about again', () => {
  const text = (name, rows, names = {}) => ruleText(F(a => { more(rows.map(r => (Array.isArray(r) ? r : [r, 5])))(a); Object.assign(a.names, names); }), name);
  assert.equal(text('DELIVERY 4471', ['DELIVERY 4471']), 'DELIVERY'); assert.equal(text('DELIVERY 4471', ['DELIVERY 4471', 'DELIVERY 5519']), 'DELIVERY'); assert.equal(text('ORDER*88213 SUR', ['ORDER*88213 SUR']), 'ORDER'); assert.equal(text('MART1204', ['MART1204']), 'MART'); assert.equal(text('DELIVERY 4471', ['DELIVERY  4471 SUR OMN'], { 'DELIVERY  4471 SUR OMN': 'DELIVERY 4471' }), 'DELIVERY');
  assert.equal(text('1204 GREEN STATION', ['1204 GREEN STATION']), '1204 GREEN STATION', 'the number of a branch'); assert.equal(text('1204 GREEN STATION', ['1204 GREEN STATION', '1310 GREEN STATION']), 'GREEN STATION', 'here it is known to change'); assert.equal(text('CAFE 21', ['CAFE 21']), 'CAFE 21'); assert.equal(text('88213', ['88213']), '88213');
  assert.equal(text('NOVA 4471', ['NOVA 4471', 'NOVA PHARMACY']), 'NOVA 4471', 'without the number it would fit another shop that waits'); assert.equal(text('NOVA 4471', ['NOVA 4471', ['NOVA PHARMACY', 4, 'Health'], ['NOVA FUEL', 4, 'Transport']]), 'NOVA 4471', 'or a name that stands for different things'); assert.equal(text('NOVA 4471', ['NOVA 4471', ['NOVA SUR', 4, 'Health'], ['NOVA SOHAR', 4, 'Health']]), 'NOVA');
  assert.equal(text('NOVA 4471', ['NOVA 4471', 'NOVA 4472', 'NOVA PHARMACY']), 'NOVA', 'when the number is known to change there is nothing better');
});
test('a shop with a changing number that was left as it is does not come back with the next number', () => {
  const f = F(null, [{ what: 'skip', text: 'DELIVERY 4471' }]), g = F(a => { a.skipped = ['DELIVERY 4471']; more([['DELIVERY 5519', 4], ['DELIVERY', 1]])(a); }); assert.deepEqual(waiting(f).map(s => s.name), ['KORTA']); assert.deepEqual(waiting(g).map(s => s.name), ['KORTA', 'DELIVERY']); assert.deepEqual(unsorted(g).map(s => [s.name, s.left]), [['KORTA', false], ['DELIVERY 5519', true], ['DELIVERY', false]]);
});
test('what cannot be a rule is said before anything is announced', () => {
  const f = F(more([['NO NAME', 9], ['NAME IT', 2]])); for (const t of ['name', 'NO', ' o name ', 'No Name']) { assert.match(unfit(t), /without a shop name/, t); assert.deepEqual(reached(f, t), [], t); } assert.match(unfit('K'), /two letters/); assert.match(unfit('  '), /two letters/); assert.equal(unfit('NAME I'), ''); assert.equal(reached(f, 'NAME I').length, 1);
});
test('it is known how many purchases change with a line of the app', () => {
  const f = F(more([['KORTA BRANCH', 3], ['QUICK KORTA', 5, 'Bills']]), [{ what: 'shop', text: 'Korta', category: 'Groceries' }]); assert.equal(under(f, ['Korta', 'Groceries']).length, 5); assert.equal(under(f, ['KORTA B', 'Groceries']).length, 1);
});
