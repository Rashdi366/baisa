// The parts of the screens that belong to the game: the day's share, the two runs, the week, stars, badges and the rules in words.
import { amount, fmt, plural } from './format.js';
import { badges, dayLog, freeLog, level, onDay, points, reachable, records, runs, stars, thisWeek, unsound, WEEK, WORTH, startOf } from './rules.js';
import { goesTo, notes } from './screens.js';
import { waiting } from './shops.js';
import { dayName, MON, monthName, nth, parts, WEEKDAY, weekday, yearOf } from './time.js';
import { icon, markOf } from './look.js';
import { dates, esc, head } from './ui.js';

const at = v => (Math.max(0, Math.min(1, v)) * 100).toFixed(2) + '%';
/** Three stars, n of them earned. Those of a running month are only in reach, so they are drawn as outlines. */
const starRow = (n, open = false) => `<span class="stars" role="img" aria-label="${n} of 3 stars${open ? ' in reach' : ''}">${(open ? '\u2606' : '\u2605').repeat(n)}<i>${'\u2605'.repeat(3 - n)}</i></span>`;
const without = f => `without ${f.goal.toLowerCase()}`;

function ring(share, colour, label, size = 58) {
  const r = size / 2 - 5, c = 2 * Math.PI * r, m = size / 2;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="${colour}" stroke-opacity=".22" stroke-width="6"/><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="${colour}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c * Math.max(0, Math.min(1, share))).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${m} ${m})"/><text x="${m}" y="${m + 5}">${label}</text></svg>`;
}
/** The seven days up to today as dots: filled when it worked out, open and ticked while today still runs, with a question mark when the sheets do not know the day yet. */
function dots(f, log, key, [yes, no]) {
  const seven = Array.from({ length: 7 }, (_, i) => log.find(x => x.day === f.today - 6 + i) || { day: f.today - 6 + i, today: i === 6, [key]: null }), name = x => WEEKDAY[weekday(x.day)];
  const say = x => `${name(x)}: ${x[key] == null ? 'not known yet' : (x[key] ? yes : no) + (x.today ? ' so far' : '')}`;
  return `<div class="dots" role="img" aria-label="${esc(seven.map(say).join(', '))}">${seven.map(x => `<span><i class="${x[key] == null ? 'u' : x[key] ? (x.today ? 'p' : 'y') : ''}">${x[key] == null ? '?' : x[key] ? '\u2713' : ''}</i>${name(x)[0]}</span>`).join('')}</div>`;
}
/** A goal of the week. The tick comes when enough days are over; one that counts on today says so. */
const bar = (label, { sure, n }, of, day) => `<div class="goal"><div class="gt"><span>${label}</span><span>${sure > of ? `\u2713 ${sure} days` : sure === of ? `\u2713 ${of} of ${of}` : `${n} of ${of}${n > sure ? ` with ${day}` : ''}`}</span></div><div class="pb" aria-hidden="true"><i style="width:${at(n / of)}"></i></div></div>`;

export const badge = c => { const l = level(points(c.f).total); return `<button class="pill" data-act="tab" data-v="goals" aria-label="Level ${l.n}. Open goals"><span style="color:var(--game-text)" aria-hidden="true">\u2605</span>Level ${l.n}</button>`; };
export const starLine = c => { const r = reachable(c.f); return `<div class="gl"><span aria-hidden="true">${starRow(r.stars, true)}</span><span>${esc(r.text)}</span></div>`; };
export const starTile = (c, k) => { const n = stars(c.f, k); return ['Stars', starRow(n), unknown(c.f, k) || ['none', 'below your usual', 'slightly over', 'within the limit'][n]]; };
/** Why a month has no stars, or not yet. Nothing when it is complete, or still running with all its days known. */
const unknown = (f, k) => (f.lost(f.main, k) ? 'not known' : f.cut(f.main, k) ? `known from ${dayName(f.begins(f.main))}` : k < f.month && !f.closed(f.main, k) ? 'not complete yet' : '');

/** Figures from another day are about that day, not about today. */
const words = ({ f, sync }) => (sync.today ? { on: 'today', for: 'for today', of: "Today's", so: 'Today', it: 'today' } : { on: `on ${dayName(f.today)}`, for: `for ${dayName(f.today)}`, of: "That day's", so: 'That day', it: 'that day' });

function todayCard(c) {
  const { f } = c, w = words(c), t = dayLog(f).at(-1), known = t.kept != null, against = t.aim && t.aim.what !== 'the limit' ? ` It is measured against ${t.aim.what}, ${fmt(t.aim.value)}.` : '';
  let body;
  if (!f.sound(f.main, f.month)) body = `<h2>Safe to spend ${w.on}</h2><div class="sub" style="margin-top:4px">Not known, because ${unsound(f, f.month)}.</div>`;
  else if (!t.left) body = `<h2>Nothing left ${w.for}</h2><div class="sub" style="margin-top:4px">${monthName(f.month)} ${t.aim ? `has reached ${t.aim.what}` : 'is past its last star'}, so only a day without spending counts as kept. ${!known ? missing(f) : t.spend > 0 ? `${w.so} so far: ${fmt(t.spend)}.` : `Nothing spent ${w.it} so far.`}</div>`;
  else if (!known) body = `<h2>Safe to spend ${w.on}</h2><div class="v">${amount(t.share)}</div><div class="sub">At most. ${missing(f)}</div>`;
  else body = `<h2>${t.kept ? `Safe to spend ${w.on}` : `${w.of} share was`}</h2><div class="v">${amount(t.share)}</div><div class="sub">${t.kept ? `Spent ${fmt(t.spend)} so far, ${fmt(t.share - t.spend)} to go.${against || ' Stay under it and the day is kept.'}` : `Spent ${fmt(t.spend)} so far, ${fmt(t.spend - t.share)} over it.${against}`}</div>`;
  return `<section class="card todayc">${ring(t.share > 0 ? t.spend / t.share : t.spend > 0 ? 1 : 0, t.kept === false ? 'var(--serious)' : 'var(--series)', parts(f.today).d)}<div>${body}</div></section>`;
}
const missing = f => `Purchases after ${goesTo(f, f.main)} are not in the sheets yet.`;

function runCards(c, long) {
  const { f } = c, { it } = words(c), log = dayLog(f), free = freeLog(f), over = list => list.filter(x => !x.today);
  const best = r => (long ? `<div class="b">${r.best ? `Best: ${plural(r.best, 'day')}, up to ${onDay(f, r.end)}` : ''}</div>` : '');
  /** What the run rests on: today if that still has to hold, or an earlier day when the sheets have not got to today. */
  const upTo = (r, holds) => (r.to === f.today ? (r.now ? `, counting ${it} ${holds}` : '') : r.to == null ? '' : `, up to ${onDay(f, r.to)}`);
  const one = (list, key, mark, text, holds, say) => { const r = runs(list, key); return `<section class="card strk"><div class="n"><span aria-hidden="true">${mark}</span>${r.now}</div><div class="l">${text(r.now === 1 ? 'day' : 'days')}${upTo(r, holds)}</div>${dots(f, list, key, say)}${best(runs(over(list), key))}</section>`; };
  return `<div class="two">
    ${one(log, 'kept', '\u{1F525}', d => `kept ${d} in a row`, 'if it holds', ['kept', 'not kept'])}
    ${f.goal ? one(free, 'free', markOf(f.goal), d => `${d} ${esc(without(f))}`, 'so far', [without(f), `with ${f.goal.toLowerCase()}`]) : ''}
  </div>`;
}
function weekCard(c, long) {
  const { f } = c, w = thisWeek(f), { it } = words(c), l = w.last;
  /** The last week in words. Of a week that is known only in part, it says how many days are. */
  const of = x => (x.seen < 7 ? `${x.sure} of ${plural(x.seen, 'known day')}` : `${x.sure}`);
  const last = !l ? '' : !l.kept.seen ? 'Last week is not known yet. ' : `Last week: ${l.kept.seen < 7 ? of(l.kept) + ' kept' : plural(l.kept.sure, 'kept day')}${f.goal && l.free.seen ? `, ${of(l.free)} ${esc(without(f))}` : ''}. `;
  return `<section class="card"><div class="ch"><h2>${c.sync.today ? 'This week' : 'That week'}</h2><span class="sub">${w.label}</span></div>${bar(`Keep ${WEEK.kept} days`, w.kept, WEEK.kept, it)}${f.goal ? bar(`${WEEK.free} days ${esc(without(f))}`, w.free, WEEK.free, it) : ''}
    ${long ? `<div class="sub" style="margin-top:6px">${last}A week with ${WEEK.kept} kept days is worth ${WORTH.week} points.</div>` : ''}</section>`;
}
export const game = c => todayCard(c) + runCards(c, true) + weekCard(c, true);

export function goals(c) {
  const { f, s } = c, p = points(f), l = level(p.total), all = badges(f, waiting(f).filter(x => x.main).length), got = all.filter(b => b.got).length, years = f.years(f.main), y = Math.max(years[0], Math.min(years.at(-1), s.year)), first = f.first(f.main); let odd = false;
  const map = MON.map((name, i) => {
    const k = y * 12 + i;
    if (k > f.month || k < first) return `<div class="node fut" aria-hidden="true"><b>${name}</b>${starRow(0)}</div>`;
    const now = k === f.month, n = now ? reachable(f).stars : stars(f, k), why = unknown(f, k); if (why) odd = true;
    return `<button class="node s${now ? 0 : n}${now ? ' now' : ''}" data-act="against" data-v="${k}" aria-label="${monthName(k)} ${y}: ${why || `${n} of 3 stars${now ? ' in reach' : ''}`}. Open it"><b>${name}${why ? '?' : ''}</b>${starRow(n, now)}</button>`;
  }).join('');
  const turn = years.length > 1 ? `<div class="mnav" style="margin:-8px -12px -8px 0"><button data-act="year" data-v="-1" ${y <= years[0] ? 'disabled' : ''} aria-label="Earlier year">${icon('back', 20)}</button><span>${y}</span><button data-act="year" data-v="1" ${y >= years.at(-1) ? 'disabled' : ''} aria-label="Later year">${icon('fwd', 20)}</button></div>` : `<span class="sub">card ${esc(f.main)}</span>`;
  return `<div class="top"><h1 class="vt">Goals</h1><div class="sp"></div><button class="pill" data-act="sheet" data-v="rules">How it works</button></div>
  ${notes(c)}
  <section class="card lvl">${ring((p.total - l.from) / (l.next - l.from), 'var(--game)', l.n, 76)}<div><div class="n">Level ${l.n}</div><div class="sub">${fmt(p.total, 0)} points \u00b7 ${fmt(l.next - p.total, 0)} to level ${l.n + 1}</div><div class="sub" style="margin-top:4px">${plural(p.kept, 'kept day')} \u00b7 ${plural(p.weeks, 'good week')} \u00b7 ${plural(p.stars, 'star')}</div></div></section>
  ${runCards(c, false)}${weekCard(c, false)}
  <section class="card"><div class="ch"><h2>${years.length > 1 ? 'Month by month' : y + ', month by month'}</h2>${turn}</div><div class="map">${map}</div><div class="sub" style="margin-top:12px">3 stars within the limit, 2 when slightly over, 1 for a month below your usual one.${y === yearOf(f.month) && f.sound(f.main, f.month) ? ` Those of ${monthName(f.month)}${f.months.plain ? '' : ` (${dates(f, f.month)})`} are only in reach.` : ''}${odd ? ' A question mark stands for a month that the sheets do not have in full.' : ''}</div></section>
  <section class="card"><div class="ch"><h2>Badges</h2><span class="sub">${got} of ${all.length}</span></div><ul class="bgs">${all.map(b => `<li class="bg${b.got ? '' : ' off'}"><b aria-hidden="true">${b.mark}</b><span>${esc(b.title)}</span><small>${b.got ? '<span class="vh">earned: </span>' : b.text === 'not yet' ? '' : '<span class="vh">not yet: </span>'}${esc(b.text)}</small></li>`).join('')}</ul></section>
  <section class="card" style="padding-top:8px;padding-bottom:6px">${records(f).map(([a, b]) => `<div class="kv"><span>${a}</span><span>${esc(b)}</span></div>`).join('')}</section>`;
}

/** Today's share with its own figures, so that it can be worked out from what is said. */
function example({ f, sync }) {
  const t = dayLog(f).at(-1), rule = 'What was left of the limit in the morning, divided by the days left in the month, that day included.';
  return !t.left || t.kept == null || !sync.today ? rule + ' ' : `${rule} Today: ${fmt(t.left)}${t.aim.what === 'the limit' ? '' : ` up to ${t.aim.what}`}, divided by ${t.over}, is ${fmt(t.share)}. `;
}
export const rulesPanel = c => `${head('How it works')}<div class="sub">Everything is worked out from the purchases in your sheets, so it is the same on any phone.</div>
  <dl class="rules">${c.f.months.plain ? '' : `
    <div><dt>Month</dt><dd>It runs from ${nth(c.f.months.starts)} to ${nth(c.f.months.starts - 1)}, and has the name of the month ${c.f.months.ahead ? 'it ends in' : 'it begins in'}: ${monthName(c.f.month)} is ${dates(c.f, c.f.month)}. Which day it starts on stands in the file of card ${esc(c.f.main)}, on the tab Trends.</dd></div>`}
    <div><dt>Today's share</dt><dd>${example(c)}It is worked out again every morning. Once the limit is passed, what is left up to the next star counts instead. A new limit counts from the day it is set, so it never changes the days before.</dd></div>
    <div><dt>Kept day <em>${WORTH.day} points</em></dt><dd>A day on which card ${esc(c.f.main)} spent no more than that share. A day without spending always counts.</dd></div>
    <div><dt>Good week <em>${WORTH.week} points</em></dt><dd>${WEEK.kept} or more kept days between Sunday and Saturday.</dd></div>
    <div><dt>Stars for a month <em>${WORTH.star} points each</em></dt><dd>3 within the limit, 2 when slightly over (up to ${fmt(c.f.slight * 100, 0)}%), 1 for a month below your usual one.</dd></div>
    ${c.f.goal ? `<div><dt>Day ${esc(without(c.f))}</dt><dd>Nothing bought in that category on any card in the app. It counts towards the weekly goal and two badges. You can choose another category in Settings.</dd></div>` : ''}
    <div><dt>Days the sheets have not reached</dt><dd>They count neither for you nor against you. A day counts once the sheets have gone past it, and a month gets its stars once it is complete.</dd></div>
    <div><dt>Level</dt><dd>A bad day never takes points away. Level 1 starts at ${fmt(startOf(1), 0)} points, level 5 at ${fmt(startOf(5), 0)}, level 6 at ${fmt(startOf(6), 0)}.</dd></div>
  </dl>`;
