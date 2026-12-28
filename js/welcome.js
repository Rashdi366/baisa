// The two screens before the app knows its spreadsheet: put it on the Home Screen, then paste the pairing code.
import { esc } from './ui.js';

const MARK = '<img class="mark" src="icons/icon-192.png" alt="" width="92" height="92">';

/** In Safari: an app on the Home Screen has a memory of its own, so the code belongs there and not here. */
export const installScreen = () => `<div class="hello">${MARK}
  <h1>Put Baisa on your Home Screen</h1>
  <p>It opens like an app then, without Safari around it, and it remembers your spreadsheet.</p>
  <ol class="steps card">
    <li><span>Tap <b>Share</b>. In newer versions of Safari it is behind the <b>•••</b> button.</span></li>
    <li><span>Choose <b>Add to Home Screen</b>. You may have to scroll or tap More to see it.</span></li>
    <li><span>Leave <b>Open as Web App</b> switched on and tap <b>Add</b>.</span></li>
    <li><span>Open Baisa from the Home Screen.</span></li>
  </ol>
  <div class="btns"><button class="btn" data-act="here">Use it in the browser instead</button></div>
</div>`;

/** Paired, but no figures on this phone yet. line: how the first fetch is doing. */
export const waitScreen = line => `<div class="hello">${MARK}
  <h1>${line.problem ? 'No figures yet' : 'Reading your sheets'}</h1>
  ${line.problem ? `<div class="note bad" role="alert">${esc(line.problem)}</div><div class="btns" style="margin-top:0">${line.refused ? '<button class="btn" data-act="screen" data-v="check">Connection check</button><button class="btn pri" data-act="newcode">Enter a new code</button>' : '<button class="btn" data-act="screen" data-v="check">Connection check</button><button class="btn pri" data-act="refresh">Try again</button>'}</div>` : '<p role="status">The first time takes a few seconds.</p><div class="spin" aria-hidden="true"></div>'}
</div>`;

/** state: { text: what is in the box, busy, problem, again: this phone was paired before, so there is a way back } */
export const pairScreen = ({ text = '', busy = false, problem = '', again = false } = {}) => `<div class="hello">${MARK}
  <h1>${again ? 'Enter a new code' : 'Connect your spreadsheet'}</h1>
  <ol class="steps card">
    <li><span>In Google Sheets, open <b>Monthly Spending Tracker - App</b> and go to the tab <b>Phone</b>.</span></li>
    <li><span>Tick the box and wait until the code is there.</span></li>
    <li><span>Copy the code, come back here and tap <b>Paste</b>.</span></li>
  </ol>
  <label class="sub" for="code">Pairing code</label>
  <textarea class="field" id="code" rows="3" placeholder="baisa1. …" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${busy ? 'disabled' : ''} aria-describedby="codeProblem">${esc(text)}</textarea>
  <div class="note bad" id="codeProblem" role="alert" ${problem ? '' : 'hidden'}>${esc(problem)}</div>
  <div class="btns" style="margin-top:0"><button class="btn" data-act="paste" ${busy ? 'disabled' : ''}>Paste</button><button class="btn pri" data-act="connect" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : 'Connect'}</button></div>
  ${again ? `<button class="lk" data-act="oldcode" ${busy ? 'disabled' : ''}>Back</button>` : ''}
</div>`;
