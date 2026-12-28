// Fetches the figures and keeps the last ones on the phone, so the app has something to show at once and without a connection.
import { ask as askBridge, BridgeError, explain } from './bridge.js';
import { dayName, dayOf } from './time.js';

const FRESH = 60000;         // younger figures are not fetched again just because the app is opened

export class Sync {
  /** onChange is called whenever something to show has changed. digest gets every answer before it is kept, and throws when the app cannot use it. */
  constructor({ store, onChange, digest = () => {}, ask = askBridge, now = Date.now }) {
    Object.assign(this, { store, onChange, digest, ask, now });
    this.answer = null; this.at = 0; this.busy = null; this.error = null; this.noRoom = false;
    const kept = store.get('answer');
    if (kept?.answer) try { digest(kept.answer); this.answer = kept.answer; this.at = kept.at || 0; } catch { store.remove('answer'); }      // from an older version: the next answer brings new ones
  }
  get pair() { return this.store.get('pair'); }
  get old() { return this.now() - this.at > FRESH; }
  /** The key is no longer valid: asking again would not help. */
  get refused() { return this.error?.kind === 'key'; }

  /** Fetches once; a second call while one is under way waits for the same answer. True when the figures are fresh afterwards. */
  refresh() {
    if (this.busy) return this.busy;
    if (!this.pair) return Promise.resolve(false);
    const mine = this.busy = this.fetch().finally(() => { if (this.busy === mine) this.busy = null; this.onChange(); });
    this.onChange();
    return mine;
  }
  /** After a new code: what went wrong with the old one no longer matters, and an answer to it no longer counts. */
  restart() { this.error = null; this.busy = null; return this.refresh(); }
  async fetch() {
    const pair = this.pair;
    try {
      const got = await this.ask(pair.id, { do: 'read', key: pair.key, seen: this.answer?.seen });
      if (this.pair?.key !== pair.key) return false;                            // unpaired in the meantime
      if (got.same && !this.answer) throw new BridgeError('garbled');
      const next = got.same ? { ...this.answer, now: got.now, build: got.build, status: got.status || this.answer.status } : got;
      try { this.digest(next); } catch (err) { console.error(err); throw new BridgeError('strange'); }                      // before it takes the place of figures that can be shown
      this.answer = next; this.at = this.now(); this.error = null;
      this.noRoom = !this.store.set('answer', { at: this.at, answer: this.answer });
      return true;
    } catch (err) {
      if (this.pair?.key !== pair.key) return false;
      this.error = err instanceof BridgeError ? err : new BridgeError('failed', 'The app could not use the answer.');
      return false;
    }
  }
  /** The figures turned out not to be usable after all. The pairing stays. */
  drop() { this.answer = null; this.at = 0; this.store.remove('answer'); this.error = new BridgeError('strange'); }
  forget() { this.answer = null; this.at = 0; this.error = null; this.noRoom = false; this.store.remove('answer'); this.store.remove('pair'); }

  /** For the line under the figures. */
  get line() {
    const d = new Date(this.at), n = new Date(this.now()), two = x => String(x).padStart(2, '0');
    return {
      refused: this.refused, failed: !!this.error, at: this.at, state: this.busy ? 'busy' : 'idle', today: d.toDateString() === n.toDateString(), day: this.at ? dayName(dayOf(d.getFullYear(), d.getMonth() + 1, d.getDate())) : '', time: this.at ? `${two(d.getHours())}:${two(d.getMinutes())}` : '',
      problem: this.error ? explain(this.error) : this.noRoom ? 'This phone has no room to keep the figures.' : ''
    };
  }
}
