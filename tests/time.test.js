import assert from 'node:assert/strict';
import test from 'node:test';
import * as t from '../js/time.js';

test('days are counted the way Google Sheets counts them', () => {
  assert.equal(t.dayOf(1899, 12, 31), 1); assert.equal(t.dayOf(2026, 12, 28), 46384); assert.equal(t.dayOf(2024, 2, 29), 45351);
  assert.deepEqual(t.parts(46384), { y: 2026, m: 12, d: 28 });
  for (let d = 45000; d < 47500; d++) { const p = t.parts(d); assert.equal(t.dayOf(p.y, p.m, p.d), d); assert.equal(t.weekday(d), new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()); }
});

test('months run on over the turn of the year', () => {
  const k = t.monthOf(t.dayOf(2026, 12, 31));
  assert.equal(t.monthName(k), 'December'); assert.equal(t.monthName(k + 1), 'January'); assert.equal(t.yearOf(k + 1), 2027); assert.equal(t.firstDay(k + 1), t.dayOf(2027, 1, 1));
  assert.equal(t.daysIn(2028 * 12 + 1), 29); assert.equal(t.daysIn(2027 * 12 + 1), 28); assert.equal(t.dateIn(t.dayOf(2027, 1, 3)), 3);
});

test('weeks run from Sunday to Saturday', () => {
  const sunday = t.dayOf(2026, 12, 27); assert.equal(t.weekday(sunday), 0);
  for (let i = 0; i < 7; i++) assert.equal(t.weekOf(sunday + i), t.weekOf(sunday)); assert.equal(t.weekOf(sunday - 1), t.weekOf(sunday) - 1); assert.equal(t.weekOf(sunday + 7), t.weekOf(sunday) + 1);
});

test('dates in words', () => {
  assert.equal(t.dayLong(46384), 'Monday 28 December'); assert.equal(t.clock(65), '01:05'); assert.equal(t.clock(1439), '23:59');
  assert.equal(t.span(t.dayOf(2026, 11, 15), t.dayOf(2026, 11, 24)), '15–24 Nov'); assert.equal(t.span(t.dayOf(2026, 12, 30), t.dayOf(2027, 1, 2)), '30 Dec – 2 Jan'); assert.equal(t.span(46384, 46384), '28 Dec');
});
