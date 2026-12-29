// What the screens show. Every function returns markup; charts are drawn afterwards, when their place on the page exists (c.after).
import { ALL, nameless, round3, sum, TO_CONFIRM } from './figures.js';
import { amount, fmt, fmtShort, nice, niceHtml, plural } from './format.js';
import { colourOf, icon, tile, markOf } from './look.js';
import { dayChart, lineChart, yearChart } from './charts.js';
import { pace, standing, yearAfter } from './rules.js';
import { heard, sentence, sortThese, toSort, unsaved } from './set.js';
import { clock, dayLong, dayName, dayWords, monthName, shortMonth, span, WEEKDAY, weekday, yearOf } from './time.js';
import { $, esc } from './ui.js';

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const allCards = f => (f.cards.length === 2 ? 'Both cards' : `All ${NUMBER[f.cards.length] || f.cards.length} cards`);
export const scopeName = (f, scope) => (scope === ALL ? allCards(f) : 'Card ' + scope);
/** Whose figures Trends shows. When the main card is the only one in the app, always that one. */
const whose = ({ f, s }) => (s.part === 'limit' || !f.several ? f.main : s.scope);
export const byNewest = (a, b) => b.day - a.day || b.minute - a.minute || b.i - a.i;

const pill = s => `<span class="status ${s.key}" style="--st:var(--${s.key})"><i aria-hidden="true">${s.sign}</i>${s.label}</span>`;
const gear = `<button class="iconbtn" data-act="sheet" data-v="settings" aria-label="Settings">${icon('gear')}</button>`;
const swatch = (cls, label) => `<span><svg width="18" height="8" aria-hidden="true"><line x1="1" y1="4" x2="17" y2="4" class="${cls}"/></svg>${esc(label)}</span>`;
const tiles = list => `<div class="tiles">${list.map(t => `<div class="tl"><small>${t[0]}</small><b>${t[1]}</b><em>${t[2]}</em></div>`).join('')}</div>`;

/** One purchase as a line that opens its sheet. day: said in front, where no heading names the day. */
export const purchase = (f, r, day = '') => `<button class="li" data-act="buy" data-v="${esc(r.id)}">${tile(r.cat)}<span class="tx"><span class="nm">${niceHtml(f.nameOf(r.shop))}</span><span class="ds">${day ? day + ' \u00b7 ' : ''}${esc(r.cat)} \u00b7 ${esc(r.card)}${r.minute && !day ? ' \u00b7 ' + clock(r.minute) : ''}</span></span><span class="am">${amount(r.amt, { list: true })}</span></button>`;

/** "Today" and "Yesterday", as long as the figures are today's. Those from another day get the date. */
const near = (c, day) => (c.sync.today && ['Today', 'Yesterday'][c.f.today - day]) || '';

/** Purchases under the day they were made on, with the day's total. */
export function byDay(c, rows) {
  const { f } = c, days = [];
  rows.forEach(r => { let d = days[days.length - 1]; if (!d || d.day !== r.day) days.push(d = { day: r.day, rows: [] }); d.rows.push(r); });
  return days.map(d => `<h2 class="dh"><span>${near(c, d.day) || WEEKDAY[weekday(d.day)] + ' ' + dayName(d.day) + yearAfter(f, d.day)}</span><span>${fmt(sum(d.rows.map(r => r.amt)))}</span></h2><section class="card dcard">${d.rows.map(r => purchase(f, r)).join('')}</section>`).join('');
}

const when = sync => `${sync.today ? '' : sync.day + ', '}${sync.time}`;
/** How fresh the figures are. If they could not be renewed, the reason stands at the top of the screen. */
export function freshness(c) {
  const { f, sync } = c, lines = [sync.state === 'busy' ? 'Updating\u2026' : `${sync.failed ? 'As of' : 'Updated'} ${when(sync)}`];
  lines.push(sync.problem && !sync.failed ? sync.problem : `sheets read up to ${dayName(f.reach(ALL))}`);
  return `<button class="fresh" data-act="refresh" aria-label="${esc(lines.join(', '))}. Update now">${icon('sync', 14)}<span>${esc(lines.join(' \u00b7 '))}</span></button>`;
}

const note = (text, more = '') => `<div class="note bad" role="status">${esc(text)}${more}</div>`;
/** Figures that could not be renewed, or that are from another day, must not pass for today's. Nothing is said while the first try is still under way. */
const age = sync => (sync.failed || !(sync.today || sync.state === 'busy') ? `These figures are from ${when(sync)}.` : '');
function aged({ sync }) {
  const from = age(sync), trying = sync.state === 'busy';
  if (!from) return '';
  if (sync.refused) return note(`${sync.problem} ${from}`, '<div class="btns"><button class="btn pri" data-act="newcode">Enter a new code</button></div>');
  return `<div class="note ask${sync.today ? '' : ' bad'}" role="status"><span>${esc(`${sync.failed ? sync.problem + ' ' : ''}${from}`)}</span><button class="btn" data-act="refresh" ${trying ? 'disabled' : ''}>${trying ? 'Trying\u2026' : 'Try again'}</button></div>`;
}
/** How far the sheets go, as text: the day, and the time when the email script last wrote into them, should that have been on that very day. A round that finds nothing new leaves no time behind. */
export function goesTo(f, scope = ALL) { const day = f.reach(scope), last = f.status.update; return dayName(day) + (last != null && Math.floor(last) === day ? ', ' + clock(Math.min(1439, Math.round((last - day) * 1440))) : ''); }
/** What the owner has to know before looking at any figure. It stands at the top of every screen: first what became of the own changes, then how old the figures are. In the first hour of a day the script may simply not have run yet. */
export function notes(c) {
  const { f } = c, kept = unsaved(c, age(c.sync)), { update, problem } = f.status, reach = f.reach(ALL), out = [], unsure = f.cards.filter(x => x.unsure).map(x => x.no), one = unsure.length === 1;
  if (f.today - reach > (f.minute < 60 ? 1 : 0)) {
    const sure = f.cards.filter(x => !x.unsure), late = sure.filter(x => x.to < f.today).map(x => x.no), ran = update == null ? null : Math.floor(update);
    out.push(`${late.length && late.length < sure.length ? `The sheet${late.length === 1 ? '' : 's'} of card${late.length === 1 ? '' : 's'} ${late.join(', ')} ${late.length === 1 ? 'goes' : 'go'}` : 'The sheets go'} up to ${goesTo(f)} only, so later purchases are missing here.${ran != null && ran !== reach && ran < f.today ? ` The email script last ran on ${dayName(ran)}.` : ''}${problem && problem !== 'None' ? ` The email script says: ${sentence(problem)}` : ''}`);
  }
  if (unsure.length) out.push(`The sheet${one ? '' : 's'} of card${one ? '' : 's'} ${unsure.join(', ')} ${one ? 'does' : 'do'} not say up to which day ${one ? 'it is' : 'they are'} complete, so the last purchase counts as that day.`);
  return heard(c) + (kept || aged(c)) + out.map(t => note(t)).join('');
}
/** The tabs in which a sheet says something else than its purchases do: two in full, and how many more there are. When months do not go by the calendar, it says that a tab is meant and not a month. */
function unlike(f, list) {
  const [tab, more] = f.months.plain ? ['', 'more month'] : ['tab ', 'more tab'], say = d => {
    const own = typeof d.sheet === 'number' ? fmt(d.sheet) : d.sheet;
    return d.rows == null ? `Card ${d.card} has no tab for ${d.month}, although its Summary lists that month${typeof d.sheet === 'number' ? ` with ${own}` : ''}. The app has to leave it out.` : `Card ${d.card}, ${tab}${d.month}: the purchases add up to ${fmt(d.rows)}, but the sheet's own total says ${own}.`;
  };
  return list.slice(0, 2).map(d => note(say(d))).join('') + (list.length > 2 ? note(`${plural(list.length - 2, more)} ${list.length === 3 ? 'does' : 'do'} not match either.`) : '');
}

// ── Today ───────────────────────────────────────────────────────────────────

/** Where an even pace would be: today, or on the last day the sheets reach. */
const evenBy = ({ f, sync }, known) => 'Even pace' + (sync.today && known === f.months.nth(f.today) ? ' today' : known ? ` by ${dayName(f.months.first(f.month) + known - 1)}` : '');
/** From when to when a month goes, on a line of its own, when its name does not say it. */
const range = (f, k) => (f.months.plain ? '' : `<div class="cap">${f.months.range(k)}</div>`);

function hero(c) {
  const { f } = c, k = f.month, no = f.main, limit = f.limit(), spent = f.total(no, k), left = round3(limit - spent), over = left < 0, st = standing(f), known = f.known(no, k), m = f.months, even = round3(pace(f)), p = fmt(Math.abs(left)).split('.'), gone = f.gone(no, k).map(monthName).join(' or ');
  const top = `<div class="hl"><div><span class="sub">Card ${esc(no)} \u00b7 ${monthName(k)}</span>${range(f, k)}</div>${pill(st)}</div>`;
  if (gone) return `<section class="hero" style="--st:var(--${st.key})" aria-label="Card ${esc(no)} in ${monthName(k)}">${top}<div class="sub" style="margin-top:10px">The file of this card has no tab for ${gone}, so it is not known what is left of the limit of ${fmtShort(limit)}.</div></section>`;
  const colour = st.key === 'good' ? 'var(--series)' : `var(--${st.key})`, at = v => (Math.max(0, Math.min(1, v || 0)) * 100).toFixed(2) + '%', rest = m.last(k) - f.today, next = f.coming();
  const meter = over
    ? `<div class="meter" style="--mc:${colour}"><div class="fill" style="width:100%"></div><div class="tick" style="left:${at(limit / spent)}"></div></div><div class="mlab"><span class="abs" style="right:${at(1 - limit / spent)};padding-right:8px">Limit ${fmt(limit)}</span></div>`
    : `<div class="meter" style="--mc:${colour}"><div class="fill" style="width:${at(spent / limit)}"></div>${rest && known ? `<div class="pace" style="left:${at(even / limit)}"></div>` : ''}</div><div class="mlab"><span>${rest && known ? `<i class="pk"></i>even pace${c.sync.today && known === m.nth(f.today) ? ' today' : ''}` : ''}</span><span>Limit ${fmt(limit)}</span></div>`;
  return `<section class="hero" style="--st:var(--${st.key})" aria-label="Card ${esc(no)} in ${monthName(k)}">
    ${top}
    <div class="big" role="img" aria-label="${fmt(Math.abs(left))} ${over ? 'over the limit' : 'left'}"><span class="amt">${p[0]}<span class="f">.${p[1]}</span></span><span class="w">${over ? 'over' : 'left'}</span></div>
    ${c.goal ? c.goal(c) : ''}
    <div aria-hidden="true">${meter}</div>
    <div class="stats"><div><small>Spent</small><b>${fmt(spent)}</b></div><div><small>${evenBy(c, known)}</small><b>${known ? fmt(even) : '\u2013'}</b></div><div><small>Days left</small><b>${rest}</b></div></div>
    <div class="btns"><button class="btn" data-act="sheet" data-v="limit">Set limit</button><button class="btn pri" data-act="trend" data-v="limit">See the trend</button></div>
    ${f.cut(no, k) ? `<div class="sub" style="margin-top:10px">The sheets begin on ${dayWords(f.begins(no))}. What was spent from ${dayWords(m.first(k))} until then is not in them.</div>` : ''}
    ${next ? `<div class="sub" style="margin-top:10px">A new limit of ${fmt(next[1])} starts on ${dayWords(m.first(next[0]))}.</div>` : ''}
  </section>`;
}

function everything(c) {
  const { f } = c, all = f.total(ALL, f.month), usual = f.known(ALL, f.month) ? f.usual(ALL) : null;
  return `<section class="card" style="padding:6px 16px"><button class="li" data-act="trend" data-v="all"><span class="tile" style="--c:var(--series)" aria-hidden="true">${icon('card', 20)}</span><span class="tx"><span class="nm">${allCards(f)}</span><span class="ds">${usual ? `${fmt(Math.abs(all - usual))} ${all > usual ? 'above' : 'below'} average` : monthName(f.month)}</span></span><span class="am">${amount(all)}</span>${icon('fwd', 18)}</button></section>`;
}

export function today(c) {
  const { f, sync } = c, latest = f.rows.slice().sort(byNewest).slice(0, 4), day = r => { const d = near(c, r.day); return d === 'Today' && r.minute ? d + ' ' + clock(r.minute) : d || dayName(r.day); };
  return `<div class="top"><div><div class="sub">${dayLong(f.today)}${sync.today || sync.failed || sync.state !== 'busy' ? '' : ' \u00b7 updating\u2026'}</div><h1 class="vt">Today</h1></div><div class="sp"></div>${c.badge ? c.badge(c) : ''}${gear}</div>
  ${notes(c)}${unlike(f, f.differs)}
  ${hero(c)}
  ${c.game ? c.game(c) : ''}
  ${toSort(c)}
  ${f.several ? everything(c) : ''}
  ${latest.length ? `<section class="card" style="padding:10px 16px 6px"><div class="ch"><h2>Latest</h2><button class="lk" data-act="all" aria-label="See all purchases">See all</button></div>${latest.map(r => purchase(f, r, day(r))).join('')}</section>` : ''}
  ${freshness(c)}`;
}

// ── Trends ──────────────────────────────────────────────────────────────────

/** The panel that takes the place of the heading while a finger is on the chart. */
const READOUT = '<div class="readout" aria-live="polite"><div><div class="ro-date"></div><div class="ro-day"></div></div><div class="tot"><span class="amt"><span class="ro-i"></span><span class="f ro-f"></span></span><div class="cap ro-cap"></div><div class="cap ro-x"></div></div></div>';
function readout(card, r) {
  card.classList.toggle('scrub', !!r);
  if (!r) return;
  const p = r.big == null ? ['\u2013', ''] : fmt(r.big).split(/(?=\.)/), put = (s, t) => { $('.readout ' + s, card).textContent = t; };
  put('.ro-date', r.date); put('.ro-day', r.day); put('.ro-i', p[0]); put('.ro-f', p[1]); put('.ro-cap', r.cap); put('.ro-x', r.x || '');
}
/** The running total of the month before, to compare with. Null when there is none, or when it is not known. */
const former = (f, no, k, cat) => (k > f.first(no) && f.sound(no, k - 1) ? f.running(no, k - 1, cat) : null);
const shortDay = day => `${WEEKDAY[weekday(day)].slice(0, 3)} ${dayName(day)}`;
/** What the chart says about a day before the sheets begin. Nothing about any other. */
const blank = (f, no, day) => (day < f.begins(no) ? { date: shortDay(day), day: 'Not in the sheets', big: null, cap: `They begin on ${dayName(f.begins(no))}` } : null);

function monthCard(c) {
  const { f, s } = c, m = f.months, lim = s.part === 'limit', no = whose(c), k = s.month, n = m.days(k), first = m.first(k), last = m.last(k), running = k === f.month, limit = f.limit(k), open = !f.closed(no, k), cut = f.cut(no, k);
  const days = f.days(no, k), run = f.running(no, k), total = f.total(no, k), bars = s.chart === 'bars', known = days.length;
  const lost = f.lost(no, k), before = lim || lost ? null : former(f, no, k), ahead = lim && running && !cut && !lost && known && known < n && !bars ? round3(total / known * n) : null, from = cut ? f.begins(no) : first;
  const cap = no !== ALL && lost ? 'not known' : lim && total > limit ? `${fmt(total - limit)} above ${fmtShort(limit)}` : lim && !cut ? `${fmt(limit - total)} left of ${fmtShort(limit)}`
    : cut && !running ? `${span(from, last)} only` : open ? (known > 1 ? `${span(from, first + known - 1)} \u00b7 spent so far` : 'spent so far') : `spent in ${monthName(k)}`;
  const marks = d => [...new Set(f.list(no, k).filter(r => r.day === first + d - 1 && r.amt > 0).map(r => markOf(r.cat)))].slice(0, 5).join(' ');
  const read = d => {
    const date = shortDay(first + d - 1), none = blank(f, no, first + d - 1);
    if (none) return none;
    if (bars) return { date, day: marks(d), big: days[d - 1], cap: 'Spent that day', x: `So far ${fmt(run[d - 1])}` };
    return { date, day: `${fmt(days[d - 1])} that day ${marks(d)}`, big: run[d - 1], cap: 'Spent so far', x: lim ? `Even pace by then ${fmt(limit * d / n)}` : before && before[d - 1] != null ? `${monthName(k - 1)} by then ${fmt(before[d - 1])}` : '' };
  };
  c.after.push(() => {
    const host = $('#chart'), card = host.closest('.chartcard'), on = d => readout(card, d == null ? null : read(d)), ends = { from: dayName(first), to: dayName(last) };
    if (bars) dayChart(host, { n, days, ...ends, on });
    else lineChart(host, { n, cur: run, prev: before, limit: lim ? limit : 0, pace: lim, ahead, skip: from - first, ...ends, on });
  });
  const legend = bars ? swatch('ks', 'Spent each day') : lim ? swatch('ks', 'Spent') + (ahead != null ? swatch('kf', 'At this rate') : '') + swatch('kd', 'Even pace') : swatch('ks', monthName(k)) + (before ? swatch('kp', monthName(k - 1)) : '');
  const say = `${monthName(k)} ${yearOf(k)}${m.plain ? '' : `, ${m.range(k)}`}: ${fmt(total)} spent${lim ? `, limit ${fmtShort(limit)}, ${standing(f, k).label.toLowerCase()}` : before && before.length && known ? `. ${monthName(k - 1)} was at ${fmt(before[Math.min(known, before.length) - 1])} by the same day` : ''}${ahead != null ? `. At this rate it ends near ${fmt(ahead, 0)}` : ''}. The arrow keys read it day by day.`;
  return `<section class="card chartcard">
    <div class="chead c2${m.plain ? '' : ' dated'}">
      <div class="r"><div class="segi" role="group" aria-label="Kind of chart"><button class="${bars ? '' : 'on'}" aria-pressed="${!bars}" data-act="chart" data-v="line" aria-label="Running total">${icon('line', 18)}</button><button class="${bars ? 'on' : ''}" aria-pressed="${bars}" data-act="chart" data-v="bars" aria-label="Day by day">${icon('bars', 18)}</button></div><div class="tot">${amount(total, { currency: true })}</div></div>
      <div class="r"><div class="mnav"><button data-act="month" data-v="-1" ${k <= f.first(no) ? 'disabled' : ''} aria-label="Earlier month">${icon('back', 20)}</button><div class="mid"><h2>${shortMonth(k)} ${yearOf(k)}</h2>${range(f, k)}</div><button data-act="month" data-v="1" ${k >= f.month ? 'disabled' : ''} aria-label="Later month">${icon('fwd', 20)}</button></div><div class="tot"><div class="cap">${cap}</div>${lim ? `<div style="margin-top:6px">${pill(standing(f, k))}</div>` : ''}</div></div>
    </div>
    ${READOUT}
    <div class="chart" id="chart" tabindex="0" role="img" aria-label="${esc(say)}"></div>
    <div class="legend" aria-hidden="true">${legend}</div>
    ${unlike(f, f.differs.filter(d => (no === ALL || d.card === no) && f.touches(d, k)))}
  </section>`;
}

function limitTiles(c) {
  const { f, s } = c, m = f.months, k = s.month, no = f.main, n = m.days(k), limit = f.limit(k), run = f.running(no, k), total = f.total(no, k), known = run.length, cut = f.cut(no, k);
  if (f.lost(no, k)) return '';
  if (k === f.month) {
    const even = pace(f, k), prev = former(f, no, k), then = prev && prev.length && known ? prev[Math.min(known, prev.length) - 1] : null, ahead = known && !cut ? '\u2248 ' + fmt(total / known * n, 0) : '\u2013';
    return tiles([
      [evenBy(c, known), known ? fmt(even) : '\u2013', !known ? '' : total > even ? `${fmt(total - even)} above it` : `${fmt(even - total)} under it`],
      [then == null ? 'Month before' : `${monthName(k - 1)} by now`, then == null ? '\u2013' : fmt(then), then == null ? '' : total > then ? `${fmt(total - then)} more now` : `${fmt(then - total)} less now`],
      ['At this rate', ahead, `by ${dayName(m.last(k))}`]
    ]);
  }
  const at = run.findIndex(v => v > limit + 1e-9), even = f.usual(no, k), whole = f.closed(no, k);
  return tiles([
    [whole ? 'Finished at' : cut ? `From ${dayName(f.begins(no))}` : 'So far', fmt(total), total > limit ? `${fmt(total - limit)} over` : cut ? '' : `${fmt(limit - total)} left`],
    ['Passed the limit', at < 0 ? (whole ? 'Not passed' : cut ? 'Not known' : 'Not so far') : dayName(m.first(k) + at), at < 0 ? '' : `day ${at + 1} of ${n}`],
    c.stars ? c.stars(c, k) : ['Usual month', even == null ? '\u2013' : fmt(even), even == null ? 'the first month' : 'before this one']
  ]);
}

function listCard(c) {
  const { f, s } = c, year = s.period === 'year', no = whose(c), at = year ? s.year : s.month, shops = !year && s.list === 'shops';
  const cats = f.byCategory(no, at, year), whole = sum(cats.map(x => Math.max(0, x.amt)));
  const items = shops
    ? f.byShop(no, at).map(o => `<div class="li">${tile(o.cat)}<span class="tx"><span class="nm">${niceHtml(o.name)}</span><span class="ds">${plural(o.n, 'purchase')} \u00b7 ${esc(o.cat)}</span></span><span class="am">${amount(o.amt)}</span></div>`)
    : cats.map(o => { const inner = `${tile(o.cat)}<span class="tx"><span class="nm">${esc(o.cat)}</span><span class="ds">${plural(o.n, 'purchase')}${year && whole > 0 ? ` \u00b7 ${Math.round(Math.max(0, o.amt) / whole * 100)}%` : ''}</span></span><span class="am">${amount(o.amt)}</span>`; return year ? `<div class="li">${inner}</div>` : `<button class="li" data-act="cat" data-v="${esc(o.cat)}">${inner}${icon('fwd', 16)}</button>`; });
  if (!items.length) return `<section class="card"><div class="sub">${!year && s.month === f.month && !f.known(no, at) ? `Nothing of ${monthName(at)} has been read yet` : `Nothing spent ${year ? `in ${s.year}` : `in ${monthName(s.month)}${s.month === f.month ? ' yet' : ''}`}`}.</div></section>`;
  return `<section class="card" style="padding-bottom:8px"><div class="ch"><h2>${year ? 'Where it went in ' + s.year : 'Spending'}</h2>${year ? '' : `<button class="lk" id="lists" data-act="list" data-v="${shops ? 'cats' : 'shops'}">${shops ? 'Show categories' : 'Show shops'}</button>`}</div>
    ${(s.more ? items : items.slice(0, 5)).join('')}${items.length > 5 ? `<button class="lk" data-act="more">${s.more ? 'Fewer' : 'More'}</button>` : ''}</section>`;
}

function insights(c) {
  const { f, s } = c, lim = s.part === 'limit', no = whose(c), k = s.month, out = [], m = f.months, cats = f.byCategory(no, k), total = f.total(no, k), n = m.days(k), running = k === f.month, limit = f.limit(k), name = monthName(k), cut = f.cut(no, k), lost = f.lost(no, k);
  if (cut) out.push(`${f.begins(no) === f.begins(ALL) ? 'The sheets begin' : `The sheet of card ${no} begins`} on ${dayWords(f.begins(no))}, so what was spent from ${dayWords(m.first(k))} until then is missing here.`);
  const against = lim && limit > 0 ? limit : sum(cats.map(x => Math.max(0, x.amt)));                        // a refund makes the month smaller, not a category's share larger
  if (cats.length && cats[0].amt > 0) out.push(`${cats[0].cat} is the largest: ${fmt(cats[0].amt)}, ${Math.round(cats[0].amt / against * 100)}% of the ${lim && limit > 0 ? 'limit' : 'month'}.`);
  const rows = f.list(no, k); let big = null;
  rows.forEach(r => { if (r.amt > 0 && (!big || r.amt > big.amt)) big = r; });
  if (big) out.push(`The largest purchase is ${fmt(big.amt)}${nameless(big.shop) ? ', without a shop name,' : ` at ${nice(f.nameOf(big.shop))}`} on ${dayName(big.day)}${no === ALL ? `, card ${big.card}` : ''}.`);
  const run = f.running(no, k);
  if (lim) {
    const at = run.findIndex(v => v > limit + 1e-9), rest = m.last(k) - f.today;
    if (run.length) out.push(at >= 0 ? `The limit was passed on ${dayName(m.first(k) + at)}, day ${at + 1} of ${n}${cut || lost ? ', at the latest' : ''}.` : running && !cut && !lost ? `The limit has not been passed. ${fmt(limit - total)} is left${rest ? ` for ${plural(rest, 'more day')}` : ''}.` : f.closed(no, k) ? 'The limit was not passed.' : 'As far as the sheets go, the limit was not passed.');
    const window = []; for (let i = Math.max(f.first(no), f.month - 11); i < f.month; i++) if (f.closed(no, i)) window.push(i);
    const fits = less => window.filter(i => round3(f.total(no, i) - (less ? f.total(no, i, f.goal) / 2 : 0)) <= f.limit(i)).length;
    if (running && f.goal && fits(true) > fits(false)) out.push(`With half the ${f.goal.toLowerCase()}, ${fits(true)} of the last ${plural(window.length, 'month')} would have been within the limit, instead of ${fits(false)}.`);
  } else {
    const prev = lost ? null : former(f, no, k), d = prev ? Math.min(run.length, prev.length) : 0;
    if (d) { const diff = round3(run[run.length - 1] - prev[d - 1]); out.push(Math.abs(diff) < 0.0005 ? `The same as ${monthName(k - 1)} by the same day.` : `${fmt(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${monthName(k - 1)} by the same day.`); }
    const usual = f.usual(no, k);
    if (usual && f.closed(no, k)) out.push(Math.abs(total - usual) <= usual * 0.1 ? `${name} was about the same as a usual month (${fmt(usual)}).` : `${name} was ${fmt(Math.abs(total - usual))} ${total > usual ? 'above' : 'below'} a usual month.`);
  }
  return out.length ? `<section class="card" style="padding-bottom:8px"><div class="ch"><h2>What stands out</h2></div><ul class="ins">${out.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '';
}

/** From which day to which one a year goes, when its months do not go by the calendar. One that still runs says from when on. */
function yearRange(f, no, y) {
  if (f.months.plain) return '';
  const from = dayName(Math.max(f.months.first(y * 12), f.begins(no)));
  return `<div class="cap">${y === yearOf(f.month) ? `since ${from}` : `${from} \u2013 ${dayName(f.months.last(y * 12 + 11))}`}</div>`;
}
function yearCard(c) {
  const { f, s } = c, lim = s.part === 'limit', no = whose(c), y = s.year, years = f.years(no), base = y * 12;
  const months = Array.from({ length: 12 }, (_, i) => (base + i < f.first(no) || base + i > f.month || (no !== ALL && f.lost(no, base + i)) ? null : f.total(no, base + i))), have = months.filter(v => v != null), total = sum(have), remarks = unlike(f, f.differs.filter(d => (no === ALL || d.card === no) && months.some((_, i) => f.touches(d, base + i))));
  const head = years.length > 1 ? `<div class="mnav" style="margin-top:-6px"><button data-act="year" data-v="-1" ${y <= years[0] ? 'disabled' : ''} aria-label="Earlier year">${icon('back', 20)}</button><div class="mid"><h2 class="ro-date">${y}</h2>${yearRange(f, no, y)}</div><button data-act="year" data-v="1" ${y >= years[years.length - 1] ? 'disabled' : ''} aria-label="Later year">${icon('fwd', 20)}</button></div>` : `<div><h2 class="ro-date">${y}</h2>${yearRange(f, no, y) || `<div class="cap">${y === yearOf(f.month) ? 'so far' : ''}</div>`}</div>`;
  if (!have.length) return `<section class="card chartcard"><div class="chead sm">${head}<div class="tot"><div class="cap">not known</div></div></div>${remarks}</section>`;      // a tab is missing for every month of it so far
  const last = months.length - 1 - [...months].reverse().findIndex(v => v != null), pick = months[s.picked - 1] != null ? s.picked : last + 1, k = base + pick - 1, v = months[pick - 1], running = k === f.month;
  const usual = y === yearOf(f.month) ? f.usual(no) : f.average(no, base, base + 11), limits = months.map((m, i) => (m == null ? null : f.limit(base + i))), one = new Set(limits.filter(x => x != null)).size === 1;
  const line = lim ? (one ? { at: limits.find(x => x != null), label: 'Limit ' + fmt(limits.find(x => x != null), 0) } : { steps: limits, label: 'Limit' }) : usual ? { at: usual, label: 'Avg ' + fmt(usual, 0) } : null;
  const own = f.usual(no, k), from = f.cut(no, k) ? `from ${dayName(f.begins(no))} only` : '', note = lim ? (v > f.limit(k) ? `${fmt(v - f.limit(k))} over` : from || `${fmt(f.limit(k) - v)} left`) : from || !own ? from : Math.abs(v - own) <= own * 0.1 ? 'about a usual month' : `${fmt(Math.abs(v - own))} ${v > own ? 'above' : 'below'} usual`;
  const done = months.map((m, i) => i).filter(i => months[i] != null && f.closed(no, base + i)), within = done.filter(i => months[i] <= f.limit(base + i) + 1e-9).length;      // the running month has not made it yet
  c.after.push(() => yearChart($('#chart'), { months, line, picked: pick, pick: (m, key) => c.do('pick', m, key) }));
  return `<section class="card chartcard">
    <div class="chead sm">${head}<div class="tot">${amount(total, { currency: true })}<div class="cap">${lim ? (done.length ? `${within} of ${plural(done.length, done.length < have.length ? 'complete month' : 'month')} within the limit` : '') : usual ? `average month ${fmt(usual)}` : ''}</div></div></div>
    <div class="chart yr" id="chart" tabindex="0" role="img" aria-label="${y} by month, ${fmt(total)} in all. ${monthName(k)}: ${fmt(v)}${note ? ', ' + note : ''}. The arrow keys go from month to month."></div>
    <div class="selrow"><div style="min-width:0"><b>${monthName(k)}${running ? ' so far' : ''}</b>${range(f, k)}<div class="cap">${fmt(v)}${note ? ' \u00b7 ' + note : ''}</div></div><button class="lk" data-act="open" data-v="${k}" aria-label="Open ${monthName(k)}">Open${icon('fwd', 14)}</button></div>
    ${line ? `<div class="legend" aria-hidden="true">${swatch('ks', 'Spent in the month')}${swatch('kr', lim ? 'Monthly limit' : 'Average month')}</div>` : ''}
    ${remarks}
  </section>`;
}

export function trends(c) {
  const { f, s } = c;
  if (s.cat) return category(c);
  const lim = s.part === 'limit', year = s.period === 'year', next = f.coming();
  return `<div class="top">${lim ? `<button class="pill" data-act="sheet" data-v="limit" aria-label="Limit ${fmt(f.limit())}${next ? `, ${fmt(next[1])} from ${dayWords(f.months.first(next[0]))}` : ''}. Change it">${icon('target', 20)}Limit ${fmt(f.limit())}${icon('down', 18)}</button>` : `<button class="pill" data-act="sheet" data-v="scope" aria-label="Which cards: ${esc(scopeName(f, whose(c)))}">${icon('card', 20)}${esc(scopeName(f, whose(c)))}${icon('down', 18)}</button>`}<div class="sp"></div>${gear}</div>
  <h1 class="vh">Trends</h1>
  ${notes(c)}
  <div class="tabs" role="group" aria-label="What to show"><button aria-pressed="${!lim}" class="${lim ? '' : 'on'}" data-act="part" data-v="spending">${icon('line', 18)}Spending</button><button aria-pressed="${lim}" class="${lim ? 'on' : ''}" data-act="part" data-v="limit">${icon('target', 18)}Limit</button></div>
  ${year ? yearCard(c) : monthCard(c)}
  ${freshness(c)}
  <div class="seg" role="group" aria-label="Period"><button class="${year ? '' : 'on'}" aria-pressed="${!year}" data-act="period" data-v="month">Month</button><button class="${year ? 'on' : ''}" aria-pressed="${year}" data-act="period" data-v="year">Year</button></div>
  ${lim && !year ? limitTiles(c) : ''}
  ${listCard(c)}
  ${year ? '' : insights(c)}`;
}

/** One category in one month, with its purchases. */
function category(c) {
  const { f, s } = c, m = f.months, no = whose(c), k = s.month, n = m.days(k), cat = s.cat, first = m.first(k), days = f.days(no, k, cat), run = f.running(no, k, cat), total = f.total(no, k, cat), before = former(f, no, k, cat);
  const skip = f.cut(no, k) ? f.begins(no) - first : 0, read = d => blank(f, no, first + d - 1) || ({ date: shortDay(first + d - 1), day: `${fmt(days[d - 1])} that day`, big: run[d - 1], cap: 'Spent so far', x: before && before[d - 1] != null ? `${monthName(k - 1)} by then ${fmt(before[d - 1])}` : '' });
  c.after.push(() => { const host = $('#chart'), card = host.closest('.chartcard'); lineChart(host, { n, cur: run, prev: before, skip, from: dayName(first), to: dayName(m.last(k)), on: d => readout(card, d == null ? null : read(d)) }); });
  const rows = f.list(no, k, cat).sort(byNewest);
  return `<div class="cathead"><button class="iconbtn" data-act="cat" data-v="" aria-label="Back to ${monthName(k)}">${icon('back')}</button><h1 class="t">${esc(cat)}</h1>${tile(cat)}</div>
  <section class="card chartcard">
    <div class="chead"><div><div class="ro-date">${monthName(k)}</div>${range(f, k)}<div class="cap">${esc(scopeName(f, no))}</div><div class="cap">${plural(rows.filter(r => r.amt > 0).length, 'purchase')}</div></div><div class="tot">${amount(total, { currency: true })}<div class="cap">${f.closed(no, k) ? `spent in ${monthName(k)}` : f.cut(no, k) ? `from ${dayName(f.begins(no))} only` : 'spent so far'}</div></div></div>
    ${READOUT}
    <div class="chart" id="chart" tabindex="0" role="img" aria-label="${esc(cat)} in ${monthName(k)}: ${fmt(total)}${before && before.length ? `, ${fmt(before[before.length - 1])} in ${monthName(k - 1)}` : ''}. The arrow keys read it day by day."></div>
    <div class="legend" aria-hidden="true">${swatch('ks', monthName(k))}${before ? swatch('kp', monthName(k - 1)) : ''}</div>
  </section>
  ${cat === TO_CONFIRM ? sortThese(c) : ''}
  ${rows.length ? byDay(c, rows) : '<div class="empty">Nothing in this category this month.</div>'}`;
}
export const tint = c => (c.s.tab === 'trends' && c.s.cat ? colourOf(c.s.cat) : null);

// ── Activity ────────────────────────────────────────────────────────────────

const PAGE = 120;
const found = rows => { const back = rows.filter(r => r.amt < 0).length, n = rows.length - back; return `${[n || !back ? plural(n, 'purchase') : '', back ? plural(back, 'refund') : ''].filter(Boolean).join(' and ')}, ${fmt(sum(rows.map(r => r.amt)))} in all`; };
export function feed(c) {
  const { f, s } = c, q = s.q.trim().toUpperCase();
  const rows = f.rows.filter(r => (s.card === ALL || r.card === s.card) && (!q || [r.shop, f.nameOf(r.shop), r.cat].some(t => t.toUpperCase().includes(q)))).sort(byNewest);
  if (!rows.length) return `<div class="empty">${q ? 'No purchase matches.' : 'No purchases yet.'}</div>`;
  let n = s.shown || PAGE; while (n < rows.length && rows[n].day === rows[n - 1].day) n++;                  // never cuts a day in two
  return `${q ? `<div class="sub" role="status" style="padding:0 6px">${found(rows)}</div>` : ''}${byDay(c, rows.slice(0, n))}${n < rows.length ? `<div class="btns"><button class="btn" data-act="shown" data-v="${n + PAGE}">Show earlier purchases</button></div>` : ''}`;
}
export function activity(c) {
  const { f, s } = c;
  c.after.push(() => { const q = $('#q'); if (q.value !== s.q) q.value = s.q; q.oninput = () => { s.q = q.value; s.shown = 0; $('#feed').innerHTML = feed(c); }; });
  return `<div class="top"><h1 class="vt">Activity</h1></div>
  ${notes(c)}
  <label class="search">${icon('search', 20)}<input id="q" type="search" placeholder="Search shops and categories" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search shops and categories"></label>
  ${f.several ? `<div class="chips" role="group" aria-label="Card">${[ALL, ...f.cards.map(x => x.no)].map(n => `<button class="chip${s.card === n ? ' on' : ''}" aria-pressed="${s.card === n}" data-act="card" data-v="${esc(n)}">${n === ALL ? 'All cards' : esc(n)}</button>`).join('')}</div>` : ''}
  <div id="feed">${feed(c)}</div>`;
}
