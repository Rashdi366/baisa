// A button gives way while it is touched, and lets go when the touch turns into something else.
import assert from 'node:assert/strict';
import test from 'node:test';
import { showPresses } from '../js/press.js';

const page = () => { const on = {}; return { addEventListener: (t, f) => { on[t] = f; }, fire: (t, target, x = 0, y = 0, more = {}) => on[t]?.({ target, clientX: x, clientY: y, button: 0, ...more }) }; };
const button = (kind = '', disabled = false) => { const b = { dataset: {}, disabled, classList: { contains: c => c === kind } }; b.closest = () => b; return b; };
const isDown = b => 'down' in b.dataset;

test('a button shows it at once and lets go when the finger is lifted', () => {
  const p = page(), b = button(); showPresses(p);
  p.fire('pointerdown', b); assert.ok(isDown(b));
  p.fire('pointermove', b, 6, 6); assert.ok(isDown(b), 'a finger is never quite still');
  p.fire('pointerup', b); assert.ok(!isDown(b));
});

test('a scroll that begins ends it, and so does a finger that wanders off', () => {
  const p = page(), b = button(); showPresses(p);
  p.fire('pointerdown', b); p.fire('pointercancel', b); assert.ok(!isDown(b));
  p.fire('pointerdown', b); p.fire('pointermove', b, 0, 11); assert.ok(!isDown(b));
  p.fire('pointermove', b, 0, 0); assert.ok(!isDown(b), 'and it stays that way until the next touch');
});

test('a line in a list waits an instant, so a scroll does not make it flash', async () => {
  const p = page(), b = button('li'); showPresses(p);
  p.fire('pointerdown', b); assert.ok(!isDown(b)); p.fire('pointercancel', b);
  await new Promise(r => setTimeout(r, 100)); assert.ok(!isDown(b));
  p.fire('pointerdown', b); await new Promise(r => setTimeout(r, 100)); assert.ok(isDown(b)); p.fire('pointerup', b); assert.ok(!isDown(b));
});

test('what cannot be pressed shows nothing, and a second finger takes over from the first', () => {
  const p = page(), off = button('', true), a = button(), b = button(); showPresses(p);
  p.fire('pointerdown', off); assert.ok(!isDown(off));
  p.fire('pointerdown', { closest: () => null }); p.fire('pointerdown', {}); p.fire('pointerdown', a, 0, 0, { button: 2 }); assert.ok(!isDown(a));
  p.fire('pointerdown', a); p.fire('pointerdown', b); assert.ok(!isDown(a) && isDown(b));
});
