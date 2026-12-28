// Small things every screen uses.

export const $ = (s, r = document) => r.querySelector(s);

/** Text from the sheets is text, never markup. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The title of a panel. The panel can be pulled away by it. */
export const head = title => `<h2 id="sheetTitle" class="pull" tabindex="-1">${esc(title)}</h2>`;

let timer;
/** A short message at the top of the screen. */
export function toast(text, ms = 3200) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), ms);
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A moment by the phone's own clock: "28 Dec 2026, 09:05". */
export function moment(ms) {
  const d = new Date(ms), two = n => String(n).padStart(2, '0');
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}
