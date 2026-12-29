// Where something is set: the limit, a shop's category, the goal category. And what is said about changes that are not in the sheets yet.
import { nameless, round3, TO_CONFIRM } from './figures.js';
import { fmt, fmtShort, nice, niceHtml, plural } from './format.js';
import { icon, tile } from './look.js';
import { BACK, say } from './outbox.js';
import { isAt, namelessRows, reached, ruleFor, shopKey, under, unfit, unsorted, waiting } from './shops.js';
import { calendarStart, dayName, dayWords, monthName } from './time.js';
import { dates, esc, head } from './ui.js';

const grid = (f, act, picked) => `<div class="cgrid">${f.categories.map(k => `<button class="${k === picked ? 'on' : ''}" aria-pressed="${k === picked}" data-act="${act}" data-v="${esc(k)}">${tile(k)}<span>${esc(k)}</span></button>`).join('')}</div>${apart(f.partly)}`;
/** A name goes into every card file, so a category that some of them do not have cannot be offered. */
const apart = list => (!list.length ? '' : `<div class="sub">${list.length > 3 ? `${list.length} categories are` : `${esc([list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(' and '))} ${list.length === 1 ? 'is' : 'are'}`} missing in some card files, so ${list.length === 1 ? 'it' : 'they'} cannot be chosen here.</div>`);
/** Where something counts that is not about the main card alone. */
const everywhere = f => (f.several ? (f.cards.length === 2 ? 'both cards' : 'all cards') : 'card ' + esc(f.main));
const cardsOf = list => (list.length === 1 ? 'card ' + esc(list[0]) : list.length + ' cards');

// ── the limit ───────────────────────────────────────────────────────────────

/** What the keypad has typed so far, as a number; 0 when it is not one. */
export const typed = s => round3(parseFloat(s.typed) || 0);
export function press(text, key) {
  if (key === 'del') return text.slice(0, -1);
  if (key === '.') return text.includes('.') ? text : (text || '0') + '.';
  const p = text.split('.');
  if (p.length > 1) return p[1].length < 3 ? text + key : text;
  return p[0].length < 5 ? (text === '0' ? '' : text) + key : text;
}
/** What the keypad shows when it opens: the limit as it stands, or the one that is to come. */
export const asTyped = v => fmtShort(v).replace(/,/g, '');
/** A limit from month k on, as a change. The sheets write a month down as the 1st of the one it is named after. starts: the day on which the owner's months start, so that the change can say from which day it counts. */
const limitFrom = (f, k, limit) => ({ what: 'limit', start: calendarStart(k), limit, starts: f.months.starts });
/** The change to send for what is on the keypad, or null when everything stays as it is. k: the month that runs. sure: whether the sheets still say what the figures say. If not, it goes in any case. */
export function limitChange(f, s, k = f.month, sure = true) {
  const value = typed(s), next = f.coming(k), from = s.from === 'now' ? k : k + 1;
  return sure && value === f.limit(from) && (s.from !== 'now' || !next) ? null : limitFrom(f, from, value);
}
/**
 * A limit from the app that was to come and that the sheet has not used, because another one was typed into it before the month began. Then: what to tell the owner, otherwise null.
 * was, is: the figures before and after. The bridge names it with every answer until a newer one takes its place, so it is told with the first figures in which it is no longer to come.
 */
export function unused(was, is) {
  const next = was.coming(), no = is.missed; if (!next || !no || next[0] !== no[0] || next[1] !== no[1]) return null;
  return { q: limitFrom(is, no[0], no[1]), how: 'Not used', done: true, text: `Another limit, ${fmt(is.limit(no[0]))}, was typed into your sheet in the meantime, and that one counts.` };
}
function limit(c) {
  const { f, s } = c, k = c.month ?? f.month, value = typed(s), next = k + 1, p = s.typed.split('.'), totals = Array.from({ length: 11 }, (_, i) => f.month - 1 - i).filter(k => k >= f.first(f.main) && f.closed(f.main, k)).map(k => f.total(f.main, k));
  const within = totals.filter(v => v <= value).length, slightly = totals.filter(v => v > value && v <= round3(value * (1 + f.slight))).length, usual = f.usual(f.main), now = f.limit(k);
  const shown = p.length > 1 ? `${esc(p[0] || '0')}<span class="f">.${esc(p[1])}<span class="g">${'000'.slice(p[1].length)}</span></span>` : `${esc(p[0] || '0')}<span class="f g">.000</span>`;
  const round = [...new Set([-50, -20, 0, 20, 50].map(d => Math.max(10, Math.round(now / 10) * 10 + d)))];
  return `${head('Monthly limit')}<div class="sub">For card ${esc(f.main)}.${f.several ? (f.cards.length === 2 ? ' The other card has no limit.' : ' The other cards have no limit.') : ''}${f.months.plain ? '' : ` ${monthName(k)} is ${dates(f, k)}.`}</div>
    <div class="limval" role="status"><span class="vh">${fmt(value)}</span><span aria-hidden="true"><small>OMR</small>${shown}</span></div>
    <div class="chips mid" role="group" aria-label="Round amounts">${round.map(v => `<button class="chip${value === v ? ' on' : ''}" aria-pressed="${value === v}" data-act="amount" data-v="${v}">${v}</button>`).join('')}</div>
    <div class="note">${value > 0 && totals.length ? `At ${fmtShort(value)}, ${within} of your last ${plural(totals.length, 'month')} would have been within the limit and ${slightly} slightly over. ` : ''}${usual ? `A usual month comes to ${fmt(usual)}.` : ''}</div>
    <div class="seg" role="group" aria-label="When it starts"><button class="${s.from === 'next' ? 'on' : ''}" aria-pressed="${s.from === 'next'}" data-act="from" data-v="next">From ${dayWords(f.months.first(next))}</button><button class="${s.from === 'now' ? 'on' : ''}" aria-pressed="${s.from === 'now'}" data-act="from" data-v="now">${monthName(k)} too</button></div>
    <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(k => `<button data-act="key" data-v="${k}"${k === '.' ? ' aria-label="Point"' : ''}>${k}</button>`).join('')}<button data-act="key" data-v="del" aria-label="Delete">${icon('del')}</button></div>
    <div class="btns act"><button class="btn pri" data-act="setlimit" data-v="${k}" ${value > 0 ? '' : 'disabled'}>Set limit</button></div>`;
}

// ── a category for a shop ───────────────────────────────────────────────────

/** Who the queue asks about: the shops of the main card first, and the others only when the owner goes on with them. */
export const queue = c => waiting(c.f).filter(x => c.s.others || x.main);
/** What can be said about changes that wait. After some mishaps nobody knows: the change may be in the sheets, and only the answer got lost. */
export const notYet = wait => (wait.some(w => w.maybe) ? 'not confirmed yet' : 'not in your sheets yet');
/** Next to the number of shops: how far the saving is. The queue goes on meanwhile. */
const saving = c => { const n = c.box.waiting.length; return !n ? '' : c.box.sending ? ` \u00b7 saving ${n}\u2026` : ` \u00b7 ${n} ${notYet(c.box.waiting)}`; };
export function asked(c) { const open = queue(c).filter(x => !c.s.later.includes(x.key)); return open.find(x => x.key === c.s.ask) || open[0] || null; }

function sort(c) {
  const { f, s } = c, all = waiting(f), list = queue(c), one = asked(c), left = list.filter(x => !s.later.includes(x.key)).length, others = all.filter(x => !x.main).length;
  if (!one) {
    const put = list.length, more = !s.others && others, wait = c.box.waiting.length, asIs = unsorted(f).filter(x => x.left && (!more || x.main)).length, here = more ? ` on card ${esc(f.main)}` : '';
    const said = put ? `${plural(put, 'shop')} you put off. ${put === 1 ? 'It is' : 'They are'} here when you open this again.` : asIs ? `Nothing is left to sort${here}. ${plural(asIs, 'shop')} ${asIs === 1 ? 'stays' : 'stay'} without a category, as you chose.` : `Every shop${here || ' in the app'} has a category now.`;
    return `${head(put ? 'That is all for now' : 'All sorted')}<div class="sub">${said}</div>${wait ? (c.box.sending ? `<div class="sub" role="status">Saving ${plural(wait, 'change')} in your sheets\u2026</div>` : unsaved(c)) : ''}${more ? `<div class="sub">On the other card${f.cards.length === 2 ? '' : 's'} there ${others === 1 ? 'is' : 'are'} ${plural(others, 'shop')} without one.</div>` : ''}
    <div class="btns act">${more ? '<button class="btn" data-act="others">Go on with them</button>' : ''}<button class="btn pri" data-act="close">Done</button></div>`;
  }
  const none = namelessRows(f).filter(r => s.others || r.card === f.main), no = (c.box.told || []).find(t => !t.done && t.q.what === 'shop' && reached(f, t.q.text).some(r => shopKey(f.nameOf(r.shop)) === one.key));
  return `${head('What was this?')}<div class="sub">${plural(left, 'shop')} to go on ${s.others ? everywhere(f) : 'card ' + esc(f.main)}${saving(c)}</div>
    <div class="shop"><b>${niceHtml(one.name)}</b><div class="sub">${plural(one.n, 'purchase')} on ${cardsOf(one.cards)} \u00b7 ${fmt(one.amt)} \u00b7 last on ${dayName(one.last)}</div></div>
    ${no ? `<div class="note bad">${esc(`${no.q.category} was not saved for it. ${sentence(no.text)}`)}</div>` : ''}
    ${grid(f, 'pickcat', null)}
    ${none.length ? `<div class="sub">${plural(none.length, 'purchase')} came from the bank without a shop name. A rule for "no name" would catch every such purchase, so ${none.length === 1 ? 'it stays' : 'they stay'} under To confirm.</div>` : ''}
    <div class="btns act"><button class="btn" data-act="leave" data-v="${esc(one.name)}">Leave as it is</button><button class="btn" data-act="later" data-v="${esc(one.key)}">Later</button></div>`;
}

/** The second step, for the queue and for a single purchase: how far the rule reaches, before anything is written. */
function name(c) {
  const { f, s } = c;
  return `${head('Save it in your sheets?')}
    <div class="shop">${tile(s.pick, 'lg')}<b>${niceHtml(s.name)}</b><div class="sub">${esc(s.pick)}</div></div>
    <label class="sub" for="text">Every purchase whose name contains</label>
    <input class="field one" id="text" value="${esc(s.text)}" maxlength="60" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-describedby="reach">
    <div class="note" id="reach" role="status">${reachText(f, s)}</div>
    <div class="btns act"><button class="btn" data-act="unpick">Back</button><button class="btn pri" id="saveName" data-act="savename" ${reached(f, s.text).length ? '' : 'disabled'}>Save</button></div>`;
}
/** How far the rule reaches, in words. */
export function reachText(f, s) {
  const no = unfit(s.text), rows = reached(f, s.text), others = [...new Set(rows.map(r => f.nameOf(r.shop).toUpperCase()))].filter(n => shopKey(n) !== shopKey(s.name));
  if (no) return no;
  if (!rows.length) return 'No purchase without a category has a name like that.';
  return `${plural(rows.length, 'purchase')} on ${cardsOf([...new Set(rows.map(r => r.card))])} ${rows.length === 1 ? 'gets' : 'get'} this category, and every new one from now on, on every card.${others.length ? ` It also fits ${others.slice(0, 3).map(n => esc(nice(n))).join(', ')}${others.length > 3 ? ` and ${others.length - 3} more` : ''}.` : ''} Purchases that have a category keep it.`;
}

/** On a purchase: give its shop a category, or change the one that was given in the app. */
export function nameIt(c, r) {
  const { f, s } = c, rule = ruleFor(f, r);
  if (r.cat === TO_CONFIRM && !nameless(r.shop)) return s.naming ? `<div class="sub">What was it?</div>${grid(f, 'pickcat', null)}` : '<div class="btns act"><button class="btn pri" data-act="naming">Give it a category</button></div>';
  if (r.cat === TO_CONFIRM) return '<div class="sub">The bank sent no shop name with it. A rule for "no name" would catch every such purchase, so it stays under To confirm.</div>';
  if (rule) return s.naming ? `<div class="sub">This changes ${plural(under(f, rule).length, 'purchase')} in the app: every one whose name contains ${esc(rule[0])}, on every card, and new ones too.</div>${grid(f, 'rename', r.cat)}` : '<div class="btns act"><button class="btn" data-act="naming">Change the category</button></div>';
  return '';
}

// ── choices, and what waits ─────────────────────────────────────────────────

const line = (act, v, title, under, value = '') => `<button class="li" data-act="${act}" data-v="${esc(v)}"><span class="tx"><span class="nm">${title}</span><span class="ds">${under}</span></span>${value === '' ? '' : `<span class="am small">${value}</span>`}${icon('fwd', 18)}</button>`;

/** What helps when changes wait: another try, or a new code when the old one is refused. */
const goOn = ({ sync, box }) => (sync?.refused ? '<button class="btn pri" data-act="newcode">Enter a new code</button>' : `<button class="btn" data-act="send" ${box.sending ? 'disabled' : ''}>${box.waiting.every(w => w.back) ? 'Try now' : 'Save now'}</button>`);

export function choices(c) {
  const { f, box } = c, next = f.coming(), n = waiting(f).length, wait = box.waiting, odd = wait.filter(w => w.problem && !w.stays);
  return `<div>${line('sheet', 'limit', 'Monthly limit', `Card ${esc(f.main)}${next ? `, ${fmtShort(next[1])} from ${dayWords(f.months.first(next[0]))}` : ''}`, fmtShort(f.limit()))}
    ${line('sheet', 'goal', 'Goal category', 'Days without it count', esc(f.goal || 'None'))}
    ${line('sort', 'all', 'Shops without a category', n ? 'On ' + everywhere(f) + (f.several ? ' in the app' : '') : 'Every shop in the app has one', n)}
    ${f.last && !wait.length && !box.behind ? `<button class="li" data-act="undo"><span class="tx"><span class="nm">Undo the last change</span><span class="ds">${esc(f.last.what)}</span></span></button>` : ''}</div>
    ${wait.length ? `<h3 class="hd">${capital(notYet(wait))}</h3><div>${wait.map(w => `<div class="kv"><span>${esc(w.words)}</span><span>${box.sending ? 'Saving\u2026' : esc(first(w.problem)) || 'Waiting'}</span></div>`).join('')}</div>
    <div class="btns" style="margin-top:0">${odd.length ? `<button class="btn" data-act="drop" ${box.sending ? 'disabled' : ''}>${odd.every(w => w.back) ? 'Stop trying' : odd.length > 1 ? `Do not save these ${odd.length}` : 'Do not save'}</button>` : ''}${goOn(c)}</div>` : ''}`;
}
const goal = c => `${head('Goal category')}<div class="sub">Days on which nothing is bought in it, on any card in the app, count towards the weekly goal and two badges.</div>${grid(c.f, 'setgoal', c.f.goal)}`;

/** On Today: the shops of the main card that wait for a category. The others are in Settings and under To confirm in Trends. */
export function toSort(c) {
  const { f } = c, all = waiting(f), list = all.filter(x => x.main), others = all.length - list.length;
  if (!list.length) return '';
  return `<section class="card" style="padding:6px 16px"><button class="li" data-act="sort">${tile(TO_CONFIRM)}<span class="tx"><span class="nm">${plural(list.length, 'shop')} to sort</span><span class="ds">${fmt(round3(list.reduce((a, x) => a + x.own, 0)))} on card ${esc(f.main)}${others ? `, ${others} on the other${f.cards.length === 2 ? ' card' : 's'}` : ''}</span></span>${icon('fwd', 18)}</button></section>`;
}
/** On the page of the purchases without a category. */
export const sortThese = c => (waiting(c.f).length ? '<div class="btns"><button class="btn pri" data-act="sort" data-v="all">Give these shops a category</button></div>' : '');

export const capital = t => t[0].toUpperCase() + t.slice(1);
/** A reason as a sentence. What comes from Google often has no full stop. */
export const sentence = why => { const t = String(why || '').trim(); return !t || /[.!?\u2026]$/.test(t) ? t : t + '.'; };
/** The first sentence of a reason. */
export const first = why => sentence((/^.*?[.!?](?= |$)/.exec(why || '') || [why || ''])[0]);

/** What the sheets turned down, or did with a remark, in sentences. What they said the same about goes together. */
export function outcomes(told = []) {
  const all = new Map();
  told.forEach(({ q, text, done, how: word }) => { const how = `${word || `${done ? '' : 'Not '}${BACK.includes(q.what) ? 'taken back' : 'saved'}`}: `, key = how + text, one = all.get(key) || { how, text, words: [] }; one.words.push(q.name || say(q)); all.set(key, one); });
  return [...all.values()].map(({ how, text, words: w }) => `${capital(how)}${w.length > 4 ? `${w.slice(0, 3).join(', ')} and ${w.length - 3} more` : w.join(', ')}. ${sentence(text)}`);
}
/** Whether a remark is about something that the app still shows. Which cards that are is chosen in the spreadsheet, and nothing here may go on naming one that has gone, or a shop that was only there. */
export function stillHere(f, { q, text }) {
  const cards = [...text.matchAll(/\bcards? (\d+(?:(?:, | and )\d+)*)/g)].flatMap(m => m[1].match(/\d+/g)), shop = q.text || /^name (.+)$/.exec(q.about || '')?.[1] || (q.what === 'undo' && /^(.+) (?:is .+|stays as it is)$/.exec(q.name || '')?.[1]);
  return cards.every(no => f.card(no)) && (!shop || f.rows.some(isAt(f, shop)));
}
/** It stays on the screen until the owner has read it. A message that goes after some seconds may come while the phone is in a pocket, and the shop would be asked about again without a word. */
export function heard(c) {
  const told = c.box?.told || [];
  return told.length ? `<div class="note${told.every(t => t.done) ? '' : ' bad'}" role="status">${outcomes(told).map(t => `<div>${esc(t)}</div>`).join('')}<div class="btns"><button class="btn" data-act="seen">OK</button></div></div>` : '';
}
/**
 * When something could not be saved: never leave the owner believing it was. more: what else has to be said, so that one note says it all.
 */
export function unsaved(c, more = '') {
  const { waiting: wait = [], sending, error, kept } = c.box || {}, refused = !!c.sync?.refused;
  if (!wait.length || (sending && !wait.some(w => w.tried))) return '';                               // the first try is still under way
  const one = wait.length === 1, it = one ? 'it' : 'them', why = sending ? '' : first(wait.find(w => w.problem)?.problem || (refused ? c.sync.problem : error));
  const then = sending ? 'Trying again\u2026' : !kept ? `This phone has no room to keep ${it}, so leave the app open.` : refused ? `This phone keeps ${it} until you have entered a new code.` : `This phone keeps ${it} and tries again each time you open Baisa.`;
  return `<div class="note bad" role="status">${plural(wait.length, 'change')} ${one ? 'is' : 'are'} ${notYet(wait)}${one ? `: ${esc(wait[0].words)}` : ''}. ${why ? esc(why) + ' ' : ''}${then}${more ? ' ' + esc(more) : ''}<div class="btns">${goOn(c)}</div></div>`;
}

export const SET_PANELS = { limit, sort, name, goal };
