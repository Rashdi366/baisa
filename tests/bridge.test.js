import assert from 'node:assert/strict';
import test from 'node:test';
import { addressOf, ask, BridgeError, explain, readCode } from '../js/bridge.js';

const ID = 'AKfycbTEST_deployment-id_0123456789', KEY = '0123456789abcdef'.repeat(4), CODE = `baisa1.${ID}.${KEY}`;
const answer = (body, status = 200) => async () => ({ ok: status < 400, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const kindOf = async p => { try { await p; } catch (e) { assert.ok(e instanceof BridgeError, String(e)); return e.kind; } return 'no error'; };

test('reads a pairing code, however it was copied', () => {
  for (const t of [CODE, `  ${CODE}\n`, CODE.slice(0, 30) + '\n' + CODE.slice(30), '\ufeff' + CODE]) assert.deepEqual(readCode(t), { id: ID, key: KEY });
  for (const t of ['', null, undefined, 'baisa1.', CODE.slice(0, -1), CODE + 'a', CODE.toUpperCase(), CODE.replace('baisa1', 'baisa2'), `baisa1.https://evil.example/.${KEY}`, `baisa1.${ID}/../x.${KEY}`]) assert.equal(readCode(t), null, String(t).slice(0, 40));
});

test('the app only ever talks to Google, except to a test bridge on this computer', () => {
  assert.equal(addressOf(ID, new URL('https://someone.github.io/baisa/')), `https://script.google.com/macros/s/${ID}/exec`);
  assert.equal(addressOf('local-bridge-for-tests', new URL('https://someone.github.io/baisa/')), 'https://script.google.com/macros/s/local-bridge-for-tests/exec');
  assert.equal(addressOf('local-bridge-for-tests', new URL('http://127.0.0.1:8765/baisa/')), 'http://127.0.0.1:8765/exec');
  assert.equal(addressOf(ID, new URL('http://localhost:8765/baisa/')), `https://script.google.com/macros/s/${ID}/exec`);
});

test('the key travels in the body only, in a request that needs no permission round trip', async () => {
  let url, opt; const out = await ask(ID, { do: 'hello', key: KEY }, { fetcher: async (u, o) => { url = u; opt = o; return answer({ ok: true, build: 1 })(); } });
  assert.equal(out.build, 1); assert.ok(!url.includes(KEY));
  assert.deepEqual(JSON.parse(opt.body), { v: 1, do: 'hello', key: KEY });
  assert.equal(opt.method, 'POST'); assert.deepEqual(Object.keys(opt.headers), ['Content-Type']); assert.match(opt.headers['Content-Type'], /^text\/plain/);
  assert.equal(opt.credentials, 'omit'); assert.equal(opt.cache, 'no-store'); assert.equal(opt.referrerPolicy, 'no-referrer');
});

test('every way it can go wrong has a name and a sentence', async () => {
  assert.equal(await kindOf(ask(ID, {}, { fetcher: async () => { throw new TypeError('Load failed'); } })), 'unreachable');
  assert.deepEqual([['busy'], ['key'], ['request'], ['wait', '', true], ['wait'], ['failed', 'x'], ['slow'], ['unreachable'], ['offline']].map(a => new BridgeError(...a).idle), [true, true, true, true, false, false, false, false, false], 'after some mishaps nobody knows whether the request arrived');
  assert.equal(await kindOf(ask(ID, {}, { fetcher: answer('<html>Sorry</html>') })), 'garbled');
  assert.equal(await kindOf(ask(ID, {}, { fetcher: answer('null') })), 'garbled');
  assert.equal(await kindOf(ask(ID, {}, { fetcher: answer({ ok: true }, 404) })), 'unreachable');
  for (const s of [429, 500, 503]) assert.equal(await kindOf(ask(ID, {}, { fetcher: answer({ ok: true }, s) })), 'down');
  assert.equal(await kindOf(ask(ID, {}, { fetcher: answer({ ok: false, error: 'key' }) })), 'key');
  assert.equal(await kindOf(ask(ID, {}, { fetcher: answer({ ok: false }) })), 'failed');
  assert.equal(await kindOf(ask(ID, {}, { fetcher: answer({}) })), 'failed');
  assert.equal(await kindOf(ask(ID, {}, { wait: 20, fetcher: (u, o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('aborted')))) })), 'slow');
  for (const k of ['offline', 'unreachable', 'down', 'slow', 'garbled', 'key', 'request', 'busy', 'failed', 'something new']) { assert.match(explain(new BridgeError(k)), /^[A-Z].*\.$/); assert.doesNotMatch(explain(new BridgeError(k)), /bridge/i, 'the owner knows a spreadsheet, not a bridge'); }
  assert.equal(explain(new BridgeError('failed', 'The Categories tab is full.')), 'The Categories tab is full.');
  assert.match(explain(new Error('x')), /app itself/);
});
