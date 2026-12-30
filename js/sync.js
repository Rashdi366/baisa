// Fetches the figures and keeps the last ones on the phone, so the app has something to show at once and without a connection.
import { ask as askBridge, BridgeError, explain } from './bridge.js';
import { dayName, dayOf } from './time.js';

const FRESH = 60000;         // younger figures are not fetched again just because the app is opened
const REST = 30000;          // the break when Google has counted too many requests in a minute

export class Sync {
  /** onChange is called whenever something to show has changed, onRead when the figures were read again, onRested when a break that Google asked for is over. digest gets every answer before it is kept, and throws when the app cannot use it. onNews(was, is): other figures have taken the place of those from before. */
  constructor({ store, onChange, onRead = () => {}, onRested = () => {}, onNews = () => {}, digest = () => {}, ask = askBridge, now = Date.now, later = setTimeout }) {
    Object.assign(this, { store, onChange, onRead, onRested, onNews, digest, ask, now, later: (job, ms) => later(job, ms) });
    this.answer = null; this.at = 0; this.rest = 0; this.busy = null; this.error = null; this.noRoom = false; this.queue = Promise.resolve();
    const kept = store.get('answer');
    if (kept?.answer) try { digest(kept.answer); this.answer = kept.answer; this.at = kept.at || 0; } catch { store.remove('answer'); }      // from an older version: the next answer brings new ones
  }
  get pair() { return this.store.get('pair'); }
  get old() { return this.now() - this.at > FRESH; }
  /** Today by the clock of the sheets, counted on from the last answer: just after midnight on the 1st the figures on the screen are still those of last month. A clock on the phone that is wrong by months counts for nothing. */
  get day() {
    const then = this.answer?.now, gone = this.now() - this.at; if (!then) return null;
    const day = then.day + Math.floor((then.minute + gone / 60000) / 1440);
    return gone > 0 && day - then.day <= 62 ? day : then.day;
  }
  /** The key is no longer valid: asking again would not help. */
  get refused() { return this.error?.kind === 'key'; }

  /** One request after the other. Otherwise figures from before a change could arrive after it. */
  turn(job) { const p = this.queue.then(job); this.queue = p.catch(() => { /* whoever asked hears of it */ }); return p; }

  /** Fetches once; a second call while one is under way waits for the same answer. True when the figures are fresh afterwards. */
  refresh() {
    if (this.busy) return this.busy;
    if (!this.pair) return Promise.resolve(false);
    const mine = this.busy = this.turn(() => this.fetch()).finally(() => { if (this.busy === mine) this.busy = null; this.onChange(); });
    this.onChange();
    return mine;
  }
  /** After a new code: what went wrong with the old one no longer matters, and an answer to it no longer counts or holds anything up. */
  restart() { this.error = null; this.busy = null; this.rest = 0; this.queue = Promise.resolve(); }
  /** Every request goes through here. During a break nothing is sent, whoever asks, and afterwards the app goes on by itself. */
  async talk(pair, message) {
    if (this.now() < this.rest) throw new BridgeError('wait', '', true);
    try { return await this.ask(pair.id, { ...message, key: pair.key, seen: this.answer?.seen }); } catch (err) {
      if (err.kind === 'wait') { this.rest = this.now() + REST; this.later(() => this.onRested(), REST); }
      throw err;
    }
  }
  async fetch() {
    const pair = this.pair;
    if (!pair) return false;                                                    // unpaired while this waited for its turn
    try {
      const got = await this.talk(pair, { do: 'read' });
      if (this.pair?.key !== pair.key) return false;                            // or in the meantime
      if (!this.take(got)) throw new BridgeError(got.same ? 'garbled' : 'strange');
      this.onRead();
      return true;
    } catch (err) {
      if (this.pair?.key !== pair.key) return false;
      this.error = err instanceof BridgeError ? err : new BridgeError('failed', 'The app could not use the answer.');
      return false;
    }
  }
  /** Takes the figures out of an answer. False when it brought none. Figures that cannot be used do not take the place of those that can. */
  take(got) {
    if (got.same ? !this.answer : !got.cards) return false;
    const next = got.same ? { ...this.answer, now: got.now, build: got.build, phone: got.phone, status: got.status || this.answer.status } : got;
    try { this.digest(next); } catch (err) { console.error(err); throw new BridgeError('strange'); }
    const was = this.answer; this.answer = next; this.at = this.now(); this.error = null;
    if (was && !got.same) this.onNews(was, next);
    this.noRoom = !this.store.set('answer', { at: this.at, answer: this.answer });
    return true;
  }
  /** Sends changes of one kind. Resolves when the bridge has confirmed them. figures: they came along, read after the changes. refused: those that never can be done, each with its reason. notes: done, but there is something to say about them. */
  change(what, list, more = false) {
    return this.turn(async () => {
      const pair = this.pair;
      if (!pair) throw new BridgeError('key');
      let got;
      try { got = await this.talk(pair, { do: 'change', what, list, more }); } catch (err) { if (err.kind === 'key' && this.pair?.key === pair.key) this.error = err; throw err; }
      const { refused = [], notes = [], ...figures } = got; let along = false;
      try { along = this.pair?.key === pair.key && this.take(figures); } catch { /* the changes are done, whatever came along with them */ }
      return { figures: along, refused, notes };
    });
  }
  /** The figures turned out not to be usable after all. The pairing stays. */
  drop() { this.answer = null; this.at = 0; this.store.remove('answer'); this.error = new BridgeError('strange'); }
  forget() { this.answer = null; this.at = 0; this.rest = 0; this.error = null; this.noRoom = false; this.store.remove('answer'); this.store.remove('pair'); }

  /** For the line under the figures. */
  get line() {
    const d = new Date(this.at), n = new Date(this.now()), two = x => String(x).padStart(2, '0');
    return {
      refused: this.refused, failed: !!this.error, at: this.at, state: this.busy ? 'busy' : 'idle', today: d.toDateString() === n.toDateString(), day: this.at ? dayName(dayOf(d.getFullYear(), d.getMonth() + 1, d.getDate())) : '', time: this.at ? `${two(d.getHours())}:${two(d.getMinutes())}` : '',
      problem: this.error ? explain(this.error) : this.noRoom ? 'This phone has no room to keep the figures.' : ''
    };
  }
}
