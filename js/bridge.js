// Talking to the bridge: the small script in the owner's own spreadsheet.
// Its address and the key come from the pairing code. Neither is part of this app's files.

/** kind: offline, unreachable, down, slow, garbled, strange, or the bridge's own word: key, request, busy, wait, failed. unsent: the request never left the phone. */
export class BridgeError extends Error {
  constructor(kind, text, unsent = false) { super(text || kind); this.name = 'BridgeError'; this.kind = kind; this.unsent = unsent; }
  /** Nothing can have come of the request. After any other one it may be that only the answer got lost. */
  get idle() { return this.unsent || ['busy', 'key', 'request'].includes(this.kind); }
}

const CODE = /^baisa1\.([A-Za-z0-9_-]{20,200})\.([0-9a-f]{64})$/;

/** Takes a pairing code apart: { id, key }, or null when the text is not one. Spaces and line breaks from copying do no harm. */
export function readCode(text) {
  const m = CODE.exec(String(text ?? '').replace(/[\s\u200b\ufeff]+/g, ''));
  return m ? { id: m[1], key: m[2] } : null;
}

/** Only ever Google's own address, so a code can never point the app somewhere else. The exception is a test bridge on this computer. */
export function addressOf(id, here = globalThis.location) {
  if (here && /^(localhost|127\.0\.0\.1)$/.test(here.hostname) && id.startsWith('local-')) return new URL('/exec', here.href).href;
  return `https://script.google.com/macros/s/${encodeURIComponent(id)}/exec`;
}

/** Sends one message and returns the bridge's answer. Throws a BridgeError when there is none, or when the bridge says no. */
export async function ask(id, message, { wait = 40000, fetcher = globalThis.fetch, here } = {}) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), wait), offline = () => globalThis.navigator?.onLine === false, unsent = offline();
  let res, text;
  try {
    res = await fetcher(addressOf(id, here), {
      method: 'POST',
      body: JSON.stringify({ v: 1, ...message }),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },      // a plain request, so the browser asks for no permission first: Apps Script could not answer that
      redirect: 'follow', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: stop.signal
    });
    text = await res.text();
  } catch {
    if (stop.signal.aborted) throw new BridgeError('slow');
    throw offline() ? new BridgeError('offline', '', unsent) : new BridgeError('unreachable');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new BridgeError(res.status === 429 || res.status >= 500 ? 'down' : 'unreachable');
  let out;
  try { out = JSON.parse(text); } catch { throw new BridgeError('garbled'); }
  if (!out || typeof out !== 'object') throw new BridgeError('garbled');
  if (out.ok !== true) throw new BridgeError(typeof out.error === 'string' ? out.error : 'failed', typeof out.text === 'string' ? out.text : '');
  return out;
}

const WORDS = {
  offline: 'No connection. Try again when the phone is online.',
  unreachable: 'Your spreadsheet could not be reached. Try again in a moment. If this stays, get a new code on its Phone tab.',
  down: 'Google is busy or has a problem. Try again in a few minutes.',
  slow: 'Your spreadsheet took too long to answer. Try again.',
  garbled: 'The answer from your spreadsheet could not be read. Try again in a moment.',
  key: 'This pairing is no longer valid. Get a new code on the Phone tab of your spreadsheet.',
  request: 'The app and the script in your spreadsheet do not understand each other. One of the two may be older than the other.',
  busy: 'Your spreadsheet is busy with another change. Try again in a moment.',
  wait: 'Google asks for a short break after so many changes. The app goes on by itself in a moment.',
  strange: 'The app could not use the answer. It may be older than the script in your spreadsheet: close it and open it again.'
};
/** One sentence for the person about what went wrong. */
export function explain(err) {
  if (!(err instanceof BridgeError)) return 'Something went wrong in the app itself.';
  return WORDS[err.kind] || (err.message && err.message !== err.kind ? err.message : 'Your spreadsheet could not do that.');
}
