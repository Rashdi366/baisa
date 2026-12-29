// The rules of the game, all in this one file. Everything is worked out from the purchases in the sheets, so it is the same on any phone.
// Only the main card has a limit, so only the main card is played for. The one exception is the goal category, which counts on every card that the app shows.
// Nothing is won or lost on a day the sheets have not gone past yet, and no month gets stars before it is complete. So what is earned stays earned.
import { ALL, round3 } from './figures.js';
import { fmt, fmtShort } from './format.js';
import { calendarMonth, calendarStart, dayName, dayWords, monthName, parts, span, weekday, weekOf, yearOf } from './time.js';

export const WORTH = { day: 10, week: 50, star: 100 };
export const WEEK = { kept: 5, free: 4 };                 // a good week, and the week's second goal
const RUNS = [3, 7, 14], MONTH_DAYS = 15;

// ── a month against its limit ───────────────────────────────────────────────

/** { key, label, sign } for month k. The sign and the word say it too, never the colour alone. */
export function standing(f, k = f.month) {
  const total = f.total(f.main, k), limit = f.limit(k), running = k === f.month;
  if (f.lost(f.main, k)) return { key: 'warn', label: 'Not known', sign: '?' };
  if (running && !f.known(f.main, k)) return { key: 'warn', label: 'Not known yet', sign: '?' };
  if (total > top(f, k) + 1e-9) return { key: 'crit', label: 'Over the limit', sign: '\u2715' };
  if (total > limit + 1e-9) return { key: 'serious', label: 'Slightly over', sign: '!' };
  if (running ? f.cut(f.main, k) : !f.closed(f.main, k)) return { key: 'warn', label: 'Not complete', sign: '?' };
  if (running && total > pace(f, k) + 1e-9) return { key: 'warn', label: 'Ahead of pace', sign: '!' };
  return { key: 'good', label: running ? 'On plan' : 'Within the limit', sign: '\u2713' };
}
/** What an even spread of the limit would have used by a day of the month, by default the last known one. */
export const pace = (f, k = f.month, day = f.known(f.main, k)) => f.limit(k) * day / f.months.days(k);
/** The most a month may reach and still be only slightly over. */
export const top = (f, k) => round3(f.limit(k) * (1 + f.slight));

/** The months before this one, of the main card, oldest first. One of which some days are not known counts neither for nor against. */
const over = f => { const out = []; for (let k = f.first(f.main); k < f.month; k++) if (f.sound(f.main, k)) out.push(k); return out; };
/** Why nothing can be said about a month of the main card of which some days are not known. */
export function unsound(f, k, it = monthName(k)) {
  const gone = f.gone(f.main, k).map(monthName);
  return gone.length ? `the tab${gone.length > 1 ? 's' : ''} for ${gone.join(' and ')} ${gone.length > 1 ? 'are' : 'is'} missing` : `${it} began on ${dayWords(f.months.first(k))} and the sheets only on ${dayWords(f.begins(f.main))}`;
}

/** Stars of a month: 3 within the limit, 2 when slightly over, 1 for a month below the usual one before it. None before the month is complete. */
export function stars(f, k) {
  if (!f.closed(f.main, k)) return 0;
  const total = f.total(f.main, k), usual = f.usual(f.main, k);
  return total <= f.limit(k) + 1e-9 ? 3 : total <= top(f, k) + 1e-9 ? 2 : usual != null && total < usual ? 1 : 0;
}
/** For the running month: the stars still in reach, and what it takes. */
export function reachable(f) {
  const k = f.month, total = f.total(f.main, k), limit = f.limit(k), usual = f.usual(f.main, k), name = monthName(k);
  if (!f.sound(f.main, k)) return { stars: 0, text: f.lost(f.main, k) ? `Not known while ${unsound(f, k)}.` : `No stars for ${name}, because ${unsound(f, k, 'it')}.` };
  if (total <= limit + 1e-9) return { stars: 3, text: `3 stars if ${name} stays within ${fmtShort(limit)}` };
  if (total <= top(f, k) + 1e-9) return { stars: 2, text: `2 stars if it stays under ${fmtShort(top(f, k))}: ${fmt(top(f, k) - total)} left` };
  if (usual != null && total < usual) return { stars: 1, text: `1 star if it stays under your usual month, ${fmt(usual)}: ${fmt(usual - total)} left` };
  return { stars: 0, text: `No stars this month. ${monthName(k + 1)} starts fresh.` };
}

// ── a day against its share ─────────────────────────────────────────────────

/** What a day is measured against: the limit that stood on that day, and once that is passed the next star that can still be reached. */
function aim(f, k, before, day) {
  const limit = f.limit(k, day), two = round3(limit * (1 + f.slight)), usual = f.usual(f.main, k);
  if (before <= limit) return { value: limit, what: 'the limit' };
  if (before <= two) return { value: two, what: 'the two-star mark' };
  if (usual != null && usual > two && before < usual) return { value: round3(usual), what: 'your usual month' };
  return null;
}
/**
 * One line for every settled day, oldest first: what was spent, the day's share, how that was worked out (left, over so many days), and whether the day was kept.
 * Today is the last line. It is still running, and while the sheets have not got to it there is no verdict: kept is null.
 * All other days the sheets have not gone past are left out: they count neither for nor against.
 */
export function dayLog(f) {
  if (f.log) return f.log;
  const no = f.main, m = f.months, out = [], line = (k, date, before, spend) => {
    const day = m.first(k) + date - 1, a = f.sound(no, k) ? aim(f, k, before, day) : null, over = m.days(k) - date + 1, left = a ? round3(a.value - before) : 0, share = left / over;
    out.push({ day, k, spend, left, over, share, aim: a, kept: spend <= share + 1e-9, today: day === f.today });
  };
  for (let k = f.first(no); k <= f.month; k++) {
    if (!f.sound(no, k)) continue;
    let before = 0;
    f.days(no, k).forEach((spend, i) => { if (m.first(k) + i <= f.settled(no)) line(k, i + 1, before, spend); before = round3(before + spend); });
  }
  const date = m.nth(f.today), spend = f.days(no, f.month)[date - 1] || 0;
  line(f.month, date, round3(f.total(no, f.month) - spend), spend);
  if (f.reach(no) < f.today || !f.sound(no, f.month)) out[out.length - 1].kept = null;
  return (f.log = out);
}
/** The same for the goal category: free means nothing was bought in it on any card that the app shows. The days in a tab that is missing for one card say nothing about it. */
export function freeLog(f) {
  if (f.freeDays && f.freeGoal === f.goal) return f.freeDays;
  const out = [], bought = new Set(f.rows.filter(r => r.cat === f.goal && r.amt > 0).map(r => r.day));
  if (f.goal) for (let tab = calendarMonth(f.begins(ALL)); tab <= calendarMonth(f.today); tab++) {
    if (f.differs.some(d => d.rows == null && d.tab === tab)) continue;
    for (let day = Math.max(calendarStart(tab), f.begins(ALL)); day < calendarStart(tab + 1) && day <= f.today; day++) if (day <= f.settled(ALL) || (day === f.today && f.reach(ALL) === day)) out.push({ day, free: !bought.has(day), today: day === f.today });
  }
  f.freeGoal = f.goal; return (f.freeDays = out);
}

const settled = log => log.filter(x => !x.today);

/** The run up to the last day with a verdict (to), the longest one with its last day, and when runs of 3, 7 and 14 were first complete. Days in between that are not known end a run. */
export function runs(log, key) {
  let now = 0, best = 0, end = null, to = null; const first = {};
  log.forEach(x => {
    if (x[key] == null) return;
    now = !x[key] ? 0 : to === x.day - 1 ? now + 1 : 1; to = x.day;
    if (now > best) { best = now; end = x.day; }
    RUNS.forEach(n => { if (now === n && first[n] == null) first[n] = x.day; });
  });
  return { now, best, end, first, to };
}

// ── weeks, points and levels ────────────────────────────────────────────────

/** Kept days per week, from Sunday to Saturday. */
function keptPerWeek(log) { const out = new Map(); log.forEach(x => { if (x.kept) out.set(weekOf(x.day), (out.get(weekOf(x.day)) || 0) + 1); }); return out; }

/** This week and the one before. sure: days that worked out and are over. n: the same with today, if it holds. seen: how many days are over in the sheets too. */
export function thisWeek(f) {
  const a = f.today - weekday(f.today), log = dayLog(f), free = freeLog(f);
  const count = (list, key, from) => { const w = list.filter(x => x.day >= from && x.day < from + 7 && x[key] != null), hit = w.filter(x => x[key]); return { sure: settled(hit).length, n: hit.length, seen: settled(w).length }; };
  return { kept: count(log, 'kept', a), free: count(free, 'free', a), last: f.begins(f.main) > a - 7 ? null : { kept: count(log, 'kept', a - 7), free: count(free, 'free', a - 7) }, label: `Sun ${dayName(a)} \u2013 Sat ${dayName(a + 6)}` };
}

export function points(f) {
  const done = settled(dayLog(f)), kept = done.filter(x => x.kept).length, weeks = [...keptPerWeek(done).values()].filter(n => n >= WEEK.kept).length;
  const star = over(f).reduce((n, k) => n + stars(f, k), 0);
  return { kept, weeks, stars: star, total: kept * WORTH.day + weeks * WORTH.week + star * WORTH.star };
}
/** Level n starts at 150 × n × (n + 1) points: 300, 900, 1,800, 3,000, 4,500 … */
export const startOf = n => 150 * n * (n + 1);
export function level(total) { let n = 0; while (startOf(n + 1) <= total) n++; return { n, from: startOf(n), next: startOf(n + 1) }; }

// ── badges and records ──────────────────────────────────────────────────────

/** The year of a day, to stand behind it once that year is over. */
export const yearAfter = (f, day) => (parts(day).y === parts(f.today).y ? '' : ' ' + parts(day).y);
/** A day or a month as text, with its year once that is over. */
export const onDay = (f, day) => dayName(day) + yearAfter(f, day);
export const inMonth = (f, k) => monthName(k) + (yearOf(k) === yearOf(f.month) ? '' : ' ' + yearOf(k));

const keptIn = (log, k) => log.filter(x => x.k === k && x.kept).length;

/** { mark, title, got, text }: text is when it was earned, or how far it is. waiting: shops of the main card that still have no category. */
export function badges(f, waiting) {
  const done = settled(dayLog(f)), kept = runs(done, 'kept'), free = runs(settled(freeLog(f)), 'free'), goal = f.goal.toLowerCase();
  const on = day => onDay(f, day), in_ = k => inMonth(f, k);
  const run = (r, n) => (r.first[n] != null ? on(r.first[n]) : `${Math.min(r.best, n)} of ${n}`);
  const past = over(f), whole = past.filter(k => f.closed(f.main, k)), months = f.sound(f.main, f.month) ? [...past, f.month] : past, most = months.reduce((b, k) => { const n = keptIn(done, k); return n > b.n ? { n, k } : b; }, { n: 0, k: null }), fifteen = months.find(k => keptIn(done, k) >= MONTH_DAYS);
  const within = whole.find(k => stars(f, k) === 3), two = whole.find(k => whole.includes(k - 1) && stars(f, k) === 3 && stars(f, k - 1) === 3), below = whole.find(k => f.usual(f.main, k) != null && f.total(f.main, k) < f.usual(f.main, k));
  const half = months.find(k => { const day = f.months.first(k) + 14; return day <= f.settled(f.main) && f.running(f.main, k)[14] <= f.limit(k, day) * 15 / f.months.days(k) + 1e-9; });      // against the limit that stood on the 15th day
  const month = k => (k == null ? 'not yet' : in_(k));
  return [
    { mark: '\u{1F525}', title: '3 kept days in a row', got: kept.first[3] != null, text: run(kept, 3) },
    { mark: '\u26A1', title: '7 kept days in a row', got: kept.first[7] != null, text: run(kept, 7) },
    { mark: '\u{1F680}', title: '14 kept days in a row', got: kept.first[14] != null, text: run(kept, 14) },
    { mark: '\u{1F4C5}', title: `${MONTH_DAYS} kept days in one month`, got: fifteen != null, text: fifteen != null ? in_(fifteen) : `${most.n} of ${MONTH_DAYS}` },
    { mark: '\u23F1\uFE0F', title: `Under even pace on ${f.months.plain ? 'the 15th' : 'day 15'}`, got: half != null, text: half == null ? 'not yet' : on(f.months.first(half) + 14) },
    { mark: '\u{1F4C9}', title: 'A month below your usual', got: below != null, text: month(below) },
    { mark: '\u{1F947}', title: 'A month within the limit', got: within != null, text: month(within) },
    { mark: '\u270C\uFE0F', title: 'Two months within, in a row', got: two != null, text: month(two) },
    ...(goal ? [{ mark: '\u{1F331}', title: `3 days without ${goal}`, got: free.first[3] != null, text: run(free, 3) }, { mark: '\u{1F333}', title: `7 days without ${goal}`, got: free.first[7] != null, text: run(free, 7) }] : []),
    { mark: '\u{1F9F9}', title: 'Every shop sorted', got: waiting === 0, text: waiting ? `${waiting} to go` : 'for now' }
  ];
}

export function records(f) {
  const done = settled(dayLog(f)), kept = runs(done, 'kept'), past = over(f);
  const low = past.filter(k => f.closed(f.main, k)).reduce((b, k) => (b == null || f.total(f.main, k) < f.total(f.main, b) ? k : b), null), most = [...past, f.month].reduce((b, k) => { const n = keptIn(done, k); return n > b.n ? { n, k } : b; }, { n: 0, k: null });
  return [
    ['Lowest month', low == null ? '\u2013' : `${inMonth(f, low)}, ${fmt(f.total(f.main, low))}`],
    ['Longest run of kept days', kept.best ? `${kept.best}, ${span(kept.end - kept.best + 1, kept.end)}${yearAfter(f, kept.end)}` : '\u2013'],
    ['Most kept days in a month', most.n ? `${most.n}, ${inMonth(f, most.k)}` : '\u2013']
  ];
}
