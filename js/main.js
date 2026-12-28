// Starts the app, decides which screen is shown and reacts to taps.
import { ask, explain, readCode } from './bridge.js';
import { checkScreen, countOpening, runChecks } from './check.js';
import { isApple, isStandalone } from './phone.js';
import { store } from './store.js';
import { $, toast } from './ui.js';
import { installScreen, pairScreen } from './welcome.js';

const S = { inBrowser: false, renew: false, asking: false, code: '', busy: false, problem: '', lines: [], checking: false };
const view = $('#v-hello'), opened = countOpening(store);

/** A new drawing replaces the button that was just used. Whoever listens instead of looks must not lose their place because of that. */
const held = () => { const b = document.activeElement?.closest?.('[data-act],#code'); return b ? (b.id === 'code' ? '#code' : `[data-act="${b.dataset.act}"]`) : null; };

function render() {
  const focus = held();
  if ($('#code')) S.code = $('#code').value;                                   // what is in the box stays
  if (store.get('pair') && !S.renew) view.innerHTML = checkScreen(S.lines, { busy: S.checking, asking: S.asking });
  else if (isApple() && !isStandalone() && !S.inBrowser) view.innerHTML = installScreen();
  else view.innerHTML = pairScreen({ text: S.code, busy: S.busy, problem: S.problem, again: S.renew });
  if (S.asking) $('#askTitle').focus(); else if (focus && document.activeElement === document.body) $(focus)?.focus({ preventScroll: true });
}

let round = 0;
async function check() {
  const mine = ++round;
  S.checking = true; render();
  const lines = await runChecks({ pair: store.get('pair'), opened });
  if (mine !== round) return;                                                   // unpaired or started again in the meantime
  S.lines = lines; S.checking = false; render();
}

async function connect() {
  if (S.busy) return;
  S.code = $('#code').value;
  const code = readCode(S.code);
  if (!code) { S.problem = S.code.trim() ? 'That is not a whole pairing code. It starts with baisa1 and is about 145 characters long.' : 'Paste the code first.'; render(); return; }
  S.busy = true; S.problem = ''; render();
  try {
    await ask(code.id, { do: 'hello', key: code.key });
    if (!store.set('pair', { ...code, since: Date.now() })) throw new Error('not kept');
    $('#code').value = ''; S.busy = false; S.renew = false; S.lines = [];
    navigator.storage?.persist?.().catch(() => { /* the phone decides */ });
    toast('Connected'); check();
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
  } catch {
    $('#code').focus(); toast('Press and hold in the box, then choose Paste.');
  }
}

const ACTS = {
  here() { S.inBrowser = true; render(); },
  paste, connect, check,
  newcode() { round++; S.checking = false; S.renew = true; S.problem = ''; render(); },
  oldcode() { S.renew = false; S.problem = ''; render(); },
  unpair() { S.asking = true; render(); },
  keep() { S.asking = false; render(); },
  forget() { round++; store.remove('pair'); Object.assign(S, { asking: false, checking: false, lines: [], problem: '' }); render(); toast('This phone has forgotten the code. To make the code itself useless, tick the box on the Phone tab.', 7000); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACTS[b.dataset.act]?.(b.dataset.v); });

/** update.js asks this before it switches to a newer version. */
globalThis.baisaBusy = () => S.busy || S.asking || !!$('#code')?.value;

render();
if (store.get('pair')) check();
