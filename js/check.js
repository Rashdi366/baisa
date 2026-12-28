// The connection check: what works on this phone and what does not, in words that can be read out or sent on as a screenshot.
import { ask, explain, BridgeError } from './bridge.js';
import { BUILD } from './build.js';
import { filesKept } from './worker.js';
import { insets, isStandalone, screenFits } from './phone.js';
import { esc, moment } from './ui.js';

const MARKS = { yes: ['✓', 'Yes'], no: ['✕', 'No'], maybe: ['!', 'Not sure'] };

/** Notes that the app was opened, so the check can show that the phone really keeps things. Null when it keeps nothing. */
export function countOpening(store, now = Date.now()) {
  const o = store.get('opened'), next = o?.first ? { first: o.first, times: (o.times || 0) + 1 } : { first: now, times: 1 };
  return store.set('opened', next) ? next : null;
}

/** What can be said about keeping. Only a later day proves it, and only on the Home Screen: Safari deletes what a page has kept after seven days without a visit. */
export function keeping(opened, home, now = Date.now()) {
  if (!opened) return ['no', 'This browser does not let the app keep anything.'];
  const so = `Opened ${opened.times === 1 ? 'once' : opened.times + ' times'}, first on ${moment(opened.first)}.`;
  if (!home) return ['maybe', `${so} In Safari it is deleted after seven days without a visit. On the Home Screen it stays.`];
  return new Date(opened.first).toDateString() === new Date(now).toDateString() ? ['maybe', `${so} Open it again tomorrow: then this is certain.`] : ['yes', so];
}

/** pair and opened as kept on the phone. Returns lines { state, title, text }; refused is set when the key is no longer valid. */
export async function runChecks({ pair, opened, asker = ask, kept = filesKept, home = isStandalone(), room = { width: innerWidth, height: innerHeight, full: screen.height, ...insets() } }) {
  const lines = [], add = (state, title, text) => lines.push({ state, title, text });
  add(home ? 'yes' : 'maybe', 'Opened from the Home Screen', home ? 'Without Safari around it.' : 'No, this is a browser window. Add it to the Home Screen and open it there.');
  add(!home || screenFits(room) ? 'yes' : 'maybe', 'Fits the screen', `${room.width} × ${room.height} points, on a screen ${room.full} high. ${room.top} kept free for the clock, ${room.bottom} for the home bar.`);

  const began = Date.now(), secs = () => ((Date.now() - began) / 1000).toFixed(1);
  if (!pair) add('no', 'Paired with your spreadsheet', 'Not yet.');
  else {
    try {
      const a = await asker(pair.id, { do: 'hello', key: pair.key });
      add('yes', 'Your spreadsheet answers', `In ${secs()} seconds. Script ${a.build}, app ${BUILD}.`);
      add('yes', 'Paired with your spreadsheet', `Since ${moment(pair.since)}.`);
    } catch (err) {
      const refused = lines.refused = err instanceof BridgeError && err.kind === 'key';
      add(refused ? 'yes' : 'no', 'Your spreadsheet answers', refused ? `In ${secs()} seconds.` : explain(err));
      add(refused ? 'no' : 'maybe', 'Paired with your spreadsheet', refused ? explain(err) : `Since ${moment(pair.since)}. This could not be checked just now.`);
    }
  }

  add(keeping(opened, home)[0], 'The phone keeps what you set', keeping(opened, home)[1]);
  const all = await kept();
  add(all ? 'yes' : 'maybe', 'Opens without a connection', all ? 'All its files are stored on the phone.' : 'Not yet. Open it once more while online.');
  return lines;
}

/** asking: the question before this phone forgets the code. */
export const checkScreen = (lines, { busy = false, asking = false } = {}) => `<div class="top"><h1 class="vt">Connection check</h1></div>
  <section class="card" aria-busy="${busy}">${lines.map(l => `<div class="chk ${esc(l.state)}"><i aria-hidden="true">${MARKS[l.state][0]}</i><div><b>${esc(l.title)}<span class="vh">: ${MARKS[l.state][1]}.</span></b><span>${esc(l.text)}</span></div></div>`).join('') || '<div class="sub" role="status">Checking…</div>'}</section>
  ${asking ? `<section class="card" role="alertdialog" aria-labelledby="askTitle" aria-describedby="askText"><h2 id="askTitle" tabindex="-1">Forget the code on this phone?</h2><p class="sub" id="askText">You need a new code to use Baisa here again. Your sheets do not change.</p><div class="btns"><button class="btn pri" data-act="keep">Keep it</button><button class="btn" data-act="forget">Forget it</button></div></section>`
    : `${lines.refused ? '<div class="btns"><button class="btn pri" data-act="newcode">Enter a new code</button></div>' : ''}<div class="btns"><button class="btn" data-act="unpair">Unpair this phone</button><button class="btn ${lines.refused ? '' : 'pri'}" data-act="check" ${busy ? 'disabled' : ''}>${busy ? 'Checking…' : 'Check again'}</button></div>`}`;
