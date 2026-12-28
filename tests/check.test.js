import assert from 'node:assert/strict';
import test from 'node:test';
import { BridgeError } from '../js/bridge.js';
import { checkScreen, countOpening, keeping, runChecks } from '../js/check.js';
import { PANELS } from '../js/panels.js';
import { screenFits } from '../js/phone.js';
import { installScreen, pairScreen } from '../js/welcome.js';

const NOON = new Date(2026, 11, 28, 12).getTime(), DAY = 86400000;
const box = () => { const m = new Map(); return { get: k => m.get(k) ?? null, set: (k, v) => { m.set(k, v); return true; } }; };
const room = { width: 440, height: 894, full: 956, top: 0, bottom: 34 }, pair = { id: 'x', key: 'y', since: NOON };
const run = (more = {}) => runChecks({ pair, opened: { first: NOON - DAY, times: 3 }, asker: async () => ({ ok: true, build: 7 }), kept: async () => true, home: true, room, ...more });
const state = (lines, title) => lines.find(l => l.title === title)?.state;

test('knows a screen that is used well from one with an empty strip', () => {
  assert.equal(screenFits(room), true, 'below the clock');
  assert.equal(screenFits({ ...room, height: 956, top: 62 }), true, 'behind the clock');
  assert.equal(screenFits({ ...room, top: 62 }), false, 'lower than the screen, and yet asked to keep the clock free: a strip stays empty');
  assert.equal(screenFits({ ...room, height: 956 }), false, 'behind the clock without knowing it');
  assert.equal(screenFits({ ...room, bottom: 0 }), false); assert.equal(screenFits({ width: 375, height: 647, full: 667, top: 0, bottom: 0 }), true, 'a phone with a home button');
  assert.equal(screenFits({ width: 956, height: 440, full: 956, top: 0, bottom: 21 }), true, 'on its side');
});

test('counts openings, and is only sure that things are kept on a later day', () => {
  const s = box(); assert.deepEqual(countOpening(s, NOON), { first: NOON, times: 1 }); assert.deepEqual(countOpening(s, NOON + 5), { first: NOON, times: 2 });
  assert.equal(countOpening({ get: () => null, set: () => false }), null);
  assert.equal(keeping(null, true, NOON)[0], 'no'); assert.equal(keeping({ first: NOON, times: 9 }, true, NOON + 3600000)[0], 'maybe');
  assert.equal(keeping({ first: NOON, times: 2 }, true, NOON + DAY)[0], 'yes'); assert.match(keeping({ first: NOON, times: 2 }, false, NOON + DAY)[1], /seven days/); assert.equal(keeping({ first: NOON, times: 2 }, false, NOON + DAY)[0], 'maybe');
});

test('all is well', async () => { assert.deepEqual((await run()).map(l => l.state), ['yes', 'yes', 'yes', 'yes', 'yes', 'yes']); });

test('the check also reads the sheets, and says what went wrong the last time', async () => {
  let l = await run({ read: async () => ({ failed: false, problem: '', at: NOON }) }); assert.equal(state(l, 'Reads your sheets'), 'yes');
  l = await run({ read: async () => ({ failed: true, problem: 'The file of card 1002 could not be read.', at: NOON }) }); assert.equal(state(l, 'Reads your sheets'), 'no'); assert.match(checkScreen(l, {}), /card 1002 could not be read\. The figures in the app are from 28 Dec 2026, 12:00/);
  let asked = 0; l = await run({ asker: async () => { throw new BridgeError('offline'); }, read: async () => { asked++; } }); assert.equal(state(l, 'Reads your sheets'), undefined); assert.equal(asked, 0, 'not when the spreadsheet does not even answer');
});

test('each trouble shows on its own line', async () => {
  const no = kind => async () => { throw new BridgeError(kind); };
  let l = await run({ asker: no('offline') }); assert.equal(state(l, 'Your spreadsheet answers'), 'no'); assert.equal(state(l, 'Paired with your spreadsheet'), 'maybe'); assert.ok(!l.refused);
  l = await run({ asker: no('key') }); assert.equal(state(l, 'Your spreadsheet answers'), 'yes'); assert.equal(state(l, 'Paired with your spreadsheet'), 'no'); assert.equal(l.refused, true);
  l = await run({ home: false, kept: async () => false, pair: null }); assert.equal(state(l, 'Opened from the Home Screen'), 'maybe'); assert.equal(state(l, 'Opens without a connection'), 'maybe'); assert.equal(state(l, 'Paired with your spreadsheet'), 'no');
  assert.equal(state(await run({ room: { ...room, top: 62 } }), 'Fits the screen'), 'maybe');
});

test('the marks are also there for those who listen, and a refused key has a way out', async () => {
  const bad = await run({ asker: async () => { throw new BridgeError('key'); } }), html = checkScreen(bad, {});
  assert.match(html, /Paired with your spreadsheet<span class="vh">: No\.<\/span>/); assert.match(html, /data-act="newcode"/); assert.doesNotMatch(checkScreen(await run(), {}), /newcode/);
  const q = PANELS.unpair({ box: { waiting: [] } }); assert.match(q, /Forget the code on this phone\?/); assert.match(q, /data-act="close">Keep it/); assert.match(html, /data-act="sheet" data-v="unpair"/);
});

test('text from outside stays text', async () => {
  const evil = '<img src=x onerror=alert(1)>';
  assert.ok(!pairScreen({ text: evil, problem: evil }).includes('<img src=x')); assert.ok(!checkScreen(await run({ asker: async () => { throw new BridgeError('failed', evil); } }), {}).includes('<img src=x'));
  assert.match(pairScreen({}), /wait until the code is there/); assert.match(pairScreen({ again: true }), /data-act="oldcode"/); assert.match(installScreen(), /Add to Home Screen/);
});
