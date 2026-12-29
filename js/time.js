// Days and months as plain numbers. A day is counted the way Google Sheets counts it (30 Dec 1899 is 0),
// a month is year times twelve plus 0 to 11. So there are no time zones here (but for one line), and no year is special.

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DAY = 86400000, ZERO = 25569;
export const dayOf = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY) + ZERO;                       // m from 1 to 12
export const dayAt = ms => Math.floor((ms + 4 * 3600000) / DAY) + ZERO;                                 // of a moment, by the clock of the sheets
export function parts(day) { const t = new Date((day - ZERO) * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
export const weekday = day => (day + 6) % 7;                 // 0 is Sunday
export const weekOf = day => Math.floor((day - 1) / 7);      // weeks run from Sunday to Saturday

export const yearOf = k => Math.floor(k / 12);
export const monthName = k => MONTH[k % 12];
export const shortMonth = k => MON[k % 12];

/** The month a day has in the calendar, and the 1st of such a month. The sheets have a tab for each, and they write any month down as the 1st of the one it is named after. */
export const calendarMonth = day => { const p = parts(day); return p.y * 12 + p.m - 1; };
export const calendarStart = k => dayOf(yearOf(k), k % 12 + 1, 1);
/** The month a tab is named after: "Dec 2026". Null when it is not a month. */
export function monthNamed(title) { const m = /^([A-Z][a-z]{2}) (\d{4})$/.exec(title), i = m ? MON.indexOf(m[1]) : -1; return i < 0 ? null : +m[2] * 12 + i; }

/**
 * The months the budget goes by. They can start on any day from the 1st to the 28th, for example when the budget is settled, and end on the day before it.
 * Each has the name of the month most of its days lie in: one that starts on the 17th or later is named after the month it ends in, so 23 December to 22 January is January.
 * The bridge names them the same way, and a test holds the two together.
 */
export class Months {
  constructor(starts) { this.starts = Number.isInteger(starts) && starts >= 1 && starts <= 28 ? starts : 1; this.plain = this.starts === 1; this.ahead = this.starts > 16 ? 1 : 0; }      // plain: they are those of the calendar
  of(day) { const p = parts(day); return p.y * 12 + p.m - 1 + this.ahead - (p.d < this.starts ? 1 : 0); }
  first(k) { const c = k - this.ahead; return dayOf(yearOf(c), c % 12 + 1, this.starts); }
  last(k) { return this.first(k + 1) - 1; }
  days(k) { return this.first(k + 1) - this.first(k); }
  /** Which day of its month a day is, from 1. */
  nth(day) { return day - this.first(this.of(day)) + 1; }
  /** The first month that begins on this day or later, and the last one that is over with it. */
  from(day) { const k = this.of(day); return this.first(k) < day ? k + 1 : k; }
  until(day) { const k = this.of(day); return this.last(k) > day ? k - 1 : k; }
  /** From when to when a month goes, "23 Dec \u2013 22 Jan", or nothing when its name says it already. */
  range(k) { return this.plain ? '' : span(this.first(k), this.last(k)).replace(/ /g, '\u00a0'); }
}

/** 23 is "the 23rd". */
export const nth = n => `the ${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
export const dayName = day => { const p = parts(day); return `${p.d} ${MON[p.m - 1]}`; };
export const dayWords = day => { const p = parts(day); return `${p.d} ${MONTH[p.m - 1]}`; };
export const dayLong = day => `${WEEKDAY[weekday(day)]} ${dayWords(day)}`;
export const clock = minute => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
/** "15–24 Nov", or "28 Nov – 3 Dec" across two months. */
export function span(a, b) {
  const x = parts(a), y = parts(b);
  return x.m === y.m && x.y === y.y ? (x.d === y.d ? dayName(a) : `${x.d}\u2013${y.d} ${MON[y.m - 1]}`) : `${dayName(a)} \u2013 ${dayName(b)}`;
}
