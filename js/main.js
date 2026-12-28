// Starts the app, decides which screen is shown, and turns taps into changes.
import { ask, explain, readCode } from './bridge.js';
import { BUILD } from './build.js';
import { checkScreen, countOpening, runChecks } from './check.js';
import { ALL, Figures } from './figures.js';
import { icon } from './look.js';
import { PANELS } from './panels.js';
import { isApple, isStandalone } from './phone.js';
import { badge, game, goals, starLine, starTile } from './play.js';
import { activity, feed, tint, today, trends } from './screens.js';
import { store } from './store.js';
import { Sync } from './sync.js';
import { yearOf } from './time.js';
import { $, toast } from './ui.js';
import { installScreen, pairScreen, waitScreen } from './welcome.js';

// ── what is shown ───────────────────────────────────────────────────────────

const view = store.get('view') || {};                 // how the owner likes to look at things; kept on this phone
const S = {
  tab: 'today', part: 'spending', scope: view.scope || ALL, period: 'month', month: null, year: null, picked: null, chart: view.chart || 'line', list: view.list || 'cats', more: false, cat: null,
  card: ALL, q: '', shown: 0, sheet: null, buy: null, screen: null,
  inBrowser: false, renew: false, code: '', busy: false, problem: '', lines: [], checking: false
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

const opened = countOpening(store);

/** New figures arrive on their own time. While a finger is on the screen the drawing waits, so nothing changes under it. */
let down = false, owed = false;
const arrive = () => { if (down) { owed = true; return; } owed = false; show({ keep: true }); };
addEventListener('pointerdown', () => { down = true; }, true);
['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { down = false; if (owed) setTimeout(arrive, 60); }, true));
const sync = new Sync({ store, onChange: arrive, digest: a => new Figures(a) });

/** Works the answer into figures, and keeps the screen's own choices inside what exists. */
function figures() {
  if (!sync.answer) { F = null; return; }
  const was = F?.month;
  if (F?.answer !== sync.answer) { F = new Figures(sync.answer); F.answer = sync.answer; F.build = sync.answer.build; }
  if (S.scope !== ALL && !F.card(S.scope)) S.scope = ALL;
  if (S.card !== ALL && !F.card(S.card)) S.card = ALL;
  const turned = was != null && was !== F.month;                                 // a month has ended while the app was open: whoever stood on the running one goes along
  if (S.month == null || S.month > F.month || (turned && S.month === was)) S.month = F.month;
  if (S.year == null || S.year > yearOf(F.month) || (turned && S.year === yearOf(was))) S.year = yearOf(F.month);
  if (S.picked == null || (turned && S.picked === was % 12 + 1)) S.picked = F.month % 12 + 1;
  fit();
}
function fit() { const no = S.part === 'limit' || S.tab === 'goals' ? F.main : S.scope; S.month = Math.max(F.first(no), Math.min(F.month, S.month)); S.year = Math.max(yearOf(F.first(no)), Math.min(yearOf(F.month), S.year)); }

const context = () => ({ f: F, s: S, sync: { ...sync.line, pair: sync.pair }, look, build: BUILD, after: [], do: act, badge, goal: starLine, stars: starTile, game });

/** Which screen: a visitor in Safari, a phone without a pairing, a first visit, the connection check, or the app itself. */
function place() {
  if (S.renew) return 'pair';
  if (!sync.pair) return isApple() && !isStandalone() && !S.inBrowser ? 'install' : 'pair';
  if (S.screen === 'check') return 'check';
  return F ? 'app' : 'wait';
}

/** New figures on the screen. Should this version not be able to show them after all, they go and the app says so, instead of standing still for good. */
function show(how) { try { figures(); render(how); } catch (err) { console.error(err); sync.drop(); figures(); render(); } }

function render({ keep = false } = {}) {
  const at = place(), app = at === 'app', name = app ? S.tab : 'hello', el = $('#v-' + name), top = keep && el.classList.contains('on') ? el.scrollTop : 0, along = keep ? $('.chips', el)?.scrollLeft || 0 : 0, c = context(), focus = held();
  document.querySelectorAll('.view').forEach(v => { v.classList.toggle('on', v === el); if (v !== el) v.innerHTML = ''; });      // one screen at a time, so no two things on the page share a name
  document.body.classList.toggle('busy', c.sync.state === 'busy');
  $('#tabs').hidden = !app;
  if (app && keep && S.tab === 'activity' && document.activeElement?.id === 'q') { $('#feed').innerHTML = feed(c); return; }      // someone is typing in the search box
  if (app) {
    el.innerHTML = TABS[S.tab][2](c);
    $('#tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${icon(t[1])}${t[0]}</button>`).join('');
    const colour = tint(c); el.style.background = colour ? `linear-gradient(180deg, color-mix(in srgb, ${colour} 46%, var(--bg)), var(--bg) 300px)` : '';
    c.after.forEach(job => job());
  } else if (at === 'install') el.innerHTML = installScreen();
  else if (at === 'pair') { if (!(keep && $('#code'))) el.innerHTML = pairScreen({ text: S.code, busy: S.busy, problem: S.problem, again: S.renew }); }      // what is being typed stays
  else if (at === 'check') el.innerHTML = checkScreen(S.lines, { busy: S.checking });
  else el.innerHTML = waitScreen(c.sync);
  el.scrollTop = top; chips(el, along);
  if (S.sheet && (app || S.sheet === 'unpair')) $('#sheetBody').innerHTML = PANELS[S.sheet](c); else if (S.sheet) closeSheet();
  giveBack(focus);
}

/** A new drawing replaces the button that was just used. Whoever listens instead of looks must not lose their place because of that. */
const placeOf = b => (b ? (b.id ? '#' + b.id : `[data-act="${b.dataset.act}"]${b.dataset.v == null ? '' : `[data-v="${CSS.escape(b.dataset.v)}"]`}`) : null);
const held = () => placeOf(document.activeElement?.closest?.('[data-act],#chart,#sheetTitle'));
function giveBack(where) { if (where && document.activeElement === document.body) $(where, S.sheet ? $('#sheet') : document)?.focus({ preventScroll: true }); }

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
function closeSheet() {
  if (!S.sheet) return;
  S.sheet = null; $('#sheet').classList.remove('on'); $('#sheet').style.transform = ''; $('#scrim').classList.remove('on'); $('#views').inert = false; $('#tabs').inert = false;
  if (opener) $(opener)?.focus({ preventScroll: true });
  opener = null;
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
    render(); toast('Connected'); sync.restart();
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

const go = change => { Object.assign(S, change); if (F) fit(); render({ keep: true }); };
const fresh = change => { Object.assign(S, change); if (F) fit(); render(); };

const ACTS = {
  tab: v => { closeSheet(); fresh({ tab: v, cat: null, more: false }); },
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
  cat: v => fresh({ cat: v || null }),
  card: v => go({ card: v, shown: 0 }),
  shown: v => go({ shown: +v }),
  sheet: v => openSheet(v),
  close: () => closeSheet(),
  buy: v => { S.buy = v; openSheet('buy'); },
  scope: v => { closeSheet(); go({ scope: v, more: false }); keepView(); },
  refresh: async () => { if (await sync.refresh()) toast('Up to date'); else if (sync.error) toast(explain(sync.error)); },
  look: v => { look = v; store.set('look', v); dress(); render({ keep: true }); },
  screen: v => { closeSheet(); stopCheck(); fresh({ screen: v || null, lines: [] }); if (v === 'check') check(); else if (!F && !sync.refused) sync.refresh(); },
  check, paste, connect,
  here: () => fresh({ inBrowser: true }),
  newcode: () => { closeSheet(); stopCheck(); fresh({ renew: true, problem: '', code: '' }); },
  oldcode: () => fresh({ renew: false, problem: '', code: '' }),
  forget: () => { closeSheet(); stopCheck(); sync.forget(); figures(); fresh({ screen: null, renew: false, tab: 'today', problem: '', code: '', lines: [], scope: ALL, card: ALL, buy: null, q: '' }); store.remove('view'); toast('This phone has forgotten the code. To make the code itself useless, tick the box on the Phone tab.', 7000); }
};
function act(name, ...args) { return ACTS[name]?.(...args); }

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { pressed = placeOf(b); act(b.dataset.act, b.dataset.v); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
addEventListener('keydown', () => { document.documentElement.dataset.keys = ''; }, true);            // the ring around the focus is for those who use keys
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);
let turning; addEventListener('resize', () => { clearTimeout(turning); turning = setTimeout(() => { if (place() === 'app' && S.tab === 'trends') render({ keep: true }); }, 150); });

/** update.js asks this before it switches to a newer version. When the app has just been left, only a request that is under way or a code in the box may hold it back. */
globalThis.baisaBusy = left => S.busy || !!$('#code')?.value || (!left && (down || !!S.sheet || !!S.q));

// ── start ───────────────────────────────────────────────────────────────────

dress(); show();
if (sync.pair) sync.refresh();
document.addEventListener('visibilitychange', () => { if (!document.hidden && sync.pair && sync.old) sync.refresh(); });
addEventListener('online', () => { if (sync.pair && sync.error) sync.refresh(); });
setInterval(() => { if (!document.hidden && sync.pair && !sync.refused && sync.now() - sync.at > 5 * 60000) sync.refresh(); }, 60000);
