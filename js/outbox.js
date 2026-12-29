// What the owner sets on this phone waits here until the bridge has said that it is in the sheets. It survives closing the app.
// A change is one of: { what: 'limit', start, limit, starts }, { what: 'shop', text, category }, { what: 'skip', text }, { what: 'goal', category }, { what: 'look', look },
// { what: 'undo', of, name }: the last change in the sheets, by its id and its name, is taken back, and { what: 'drop', of, name }: one that did not get through is given up, and what was written of it goes again.
import { BridgeError } from './bridge.js';
import { fmt, nice } from './format.js';
import { calendarMonth, dayAt, dayName, Months } from './time.js';

/** These concern the changes that were just sent and not the connection, so the ones behind them can still go, as long as the order does not matter. */
const ONLY_THIS = ['failed', 'request'];
/** Names for several shops go together, at most so many at a time: then the bridge reads and writes every card file only once for all of them. */
const NAMES = ['shop', 'skip'], TOGETHER = [...NAMES, 'drop'], MOST = 40;
/** These take something back. What was set after them must not come before them. */
export const BACK = ['undo', 'drop'];
/** So many remarks of the sheets are kept until the owner has read them. */
const TOLD = 60;
/** Why a change did not get through, when nothing more can be said about it. */
const COULD_NOT = 'Your spreadsheet could not do that.';

const about = q => (NAMES.includes(q.what) ? 'name ' + q.text.toUpperCase() : BACK.includes(q.what) ? q.what + ' ' + q.of : q.what);
/** Two changes about the same thing: the earlier one no longer matters. A limit for December still does when one from January comes after it, and so does one that was set the day before: that day was measured against it. */
const replaces = (later, earlier) => about(later.q) === about(earlier.q) && !(later.q.what === 'limit' && (later.q.start > earlier.q.start || dayAt(later.at) !== dayAt(earlier.at)));
/** Whether there is nothing left to read about t once q has been set. A word about the limit for January still matters when one from February is set. */
const settles = (q, t) => about(t) === about(q) && !(q.what === 'limit' && q.start > t.start);
/** Whether what waits is about the same thing as something that is given up. */
const touches = (q, gone) => !gone.about || about(q) === gone.about;
/** Whether the bridge notes it under its id, so that it can be asked for later. */
const traced = q => !BACK.includes(q.what) && q.what !== 'look';

/** Whether a change that was kept has everything it needs. An older version may have kept it in another shape. */
const whole = q => ({ limit: () => Number.isFinite(q.start) && q.limit > 0, shop: () => !!q.text && !!q.category, skip: () => !!q.text, goal: () => !!q.category, look: () => !!q.look, undo: () => !!q.of, drop: () => !!q.of }[q?.what]?.() === true);

/** A change in words. */
export const say = q => ({
  limit: () => `Limit ${fmt(q.limit)} from ${dayName(new Months(q.starts).first(calendarMonth(q.start)))}`, shop: () => `${nice(q.text)} is ${q.category}`, skip: () => `${nice(q.text)} stays as it is`, goal: () => `Goal category ${q.category}`, look: () => `Look ${q.look}`, undo: () => `\u201c${q.name}\u201d is undone`, drop: () => `\u201c${q.name}\u201d is given up`
}[q.what]());
/** Changes of one kind that went together. */
export const sayAll = list => (list.length === 1 ? say(list[0]) : list[0].what === 'shop' ? `${list.length} shops have their category` : `${list.length} shops stay as they are`);

export class Outbox {
  /**
   * send(what, changes, more) resolves once the bridge has confirmed them, with { figures: they came along with the answer, refused: [{ id, text }], notes: [{ id, text }]: done, but there is something to say about it }. more: the figures are not needed yet.
   * hold(): the owner is still sorting. Then the next names gather until some time after the last ones went out, because Google counts how often the sheets are written to.
   * onChange: something about the list has changed. onSaved(changes). onTold([{ q, text, done }]): what the sheets turned down, or did with a remark. how: another word for what became of it.
   */
  constructor({ store, send, hold = () => false, pace = 10000, onChange = () => {}, onSaved = () => {}, onTold = () => {}, newId = () => crypto.randomUUID(), now = Date.now, later = setTimeout }) {
    Object.assign(this, { store, send, hold, pace, onChange, onSaved, onTold, newId, now, later: (job, ms) => later(job, ms) });
    this.list = [].concat(store.get('outbox') || []).filter(e => typeof e?.id === 'string' && /^[\w-]{8,60}$/.test(e.id) && whole(e.q));
    this.told = [].concat(store.get('told') || []).filter(t => whole(t?.q) && typeof t.text === 'string');
    this.busy = null; this.sending = []; this.last = 0; this.error = null; this.kept = true; this.version = 0; this.latest = Math.max(0, ...this.list.map(e => e.at || 0));
  }
  keep() { this.kept = this.list.length ? this.store.set('outbox', this.list) : (this.store.remove('outbox'), true); }
  changed() { this.version++; this.keep(); this.onChange(); }
  /** When something was set. Always later than what was set before, should the clock of the phone be put back. */
  time() { return (this.latest = Math.max(this.now(), this.latest + 1)); }

  /** What the figures do not have yet: changes that wait, and confirmed ones until the figures have been read again. */
  get open() { return this.list.map(e => e.q); }
  /** The same for the figures, each with the time it was set. */
  get changes() { return this.list.map(e => ({ ...e.q, at: e.at })); }
  /** What waits, for the owner to see. back: it takes something back. stays: it cannot be given up, because it is a giving up itself. tried: it has been sent before. maybe: it may be in the sheets, and only the answer got lost. The look goes along quietly. */
  get waiting() { return this.list.filter(e => !e.saved && e.q.what !== 'look').map(e => ({ words: say(e.q), problem: e.problem || '', back: BACK.includes(e.q.what), stays: e.q.what === 'drop', tried: (e.tries || 0) > (this.sending.includes(e) ? 1 : 0), maybe: !!e.maybe })); }
  get unsent() { return this.list.some(e => !e.saved); }

  /** Notes a change and sends it. True when it is in the sheets. */
  async add(q) {
    const e = { id: this.newId(), at: this.time(), q };
    this.list = this.list.concat([e]); this.hear(this.told.filter(t => !settles(q, t.q)));
    if (!this.prune()) this.changed();
    await this.flush();
    if (!e.saved && this.list.includes(e) && !this.error && !e.problem) await this.flush();        // it was noted just as the round before ended
    return !!e.saved;
  }
  /** A change that a later one replaces need not go any more, unless it is on its way right now. Something of one that was sent may be in the sheets, so the later one remembers it. */
  prune() {
    let some = false;
    for (const e of this.list.slice()) {
      const by = e.saved || this.sending.includes(e) ? null : this.list.slice(this.list.indexOf(e) + 1).find(x => replaces(x, e)); if (!by) continue;
      const before = [...(e.instead || []), ...(e.tries && traced(e.q) ? [{ id: e.id, name: say(e.q) }] : []), ...(by.instead || [])]; if (before.length) by.instead = before;
      this.list = this.list.filter(x => x !== e); some = true;
    }
    if (some) this.changed();
    return some;
  }

  /** Sends what waits, oldest first and one request at a time. True when nothing is left to send. */
  flush() {
    if (this.busy) return this.busy;
    if (!this.unsent) return Promise.resolve(true);
    const mine = this.busy = this.run().finally(() => { if (this.busy !== mine) return; this.busy = null; this.onChange(); });
    return mine;
  }
  async run() {
    const tried = new Set(), left = () => this.list.filter(e => !e.saved && !tried.has(e));
    this.error = null;
    while (left().length) {
      await this.gather(left()[0]);
      const [first] = left(); if (!first) break;                                                    // given up in the meantime
      const what = first.q.what, group = this.sending = TOGETHER.includes(what) ? left().filter(e => e.q.what === what).slice(0, MOST) : [first], here = () => group.filter(e => this.list.includes(e));      // nothing is left of it when the phone was unpaired in the meantime
      const before = group.map(e => !!e.maybe);
      group.forEach(e => { tried.add(e); e.tries = (e.tries || 0) + 1; e.maybe = true; }); this.keep();      // noted before it goes: should the app be closed now, something of it may be in the sheets
      if (NAMES.includes(what)) this.last = this.now();
      try {
        const got = await this.send(what, group.map(({ id, at, q: { what: _, about: __, ...rest } }) => ({ id, at, ...rest })), this.hold() || left().length > 0);
        this.sending = []; this.answered(here(), got);
      } catch (err) {
        if (!here().length) continue;
        const kind = err instanceof BridgeError ? err.kind : 'failed';
        if (!(err instanceof BridgeError)) console.error(err);
        this.error = err;
        if (err.idle) { group.forEach((e, i) => { e.maybe = before[i]; }); this.keep(); }
        if (!ONLY_THIS.includes(kind)) return false;
        here().forEach(e => { e.problem = err.message && err.message !== kind ? err.message : COULD_NOT; }); this.changed();
        if (what === 'undo') return false;                                                           // what comes after it counts on it
        this.sending = []; this.prune();                                                             // one that the owner has replaced in the meantime holds nothing up
        const behind = what === 'drop' ? e => here().some(x => touches(e.q, x.q)) : e => here().length > 0 && e.q.what === what;      // the same kind goes in the order it was set: a limit for this month that came late would push out the one for the next, and of two names that fit a shop the first line counts. Something that is being given up holds up only what is about the same thing
        left().filter(behind).forEach(e => tried.add(e));
      } finally { this.sending = []; this.prune(); }
    }
    return !this.unsent;
  }
  /** What the bridge has said about the changes that were sent. */
  answered(mine, { figures, refused, notes = [] }) {
    const why = new Map([...notes, ...refused].map(r => [r.id, r.text])), no = new Set(refused.map(r => r.id)), saved = mine.filter(e => !no.has(e.id)), lost = mine.filter(e => no.has(e.id));
    saved.forEach(e => { e.saved = true; delete e.problem; delete e.instead; delete e.maybe; });
    this.list = this.list.flatMap(e => (lost.includes(e) ? this.backs(e, e.tries > 1, true) : figures && e.saved ? [] : [e]));      // the figures were read after these changes, so they have them and everything before them
    const said = mine.filter(e => why.has(e.id) && e.q.what !== 'look' && !e.auto).map(e => ({ q: e.q, text: why.get(e.id), done: e.saved === true })), known = saved.filter(e => !e.auto).map(e => e.q);
    if (said.length) this.hear([...this.told, ...said].slice(-TOLD));
    if (mine.length) this.changed();
    if (known.length) this.onSaved(known);
    if (said.length) this.onTold(said);
  }
  /** What to send when a change is given up: nothing of it may stay in the sheets, nor of those it took the place of. Its request may have got there, and only the answer not. auto: the owner need not hear of it. Of those it took the place of the owner has not heard in any case. */
  backs(e, sent, auto) {
    return [...(e.instead || []).map(x => ({ ...x, auto: true })), ...(sent && traced(e.q) ? [{ id: e.id, name: say(e.q), auto }] : [])].map(x => ({ id: this.newId(), at: this.time(), q: { what: 'drop', of: x.id, name: x.name, about: about(e.q) }, ...(x.auto ? { auto: true } : {}) }));
  }
  gather(next) {
    const ms = NAMES.includes(next.q.what) && this.hold() ? this.last + this.pace - this.now() : 0;
    return ms > 0 ? new Promise(go => { this.later(go, ms); this.hurry = go; }) : null;
  }
  /** The sorting is over, or the owner is about to leave the app: what has gathered goes out now. */
  hurry() {}

  /** The figures were read again, and nothing was being sent meanwhile: whatever was confirmed before is in them. */
  settled() { if (this.list.some(e => e.saved)) { this.list = this.list.filter(e => !e.saved); this.changed(); } }
  /** Gives up what the sheets could not do, and says how many changes that were. What only waits for a connection stays, and so does what is on its way right now. A giving up is never given up: part of the change would stay in some of the files. */
  drop() {
    const gone = this.list.filter(e => e.problem && !this.sending.includes(e) && e.q.what !== 'drop');
    if (gone.length) { this.list = this.list.flatMap(e => (gone.includes(e) ? this.backs(e, true) : [e])); this.error = null; this.changed(); }
    return gone.length;
  }
  hear(told) { if (told.length === this.told.length && told.every((t, i) => t === this.told[i])) return; this.told = told; if (told.length) this.store.set('told', told); else this.store.remove('told'); }
  /** Something else that the owner has to read: { q, text, done, how }. */
  tell(t) { this.hear([...this.told, t].slice(-TOLD)); }
  /** A card can go from the app. fits(t): whether a remark { q, text } is about something that the app still shows. Any other one goes, and so does such a reason why a change has not got through. The change itself stays. */
  tidy(fits) {
    this.hear(this.told.filter(fits));
    const odd = this.list.filter(e => e.problem && !fits({ q: {}, text: e.problem })); if (odd.length) { odd.forEach(e => { e.problem = COULD_NOT; }); this.keep(); }
  }
  /** The owner has read what the sheets said. */
  seen() { this.hear([]); this.onChange(); }
  /** Gives up everything. */
  clear() { this.list = []; this.error = null; this.hear([]); this.changed(); }
}
