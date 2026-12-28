import assert from 'node:assert/strict';
import test from 'node:test';
import { BridgeError } from '../js/bridge.js';
import { Figures } from '../js/figures.js';
import { Sync } from '../js/sync.js';
import { D, sample } from './sample.js';

const PAIR = { id: 'x', key: 'k', since: 0 };
function phone(first = {}) { const m = new Map(Object.entries(first).map(([k, v]) => [k, JSON.stringify(v)])); return { m, full: false, get: k => (m.has(k) ? JSON.parse(m.get(k)) : null), set(k, v) { if (this.full) return false; m.set(k, JSON.stringify(v)); return true; }, remove: k => m.delete(k) }; }
function make(ask, { store = phone({ pair: PAIR }), at = Date.UTC(2027, 0, 3, 9) } = {}) { const c = { at, drawn: 0, asked: [] }; c.store = store; c.sync = new Sync({ store, onChange: () => { c.drawn++; }, ask: async (id, m) => { c.asked.push(m); return ask(m, c); }, digest: a => new Figures(a), now: () => c.at }); return c; }
console.error = () => {};                                   // what the app writes down about a strange answer

test('the figures stay on the phone, so the next start has something to show at once', async () => {
  const a = make(async () => sample()); assert.equal(a.sync.answer, null); assert.equal(await a.sync.refresh(), true); assert.equal(a.sync.answer.cards.length, 2);
  const b = make(async () => { throw new BridgeError('offline'); }, { store: a.store, at: a.at + 3600000 }); assert.equal(b.sync.answer.cards.length, 2, 'before anything was fetched');
  assert.equal(await b.sync.refresh(), false); assert.equal(b.sync.answer.cards.length, 2); assert.equal(b.sync.at, a.at, 'still says when they were fetched'); assert.match(b.sync.line.problem, /No connection/);
});
test('when nothing changed the bridge sends no figures, and only the time moves on', async () => {
  let n = 0; const a = make(async m => (n++ ? { ok: true, build: 2, same: true, seen: m.seen, now: { day: D(2027, 1, 4), minute: 5 } } : sample()));
  await a.sync.refresh(); a.at += 60000; await a.sync.refresh();
  assert.equal(a.asked[0].seen, undefined); assert.equal(a.asked[1].seen, 'x'); assert.deepEqual(a.sync.answer.now, { day: D(2027, 1, 4), minute: 5 }); assert.equal(a.sync.answer.build, 2); assert.equal(a.sync.at, a.at);
  assert.equal(a.store.get('answer').answer.now.day, D(2027, 1, 4), 'also on the phone');
});
test('two calls at the same time make one request', async () => {
  const a = make(async () => sample()), one = a.sync.refresh(), two = a.sync.refresh(); assert.equal(one, two); assert.equal(await one, true); assert.equal(a.asked.length, 1);
});
test('an answer that cannot be right never replaces the figures', async () => {
  let n = 0; const wrong = [{ ok: true, same: true, now: { day: 1, minute: 1 } }, { ok: true }, { ok: true, cards: [] }];
  for (const w of wrong.slice(1)) { n = 0; const a = make(async () => (n++ ? w : sample())); await a.sync.refresh(); assert.equal(await a.sync.refresh(), false); assert.equal(a.sync.answer.cards.length, 2); assert.equal(a.sync.error.kind, 'strange'); assert.equal(a.store.get('answer').answer.cards.length, 2, 'nor those kept on the phone'); }
  const b = make(async () => wrong[0]); assert.equal(await b.sync.refresh(), false, 'nothing to be the same as'); assert.equal(b.sync.answer, null);
});
test('every part the screens count on is asked for before the answer is kept', async () => {
  const without = { limit: a => { a.limit.list = []; }, categories: a => { delete a.categories; }, main: a => { a.cards.forEach(c => { c.main = false; }); }, row: a => { a.cards[0].months[0].rows[0] = null; }, amount: a => { a.cards[0].months[0].rows[0][3] = '12'; }, status: a => { a.status = null; }, day: a => { a.now = {}; } };
  for (const [name, edit] of Object.entries(without)) { const a = make(async () => sample({ edit })); assert.equal(await a.sync.refresh(), false, name); assert.equal(a.sync.error.kind, 'strange', name); assert.equal(a.sync.answer, null); assert.equal(a.store.get('answer'), null); }
});
test('figures kept by an older version do not stop the app: they go, the pairing stays, and new ones are asked for in full', async () => {
  const store = phone({ pair: PAIR, answer: { at: 5, answer: { seen: 'old', cards: [{ no: '1' }] } } }), a = make(async () => sample(), { store });
  assert.equal(a.sync.answer, null); assert.equal(a.sync.at, 0); assert.equal(store.get('answer'), null); assert.deepEqual(a.sync.pair, PAIR);
  assert.equal(await a.sync.refresh(), true); assert.equal(a.asked[0].seen, undefined); assert.equal(a.sync.answer.cards.length, 2);
  a.sync.drop(); assert.equal(a.sync.answer, null); assert.deepEqual(a.sync.pair, PAIR); assert.equal(a.sync.line.failed, true); assert.match(a.sync.line.problem, /older than the script/);
});
test('the email script\'s last round comes along even when the figures are the same', async () => {
  let n = 0; const a = make(async m => (n++ ? { ok: true, build: 2, same: true, seen: m.seen, now: { day: D(2027, 1, 3), minute: 700 }, status: { update: 9, mail: 8, to: 7, problem: 'New' } } : sample())); await a.sync.refresh(); await a.sync.refresh(); assert.equal(a.sync.answer.status.problem, 'New'); assert.equal(a.sync.answer.cards.length, 2);
});
test('a phone that was unpaired while the answer was on its way keeps nothing', async () => {
  const a = make(async (m, c) => { c.sync.forget(); return sample(); }); assert.equal(await a.sync.refresh(), false); assert.equal(a.sync.answer, null); assert.equal(a.store.m.size, 0);
});
test('a full phone still shows the figures, and says that it cannot keep them', async () => {
  const a = make(async () => sample()); a.store.full = true; assert.equal(await a.sync.refresh(), true); assert.ok(a.sync.answer); assert.match(a.sync.line.problem, /no room/);
});
test('the line under the figures names the day when they are not from today', async () => {
  const a = make(async () => sample()); await a.sync.refresh(); assert.equal(a.sync.line.today, true); a.at += 2 * 86400000; assert.equal(a.sync.line.today, false); assert.match(a.sync.line.day, /^\d+ (Jan)$/);
});
test('a refused key is not asked again by itself, and after a new code the old answer no longer counts', async () => {
  const a = make(async () => { throw new BridgeError('key'); }); await a.sync.refresh(); assert.equal(a.sync.refused, true); assert.equal(a.sync.line.refused, true);
  let late; const b = make(async m => (m.key === 'k' ? new Promise((_, no) => { late = no; }) : sample())); const old = b.sync.refresh();
  b.store.set('pair', { id: 'x', key: 'new', since: 1 }); assert.equal(await b.sync.restart(), true); assert.equal(b.sync.error, null);
  late(new BridgeError('key')); assert.equal(await old, false); assert.equal(b.sync.error, null, 'the late refusal was for the old key'); assert.equal(b.sync.line.state, 'idle');
});
