// The rules of the game, all in this one file. Everything is worked out from the purchases in the sheets, so it is the same on any phone.
// Only the main card has a limit, so only the main card is played for. The one exception is the goal category, which counts on every card.
import { ALL, round3 } from './figures.js';
import { fmt, fmtShort } from './format.js';
import { dateIn, dayName, daysIn, firstDay, monthName, monthOf, span, weekday, weekOf, yearOf } from './time.js';

export const WORTH = { day: 10, week: 50, star: 100 };
export const WEEK = { kept: 5, free: 4 };                 // a good week, and the week's second goal
const RUNS = [3, 7, 14], MONTH_DAYS = 15;

// ── a month against its limit ───────────────────────────────────────────────

/** { key, label, sign } for month k. The sign and the word say it too, never the colour alone. */
export function standing(f, k = f.month) {
  const total = f.total(f.main, k), limit = f.limit(k), running = k === f.month;
  if (f.lost(f.main, k)) return { key: 'warn', label: 'Not known', sign: '?' };
  if (total > top(f, k) + 1e-9) return { key: 'crit', label: 'Over the limit', sign: '\u2715' };
  if (total > limit + 1e-9) return { key: 'serious', label: 'Slightly over', sign: '!' };
  if (running && total > pace(f, k) + 1e-9) return { key: 'warn', label: 'Ahead of pace', sign: '!' };
  return { key: 'good', label: running ? 'On plan' : 'Within the limit', sign: '\u2713' };
}
/** What an even spread of the limit would have used by a day of the month, by default the last known one. */
export const pace = (f, k = f.month, day = f.known(f.main, k)) => f.limit(k) * day / daysIn(k);
/** The most a month may reach and still be only slightly over. */
export const top = (f, k) => round3(f.limit(k) * (1 + f.slight));

/** Finished months of the main card, oldest first. One whose tab is missing counts neither for nor against. */
const over = f => { const out = []; for (let k = f.first(f.main); k < f.month; k++) if (!f.lost(f.main, k)) out.push(k); return out; };

/** Stars of a month: 3 within the limit, 2 when slightly over, 1 for a month below the usual one before it. */
export function stars(f, k) {
  if (f.lost(f.main, k)) return 0;
  const total = f.total(f.main, k), usual = f.usual(f.main, k);
  return total <= f.limit(k) + 1e-9 ? 3 : total <= top(f, k) + 1e-9 ? 2 : usual != null && total < usual ? 1 : 0;
}
/** For the running month: the stars still in reach, and what it takes. */
export function reachable(f) {
  const k = f.month, total = f.total(f.main, k), limit = f.limit(k), usual = f.usual(f.main, k), name = monthName(k);
  if (f.lost(f.main, k)) return { stars: 0, text: `Not known while the tab for ${name} is missing.` };
  if (total <= limit + 1e-9) return { stars: 3, text: `3 stars if ${name} stays within ${fmtShort(limit)}` };
  if (total <= top(f, k) + 1e-9) return { stars: 2, text: `2 stars if it stays under ${fmtShort(top(f, k))}: ${fmt(top(f, k) - total)} left` };
  if (usual != null && total < usual) return { stars: 1, text: `1 star if it stays under your usual month, ${fmt(usual)}: ${fmt(usual - total)} left` };
  return { stars: 0, text: `No stars this month. ${monthName(k + 1)} starts fresh.` };
}

// ── a day against its share ─────────────────────────────────────────────────

/** What the days are measured against: the limit, and once that is passed the next star that can still be reached. */
function aim(f, k, before) {
  const limit = f.limit(k), two = top(f, k), usual = f.usual(f.main, k);
  if (before < limit) return { value: limit, what: 'the limit' };
  if (before < two) return { value: two, what: 'the two-star mark' };
  if (usual != null && usual > two && before < usual) return { value: round3(usual), what: 'your usual month' };
  return null;
}
/**
 * One line for every day the figures reach, oldest first: what was spent, the day's share, and whether the day was kept.
 * Today is the last line. It is still running, and "known" is false while the sheets have not reached it. Unknown days in between are left out:
 * they count neither for nor against.
 */
export function dayLog(f) {
  if (f.log) return f.log;
  const out = [], line = (k, date, before, spend, known) => {
    const a = aim(f, k, before), share = a ? (a.value - before) / (daysIn(k) - date + 1) : 0, day = firstDay(k) + date - 1;
    out.push({ day, k, spend, share, aim: a, kept: spend <= share + 1e-9, today: day === f.today, known });
  };
  for (let k = f.first(f.main); k <= f.month; k++) {
    if (f.lost(f.main, k)) continue;
    let before = 0;
    f.days(f.main, k).forEach((spend, i) => { line(k, i + 1, before, spend, true); before = round3(before + spend); });
  }
  if (!out.length || out[out.length - 1].day < f.today) { line(f.month, dateIn(f.today), f.total(f.main, f.month), 0, false); if (f.lost(f.main, f.month)) Object.assign(out[out.length - 1], { kept: false, aim: null, share: 0 }); }
  return (f.log = out);
}
/** The same for the goal category: free means nothing was bought in it on any card. */
export function freeLog(f) {
  if (f.freeDays && f.freeGoal === f.goal) return f.freeDays;
  const out = [], bought = new Set(f.rows.filter(r => r.cat === f.goal && r.amt > 0).map(r => r.day)), last = f.reach(ALL);
  if (f.goal) for (let day = firstDay(f.first(ALL)); day <= last; day++) out.push({ day, free: !bought.has(day), today: day === f.today });
  f.freeGoal = f.goal; return (f.freeDays = out);
}

const finished = log => log.filter(x => !x.today);

/** The run that is going on, the longest one with its days, and when runs of 3, 7 and 14 were first complete. */
export function runs(log, key) {
  let now = 0, best = 0, end = null; const first = {};
  log.forEach(x => {
    if (!x[key]) { now = 0; return; }
    now++; if (now > best) { best = now; end = x.day; }
    RUNS.forEach(n => { if (now === n && first[n] == null) first[n] = x.day; });
  });
  return { now, best, end, first };
}

// ── weeks, points and levels ────────────────────────────────────────────────

/** Kept days per week, from Sunday to Saturday. */
function keptPerWeek(log) { const out = new Map(); log.forEach(x => { if (x.kept) out.set(weekOf(x.day), (out.get(weekOf(x.day)) || 0) + 1); }); return out; }

export function thisWeek(f) {
  const w = weekOf(f.today), a = f.today - weekday(f.today), log = dayLog(f), free = freeLog(f), n = (list, key, week) => list.filter(x => x[key] && weekOf(x.day) === week).length;
  return { kept: n(log, 'kept', w), free: n(free, 'free', w), lastKept: n(log, 'kept', w - 1), lastFree: n(free, 'free', w - 1), hadLast: free.length ? free[0].day <= a - 7 : false, label: `Sun ${dayName(a)} \u2013 Sat ${dayName(a + 6)}` };
}

export function points(f) {
  const done = finished(dayLog(f)), kept = done.filter(x => x.kept).length, weeks = [...keptPerWeek(done).values()].filter(n => n >= WEEK.kept).length;
  const star = over(f).reduce((n, k) => n + stars(f, k), 0);
  return { kept, weeks, stars: star, total: kept * WORTH.day + weeks * WORTH.week + star * WORTH.star };
}
/** Level n starts at 150 × n × (n + 1) points: 300, 900, 1,800, 3,000, 4,500 … */
export const startOf = n => 150 * n * (n + 1);
export function level(total) { let n = 0; while (startOf(n + 1) <= total) n++; return { n, from: startOf(n), next: startOf(n + 1) }; }

// ── badges and records ──────────────────────────────────────────────────────

/** A day or a month as text, with its year once that is over. */
export const onDay = (f, day) => dayName(day) + (yearOf(monthOf(day)) === yearOf(f.month) ? '' : ' ' + yearOf(monthOf(day)));
export const inMonth = (f, k) => monthName(k) + (yearOf(k) === yearOf(f.month) ? '' : ' ' + yearOf(k));

const keptIn = (log, k) => log.filter(x => x.k === k && x.kept).length;

/** { mark, title, got, text }: text is when it was earned, or how far it is. waiting: shops of the main card that still have no category. */
export function badges(f, waiting) {
  const done = finished(dayLog(f)), kept = runs(done, 'kept'), free = runs(finished(freeLog(f)), 'free'), goal = f.goal ? f.goal.toLowerCase() : 'your goal category';
  const on = day => onDay(f, day), in_ = k => inMonth(f, k);
  const run = (r, n) => (r.first[n] != null ? on(r.first[n]) : `${Math.min(r.best, n)} of ${n}`);
  const past = over(f), months = f.lost(f.main, f.month) ? past : [...past, f.month], most = months.reduce((b, k) => { const n = keptIn(done, k); return n > b.n ? { n, k } : b; }, { n: 0, k: null }), fifteen = months.find(k => keptIn(done, k) >= MONTH_DAYS);
  const within = past.find(k => stars(f, k) === 3), two = past.find(k => past.includes(k - 1) && stars(f, k) === 3 && stars(f, k - 1) === 3), below = past.find(k => f.usual(f.main, k) != null && f.total(f.main, k) < f.usual(f.main, k));
  const half = months.find(k => (k < f.month || dateIn(f.today) > 15) && f.known(f.main, k) >= 15 && f.running(f.main, k)[14] <= pace(f, k, 15) + 1e-9);
  const month = k => (k == null ? 'not yet' : in_(k));
  return [
    { mark: '\u{1F525}', title: '3 kept days in a row', got: kept.first[3] != null, text: run(kept, 3) },
    { mark: '\u26A1', title: '7 kept days in a row', got: kept.first[7] != null, text: run(kept, 7) },
    { mark: '\u{1F680}', title: '14 kept days in a row', got: kept.first[14] != null, text: run(kept, 14) },
    { mark: '\u{1F4C5}', title: `${MONTH_DAYS} kept days in one month`, got: fifteen != null, text: fifteen != null ? in_(fifteen) : `${most.n} of ${MONTH_DAYS}` },
    { mark: '\u23F1\uFE0F', title: 'Under even pace on the 15th', got: half != null, text: half == null ? 'not yet' : on(firstDay(half) + 14) },
    { mark: '\u{1F4C9}', title: 'A month below your usual', got: below != null, text: month(below) },
    { mark: '\u{1F947}', title: 'A month within the limit', got: within != null, text: month(within) },
    { mark: '\u270C\uFE0F', title: 'Two months within, in a row', got: two != null, text: month(two) },
    { mark: '\u{1F331}', title: `3 days without ${goal}`, got: free.first[3] != null, text: run(free, 3) },
    { mark: '\u{1F333}', title: `7 days without ${goal}`, got: free.first[7] != null, text: run(free, 7) },
    { mark: '\u{1F9F9}', title: 'Every shop sorted', got: waiting === 0, text: waiting ? `${waiting} to go` : 'done' }
  ];
}

export function records(f) {
  const done = finished(dayLog(f)), kept = runs(done, 'kept'), past = over(f);
  const low = past.reduce((b, k) => (b == null || f.total(f.main, k) < f.total(f.main, b) ? k : b), null), most = [...past, f.month].reduce((b, k) => { const n = keptIn(done, k); return n > b.n ? { n, k } : b; }, { n: 0, k: null });
  return [
    ['Lowest month', low == null ? '\u2013' : `${inMonth(f, low)}, ${fmt(f.total(f.main, low))}`],
    ['Longest run of kept days', kept.best ? `${kept.best}, ${span(kept.end - kept.best + 1, kept.end)}${yearOf(monthOf(kept.end)) === yearOf(f.month) ? '' : ' ' + yearOf(monthOf(kept.end))}` : '\u2013'],
    ['Most kept days in a month', most.n ? `${most.n}, ${inMonth(f, most.k)}` : '\u2013']
  ];
}
