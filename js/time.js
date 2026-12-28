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

export const monthOf = day => { const p = parts(day); return p.y * 12 + p.m - 1; };
export const yearOf = k => Math.floor(k / 12);
export const firstDay = k => dayOf(yearOf(k), k % 12 + 1, 1);
export const daysIn = k => firstDay(k + 1) - firstDay(k);
export const dateIn = day => day - firstDay(monthOf(day)) + 1;       // the 28 of 28 December

export const monthName = k => MONTH[k % 12];
/** The month a tab is named after: "Dec 2026". Null when it is not a month. */
export function monthNamed(title) { const m = /^([A-Z][a-z]{2}) (\d{4})$/.exec(title), i = m ? MON.indexOf(m[1]) : -1; return i < 0 ? null : +m[2] * 12 + i; }
export const shortMonth = k => MON[k % 12];
export const dayName = day => { const p = parts(day); return `${p.d} ${MON[p.m - 1]}`; };
export const dayLong = day => { const p = parts(day); return `${WEEKDAY[weekday(day)]} ${p.d} ${MONTH[p.m - 1]}`; };
export const clock = minute => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
/** "15–24 Nov", or "28 Nov – 3 Dec" across two months. */
export function span(a, b) {
  const x = parts(a), y = parts(b);
  return x.m === y.m && x.y === y.y ? (x.d === y.d ? dayName(a) : `${x.d}\u2013${y.d} ${MON[y.m - 1]}`) : `${dayName(a)} \u2013 ${dayName(b)}`;
}
