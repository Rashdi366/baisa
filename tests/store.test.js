import assert from 'node:assert/strict';
import test from 'node:test';
import { store } from '../js/store.js';

function fakeBox(limit = Infinity) {
  const m = new Map();
  return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => (m.has(k) ? m.get(k) : null), removeItem: k => m.delete(k), setItem(k, v) { if (String(v).length > limit) throw new Error('QuotaExceededError'); m.set(k, String(v)); } };
}

test('keeps, returns and removes, and leaves the things of other pages alone', () => {
  globalThis.localStorage = fakeBox(); localStorage.setItem('other', 'x');
  assert.equal(store.get('pair'), null);
  assert.equal(store.set('pair', { id: 'a', n: [1, 2] }), true); assert.deepEqual(store.get('pair'), { id: 'a', n: [1, 2] });
  store.set('opened', { first: 1 }); assert.deepEqual(store.names().sort(), ['opened', 'pair']);
  store.clear(); assert.deepEqual(store.names(), []); assert.equal(localStorage.getItem('other'), 'x');
});

test('says so when something could not be kept', () => {
  globalThis.localStorage = fakeBox(10); assert.equal(store.set('big', 'x'.repeat(50)), false); assert.equal(store.get('big'), null);
  localStorage.setItem('baisa.torn', '{"a":'); assert.equal(store.get('torn'), null);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  assert.equal(store.set('a', 1), false); assert.equal(store.get('a'), null); assert.deepEqual(store.names(), []); store.remove('a'); store.clear();
  delete globalThis.localStorage;
});
