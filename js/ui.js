// Small things every screen uses.

export const $ = (s, r = document) => r.querySelector(s);

/** Text from the sheets is text, never markup. */
/** From when to when a month goes, inside a sentence. It never breaks in the middle. */
export const dates = (f, k) => `<span class="nb">${f.months.range(k)}</span>`;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The title of a panel. The panel can be pulled away by it. */
export const head = title => `<h2 id="sheetTitle" class="pull" tabindex="-1">${esc(title)}</h2>`;

/** Draws everything around an element that has to stay as it is, because someone is using it. In html one like it stands at its place. */
export function around(stays, html) {
  const t = document.createElement('template'); t.innerHTML = html;
  const all = [...t.content.children], at = all.findIndex(e => e.className === stays.className);
  [...stays.parentNode.childNodes].forEach(n => { if (n !== stays) n.remove(); });
  stays.before(...all.slice(0, at)); stays.after(...all.slice(at + 1));
}

let timer, waits = false;
/** A short message at the top of the screen. */
export function toast(text, ms = 3200) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on'); waits = false;
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), ms);
}
/** One that says that something is under way. It stays until the next one, a minute at the most. */
export function underway(text) { toast(text, 60000); waits = true; }
/** What to say once that is over, unless something has been said about it already. */
export function over(text) { if (waits) toast(text); }

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A moment by the phone's own clock: "28 Dec 2026, 09:05". */
export function moment(ms) {
  const d = new Date(ms), two = n => String(n).padStart(2, '0');
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}
