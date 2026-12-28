// Icons, and the mark and colour of every category.
import { esc } from './ui.js';

const P = {
  home: '<path d="M4 11.2 12 4.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.2H9v5.2H5.5A1.5 1.5 0 0 1 4 19z"/>',
  bars: '<path d="M6 20v-8M12 20V5M18 20v-5" stroke-width="2.6"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" stroke-width="2.8"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a2.8 2.8 0 0 0 2.9 3.6M16 6h2.8a2.8 2.8 0 0 1-2.9 3.6M12 13v3.5M8.5 20h7M9.6 20l.5-3.5h3.8l.5 3.5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', fwd: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>', down: '<path d="M6 9.5 12 15l6-5.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  line: '<path d="M4 16.5 9 11l4 3 7-8"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10.5h18"/>',
  del: '<path d="M9 6h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H9l-5.5-6z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>',
  sync: '<path d="M19 8a7.5 7.5 0 0 0-13.6-.8M5 16a7.5 7.5 0 0 0 13.6.8"/><path d="M19.5 4v4.2h-4.2M4.5 20v-4.2h4.2"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'
};
export const icon = (name, size = 24) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;

const MARKS = {
  'Food delivery': ['\u{1F6F5}', '#F47230'], 'Groceries': ['\u{1F6D2}', '#00A888'], 'Eating out': ['\u{1F37D}\uFE0F', '#E24D8B'], 'Transport': ['\u26FD', '#338CED'],
  'Bills': ['\u{1F9FE}', '#8E9BB0'], 'Subscriptions': ['\u{1F501}', '#9887EF'], 'Health': ['\u{1F48A}', '#EB6263'], 'Personal care': ['\u{1F488}', '#D28E05'],
  'Entertainment': ['\u{1F3AC}', '#B36AE2'], 'Shopping and home': ['\u{1F6CD}\uFE0F', '#3FB3C8'], 'Travel and hotels': ['\u2708\uFE0F', '#2FA36B'], 'General': ['\u{1F4E6}', '#A08467'], 'To confirm': ['?', '#8A96A3']
};
/** A category that was added in the sheets later has no mark of its own yet: it shows its first letter. */
export const markOf = cat => MARKS[cat]?.[0] ?? esc(String(cat).trim().charAt(0).toUpperCase() || '?');
export const colourOf = cat => MARKS[cat]?.[1] ?? '#8A96A3';
export const tile = (cat, extra = '') => `<span class="tile ${extra}" style="--c:${colourOf(cat)}" aria-hidden="true">${markOf(cat)}</span>`;
