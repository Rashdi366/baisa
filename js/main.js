// Starts the app, decides which screen is shown, and turns taps into changes.
import { ask, explain, readCode } from './bridge.js';
import { BUILD } from './build.js';
import { checkScreen, countOpening, runChecks } from './check.js';
import { ALL, Figures } from './figures.js';
import { fmt, nice, plural } from './format.js';
import { icon } from './look.js';
import { BACK, Outbox, sayAll } from './outbox.js';
import { PANELS } from './panels.js';
import { isApple, isStandalone, mendHeight, textScale } from './phone.js';
import { badge, game, goals, starLine, starTile } from './play.js';
import { activity, tint, today, trends } from './screens.js';
import { asked, asTyped, capital, first, limitChange, notYet, outcomes, press, reachText, stillHere, typed, unused } from './set.js';
import { asRule, reached, ruleFor, ruleText } from './shops.js';
import { store } from './store.js';
import { Sync } from './sync.js';
import { yearOf } from './time.js';
import { $, around, over, toast, underway } from './ui.js';
import { installScreen, pairScreen, waitScreen } from './welcome.js';
import { showPresses } from './press.js';

// ── what is shown ───────────────────────────────────────────────────────────

const view = store.get('view') || {};                 // how the owner likes to look at things; kept on this phone
const S = {
  tab: 'today', part: 'spending', scope: view.scope || ALL, period: 'month', month: null, year: null, picked: null, chart: view.chart || 'line', list: view.list || 'cats', more: false, cat: null,
  card: ALL, q: '', shown: 0, sheet: null, buy: null, screen: null,
  inBrowser: false, renew: false, code: '', busy: false, problem: '', lines: [], checking: false,
  typed: '', untouched: true, from: 'next', ask: null, later: [], others: false, pick: null, name: '', text: '', via: null, naming: false      // what is being set
};
const keepView = () => store.set('view', { scope: S.scope, chart: S.chart, list: S.list });
let F = null, look = store.get('look') || 'auto';

const TABS = { today: ['Today', 'home', today], trends: ['Trends', 'bars', trends], activity: ['Activity', 'list', activity], goals: ['Goals', 'trophy', goals] };

const PAPER = { dark: '#0C151D', light: '#F3F5F7' };
/** Dark, light, or like the phone. The area around the clock takes the same colour. */
function dress() {
  if (look === 'auto') delete document.documentElement.dataset.look; else document.documentElement.dataset.look = look;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = PAPER[look] || PAPER[m.media.includes('dark') ? 'dark' : 'light']; });
}

/** Text as large as the phone is set to. */
function scale() { const k = textScale(), root = document.documentElement; root.style.setProperty('--k', k); root.toggleAttribute('data-big', k >= 1.2); }

const opened = countOpening(store);

/** New figures arrive on their own time. While a finger is on the screen the drawing waits, so nothing changes under it. */
let down = false, owed = false;
const arrive = () => { if (down) { owed = true; return; } owed = false; show({ keep: true }); };
addEventListener('pointerdown', () => { down = true; }, true);
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { down = false; if (owed) setTimeout(arrive, 60); }, true));
const sync = new Sync({ store, onChange: arrive, onRead: () => outbox.settled(), onRested: () => { if (sync.pair) bring(); }, digest: a => new Figures(a),
  onNews: (was, is) => { const t = unused(new Figures(was), new Figures(is)); if (t && !outbox.open.some(q => q.what === 'limit' && q.start <= t.q.start)) outbox.tell(t); }      // the owner may have chosen another one for that month already, and it waits
});

// ── what is set here goes to the sheets ─────────────────────────────────────

/** Changes wait in the outbox until the bridge has confirmed them. Only then does the app call them saved. */
const outbox = new Outbox({
  store, send: (...a) => sync.change(...a), hold: () => sorting() && !document.hidden, onChange: arrive,
  onSaved: list => {
    const n = outbox.waiting.length, [{ what, name }] = list, gone = list.length === 1 ? `Not saved: ${name}. Nothing of it is` : `${list.length} changes were not saved. Nothing of them is`;
    if (BACK.includes(what)) proof = []; else proof.push(...list.filter(q => q.what === 'shop').map(q => ({ text: q.text })));      // what was taken back need not show that it works
    if (what !== 'look') toast(`${what === 'undo' ? 'Taken back.' : what === 'drop' ? `${gone} in your sheets.` : `${sayAll(list)}. Saved in your sheets.`}${n ? ` ${n} more to go.` : ''}`);
  },
  onTold: list => { const all = outcomes(list); toast(`${all[0]}${all.length > 1 ? ' There is more at the top of the screen.' : ''}`, 10000); }
});
/** What to say when all has got through that waited, and nothing of it was worth a word. */
const NOTHING = 'Nothing is waiting any more.';
/** What to say when a try did not get through. */
const missed = () => toast(`${capital(notYet(outbox.waiting))}. ${outbox.error ? first(explain(outbox.error)) : ''}`, 5000);
/** Whether the sheets still say what is on the screen. While something is being taken back, or after some time, they may say something else. Then a choice goes to them also when it looks as if nothing had changed. */
const known = () => !sync.old && !outbox.open.some(q => BACK.includes(q.what));
/** The month that runs: just after midnight on its first day the figures on the screen are still those of the last one. */
const running = () => Math.max(F.month, F.months.of(sync.day));
/** The queue is open and still asks. Then the figures can wait, and what is named counts on the phone already. */
const sorting = () => !!S.ask && (S.sheet === 'sort' || (S.sheet === 'name' && S.via === 'sort'));
async function put(q) {
  const quiet = sorting(), done = outbox.add(q); if (!quiet) underway(q.what === 'undo' ? 'Taking it back\u2026' : 'Saving\u2026');          // the queue says it next to the number of shops
  if (!(await done) && outbox.open.includes(q)) missed();
  catchUp();
}
/** What was confirmed while the queue was open stands on top of older figures. Once the sorting is over, the sheets' own come. */
function catchUp() { if (!sorting()) { outbox.hurry(); if (outbox.open.length && !outbox.unsent && !sync.busy) sync.refresh(); } }
/**
 * Names that were just saved, until the sheets' own figures show that they work. Something in a file can keep a new line from working, for example another line
 * further up that fits as well. The owner should hear that from the app, and not find out by being asked again.
 */
let proof = [];
function prove() {
  if (!F || !proof.length || outbox.open.some(q => q.what === 'shop')) return;
  let again = false;
  proof = proof.filter(p => {
    const n = reached(F, p.text).length;
    if (!n || (p.seen && p.seen !== sync.answer)) { if (n) toast(`The line for ${nice(p.text)} is in your sheets, but ${plural(n, 'purchase')} still ${n === 1 ? 'has' : 'have'} no category. Look on the Categories tab for another line that fits this name.`, 10000); return false; }
    if (!p.seen) { p.seen = sync.answer; again = true; }                        // looked at once more, with new figures
    return true;
  });
  if (again) sync.refresh();
}
/** Sends what waits and fetches the figures, unless they came along with the last answer. True when they are fresh. */
async function bring() { const from = sync.at; if (outbox.unsent) await outbox.flush(); return sync.at !== from && !outbox.unsent ? true : sync.refresh(); }

/** Whether the app has this card, or all of them are meant. Which ones it has is chosen in the spreadsheet. */
const shows = no => no === ALL || !!F.card(no);
/** Works the answer into figures, and keeps the screen's own choices inside what exists. */
function figures() {
  if (!sync.answer) { F = null; return; }
  const was = F?.month;
  if (F?.answer !== sync.answer || F.version !== outbox.version) { F = new Figures(sync.answer, outbox.changes); F.answer = sync.answer; F.version = outbox.version; F.build = sync.answer.build; F.phone = sync.answer.phone; outbox.tidy(t => stillHere(F, t)); }
  if (!store.get('look')) { store.set('look', sync.answer.look || 'auto'); if (sync.answer.look && sync.answer.look !== look) { look = sync.answer.look; dress(); } }      // a new phone takes the look that was chosen before. From then on it has one of its own, whatever is chosen on another phone
  if (!shows(S.scope)) S.scope = ALL;                                            // a card has lost its tick in the spreadsheet
  if (!shows(S.card)) S.card = ALL;
  if (!shows(store.get('view')?.scope || ALL)) keepView();                       // so nothing on this phone keeps its number
  if (S.name && !F.rows.some(r => F.nameOf(r.shop) === S.name)) S.name = S.text = '';
  const turned = was != null && was !== F.month;                                 // a month has ended while the app was open: whoever stood on the running one goes along
  if (S.month == null || S.month > F.month || (turned && S.month === was)) S.month = F.month;
  if (S.year == null || S.year > yearOf(F.month) || (turned && S.year === yearOf(was))) S.year = yearOf(F.month);
  if (S.picked == null || (turned && S.picked === was % 12 + 1)) S.picked = F.month % 12 + 1;
  fit();
}
function fit() { const no = S.part === 'limit' || S.tab === 'goals' ? F.main : S.scope; S.month = Math.max(F.first(no), Math.min(F.month, S.month)); S.year = Math.max(yearOf(F.first(no)), Math.min(yearOf(F.month), S.year)); }

const context = () => ({ f: F, s: S, sync: { ...sync.line, pair: sync.pair }, look, build: BUILD, month: F && running(), after: [], do: act, badge, goal: starLine, stars: starTile, game, box: { waiting: outbox.waiting, told: outbox.told, behind: outbox.open.some(q => q.what !== 'look'), sending: !!outbox.busy, error: outbox.error ? explain(outbox.error) : '', kept: outbox.kept } });

/** Which screen: a visitor in Safari, a phone without a pairing, a first visit, the connection check, or the app itself. */
function place() {
  if (S.renew) return 'pair';
  if (!sync.pair) return isApple() && !isStandalone() && !S.inBrowser ? 'install' : 'pair';
  if (S.screen === 'check') return 'check';
  return F ? 'app' : 'wait';
}

/** New figures on the screen. Should this version not be able to show them after all, they go and the app says so, instead of standing still for good. */
function show(how) { try { figures(); render(how); } catch (err) { console.error(err); sync.drop(); figures(); render(); } prove(); }

function render({ keep = false, from = null } = {}) {
  const at = place(), app = at === 'app', name = app ? S.tab : 'hello', el = $('#v-' + name), top = keep && el.classList.contains('on') ? el.scrollTop : 0, along = keep ? $('.chips', el)?.scrollLeft || 0 : 0, c = context(), focus = from || held();
  document.querySelectorAll('.view').forEach(v => { v.classList.toggle('on', v === el); if (v !== el) v.innerHTML = ''; });      // one screen at a time, so no two things on the page share a name
  document.body.classList.toggle('busy', c.sync.state === 'busy');
  $('#tabs').hidden = !app;
  if (app) {
    const box = keep && S.tab === 'activity' && document.activeElement?.id === 'q' && $('.search', el), html = TABS[S.tab][2](c);
    if (box) around(box, html); else el.innerHTML = html;                       // someone is typing in the search box, so that stays
    $('#tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${icon(t[1])}${t[0]}</button>`).join('');
    const colour = tint(c); el.style.background = colour ? `linear-gradient(180deg, color-mix(in srgb, ${colour} 46%, var(--bg)), var(--bg) 300px)` : '';
    c.after.forEach(job => job());
  } else if (at === 'install') el.innerHTML = installScreen();
  else if (at === 'pair') { if (!(keep && $('#code'))) el.innerHTML = pairScreen({ text: S.code, busy: S.busy, problem: S.problem, again: S.renew }); }      // what is being typed stays
  else if (at === 'check') el.innerHTML = checkScreen(S.lines, { busy: S.checking });
  else el.innerHTML = waitScreen(c.sync);
  $('h1', el)?.setAttribute('tabindex', '-1');
  el.scrollTop = top; chips(el, along);
  if (S.sheet && !app && S.sheet !== 'unpair') closeSheet();
  else if (S.sheet === 'name' && !S.name) openSheet(S.via);                                                   // the shop is no longer in the app: back to where the category was chosen
  else if (S.sheet === 'name' && document.activeElement?.id === 'text') reach();                              // someone is typing
  else if (S.sheet) $('#sheetBody').innerHTML = PANELS[S.sheet](c);
  giveBack(focus);
}

/** A new drawing replaces the button that was just used. Whoever listens instead of looks must not lose their place because of that. */
const placeOf = b => (b ? (b.tagName === 'H1' ? '.view.on h1' : b.id ? '#' + b.id : `[data-act="${b.dataset.act}"]${b.dataset.v == null ? '' : `[data-v="${CSS.escape(b.dataset.v)}"]`}`) : null);
const held = () => placeOf(document.activeElement?.closest?.('[data-act],#chart,#sheetTitle,h1'));
/** A panel on its way down still has its content, so a place is looked for only where something can be used. */
const inSight = where => [...document.querySelectorAll(where)].find(e => e.closest(S.sheet ? '#sheet' : '.view.on,#tabs'));
/** What was used is often gone, because another page has come. Then its heading is the place to go on from. */
function giveBack(where) {
  if (!where || document.activeElement !== document.body) return;
  for (const e of [inSight(where), $(S.sheet ? '#sheetTitle' : '.view.on h1')]) { e?.focus({ preventScroll: true }); if (document.activeElement !== document.body) return; }
}

/** The row of cards stays where it was pushed to, and the chosen one can be seen whole. */
function chips(el, left) {
  const row = $('.chips', el), on = row && $('.on', row); if (!on) return;
  row.scrollLeft = Math.min(on.offsetLeft - 16, Math.max(left, on.offsetLeft + on.offsetWidth + 16 - row.clientWidth));
}

// ── the panel from below ────────────────────────────────────────────────────

let opener = null, pressed = null;                     // Safari gives a button no focus when it is tapped, so the last one is remembered here
function openSheet(name) {
  if (!S.sheet) opener = pressed;
  S.sheet = name;
  $('#sheetBody').innerHTML = PANELS[name](context()); $('#sheetBody').scrollTop = 0;
  $('#sheet').classList.add('on'); $('#scrim').classList.add('on'); $('#views').inert = true; $('#tabs').inert = true;
  $('#sheetTitle')?.focus({ preventScroll: true });
}
/** The same panel once more, after a tap in it. The button that was tapped keeps its place for whoever listens. */
function resheet() { const focus = pressed || held(); $('#sheetBody').innerHTML = PANELS[S.sheet](context()); giveBack(focus); }
/** How far the text in the box reaches, while it is being typed. */
function reach() { $('#reach').innerHTML = reachText(F, S); $('#saveName').disabled = !reached(F, S.text).length; }
function closeSheet() {
  if (!S.sheet) return;
  S.sheet = null; $('#sheet').classList.remove('on'); $('#sheet').style.transform = ''; $('#scrim').classList.remove('on'); $('#views').inert = false; $('#tabs').inert = false;
  if (opener) (inSight(opener) || $('.view.on h1'))?.focus({ preventScroll: true });
  opener = null;
  setTimeout(catchUp); setTimeout(() => { if (!S.sheet) $('#sheetBody').innerHTML = ''; }, 400);      // out of sight it is emptied, so that it does not go on naming what the app may no longer show
}
/** Pulled by its handle or its title, the panel follows the finger down and closes when it is let go far enough. */
(() => {
  const sheet = $('#sheet'); let from = null, dy = 0;
  sheet.addEventListener('pointerdown', e => { if (!e.target.closest('#grab,.pull')) return; from = e.clientY; dy = 0; sheet.style.transition = 'none'; try { sheet.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } });
  sheet.addEventListener('pointermove', e => { if (from == null) return; dy = Math.max(0, e.clientY - from); sheet.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (from == null) return; from = null; sheet.style.transition = ''; if (dy > 90) closeSheet(); else sheet.style.transform = ''; };
  sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
})();

// ── pairing and the connection check ────────────────────────────────────────

async function connect() {
  if (S.busy) return;
  S.code = $('#code').value;
  const code = readCode(S.code);
  if (!code) { S.problem = S.code.trim() ? 'That is not a whole pairing code. It starts with baisa1 and is about 145 characters long.' : 'Paste the code first.'; render(); return; }
  S.busy = true; S.problem = ''; render();
  try {
    await ask(code.id, { do: 'hello', key: code.key });
    if (!store.set('pair', { ...code, since: Date.now() })) throw new Error('not kept');
    Object.assign(S, { code: '', busy: false, renew: false, screen: null, tab: 'today' });
    navigator.storage?.persist?.().catch(() => { /* the phone decides */ });
    sync.restart(); render(); toast('Connected'); bring();
  } catch (err) {
    S.busy = false; S.problem = err.message === 'not kept' ? 'Connected, but this browser does not let the app keep the code. Is private browsing on?' : explain(err);
    render();
  }
}
async function paste() {
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) throw new Error('empty');
    $('#code').value = text.trim(); connect();
  } catch { $('#code').focus(); toast('Press and hold in the box, then choose Paste.'); }
}

let round = 0;
async function check() {
  const mine = ++round;
  S.checking = true; render({ keep: true });
  const lines = await runChecks({ pair: store.get('pair'), opened, read: async () => { await sync.refresh(); return sync.line; } });
  if (mine !== round) return;                                                   // left, unpaired or started again in the meantime
  S.lines = lines; S.checking = false; render({ keep: true });
}
const stopCheck = () => { round++; S.checking = false; };

// ── taps ────────────────────────────────────────────────────────────────────

const go = change => { Object.assign(S, change); if (F) fit(); render({ keep: true, from: pressed }); };
const fresh = (change, to) => { Object.assign(S, change); if (F) fit(); render({ from: to || pressed }); };
let stood = 0;                                         // how far down Trends was when a category was opened

const ACTS = {
  tab: v => { closeSheet(); fresh({ tab: v, cat: null, more: false }); },
  all: () => fresh({ tab: 'activity', card: ALL, q: '', shown: 0 }),
  trend: v => fresh({ tab: 'trends', cat: null, more: false, period: 'month', month: F.month, part: v === 'limit' ? 'limit' : 'spending', ...(v === 'all' ? { scope: ALL } : {}) }),
  part: v => go({ part: v, more: false }),
  against: v => fresh({ tab: 'trends', cat: null, more: false, part: 'limit', period: 'month', month: +v }),
  period: v => go({ period: v, more: false }),
  month: v => go({ month: S.month + +v, more: false }),
  year: v => go({ year: S.year + +v, more: false }),
  pick: (v, key) => { go({ picked: +v }); if (key) $('#chart').focus({ preventScroll: true }); },
  open: v => go({ period: 'month', month: +v, more: false }),
  chart: v => { go({ chart: v }); keepView(); },
  list: v => { go({ list: v, more: false }); keepView(); },
  more: () => go({ more: !S.more }),
  cat: v => {
    const el = $('#v-trends'), was = S.cat; if (v) stood = el.scrollTop;
    fresh({ cat: v || null }, !v && placeOf({ dataset: { act: 'cat', v: was } })); if (!v) el.scrollTop = stood;      // back to the line it was opened from
  },
  card: v => go({ card: shows(v) ? v : ALL, shown: 0 }),
  shown: v => { const n = document.querySelectorAll('#feed .li').length; go({ shown: +v }); document.querySelectorAll('#feed .li')[n]?.focus({ preventScroll: true }); },
  sheet: v => { if (v === 'limit') { const k = running(), next = F.coming(k); Object.assign(S, { typed: asTyped(next ? next[1] : F.limit(k)), untouched: true, from: 'next' }); } openSheet(v); },
  close: () => closeSheet(),
  buy: v => { S.buy = v; S.naming = false; openSheet('buy'); },
  scope: v => { closeSheet(); go({ scope: v, more: false }); keepView(); },
  refresh: async () => {
    const good = await bring(), n = outbox.waiting.length;
    if (good) toast(n ? `The figures are up to date, but ${plural(n, 'change')} ${n === 1 ? 'is' : 'are'} ${notYet(outbox.waiting)}.` : 'Up to date', n ? 6000 : undefined); else if (sync.error && F) toast(`Not updated. ${first(explain(sync.error))}`);      // the rest stands at the top of the screen
  },
  look: v => { look = v; store.set('look', v); dress(); outbox.add({ what: 'look', look: v }); render({ keep: true }); },
  screen: v => { closeSheet(); stopCheck(); fresh({ screen: v || null, lines: [] }); if (v === 'check') check(); else if (!F && !sync.refused) bring(); },
  check, paste, connect,

  // the limit
  key: v => { S.typed = press(S.untouched && v !== 'del' ? '' : S.typed, v); S.untouched = false; resheet(); },
  amount: v => { S.typed = v; S.untouched = true; resheet(); },
  from: v => { S.from = v; resheet(); },
  setlimit: v => {                                                              // v: the month that ran when the panel was drawn. What it said is what counts, also when midnight has come since. Only a month that is over by then keeps its limit, and the one that runs now takes the new one, here as in the sheets
    const q = limitChange(F, S, S.from === 'now' ? running() : +v, known()), stays = `The limit stays at ${fmt(typed(S))}.`; closeSheet();
    if (q) put(q); else if (outbox.unsent && outbox.open.some(x => x.what === 'limit')) ACTS.send(); else toast(stays);      // the same once more, because it is not in the sheets yet
  },
  // a category for a shop
  sort: v => { Object.assign(S, { others: v === 'all', later: [], pick: null }); nextShop(); openSheet('sort'); },
  others: () => { S.others = true; nextShop(); resheet(); },
  naming: () => { S.naming = true; resheet(); },
  pickcat: v => { const r = F.row(S.buy), name = S.sheet === 'sort' ? asked(context())?.name : r && F.nameOf(r.shop); if (!name) return; Object.assign(S, { pick: v, name, text: ruleText(F, name), via: S.sheet }); openSheet('name'); },
  unpick: () => openSheet(S.via),
  savename: () => { const text = asRule(S.text); if (!reached(F, text).length) return; put({ what: 'shop', text, category: S.pick }); S.naming = false; nextShop(); openSheet(S.via); },
  leave: v => { put({ what: 'skip', text: v.toUpperCase() }); nextShop(); openSheet('sort'); },
  later: v => { S.later.push(v); nextShop(); openSheet('sort'); },
  rename: v => { const r = F.row(S.buy), rule = r && ruleFor(F, r); S.naming = false; if (rule && (rule[1] !== v || !known())) put({ what: 'shop', text: rule[0], category: v }); resheet(); },
  // the rest
  setgoal: v => { if (v !== F.goal || !known()) put({ what: 'goal', category: v }); openSheet('settings'); },
  send: async () => { underway('Saving\u2026'); if (await sendNow()) { over(NOTHING); if (sync.old) sync.refresh(); } else missed(); },
  drop: async () => {
    if (!outbox.drop()) return toast('It is on its way right now. Wait a moment.');
    if (!outbox.unsent) { toast('This phone no longer tries it. If part of it was done already, the rest follows by itself.', 7000); sync.refresh(); return; }      // an undo: the bridge finishes one that it has begun with, and the figures show what became of it
    underway(outbox.open.some(q => q.what === 'drop') ? 'Taking it back\u2026' : 'Saving\u2026'); if (await sendNow()) { over(NOTHING); catchUp(); } else missed();      // or what had to wait behind it goes now
  },
  seen: () => outbox.seen(),
  undo: () => { if (F.last) put({ what: 'undo', of: F.last.id, name: F.last.what }); },

  here: () => fresh({ inBrowser: true }),
  newcode: () => { closeSheet(); stopCheck(); fresh({ renew: true, problem: '', code: '' }); },
  oldcode: () => fresh({ renew: false, problem: '', code: '' }),
  forget: () => { const which = F?.phone ? `phone ${F.phone}` : 'this phone'; closeSheet(); stopCheck(); outbox.clear(); sync.forget(); figures(); fresh({ screen: null, renew: false, tab: 'today', problem: '', code: '', lines: [], scope: ALL, card: ALL, buy: null, q: '' }); store.remove('view'); store.remove('look'); toast(`This phone has forgotten the code. To make the code itself useless, disconnect ${which} on the Phone tab.`, 7000); }
};
/** The queue keeps to the shop it has asked about, also when new figures change the order. */
function nextShop() { S.ask = null; S.ask = asked(context())?.key ?? null; if (!S.ask) catchUp(); }
/** Sends what waits at once, and shows that it is under way. */
function sendNow() { outbox.hurry(); const done = outbox.flush(); render({ keep: true }); return done; }
function act(name, ...args) { return ACTS[name]?.(...args); }

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { pressed = placeOf(b); act(b.dataset.act, b.dataset.v); pressed = null; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); else if (e.key === 'Enter' && e.target.matches?.('#text,#q')) e.target.blur(); });
document.addEventListener('touchmove', e => { const at = document.activeElement; if (at?.id === 'q' && !e.target.closest?.('.search')) at.blur(); }, { passive: true });      // scrolling through what was found closes the keyboard, as everywhere on the phone
document.addEventListener('input', e => { if (e.target.id === 'text') { S.text = e.target.value; reach(); } else if (e.target.id === 'code' && readCode(e.target.value)) connect(); });      // a whole code is there: nothing more to press
addEventListener('keydown', () => { document.documentElement.dataset.keys = ''; }, true);            // the ring around the focus is for those who use keys
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);
showPresses();
let turning; addEventListener('resize', () => { clearTimeout(turning); turning = setTimeout(() => { if (place() === 'app' && S.tab === 'trends') render({ keep: true }); }, 150); });

/** update.js asks this before it switches to a newer version. When the app has just been left, only a request that is under way or a code in the box may hold it back. */
globalThis.baisaBusy = left => S.busy || !!outbox.busy || !!$('#code')?.value || (!left && (down || !!S.sheet || !!S.q));

// ── start ───────────────────────────────────────────────────────────────────

dress(); scale(); show();
mendHeight($('#app'), () => { const v = $('.view.on'), y = v?.scrollTop; return () => { if (v) v.scrollTop = y; }; });
if (sync.pair) bring();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return outbox.hurry();
  scale();
  if (sync.pair && (sync.old || outbox.open.length)) bring();
});
addEventListener('online', () => { if (sync.pair && (sync.error || outbox.unsent)) bring(); });
setInterval(() => {
  if (document.hidden || !sync.pair || sync.refused) return;
  if (sorting()) outbox.flush(); else if (outbox.open.length || sync.now() - sync.at > 5 * 60000) bring();
}, 60000);
