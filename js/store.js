// What this phone keeps between two openings. Everything sits under one prefix, so it can be found and removed as a whole.
//
//   pair     the bridge's id, the key and since when            (from the pairing code)
//   opened   when the app was first opened here, and how often  (shows that the phone really keeps things)

const PREFIX = 'baisa.';

function box() {
  try { return globalThis.localStorage || null; } catch { return null; }      // reading the property itself can throw when storage is blocked
}

export const store = {
  /** The kept value, or null when there is none or it cannot be read. */
  get(name) {
    try { const s = box().getItem(PREFIX + name); return s == null ? null : JSON.parse(s); } catch { return null; }
  },
  /** True only when the value can be read back, so nobody is told that something is kept when it is not. */
  set(name, value) {
    try { const s = JSON.stringify(value), b = box(); b.setItem(PREFIX + name, s); return b.getItem(PREFIX + name) === s; } catch { return false; }
  },
  remove(name) { try { box().removeItem(PREFIX + name); } catch { /* nothing to remove */ } },
  names() {
    try { const b = box(), out = []; for (let i = 0; i < b.length; i++) if (b.key(i).startsWith(PREFIX)) out.push(b.key(i).slice(PREFIX.length)); return out; } catch { return []; }
  },
  clear() { this.names().forEach(n => this.remove(n)); }
};
