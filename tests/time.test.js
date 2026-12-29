import assert from 'node:assert/strict';
import test from 'node:test';
import * as t from '../js/time.js';

test('days are counted the way Google Sheets counts them', () => {
  assert.equal(t.dayOf(1899, 12, 31), 1); assert.equal(t.dayOf(2026, 12, 28), 46384); assert.equal(t.dayOf(2024, 2, 29), 45351);
  assert.deepEqual(t.parts(46384), { y: 2026, m: 12, d: 28 });
  for (let d = 45000; d < 47500; d++) { const p = t.parts(d); assert.equal(t.dayOf(p.y, p.m, p.d), d); assert.equal(t.weekday(d), new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()); }
});

test('months run on over the turn of the year', () => {
  const k = t.calendarMonth(t.dayOf(2026, 12, 31)), m = new t.Months(1);
  assert.equal(t.monthName(k), 'December'); assert.equal(t.monthName(k + 1), 'January'); assert.equal(t.yearOf(k + 1), 2027); assert.equal(t.calendarStart(k + 1), t.dayOf(2027, 1, 1));
  assert.equal(m.days(2028 * 12 + 1), 29); assert.equal(m.days(2027 * 12 + 1), 28); assert.equal(m.nth(t.dayOf(2027, 1, 3)), 3);
});

test('a month that starts on the 23rd runs to the 22nd and has the name of the month it ends in', () => {
  const m = new t.Months(23), jan = 2027 * 12, D = t.dayOf; assert.equal(m.plain, false); assert.equal(m.of(D(2026, 12, 22)), jan - 1); assert.equal(m.of(D(2026, 12, 23)), jan); assert.equal(m.of(D(2027, 1, 22)), jan); assert.equal(m.of(D(2027, 1, 23)), jan + 1);
  assert.deepEqual([m.first(jan), m.last(jan), m.days(jan)], [D(2026, 12, 23), D(2027, 1, 22), 31]); assert.equal(t.monthName(m.of(D(2026, 12, 29))) + ' ' + t.yearOf(m.of(D(2026, 12, 29))), 'January 2027'); assert.equal(m.range(jan), '23\u00a0Dec\u00a0\u2013\u00a022\u00a0Jan', 'and it never breaks');
  assert.deepEqual([m.nth(D(2026, 12, 23)), m.nth(D(2026, 12, 31)), m.nth(D(2027, 1, 1)), m.nth(D(2027, 1, 22))], [1, 9, 10, 31]); assert.deepEqual([2027, 2028].map(y => m.days(y * 12 + 2)), [28, 29], '23 February to 22 March, also in a leap year'); assert.equal(m.days(2027 * 12 + 1), 31, '23 January to 22 February');
  assert.deepEqual([m.from(D(2026, 1, 1)), m.from(D(2026, 1, 23)), m.until(D(2026, 4, 30)), m.until(D(2026, 5, 22))], [2026 * 12 + 1, 2026 * 12 + 1, 2026 * 12 + 3, 2026 * 12 + 4], 'only months that lie in between with all their days');
});
test('whatever day it starts on, every day is in one month, and the months follow each other', () => {
  for (let starts = 1; starts <= 28; starts++) {
    const m = new t.Months(starts); let k = m.of(45290), n = m.nth(45290);
    for (let d = 45290; d < 46800; d++) {                                                                     // from the end of 2023 to the spring of 2028, day by day
      if (t.parts(d).d === starts && d > 45290) { k++; n = 1; }
      assert.equal(m.of(d), k); assert.equal(m.nth(d), n); assert.ok(m.first(k) <= d && d <= m.last(k)); if (n === 1) assert.equal(m.first(k), d); n++;
    }
    for (let k = 2024 * 12; k < 2028 * 12; k++) { assert.equal(m.last(k) + 1, m.first(k + 1)); assert.equal(m.days(k), m.last(k) - m.first(k) + 1); let own = 0; for (let d = m.first(k); d <= m.last(k); d++) if (t.calendarMonth(d) === k) own++; assert.ok(own >= 13, `${starts}: ${own} days of ${t.monthName(k)}`); assert.equal(m.range(k) === '', starts === 1); }
  }
  assert.deepEqual([1, 2, 16, 17, 28].map(s => t.monthName(new t.Months(s).of(t.dayOf(2026, 5, 28)))), ['May', 'May', 'May', 'June', 'June']);
});
test('a start that cannot be is the 1st', () => { for (const odd of [undefined, null, 0, 29, 31, -3, 1.5, '23', NaN, true]) { const m = new t.Months(odd); assert.equal(m.starts, 1); assert.equal(m.plain, true); assert.equal(m.of(t.dayOf(2026, 12, 31)), 2026 * 12 + 11); } });
test('the 1st, the 2nd, the 3rd and so on', () => { assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 20, 21, 22, 23, 24, 28].map(t.nth), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '20th', '21st', '22nd', '23rd', '24th', '28th'].map(x => 'the ' + x)); });

test('weeks run from Sunday to Saturday', () => {
  const sunday = t.dayOf(2026, 12, 27); assert.equal(t.weekday(sunday), 0);
  for (let i = 0; i < 7; i++) assert.equal(t.weekOf(sunday + i), t.weekOf(sunday)); assert.equal(t.weekOf(sunday - 1), t.weekOf(sunday) - 1); assert.equal(t.weekOf(sunday + 7), t.weekOf(sunday) + 1);
});

test('dates in words', () => {
  assert.equal(t.dayLong(46384), 'Monday 28 December'); assert.equal(t.clock(65), '01:05'); assert.equal(t.clock(1439), '23:59');
  assert.equal(t.span(t.dayOf(2026, 11, 15), t.dayOf(2026, 11, 24)), '15–24 Nov'); assert.equal(t.span(t.dayOf(2026, 12, 30), t.dayOf(2027, 1, 2)), '30 Dec – 2 Jan'); assert.equal(t.span(46384, 46384), '28 Dec');
});
