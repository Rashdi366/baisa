// The figures as the bridge sends them, made ready for every question the screens ask.
// Nothing here knows a card, a shop or a year: it all comes with the answer.
import { calendarMonth, calendarStart, dayAt, monthNamed, Months, yearOf } from './time.js';

export const TO_CONFIRM = 'To confirm';
export const ALL = 'all';
export const NO_NAME = 'No shop name';

/** To three decimals, as the sheets show amounts. */
export const round3 = n => Math.round((n + (n < 0 ? -1e-9 : 1e-9)) * 1000) / 1000;
export const sum = a => round3(a.reduce((x, y) => x + y, 0));

/** The bank sends some purchases without a name, or with the words "no name". */
export const nameless = shop => /^[^\p{L}\p{N}]*(no name[^\p{L}\p{N}]*)?$/iu.test(shop);

/** Whether an answer has everything the screens count on. An app that has just been updated can meet figures it kept in an older shape. */
function whole(a) {
  const num = x => typeof x === 'number' && Number.isFinite(x), list = Array.isArray;
  return num(a?.now?.day) && num(a.now.minute) && num(a.limit?.slight) && list(a.limit.list) && a.limit.list.length > 0 && a.limit.list.every(l => list(l) && num(l[0]) && num(l[1]))
    && list(a.cards) && a.cards.some(c => c?.main) && a.cards.every(c => list(c?.months) && c.months.every(m => num(m?.start) && list(m.rows) && m.rows.every(r => list(r) && typeof r[2] === 'string' && num(r[3]))))
    && [a.categories, a.skipped, a.named, a.differs].every(list) && !!a.status && typeof a.status === 'object';
}

export class Figures {
  /** answer: what the bridge said to "read". changes: what was set on this phone but is not in the sheets yet, each with the time (at) it was set. */
  constructor(answer, changes = []) {
    if (!whole(answer)) throw new TypeError('These are not figures this version can show.');
    const months = this.months = new Months(answer.starts);                                                  // the owner chooses the day on which a month starts. The bridge sends the purchases by the calendar all the same, whatever the tabs of the sheets go by, so a month can lie in two of its parts
    this.today = answer.now.day; this.minute = answer.now.minute; this.month = months.of(this.today);
    this.slight = answer.limit.slight;
    this.limits = answer.limit.list.map(([from, limit, on]) => [calendarMonth(from), limit, typeof on === 'number' ? on : null]).sort((a, b) => a[0] - b[0] || (a[2] || 0) - (b[2] || 0))      // from which month, how much, set on which day, in the order of the sheets: the last one up to a month is the one that counts in it
      .map(([k, limit, set]) => [set != null && calendarMonth(set) - k <= 1 ? Math.max(k, months.of(set)) : k, limit, set]);      // set on 26 December for December, and since then the owner has let the months start on the 23rd: December was over by then, and it keeps the limit it had. A month can run on into the next one of the calendar. Only the first line of all can have been set later than that, and it stays
    this.missed = Array.isArray(answer.limit.missed) ? [calendarMonth(answer.limit.missed[0]), answer.limit.missed[1]] : null;      // one that was to come and that the sheet never used
    this.cards = answer.cards.map(c => ({
      no: c.no, kind: c.kind, main: !!c.main, to: c.to, begins: c.months.length ? Math.min(...c.months.map(t => t.start)) : null,                                      // begins: the first day of the first calendar month with a purchase
      from: c.from == null ? null : months.from(calendarStart(calendarMonth(c.from))), until: c.until == null ? null : months.until(calendarStart(calendarMonth(c.until) + 1) - 1)      // two days, and what counts is every month that lies with all its days in the months of the calendar from the one to the other
    }));
    this.main = this.cards.find(c => c.main).no; this.several = this.cards.length > 1;      // which cards come along is chosen in the spreadsheet, and the main one can be the only one
    this.categories = answer.categories.filter(c => c !== TO_CONFIRM); this.partly = (answer.partly || []).filter(c => c !== TO_CONFIRM);      // partly: those that only some card files have
    this.goal = this.category(answer.goal); this.skipped = answer.skipped.slice(); this.named = answer.named.map(n => n.slice());
    this.status = answer.status; this.differs = answer.differs.map(d => { const tab = monthNamed(d.month); return { ...d, tab, days: d.days || (tab == null ? null : [calendarStart(tab), calendarStart(tab + 1) - 1]) }; });      // days: from when to when the tab goes. An older bridge does not say it, and then it is a month of the calendar
    this.last = answer.last; this.names = answer.names || {};
    this.rows = [];
    answer.cards.forEach(c => c.months.forEach(t => {
      const tab = calendarMonth(t.start), a = calendarStart(tab), z = calendarStart(tab + 1) - 1;
      t.rows.forEach(r => { const day = Math.min(z, Math.max(a, typeof r[0] === 'number' ? Math.floor(r[0]) : a)); this.rows.push({ card: c.no, k: months.of(day), day, minute: r[1] || 0, shop: r[2], amt: r[3], charged: r[4] || '', note: r[5] || '', cat: r[6] || TO_CONFIRM }); });
    }));
    this.cards.forEach(c => {
      const days = this.rows.filter(r => r.card === c.no).map(r => r.day), early = days.length ? Math.min(...days) : null;
      c.last = days.length ? Math.max(...days) : null;                                                       // the day of its last purchase
      c.first = c.begins == null ? null : months.of(early != null && calendarMonth(early) === calendarMonth(c.begins) ? early : c.begins);      // the month of its first purchase: the one that its first tab begins in can lie wholly before that
      c.unsure = c.to == null; if (c.unsure) c.to = Math.max(months.first(this.month) - 1, ...days.filter(d => d <= this.today));      // its last purchase then has to do
    });
    changes.forEach(c => this.apply(c));
    this.index();
  }

  index() {
    this.byMonth = new Map(); this.byId = new Map();
    this.rows.forEach((r, i) => {
      const m = this.byMonth.get(r.k) || []; if (!m.length) this.byMonth.set(r.k, m); m.push(r); r.i = i;
      const id = [r.card, r.day, r.minute, r.amt, r.shop].join(' '); let n = 1; while (this.byId.has(id + ' ' + n)) n++;      // the same twice in a minute happens
      r.id = id + ' ' + n; this.byId.set(r.id, r);
    });
    this.cache = new Map();
  }
  /** One purchase. Its place in the list changes when new ones arrive, its id does not. */
  row(id) { return this.byId.get(id); }
  keep(key, make) { if (!this.cache.has(key)) this.cache.set(key, make()); return this.cache.get(key); }

  /** A category as the sheets write it, whatever the capitals. Empty when they have no such category. */
  category(name) { const t = String(name || '').trim().toUpperCase(); return this.categories.find(c => c.toUpperCase() === t) || ''; }

  /** Puts one change that waits on this phone on top of the figures, exactly as the sheets will once it is written. */
  apply(c) {
    if (c.what === 'shop') {
      const t = c.text.toUpperCase(), own = this.named.find(n => n[0].toUpperCase() === t), was = own ? own[1] : TO_CONFIRM;
      this.rows.forEach(r => { if ((r.cat === TO_CONFIRM || r.cat === was) && r.shop.toUpperCase().includes(t)) r.cat = c.category; });
      if (own) own[1] = c.category; else this.named.push([c.text, c.category]);
    } else if (c.what === 'skip') {
      if (!this.skipped.some(s => s.toUpperCase() === c.text.toUpperCase())) this.skipped.push(c.text);
    } else if (c.what === 'limit') {
      const set = typeof c.at === 'number' ? dayAt(c.at) : this.today, on = Math.abs(set - this.today) < 62 ? set : this.today, k = calendarMonth(c.start), here = this.months.of(on);
      const from = c.starts && k <= new Months(c.starts).of(on) ? here : Math.max(k, here);      // it counts from the day it was set, however long it waits, and never for a month that had ended by then. Set for the month that ran, it counts from then on, also when the owner has chosen another start of the months since
      this.limits = this.limits.filter(l => l[0] < from || (l[0] === from && Math.max(this.months.first(from), l[2] || 0) < on));                            // it also takes the place of one that was still to come; one that stood for some days of this month stays for those days
      if (!this.limits.length || this.limit(from) !== c.limit) this.limits.push([from, c.limit, on]);
    } else if (c.what === 'goal') this.goal = this.category(c.category);
    // what is taken back stays as it is until the sheets have done it: only they know what stood there before
  }

  card(no) { return this.cards.find(c => c.no === no); }
  in(scope) { return scope === ALL ? this.cards : [this.card(scope)]; }

  /** The rows of one month, newest first when asked. */
  list(scope, k, cat) { return (this.byMonth.get(k) || []).filter(r => (scope === ALL || r.card === scope) && (!cat || r.cat === cat)); }

  /** The last day the figures reach. Later days are not "nothing spent" but unknown. Among several cards, one whose sheet does not say how far it goes is left out. */
  reach(scope) { const a = this.in(scope), sure = a.filter(c => !c.unsure); return Math.min(this.today, ...(sure.length ? sure : a).map(c => c.to)); }

  /** The last day that is over in the sheets too. The day they have got to is not: the email script sets it to today with its first round of the day, so it is still filling up. */
  settled(scope) { return this.reach(scope) - 1; }
  /** Whether a month is complete. Until then it gets no stars and counts in no average, exactly as the sheets themselves leave it out of theirs. */
  closed(scope, k) { return this.months.first(k + 1) <= this.reach(scope) && this.sound(scope, k); }

  /** How many days of a month are known: all of a finished one, none of a coming one. A purchase already there counts its day as known. */
  known(scope, k) {
    return this.keep(`known ${scope} ${k}`, () => {
      const m = this.months, last = this.reach(scope), here = m.of(last);
      const n = k < here ? m.days(k) : k === here ? m.nth(last) : 0;
      return k > this.month ? 0 : Math.max(n, ...this.list(scope, k).filter(r => r.day <= this.today).map(r => m.nth(r.day)), 0);
    });
  }

  /** What was spent on each known day of a month. */
  days(scope, k, cat) {
    return this.keep(`days ${scope} ${k} ${cat || ''}`, () => {
      const a = new Array(this.known(scope, k)).fill(0);
      if (a.length) this.list(scope, k, cat).forEach(r => { a[Math.min(this.months.nth(r.day), a.length) - 1] += r.amt; });      // one with a date still to come counts on the last known day, so the line ends at the total
      return a.map(round3);
    });
  }
  /** The running total by day. */
  running(scope, k, cat) { return this.keep(`run ${scope} ${k} ${cat || ''}`, () => { let s = 0; return this.days(scope, k, cat).map(v => (s = round3(s + v))); }); }
  total(scope, k, cat) { return this.keep(`total ${scope} ${k} ${cat || ''}`, () => sum(this.list(scope, k, cat).map(r => r.amt))); }

  /** Whether some days of a month are in the tab that a sheet has a remark about. */
  touches(d, k) { return d.days != null && d.days[0] <= this.months.last(k) && d.days[1] >= this.months.first(k); }
  /** The tabs that a card's Summary lists but that are not there, for the days of a month. For all cards: when it is so for one of them. */
  gone(scope, k) { return [...new Set(this.differs.filter(d => d.rows == null && this.touches(d, k) && (scope === ALL || d.card === scope)).map(d => d.tab))].sort((a, b) => a - b); }
  /** A month of which some days are in such a tab, so its total is not known. */
  lost(scope, k) { return this.gone(scope, k).length > 0; }
  /** The first day that the sheets know of, and whether a month had begun before it. What was spent in the days before is not known, so such a month is never complete. */
  begins(scope) { return this.keep(`begins ${scope}`, () => { const a = this.in(scope).flatMap(c => c.begins ?? []); return a.length ? Math.min(...a) : this.months.first(this.month); }); }
  cut(scope, k) { const day = this.begins(scope); return this.months.first(k) < day && day <= this.months.last(k); }
  /** Whether everything of a month is known, as far as the sheets go. */
  sound(scope, k) { return !this.lost(scope, k) && !this.cut(scope, k); }

  /** The first month there are figures for. */
  first(scope) { return this.keep(`first ${scope}`, () => Math.min(this.month, ...this.in(scope).flatMap(c => c.first ?? []))); }

  /** The average month from a up to b, both included: only finished months, and only those that count in the card's own sheet. Null when there is none. */
  average(scope, a, b) {
    return this.keep(`average ${scope} ${a} ${b}`, () => {
      const c = scope === ALL ? null : this.card(scope), from = Math.max(c?.from ?? this.first(scope), a), to = Math.min(b, this.month - 1, c?.until ?? Infinity), all = [];
      for (let m = from; m <= to; m++) if (this.closed(scope, m)) all.push(this.total(scope, m));
      return all.length ? all.reduce((x, y) => x + y, 0) / all.length : null;
    });
  }
  /** The usual month before month k, as the sheets work it out: the finished ones among the twelve months that end with k. */
  usual(scope, k = this.month) { return this.average(scope, k - 11, k - 1); }

  /**
   * The limit of a month. Only the main card has one. A month before the first entry takes the first.
   * With a day: the limit that stood on that day. A limit set in the middle of a month must not judge the days before it again.
   */
  limit(k = this.month, day = null) {
    const all = this.limits.filter(l => l[0] <= k), list = all.length ? all : this.limits.slice(0, 1), then = day == null ? list : list.filter(l => l[2] == null || l[2] <= day);
    return (then.length ? then[then.length - 1] : list.reduce((a, b) => (b[2] < a[2] ? b : a)))[1];
  }
  /** A limit that starts later than this month: [month, limit], or null. */
  coming(k = this.month) { const l = this.limits.find(x => x[0] > k); return l ? l.slice(0, 2) : null; }

  /** Categories of a month or a whole year, largest first. purchases counts what was bought, not refunds. */
  byCategory(scope, k, year = false) {
    return this.keep(`cats ${scope} ${k} ${year}`, () => {
      const out = new Map(), add = r => { const o = out.get(r.cat) || { cat: r.cat, amt: 0, n: 0 }; o.amt += r.amt; if (r.amt > 0) o.n++; out.set(r.cat, o); };
      if (year) for (let m = 0; m < 12; m++) this.list(scope, k * 12 + m).forEach(add); else this.list(scope, k).forEach(add);
      return [...out.values()].map(o => ({ ...o, amt: round3(o.amt) })).filter(o => o.n || Math.abs(o.amt) > 0.0004).sort((a, b) => b.amt - a.amt || (a.cat < b.cat ? -1 : 1));
    });
  }

  /** A shop's name without what the bank adds to it, as the bridge worked it out. */
  nameOf(shop) { return nameless(shop) ? NO_NAME : Object.hasOwn(this.names, shop) ? this.names[shop] : shop; }

  /** Shops of a month, largest first. The same shop under two spellings of the bank is one shop. */
  byShop(scope, k) {
    return this.keep(`shops ${scope} ${k}`, () => {
      const out = new Map();
      this.list(scope, k).forEach(r => { const name = this.nameOf(r.shop), key = name.toUpperCase(), o = out.get(key) || { name, cat: r.cat, amt: 0, n: 0 }; o.amt += r.amt; if (r.amt > 0) o.n++; out.set(key, o); });
      return [...out.values()].map(o => ({ ...o, amt: round3(o.amt) })).sort((a, b) => b.amt - a.amt || (a.name < b.name ? -1 : 1));
    });
  }

  years(scope) { const a = yearOf(this.first(scope)), z = yearOf(this.month); return Array.from({ length: z - a + 1 }, (_, i) => a + i); }
}
