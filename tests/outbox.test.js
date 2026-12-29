import assert from 'node:assert/strict';
import test from 'node:test';
import { BridgeError } from '../js/bridge.js';
import { Outbox, say, sayAll } from '../js/outbox.js';

function phone() { const m = new Map(); return { m, get: k => (m.has(k) ? JSON.parse(m.get(k)) : null), set(k, v) { m.set(k, JSON.stringify(v)); return true; }, remove: k => m.delete(k) }; }
/** send gets one change after the other, as most tests need them, and says whether the figures came along. "refused" stands for a change that never can be done. */
function box(send, store = phone(), more = {}) {
  const log = [], sent = [], a = { log, store, sent, each: send }; a.o = new Outbox({
    store, ...more, onSaved: list => list.forEach(q => log.push(['saved', q.what])), onTold: list => list.forEach(r => log.push([r.done ? 'remark' : 'refused', r.q.what, r.text])),
    send: async (what, list, later) => {
      let figures = false; const refused = []; sent.push([what, list.length, later]);
      for (const c of list) { log.push(['send', what, c.text ?? c.limit ?? c.category]); try { figures = await a.each({ what, ...c }, later); } catch (e) { if (e.kind !== 'refused') throw e; refused.push({ id: c.id, text: e.message }); } }
      return { figures, refused };
    }
  });
  return a;
}
const tick = () => new Promise(r => setTimeout(r)); const offline = () => { throw new BridgeError('offline', '', true); }, shop = (text, category) => ({ what: 'shop', text, category });

test('a change waits on the phone until the bridge confirms it, also when the app is closed', async () => {
  const a = box(offline); assert.equal(await a.o.add(shop('KORTA', 'Groceries')), false);
  assert.deepEqual(a.o.waiting, [{ words: 'Korta is Groceries', problem: '', back: false, stays: false, tried: true, maybe: false }]); assert.ok(!a.log.some(l => l[0] === 'saved')); assert.equal(a.o.error.kind, 'offline');
  const b = box(async () => true, a.store); assert.equal(b.o.waiting.length, 1, 'the next start finds it again'); assert.equal(await b.o.flush(), true);
  assert.deepEqual(b.log, [['send', 'shop', 'KORTA'], ['saved', 'shop']]); assert.equal(b.o.unsent, false); assert.equal(b.store.m.has('outbox'), false);
});
test('the same id goes out again, so a repeated change can be recognised', async () => {
  const ids = []; let n = 0; const a = box(async c => { ids.push(c.id); if (n++ < 2) throw new BridgeError('slow'); return true; });
  await a.o.add({ what: 'limit', start: 1, limit: 250 }); await a.o.flush(); await a.o.flush(); assert.equal(ids.length, 3); assert.equal(new Set(ids).size, 1);
});
test('a confirmed change stays on top of the figures until they have been read again', async () => {
  const a = box(async () => false); assert.equal(await a.o.add({ what: 'skip', text: 'X' }), true); assert.equal(a.o.open.length, 1); assert.equal(a.o.waiting.length, 0); assert.equal(a.o.unsent, false);
  a.o.settled(); assert.equal(a.o.open.length, 0); assert.equal(a.store.m.has('outbox'), false);
  const b = box(async () => true); await b.o.add({ what: 'skip', text: 'X' }); assert.equal(b.o.open.length, 0, 'the figures came along with the answer');
});
test('only the last change brings the figures along', async () => {
  let release; const a = box((c, more) => (c.text === 'A SHOP' ? new Promise(r => { release = () => r(false); }) : Promise.resolve(!more)));
  const first = a.o.add(shop('A SHOP', 'Bills')); await tick(); a.o.add(shop('B SHOP', 'Bills')); a.o.add({ what: 'goal', category: 'Bills' }); assert.equal(a.o.open.length, 3); release(); await first; assert.deepEqual(a.sent, [['shop', 1, false], ['shop', 1, true], ['goal', 1, false]]); assert.equal(a.o.open.length, 0);
});
test('only the last word on the same thing is sent', async () => {
  const a = box(offline); for (const q of [shop('Korta', 'Groceries'), shop('KORTA', 'Bills'), { what: 'limit', start: 32, limit: 250 }, { what: 'limit', start: 32, limit: 260 }, shop('OTHER', 'Bills'), { what: 'skip', text: 'OTHER' }]) await a.o.add(q);
  assert.deepEqual(a.o.open, [shop('KORTA', 'Bills'), { what: 'limit', start: 32, limit: 260 }, { what: 'skip', text: 'OTHER' }]);
});
test('a limit for this month is still sent when one for the next month follows, but not the other way round', async () => {
  const a = box(offline), lim = (start, limit) => ({ what: 'limit', start, limit }); await a.o.add(lim(46357, 320)); await a.o.add(lim(46388, 280)); assert.deepEqual(a.o.open.map(q => q.limit), [320, 280]);
  await a.o.add(lim(46388, 260)); assert.deepEqual(a.o.open.map(q => q.limit), [320, 260]); await a.o.add(lim(46357, 300)); assert.deepEqual(a.o.open.map(q => q.limit), [300], 'this month too takes the place of both');
});
test('a change made while the one before is on its way is not lost and does not replace it', async () => {
  let release; const a = box(c => (c.category === 'Groceries' ? new Promise(r => { release = r; }) : Promise.resolve(true)));
  const first = a.o.add(shop('KORTA', 'Groceries')); await tick(); const second = a.o.add(shop('KORTA', 'Bills')); assert.equal(a.o.open.length, 2); release(true); assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(a.log.filter(l => l[0] === 'send').length, 2); assert.equal(a.o.open.length, 0);
});
test('a change noted just as a round ends goes out too', async () => {
  const a = box(async () => true), all = []; a.o.onSaved = ([q]) => { if (q.text === 'A SHOP') Promise.resolve().then(() => Promise.resolve()).then(() => all.push(a.o.add(shop('B SHOP', 'Bills')))); };
  await a.o.add(shop('A SHOP', 'Bills')); await new Promise(r => setTimeout(r, 10)); assert.deepEqual(await Promise.all(all), [true]); assert.equal(a.o.unsent, false);
});
test('taking a change back waits like any other change, keeps its place, and comes again with the same id', async () => {
  const back = of => ({ what: 'undo', of, name: 'KORTA is Groceries' }), a = box(offline), sent = []; await a.o.add(back('change-0001')); await a.o.add(shop('KORTA', 'Bills')); await a.o.add(back('change-0001')); assert.deepEqual(a.o.open, [shop('KORTA', 'Bills'), back('change-0001')], 'pressed twice counts once');
  const b = box(async () => true, a.store); assert.deepEqual(b.o.waiting.map(w => w.words), ['Korta is Bills', '\u201cKORTA is Groceries\u201d is undone'], 'also after a restart'); let n = 0; b.o.send = async (what, list) => { sent.push([what, list[0].id, list[0].of]); if (what === 'undo' && !n++) throw new BridgeError('slow'); return { figures: true, refused: [] }; };
  assert.equal(await b.o.flush(), false); assert.equal(await b.o.flush(), true); assert.deepEqual(sent.map(s => s[0]), ['shop', 'undo', 'undo']); assert.equal(sent[1][1], sent[2][1]); assert.equal(sent[1][2], 'change-0001'); assert.equal(b.o.open.length, 0);
});
test('limits go in the order they were set, and nothing passes a change that is being taken back', async () => {
  const lim = (start, limit) => ({ what: 'limit', start, limit }), a = box(offline); for (const q of [lim(46357, 240), lim(46388, 400), { what: 'goal', category: 'Bills' }]) await a.o.add(q); let bad = true, sent = [];
  a.o.send = async (what, list) => { sent.push(list[0].limit ?? list[0].category ?? list[0].of); if (bad && (list[0].limit === 240 || what === 'undo')) throw new BridgeError('failed', 'Service unavailable'); return { figures: true, refused: [] }; };
  assert.equal(await a.o.flush(), false); assert.deepEqual(sent, [240, 'Bills'], 'the later limit would be lost when the first one comes after it'); assert.deepEqual(a.o.waiting.map(w => w.problem), ['Service unavailable', '']); bad = false; sent.length = 0; assert.equal(await a.o.flush(), true); assert.deepEqual(sent, [240, 400]);
  bad = true; sent.length = 0; assert.equal(await a.o.add({ what: 'undo', of: 'change-0001', name: 'X' }), false); assert.equal(await a.o.add({ what: 'goal', category: 'Health' }), false); assert.deepEqual(sent, ['change-0001', 'change-0001'], 'the goal would be the last change then'); assert.equal(a.o.waiting[0].problem, 'Service unavailable');
  bad = false; sent.length = 0; assert.equal(await a.o.flush(), true); assert.deepEqual(sent, ['change-0001', 'Health']); bad = true; await a.o.add({ what: 'undo', of: 'change-0001', name: 'X' }); assert.equal(a.o.drop(), 1); assert.equal(a.o.open.length, 0, 'and one can stop trying');
});
test('a refusal is told, dropped, and does not hold up the rest', async () => {
  const a = box(async () => true); let go; a.each = () => new Promise(r => { go = r; }); const p = a.o.add({ what: 'look', look: 'dark' }); await tick(); a.o.add(shop('NO', 'Bills')); a.o.add({ what: 'goal', category: 'Bills' }); go(true);
  a.each = async c => { if (c.text === 'NO') throw new BridgeError('refused', 'The app cannot make a rule for that name.'); return true; }; await p; assert.equal(await a.o.flush(), true);
  assert.deepEqual(a.log.filter(l => l[0] !== 'send'), [['saved', 'look'], ['refused', 'shop', 'The app cannot make a rule for that name.'], ['saved', 'goal']]); assert.equal(a.o.open.length, 0);
});
test('a problem on Google\'s side keeps the change, says what it was, and lets the others through', async () => {
  const a = box(async c => { if (c.text === 'KORTA') throw new BridgeError('failed', 'Service unavailable'); return true; }); assert.equal(await a.o.add(shop('KORTA', 'Bills')), false);
  assert.equal(await a.o.add({ what: 'goal', category: 'Bills' }), true); assert.deepEqual(a.o.waiting.map(w => [w.words, w.problem]), [['Korta is Bills', 'Service unavailable']]);
  a.each = async () => true; assert.equal(await a.o.flush(), true); assert.equal(a.o.open.length, 0);
});
test('no pairing, a busy bridge, a slow or garbled answer keep every change', async () => {
  for (const kind of ['key', 'busy', 'wait', 'garbled', 'unreachable', 'slow', 'down', 'offline', 'request', 'failed']) { const a = box(async () => { throw new BridgeError(kind); }); await a.o.add({ what: 'goal', category: 'Bills' }); await a.o.add(shop('KORTA', 'Bills')); assert.equal(a.o.waiting.length, 2, kind); assert.equal(phoneCopy(a).length, 2, kind);
    const only = kind === 'request' || kind === 'failed'; assert.equal(a.o.waiting.every(w => !!w.problem === only), true, kind + ': only what the sheets could not do is called a problem'); a.sent.length = 0; await a.o.flush(); assert.equal(a.sent.length, only ? 2 : 1, kind + ': without a connection, or during a break, the one behind it is not tried'); }
});
const phoneCopy = a => a.store.get('outbox');
test('forgetting the pairing while a change is on its way leaves nothing behind', async () => {
  let release; const a = box(() => new Promise(r => { release = r; })), p = a.o.add(shop('KORTA', 'Bills')); await tick(); a.o.clear(); release(false); assert.equal(await p, false); assert.equal(a.o.open.length, 0); assert.equal(a.store.m.has('outbox'), false);
});
test('the look goes along quietly, and a damaged list does no harm', async () => {
  const a = box(offline); await a.o.add({ what: 'look', look: 'dark' }); assert.equal(a.o.waiting.length, 0); assert.equal(a.o.unsent, true); const s = phone(); s.set('outbox', [null, {}, { id: 'x' }, { id: 'abcdefgh', q: { what: 'goal', category: 'Bills' } }]); assert.equal(box(offline, s).o.open.length, 1);
});
test('changes in words', () => { assert.deepEqual([{ what: 'limit', start: 46388, limit: 250 }, { what: 'skip', text: 'KORTA' }, { what: 'goal', category: 'Bills' }].map(say), ['Limit 250.000 from 1 Jan', 'Korta stays as it is', 'Goal category Bills']); });
test('giving up concerns what the sheets could not do, and not what only waits for a connection', async () => {
  let n = 0; const a = box(async () => { throw n++ ? new BridgeError('offline') : new BridgeError('failed', 'The file of card 1 could not be read.'); }); const one = a.o.add(shop('KORTA', 'Groceries')), two = a.o.add({ what: 'goal', category: 'Bills' }); await one; await two;
  const id = a.o.list[0].id; assert.deepEqual(a.o.waiting.map(w => !!w.problem), [true, false]); assert.equal(a.o.drop(), 1); assert.deepEqual(a.o.open, [{ what: 'drop', of: id, name: 'Korta is Groceries', about: 'name KORTA' }, { what: 'goal', category: 'Bills' }], 'something of it may be in the sheets'); assert.equal(a.store.get('outbox').length, 2); assert.equal(a.o.drop(), 0);
});
test('what an older version kept in another shape is left out instead of stopping the app', () => {
  const kept = [{ id: 'change-0001', q: { what: 'shop', category: 'Bills' } }, { id: 'change-0002', q: { what: 'colour', look: 'dark' } }, null, { id: 'change-0003', q: { what: 'limit', start: 46388, limit: 250 } }, { q: { what: 'goal', category: 'Bills' } }, { id: 'x', q: { what: 'goal', category: 'Bills' } }];
  for (const [first, n] of [[kept, 1], [{}, 0], ['x', 0]]) { const box = new Outbox({ store: { get: () => first, set: () => true, remove() {} }, send: async () => true }); assert.equal(box.open.length, n); }
});
test('names that wait go out together, in the order they were given, and everything else on its own', async () => {
  const a = box(offline); for (const q of [shop('A SHOP', 'Bills'), { what: 'limit', start: 32, limit: 250 }, shop('B SHOP', 'Health'), { what: 'skip', text: 'C SHOP' }, shop('D SHOP', 'Bills'), { what: 'skip', text: 'E SHOP' }]) await a.o.add(q);
  a.o.send = async (what, list, more) => { a.sent.push([what, list.map(c => c.text ?? c.limit).join(), more]); assert.ok(list.every(c => c.id && !('what' in c))); return { figures: !more, refused: [] }; }; a.sent.length = a.log.length = 0;
  assert.equal(await a.o.flush(), true); assert.deepEqual(a.sent, [['shop', 'A SHOP,B SHOP,D SHOP', true], ['limit', '250', true], ['skip', 'C SHOP,E SHOP', false]]); assert.equal(a.o.open.length, 0); assert.equal(a.log.length, 6, 'each of them was confirmed');
});
test('a hundred names go out forty at a time', async () => {
  const a = box(offline); for (let i = 0; i < 100; i++) await a.o.add(shop('SHOP ' + i, 'Bills')); a.o.send = async (what, list, more) => { a.sent.push(list.length); return { figures: !more, refused: [] }; }; a.sent.length = 0; await a.o.flush(); assert.deepEqual(a.sent, [40, 40, 20]);
});
test('one that is refused does not take the others with it, and is not called saved', async () => {
  const a = box(async () => true); let go; a.each = () => new Promise(r => { go = r; }); const p = a.o.add({ what: 'look', look: 'dark' }); await tick(); for (const t of ['A SHOP', 'NO', 'C SHOP']) a.o.add(shop(t, 'Bills')); const ids = a.o.list.slice(1).map(e => e.id);
  a.o.send = async (what, list) => ({ figures: false, refused: [{ id: list[1].id, text: 'No rule for that name.' }] }); go(true); await p; assert.equal(await a.o.flush(), true); a.log.splice(0, 2); assert.deepEqual(a.log, [['saved', 'shop'], ['saved', 'shop'], ['refused', 'shop', 'No rule for that name.']]); assert.deepEqual(a.o.list.map(e => e.id), [ids[0], ids[2]]); assert.ok(a.o.list.every(e => e.saved));
});
test('when the sheets could not do a group, all of it stays and says why, with the same ids', async () => {
  const a = box(async () => { throw new BridgeError('failed', 'The file of card 1 could not be read.'); }), first = a.o.add(shop('A SHOP', 'Bills')); a.o.add(shop('B SHOP', 'Bills')); assert.equal(await first, false); const ids = a.o.list.map(e => e.id); assert.deepEqual(a.o.waiting.map(w => w.problem), Array(2).fill('The file of card 1 could not be read.'));
  let got; a.o.send = async (what, list) => { got = list.map(c => c.id); return { figures: true, refused: [] }; }; await a.o.flush(); assert.deepEqual(got, ids); assert.equal(a.o.open.length, 0);
});
test('while the owner is sorting the names gather, and the figures are left for later', async () => {
  let on = true; const a = box(async () => true, phone(), { hold: () => on, pace: 80 }), t = Date.now(); a.o.send = async (what, list, more) => { a.sent.push([list.length, more, Date.now() - t]); return { figures: !more, refused: [] }; };
  await a.o.add(shop('A SHOP', 'Bills')); assert.deepEqual(a.sent[0].slice(0, 2), [1, true], 'the first one goes at once'); assert.ok(a.sent[0][2] < 60); a.o.add(shop('B SHOP', 'Bills')); a.o.add(shop('C SHOP', 'Bills')); await tick(); assert.equal(a.sent.length, 1, 'the next ones wait for each other'); assert.equal(a.o.waiting.length, 2);
  const late = a.o.add(shop('D SHOP', 'Bills')); await late; assert.deepEqual(a.sent[1].slice(0, 2), [3, true]); assert.ok(a.sent[1][2] >= 75, 'after ' + a.sent[1][2]); assert.equal(a.o.open.length, 4, 'they stay on top of the figures from before'); assert.equal(a.o.unsent, false);
  a.o.add(shop('E SHOP', 'Bills')); await tick(); assert.equal(a.sent.length, 2); on = false; a.o.hurry(); await a.o.flush(); assert.deepEqual(a.sent[2].slice(0, 2), [1, false], 'the sorting is over: it goes now, and the figures come along'); assert.equal(a.o.open.length, 0);
});
test('a change that is taken back while it gathers is not sent', async () => { const a = box(async () => true, phone(), { hold: () => true, pace: 60 }); await a.o.add(shop('A SHOP', 'Bills')); const p = a.o.add(shop('B SHOP', 'Bills')); await tick(); a.o.clear(); a.o.hurry(); assert.equal(await p, false); assert.equal(a.sent.length, 1); });
test('changes in words, also for several', () => { assert.equal(sayAll([shop('KORTA', 'Bills')]), 'Korta is Bills'); assert.equal(sayAll([shop('A', 'Bills'), shop('B', 'Bills')]), '2 shops have their category'); assert.equal(sayAll([{ what: 'skip', text: 'A' }, { what: 'skip', text: 'B' }, { what: 'skip', text: 'C' }]), '3 shops stay as they are'); });
test('only names wait for names: a limit set just before does not hold up the first shop, and a change of another kind never waits', async () => {
  const a = box(async () => true, phone(), { hold: () => true, pace: 5000 }), t = Date.now(); await a.o.add({ what: 'limit', start: 32, limit: 250 }); await a.o.add(shop('A SHOP', 'Bills')); await a.o.add({ what: 'goal', category: 'Bills' }); assert.ok(Date.now() - t < 1000); assert.deepEqual(a.sent.map(x => x[0]), ['limit', 'shop', 'goal']);
  const p = a.o.add({ what: 'skip', text: 'B SHOP' }); await tick(); assert.equal(a.sent.length, 3, 'a name after a name does'); a.o.hurry(); assert.equal(await p, true); assert.ok(Date.now() - t < 1500, 'and goes at once when the sorting is over');
});

// ── what the sheets turned down, or did with a remark ───────────────────────

test('what was turned down is kept until the owner has read it, also over a restart, and does not count in the figures', async () => {
  const a = box(async c => { if (c.text !== 'GOOD') throw new BridgeError('refused', 'No rule for that name.'); return true; }); await a.o.add(shop('NO', 'Bills')); await a.o.add(shop('GOOD', 'Bills')); assert.deepEqual(a.o.open, []);
  const told = [{ q: shop('NO', 'Bills'), text: 'No rule for that name.', done: false }]; assert.deepEqual(a.o.told, told); const b = box(async () => true, a.store); assert.deepEqual(b.o.told, told); assert.equal(b.o.unsent, false, 'it is not sent again');
  await b.o.add(shop('OTHER', 'Bills')); assert.deepEqual(b.o.told, told); await b.o.add(shop('no', 'Health')); assert.deepEqual(b.o.told, [], 'the same shop has another answer now'); assert.equal(b.store.m.has('told'), false);
  await a.o.add(shop('NO', 'Bills')); assert.equal(a.o.told.length, 1); a.o.seen(); assert.deepEqual(a.o.told, []); assert.equal(a.store.m.has('told'), false); await a.o.add(shop('NO', 'Bills')); a.o.clear(); assert.deepEqual(a.o.told, []);
});
test('when a card has gone from the app, remarks about it go and the changes themselves stay', async () => {
  const a = box(async () => { throw new BridgeError('failed', 'The file of card 2001 could not be read. Service error'); }), LIMIT = { what: 'limit', start: 46388, limit: 250 };
  a.o.tell({ q: shop('KORTA', 'Bills'), text: 'The file of card 2001 has a line for it.', done: true }); a.o.tell({ q: LIMIT, text: 'Another one counts.', done: true }); await a.o.add(shop('PEBBLE', 'Bills')); assert.match(a.o.waiting[0].problem, /card 2001/);
  const was = [...a.store.m.values()].join(), seen = []; a.o.tidy(t => { seen.push(t); return true; }); assert.equal([...a.store.m.values()].join(), was, 'as long as all is there nothing changes'); assert.deepEqual(seen.map(t => t.text), ['The file of card 2001 has a line for it.', 'Another one counts.', 'The file of card 2001 could not be read. Service error']);
  a.o.tidy(t => !t.text.includes('2001')); assert.deepEqual(a.o.told.map(t => t.q), [LIMIT]); assert.deepEqual(a.o.waiting.map(w => [w.words, w.problem]), [['Pebble is Bills', 'Your spreadsheet could not do that.']]); assert.ok(![...a.store.m.values()].join().includes('2001'), 'nor is anything of it kept on the phone');
  const b = box(async () => true, a.store); assert.equal(b.o.told.length, 1); assert.equal(await b.o.flush(), true); assert.deepEqual(b.log[0], ['send', 'shop', 'PEBBLE']); b.o.tidy(() => false); assert.equal(b.store.m.has('told'), false);
});
test('a remark about something that was done is kept as well, and it still counts as saved', async () => {
  const a = box(async () => true); a.o.send = async (what, list) => ({ figures: true, refused: [], notes: [{ id: list[0].id, text: 'One file has its own line.' }] }); assert.equal(await a.o.add(shop('KORTA', 'Bills')), true);
  assert.deepEqual(a.log, [['saved', 'shop'], ['remark', 'shop', 'One file has its own line.']]); assert.deepEqual(a.o.told, [{ q: shop('KORTA', 'Bills'), text: 'One file has its own line.', done: true }]);
  const s = phone(); s.set('told', [null, { q: {} }, { q: shop('A', 'B') }, { q: shop('A', 'B'), text: 'x' }]); assert.equal(box(offline, s).o.told.length, 1, 'a damaged list does no harm');
});

// ── giving up ───────────────────────────────────────────────────────────────

test('what is given up is taken back in the sheets, before anything that was set after it, and as often as it takes', async () => {
  const sent = [], a = box(async () => { throw new BridgeError('failed', 'Service unavailable'); }), one = a.o.add(shop('A SHOP', 'Bills')); a.o.add(shop('B SHOP', 'Bills')); await one; const ids = a.o.list.map(e => e.id); let bad = true;
  a.o.send = async (what, list) => { sent.push([what, list.map(c => c.of ?? c.text)]); if (bad) throw new BridgeError('failed', 'Service unavailable'); return { figures: true, refused: [] }; }; assert.equal(a.o.drop(), 2); assert.equal(await a.o.add(shop('A SHOP', 'Health')), false);
  assert.deepEqual(sent, [['drop', ids]], 'the new name waits behind it'); const b = box(async () => true, a.store); assert.deepEqual(b.o.open.map(q => q.what), ['drop', 'drop', 'shop']); bad = false; b.o.send = a.o.send; sent.length = 0; assert.equal(await b.o.flush(), true); assert.deepEqual(sent, [['drop', ids], ['shop', ['A SHOP']]]); assert.deepEqual(b.log, [['saved', 'drop'], ['saved', 'drop'], ['saved', 'shop']]);
});
test('nothing is given up while it is on its way, and a look or an undo that is given up just goes', async () => {
  let fail; const a = box(async () => { throw new BridgeError('failed', 'x'); }); await a.o.add(shop('KORTA', 'Bills')); a.o.send = () => new Promise((_, no) => { fail = () => no(new BridgeError('failed', 'x')); }); const p = a.o.flush(); await tick(); assert.equal(a.o.drop(), 0); assert.equal(a.o.open[0].what, 'shop'); fail(); await p; assert.equal(a.o.drop(), 1);
  const b = box(async () => { throw new BridgeError('failed', 'x'); }); await b.o.add({ what: 'look', look: 'dark' }); await b.o.add({ what: 'undo', of: 'change-0001', name: 'X' }); assert.equal(b.o.drop(), 2); assert.equal(b.o.open.length, 0);
});
test('a change that is turned down after an earlier try takes back what that try may have written', async () => {
  let how = 'slow'; const sent = [], a = box(async () => true); a.o.send = async (what, list) => { sent.push([what, list[0].of ?? list[0].text]); if (how === 'slow') throw new BridgeError('slow'); return { figures: true, refused: what === 'shop' ? [{ id: list[0].id, text: 'No such category.' }] : [] }; };
  await a.o.add(shop('KORTA', 'Bills')); const id = a.o.list[0].id; how = 'refuse'; assert.equal(await a.o.flush(), true); assert.deepEqual(sent, [['shop', 'KORTA'], ['shop', 'KORTA'], ['drop', id]]); assert.deepEqual(a.log, [['refused', 'shop', 'No such category.']], 'the owner hears of the refusal only'); assert.equal(a.o.open.length, 0);
});

test('whether it may have arrived is remembered: after a mishap on the way nobody knows, but without a connection, or turned away at the door, it cannot have', async () => {
  for (const [err, maybe] of [[new BridgeError('offline', '', true), false], [new BridgeError('offline'), true], [new BridgeError('busy'), false], [new BridgeError('key'), false], [new BridgeError('wait', '', true), false], [new BridgeError('wait'), true], [new BridgeError('slow'), true], [new BridgeError('failed', 'x'), true]]) { const a = box(() => { throw err; }); await a.o.add(shop('KORTA', 'Bills')); assert.equal(a.o.waiting[0].maybe, maybe, err.kind); assert.equal(!!a.store.get('outbox')[0].maybe, maybe); }
  let n = 0; const a = box(() => { throw n++ ? new BridgeError('offline', '', true) : new BridgeError('slow'); }); await a.o.add(shop('KORTA', 'Bills')); await a.o.flush(); assert.equal(a.o.waiting[0].maybe, true, 'the first request may still have arrived');
  const b = box(() => new Promise(() => {})); b.o.add(shop('KORTA', 'Bills')); await tick(); assert.equal(b.store.get('outbox')[0].maybe, true, 'should the app be closed while it is on its way');
});
test('a giving up is never given up itself, and holds up only what is about the same thing', async () => {
  const sent = [], a = box(async () => { throw new BridgeError('failed', 'Service unavailable'); }); await a.o.add(shop('KORTA', 'Bills')); assert.equal(a.o.drop(), 1);
  a.o.send = async (what, list) => { sent.push([what, ...list.map(c => c.text ?? c.category ?? c.about ?? c.name)]); if (what === 'drop') throw new BridgeError('failed', 'You are trying to edit a protected cell or object.'); return { figures: true, refused: [] }; };
  assert.equal(await a.o.flush(), false); assert.equal(a.o.drop(), 0); assert.deepEqual(a.o.waiting, [{ words: '\u201cKorta is Bills\u201d is given up', problem: 'You are trying to edit a protected cell or object.', back: true, stays: true, tried: true, maybe: true }]);
  assert.equal(await a.o.add({ what: 'goal', category: 'Health' }), true); assert.equal(await a.o.add(shop('PEBBLE', 'Bills')), true); assert.equal(await a.o.add(shop('Korta', 'Health')), false, 'the same shop has to wait'); assert.deepEqual(a.o.open.map(q => q.what), ['drop', 'shop']);
  assert.deepEqual(sent, [['drop', 'Korta is Bills'], ['drop', 'Korta is Bills'], ['goal', 'Health'], ['drop', 'Korta is Bills'], ['shop', 'PEBBLE'], ['drop', 'Korta is Bills']], 'and what it is about does not go along');
});
test('a giving up that does not say what it is about holds up everything, to be safe', async () => {
  const store = phone(); store.set('outbox', [{ id: 'change-0001', at: 1, q: { what: 'drop', of: 'change-0000', name: 'X' } }]); const sent = [], a = box(async () => true, store); a.o.send = async what => { sent.push(what); throw new BridgeError('failed', 'x'); }; assert.equal(await a.o.add({ what: 'goal', category: 'Health' }), false); assert.deepEqual([...new Set(sent)], ['drop']);
});
test('an undo that fails holds up everything behind it, because what comes after it counts on it', async () => {
  const sent = [], a = box(async () => true); a.o.send = async what => { sent.push(what); throw new BridgeError('failed', 'x'); }; await a.o.add({ what: 'undo', of: 'change-0001', name: 'X' }); await a.o.add({ what: 'goal', category: 'Health' }); assert.deepEqual(sent, ['undo', 'undo']); assert.equal(a.o.drop(), 1); a.o.send = async what => { sent.push(what); return { figures: true, refused: [] }; }; assert.equal(await a.o.flush(), true); assert.equal(sent.at(-1), 'goal');
});
test('giving up an answer that took the place of an earlier one is told as one change, and nothing of either stays', async () => {
  const sent = [], said = []; let off = true; const a = box(async () => true); a.o.onSaved = l => said.push(l.map(q => q.name)); a.o.send = async (what, list) => { sent.push([what, list.map(c => c.of ?? c.category)]); if (off) throw new BridgeError('failed', 'Service unavailable'); return { figures: true, refused: [], notes: [] }; };
  await a.o.add(shop('KORTA', 'Bills')); const first = a.o.list[0].id; await a.o.add(shop('KORTA', 'Health')); const second = a.o.list[0].id; assert.equal(a.o.waiting.length, 1); off = false; assert.equal(a.o.drop(), 1); await a.o.flush();
  assert.deepEqual(sent.at(-1), ['drop', [first, second]]); assert.deepEqual(said, [['Korta is Health']]); assert.equal(a.o.open.length, 0);
});
test('what a giving up on its own account has to say is kept from the owner, who has heard the reason already', async () => {
  let n = 0; const a = box(async () => true); a.o.send = async (what, list) => { if (!n++) throw new BridgeError('slow'); return { figures: true, refused: [{ id: list[0].id, text: what === 'drop' ? 'Something about the giving up.' : 'No such category.' }], notes: [] }; };
  await a.o.add(shop('KORTA', 'Bills')); await a.o.flush(); assert.deepEqual(a.o.told.map(t => t.text), ['No such category.']); assert.equal(a.o.open.length, 0);
});
test('a remark of another kind stays until it is read, also after a restart, or until the same thing is set again', async () => {
  const LIMIT = { what: 'limit', start: 46388, limit: 250 }, t = { q: LIMIT, text: 'Another one counts.', done: true, how: 'Not used' }, a = box(async () => true); a.o.tell(t); const b = box(async () => true, a.store); assert.deepEqual(b.o.told, [t]); await b.o.add({ what: 'goal', category: 'Bills' }); assert.equal(b.o.told.length, 1); await b.o.add({ ...LIMIT, start: LIMIT.start + 31, limit: 200 }); assert.deepEqual(b.o.told, [t], 'a limit for the month after says nothing about this one'); await b.o.add({ ...LIMIT, limit: 260 }); assert.equal(b.o.told.length, 0); a.o.seen(); assert.equal(a.store.get('told'), null);
  const c = box(async () => true); c.o.tell(t); await c.o.add({ ...LIMIT, start: LIMIT.start - 31 }); assert.equal(c.o.told.length, 0, 'one from the month before on covers it');
});

// ── the order ───────────────────────────────────────────────────────────────

test('of two answers for the same shop the earlier one is not sent again and does not hold up the later, and when that is turned down nothing of the earlier one stays', async () => {
  for (const last of ['saved', 'refused']) {
    let fail; const sent = [], a = box(async () => true); a.o.send = async (what, list) => { sent.push([what, list.map(c => c.category ?? c.of)]); if (sent.length === 1) return new Promise((_, no) => { fail = () => no(new BridgeError('failed', 'Service unavailable')); }); return { figures: true, refused: last === 'refused' && what === 'shop' ? [{ id: list[0].id, text: 'No.' }] : [] }; };
    const p = a.o.add(shop('KORTA', 'Transport')); await tick(); const first = a.o.list[0].id; a.o.add(shop('KORTA', 'Health')); assert.equal(a.o.open.length, 2, 'the first one is on its way'); fail(); await p; assert.deepEqual(a.o.open, []);
    assert.deepEqual(sent, [['shop', ['Transport']], ['shop', ['Health']], ...(last === 'refused' ? [['drop', [first]]] : [])]);
  }
});
test('an earlier answer that failed holds nothing up once there is a later one, unless something else that was set before that failed with it', async () => {
  let fail; const sent = [], a = box(async () => true); a.o.send = async (what, list) => { sent.push(list.map(c => c.text + ' ' + c.category)); if (sent.length === 1) return new Promise((_, no) => { fail = () => no(new BridgeError('failed', 'Service unavailable')); }); return { figures: true, refused: [] }; };
  a.o.list = [{ id: 'change-0001', at: 1, q: shop('AL MAHA', 'Bills') }]; const p = a.o.add(shop('KORTA', 'Transport')); await tick(); a.o.add(shop('KORTA', 'Health')); fail(); await p; assert.deepEqual(sent, [['AL MAHA Bills', 'KORTA Transport']]); assert.deepEqual(a.o.open, [shop('AL MAHA', 'Bills'), shop('KORTA', 'Health')]); assert.equal(await a.o.flush(), true); assert.deepEqual(sent[1], ['AL MAHA Bills', 'KORTA Health']);
});
test('a limit that waited over midnight goes before the one of the next day, because the day it was set on was measured against it', async () => {
  let up = false, t = Date.UTC(2026, 11, 28, 15); const sent = [], a = box(c => { if (!up) offline(); sent.push([c.limit, c.at]); return true; }, phone(), { now: () => t }), limit = n => ({ what: 'limit', start: 46357, limit: n });
  await a.o.add(limit(250)); t += 60000; await a.o.add(limit(260)); assert.deepEqual(a.o.open, [limit(260)], 'on the same day the last one counts'); t = Date.UTC(2026, 11, 28, 20, 1); await a.o.add(limit(270)); assert.deepEqual(a.o.changes, [{ ...limit(260), at: Date.UTC(2026, 11, 28, 15, 1) }, { ...limit(270), at: t }], 'a minute past midnight where the sheets are');
  up = true; assert.equal(await a.o.flush(), true); assert.deepEqual(sent.map(s => s[0]), [260, 270]);
});
test('names go in the order they were given: one that failed is not passed by a later one', async () => {
  let bad = true; const sent = [], a = box(async () => true); a.o.send = async (what, list) => { sent.push([what, ...list.map(c => c.text ?? c.category)]); if (bad && what === 'shop') { a.o.add(shop('AL', 'Shopping')); throw new BridgeError('failed', 'Service unavailable'); } return { figures: true, refused: [] }; };
  a.o.list = [{ id: 'change-0001', q: shop('AL MAHA', 'Transport') }, { id: 'change-0002', q: { what: 'goal', category: 'Bills' } }]; assert.equal(await a.o.flush(), false); assert.deepEqual(sent, [['shop', 'AL MAHA'], ['goal', 'Bills']]); bad = false; assert.equal(await a.o.flush(), true); assert.deepEqual(sent.at(-1), ['shop', 'AL MAHA', 'AL'], 'the first line that fits is the one that counts');
});
test('every change says when it was set, always later than the one before, and is noted as sent before it goes', async () => {
  let t = 1000; const got = [], s = phone(), a = box(async () => true, s, { now: () => t }); a.o.send = async (what, list) => { got.push(list[0].at); assert.equal(s.get('outbox').at(-1).tries, 1); return { figures: true, refused: [] }; }; await a.o.add(shop('A', 'Bills')); t = 5000; await a.o.add(shop('B', 'Bills')); t = 3000; await a.o.add(shop('C', 'Bills')); t = 9000; await a.o.add(shop('D', 'Bills')); assert.deepEqual(got, [1000, 5000, 5001, 9000]);
  s.set('outbox', [{ id: 'change-0001', at: 20000, q: shop('E', 'Bills') }]); const b = box(offline, s, { now: () => t }); await b.o.add(shop('F', 'Bills')); assert.equal(b.o.list[1].at, 20001);
});
