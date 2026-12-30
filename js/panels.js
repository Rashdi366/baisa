// The panels that slide up from the bottom.
import { ALL, nameless } from './figures.js';
import { amount, fmt, fmtShort, nice, niceHtml } from './format.js';
import { icon, tile } from './look.js';
import { rulesPanel as rules } from './play.js';
import { onDay } from './rules.js';
import { scopeName } from './screens.js';
import { choices, nameIt, notYet, SET_PANELS } from './set.js';
import { clock, dayName, monthName, nth, WEEKDAY, weekday, parts } from './time.js';
import { dates, esc, head, moment } from './ui.js';

const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><span>${v}</span></div>`;

function scope(c) {
  const { f, s } = c, k = f.month;
  const line = no => {
    const one = no === ALL ? null : f.card(no), quiet = one && (one.last == null || f.months.of(one.last) < k - 2), picked = s.scope === no || !f.several;
    const under = no === ALL ? 'Everything together' : one.main ? `Limit ${fmtShort(f.limit())} a month` : quiet ? (one.last == null ? 'Nothing so far' : `Nothing since ${onDay(f, one.last)}`) : 'No limit';
    return `<button class="li" aria-pressed="${picked}" data-act="scope" data-v="${esc(no)}"><span class="tile" style="--c:${picked ? 'var(--series)' : 'var(--t3)'}" aria-hidden="true">${icon('card', 20)}</span><span class="tx"><span class="nm">${esc(scopeName(f, no))}${picked ? ' \u2713' : ''}</span><span class="ds">${under}</span></span><span class="am">${amount(f.total(no, k))}</span></button>`;
  };
  return `${head('Which cards')}<div class="sub">${monthName(k)} so far${f.months.plain ? '' : `, ${dates(f, k)}`}</div><div>${[...(f.several ? [ALL] : []), ...f.cards.map(x => x.no)].map(line).join('')}</div><div class="sub">Which cards the app shows is chosen in your spreadsheet, on the Phone tab.</div>`;
}

function buy(c) {
  const { f, s } = c, r = f.row(s.buy);
  if (!r) return `${head('Purchase')}<div class="sub">This purchase is no longer in the app.</div>`;
  const name = f.nameOf(r.shop), shown = nice(name), p = parts(r.day), card = f.card(r.card);
  return `<div class="txtop pull">${tile(r.cat, 'lg')}<h2 id="sheetTitle" tabindex="-1">${niceHtml(name)}</h2>${shown !== r.shop && !nameless(r.shop) ? `<div class="sub">${esc(r.shop)}</div>` : ''}${amount(r.amt, { list: true })}</div>
    <div>${kv('When', `${WEEKDAY[weekday(r.day)].slice(0, 3)} ${dayName(r.day)} ${p.y}${r.minute ? ', ' + clock(r.minute) : ''}`)}${kv('Card', `${esc(card.kind)} card ${esc(r.card)}`)}${kv('Category', esc(r.cat))}${r.charged ? kv('Charged in', esc(r.charged)) : ''}${r.note ? kv('Note', esc(r.note)) : ''}</div>${nameIt(c, r)}`;
}

function settings(c) {
  const { f, look, build, sync } = c, at = v => (v == null ? '\u2013' : `${dayName(Math.floor(v))}${v % 1 ? ', ' + clock(Math.round(v % 1 * 1440) % 1440) : ''}`);
  const choice = (v, label) => `<button class="${look === v ? 'on' : ''}" aria-pressed="${look === v}" data-act="look" data-v="${v}">${label}</button>`;
  return `${head('Settings')}
  ${choices(c)}
  <div class="kv"><span>Look</span><span class="ctl" role="group" aria-label="Look">${choice('auto', 'Like the phone')}${choice('dark', 'Dark')}${choice('light', 'Light')}</span></div>
  <h3 class="hd">Your sheets</h3>
  <div>${kv('Complete up to', at(f.status.to))}${kv('Last bank email', at(f.status.mail))}${kv('Email script', f.status.update == null ? '\u2013' : `last update ${at(f.status.update)}`)}${kv('Last problem', esc(f.status.problem || 'None'))}${kv('A month starts on', nth(f.months.starts))}</div>
  <h3 class="hd">This phone</h3>
  <div>${kv('Paired since', esc(moment(sync.pair.since)))}${f.phone ? kv('On the Phone tab', `Phone ${esc(f.phone)}`) : ''}${kv('Version', `app ${build}, bridge ${esc(c.f.build ?? '')}`)}</div>
  <div class="btns" style="margin-top:8px"><button class="btn" data-act="screen" data-v="check">Connection check</button><button class="btn" data-act="sheet" data-v="unpair">Unpair</button></div>`;
}

/** The question before this phone forgets the code. It must also work when there are no figures. */
const unpair = c => `${head('Forget the code on this phone?')}
  <p class="sub">You need a new code to use Baisa here again. Your sheets do not change, and another phone stays connected.</p>${c.box.waiting.length ? `<div class="note bad">What is ${notYet(c.box.waiting)} would be lost: ${esc(c.box.waiting.map(w => w.words).join(', '))}.</div>` : ''}
  <div class="btns"><button class="btn" data-act="forget">Forget it</button><button class="btn pri" data-act="close">Keep it</button></div>`;

export const PANELS = { scope, buy, settings, unpair, rules, ...SET_PANELS };
