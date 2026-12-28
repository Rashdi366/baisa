// The parts of the screens that belong to the game: the day's share, the two runs, the week, stars, badges and the rules in words.
import { amount, fmt, plural } from './format.js';
import { badges, dayLog, freeLog, level, onDay, points, reachable, records, runs, stars, thisWeek, WEEK, WORTH, startOf } from './rules.js';
import { notes } from './screens.js';
import { waiting } from './shops.js';
import { dateIn, dayName, MON, monthName, WEEKDAY, weekday, yearOf } from './time.js';
import { icon, markOf } from './look.js';
import { esc } from './ui.js';

const at = v => (Math.max(0, Math.min(1, v)) * 100).toFixed(2) + '%';
const starRow = (n, extra = '') => `<span class="stars" role="img" aria-label="${n} of 3 stars${extra}">${'\u2605'.repeat(n)}<i>${'\u2605'.repeat(3 - n)}</i></span>`;
const without = f => `without ${f.goal.toLowerCase()}`;

function ring(share, colour, label, size = 58) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, m = size / 2;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="${colour}" stroke-opacity=".22" stroke-width="6"/><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="${colour}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c * Math.max(0, Math.min(1, share))).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${m} ${m})"/><text x="${m}" y="${m + 5}">${label}</text></svg>`;
}
/** The last seven days as dots: filled when it worked out, open and ticked while today still runs. */
function dots(log, key, word) {
  const seven = log.slice(-7);
  return `<div class="dots" role="img" aria-label="${seven.map(x => `${WEEKDAY[weekday(x.day)]}: ${x[key] ? word : 'no'}`).join(', ')}">${seven.map(x => `<span><i class="${x[key] ? (x.today ? 'p' : 'y') : ''}">${x[key] ? '\u2713' : ''}</i>${WEEKDAY[weekday(x.day)][0]}</span>`).join('')}</div>`;
}
const bar = (label, n, of) => `<div class="goal"><div class="gt"><span>${label}</span><span>${n >= of ? '\u2713 ' : ''}${n} of ${of}</span></div><div class="pb" aria-hidden="true"><i style="width:${at(n / of)}"></i></div></div>`;

export const badge = c => { const l = level(points(c.f).total); return `<button class="pill" data-act="tab" data-v="goals" aria-label="Level ${l.n}. Open goals"><span style="color:var(--game)" aria-hidden="true">\u2605</span>Level ${l.n}</button>`; };
export const starLine = c => { const r = reachable(c.f); return `<div class="gl">${starRow(r.stars, ' in reach')}<span>${esc(r.text)}</span></div>`; };
export const starTile = (c, k) => { const n = stars(c.f, k); return ['Stars', starRow(n), c.f.lost(c.f.main, k) ? 'not known' : ['none', 'below your usual', 'slightly over', 'within the limit'][n]]; };

/** Figures from another day are about that day, not about today. */
const words = ({ f, sync }) => (sync.today ? { on: 'today', for: 'for today', of: "today's", so: 'Today', it: 'today' } : { on: `on ${dayName(f.today)}`, for: `for ${dayName(f.today)}`, of: "that day's", so: 'That day', it: 'that day' });

function todayCard(c) {
  const { f } = c, w = words(c), t = dayLog(f).at(-1), against = t.aim && t.aim.what !== 'the limit' ? ` It is measured against ${t.aim.what}, ${fmt(t.aim.value)}.` : '', date = dateIn(f.today);
  let body;
  if (f.lost(f.main, f.month)) body = `<h2>Safe to spend ${w.on}</h2><div class="sub" style="margin-top:4px">Not known, because the tab for ${monthName(f.month)} is missing.</div>`;
  else if (!t.known) body = `<h2>Safe to spend ${w.on}</h2><div class="v">${amount(t.share)}</div><div class="sub">${w.so === 'Today' ? "Today's purchases are" : 'The purchases of that day are'} not in the sheets yet.</div>`;
  else if (!t.aim) body = `<h2>Nothing left ${w.for}</h2><div class="sub" style="margin-top:4px">${monthName(f.month)} is past its last star, so only a day without spending counts as kept. ${t.spend > 0 ? `${w.so} so far: ${fmt(t.spend)}.` : `Nothing spent ${w.it} so far.`}</div>`;
  else body = `<h2>Safe to spend ${w.on}</h2><div class="v">${amount(t.share)}</div><div class="sub">${t.kept ? `Spent ${fmt(t.spend)} so far, ${fmt(t.share - t.spend)} to go.${against || ' Stay under it and the day is kept.'}` : `Spent ${fmt(t.spend)} so far, ${fmt(t.spend - t.share)} over ${w.of} share.${against}`}</div>`;
  return `<section class="card todayc">${ring(t.share > 0 ? t.spend / t.share : t.spend > 0 ? 1 : 0, t.kept ? 'var(--series)' : 'var(--serious)', date)}<div>${body}</div></section>`;
}

function runCards(c, long) {
  const { f } = c, { it } = words(c), log = dayLog(f), free = freeLog(f), kept = runs(log, 'kept'), clean = runs(free, 'free'), k = log.at(-1), z = free.at(-1), sure = runs(log.filter(x => !x.today), 'kept'), sureFree = runs(free.filter(x => !x.today), 'free');
  const spanOf = r => (r.best ? `Best: ${plural(r.best, 'day')}, up to ${onDay(f, r.end)}` : '');
  return `<div class="two">
    <section class="card strk"><div class="n"><span aria-hidden="true">\u{1F525}</span>${kept.now}</div><div class="l">kept ${kept.now === 1 ? 'day' : 'days'} in a row${long && k.today && k.kept && kept.now ? `, counting ${it} if it holds` : ''}</div>${dots(log, 'kept', 'kept')}${long ? `<div class="b">${spanOf(sure)}</div>` : ''}</section>
    <section class="card strk"><div class="n"><span aria-hidden="true">${markOf(f.goal)}</span>${clean.now}</div><div class="l">${clean.now === 1 ? 'day' : 'days'} ${esc(without(f))}${long && z?.today && z.free && clean.now ? `, counting ${it} so far` : ''}</div>${dots(free, 'free', 'yes')}${long ? `<div class="b">${spanOf(sureFree)}</div>` : ''}</section>
  </div>`;
}
function weekCard(c, long) {
  const { f } = c, w = thisWeek(f);
  return `<section class="card"><div class="ch"><h2>${c.sync.today ? 'This week' : 'That week'}</h2><span class="sub">${w.label}</span></div>${bar(`Keep ${WEEK.kept} days`, w.kept, WEEK.kept)}${bar(`${WEEK.free} days ${esc(without(f))}`, w.free, WEEK.free)}
    ${long ? `<div class="sub" style="margin-top:6px">${w.hadLast ? `Last week: ${plural(w.lastKept, 'kept day')}, ${w.lastFree} ${esc(without(f))}. ` : ''}A week with ${WEEK.kept} kept days is worth ${WORTH.week} points.</div>` : ''}</section>`;
}
export const game = c => todayCard(c) + runCards(c, true) + weekCard(c, true);

export function goals(c) {
  const { f, s } = c, p = points(f), l = level(p.total), all = badges(f, waiting(f).filter(x => x.main).length), got = all.filter(b => b.got).length, years = f.years(f.main), y = Math.max(years[0], Math.min(years.at(-1), s.year)), first = f.first(f.main);
  const map = MON.map((name, i) => {
    const k = y * 12 + i;
    if (k > f.month || k < first) return `<div class="node fut" aria-hidden="true"><b>${name}</b>${starRow(0)}</div>`;
    const n = k === f.month ? reachable(f).stars : stars(f, k), lost = f.lost(f.main, k);
    return `<button class="node s${n}${k === f.month ? ' now' : ''}" data-act="against" data-v="${k}" aria-label="${monthName(k)} ${y}: ${lost ? 'not known' : `${n} of 3 stars${k === f.month ? ' in reach' : ''}`}. Open it"><b>${name}${lost ? '?' : ''}</b>${starRow(n)}</button>`;
  }).join('');
  const turn = years.length > 1 ? `<div class="mnav" style="margin:-8px -12px -8px 0"><button data-act="year" data-v="-1" ${y <= years[0] ? 'disabled' : ''} aria-label="Earlier year">${icon('back', 20)}</button><span>${y}</span><button data-act="year" data-v="1" ${y >= years.at(-1) ? 'disabled' : ''} aria-label="Later year">${icon('fwd', 20)}</button></div>` : `<span class="sub">card ${esc(f.main)}</span>`;
  return `<div class="top"><h1 class="vt">Goals</h1><div class="sp"></div><button class="pill" data-act="sheet" data-v="rules">How it works</button></div>
  ${notes(c)}
  <section class="card lvl">${ring((p.total - l.from) / (l.next - l.from), 'var(--game)', l.n, 76)}<div><div class="n">Level ${l.n}</div><div class="sub">${fmt(p.total, 0)} points \u00b7 ${fmt(l.next - p.total, 0)} to level ${l.n + 1}</div><div class="sub" style="margin-top:4px">${plural(p.kept, 'kept day')} \u00b7 ${plural(p.weeks, 'good week')} \u00b7 ${plural(p.stars, 'star')}</div></div></section>
  ${runCards(c, false)}${weekCard(c, false)}
  <section class="card"><div class="ch"><h2>${years.length > 1 ? 'Month by month' : y + ', month by month'}</h2>${turn}</div><div class="map">${map}</div><div class="sub" style="margin-top:12px">3 stars within the limit, 2 when slightly over, 1 for a month below your usual one.</div></section>
  <section class="card"><div class="ch"><h2>Badges</h2><span class="sub">${got} of ${all.length}</span></div><ul class="bgs">${all.map(b => `<li class="bg${b.got ? '' : ' off'}"><b aria-hidden="true">${b.mark}</b><span>${esc(b.title)}</span><small>${b.got ? '<span class="vh">earned: </span>' : '<span class="vh">not yet: </span>'}${esc(b.text)}</small></li>`).join('')}</ul></section>
  <section class="card" style="padding-top:8px;padding-bottom:6px">${records(f).map(([a, b]) => `<div class="kv"><span>${a}</span><span>${esc(b)}</span></div>`).join('')}</section>`;
}

export const rulesPanel = c => `<h2 id="sheetTitle" tabindex="-1">How it works</h2><div class="sub">Everything is worked out from the purchases in your sheets, so it is the same on any phone.</div>
  <dl class="rules">
    <div><dt>Today's share</dt><dd>What is left of the limit, divided by the days left in the month. It is worked out again every morning. Once the limit is passed, it is measured against the next star that can still be reached.</dd></div>
    <div><dt>Kept day <em>${WORTH.day} points</em></dt><dd>A day on which card ${esc(c.f.main)} spent no more than that share. A day without spending always counts.</dd></div>
    <div><dt>Good week <em>${WORTH.week} points</em></dt><dd>${WEEK.kept} or more kept days between Sunday and Saturday.</dd></div>
    <div><dt>Stars for a month <em>${WORTH.star} points each</em></dt><dd>3 within the limit, 2 when slightly over (up to ${fmt(c.f.slight * 100, 0)}%), 1 for a month below your usual one.</dd></div>
    <div><dt>Day ${esc(without(c.f))}</dt><dd>Nothing bought in that category on any card. It counts towards the weekly goal and two badges.${c.choices ? ' You can choose another category in Settings.' : ''}</dd></div>
    <div><dt>Days the sheets have not reached</dt><dd>They are left out. They count neither for you nor against you.</dd></div>
    <div><dt>Level</dt><dd>A bad day never takes points away. Level 1 starts at ${fmt(startOf(1), 0)} points, level 5 at ${fmt(startOf(5), 0)}, level 6 at ${fmt(startOf(6), 0)}.</dd></div>
  </dl>`;
