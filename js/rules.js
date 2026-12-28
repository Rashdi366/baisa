// How a month stands against its limit. Only the main card has a limit; the others are compared with their own usual month.
import { daysIn } from './time.js';

/** { key, label, sign } for month k of the main card. The sign and the word say it too, never the colour alone. */
export function standing(f, k = f.month) {
  const total = f.total(f.main, k), limit = f.limit(k), running = k === f.month;
  if (f.lost(f.main, k)) return { key: 'warn', label: 'Not known', sign: '?' };
  if (total > limit * (1 + f.slight) + 1e-9) return { key: 'crit', label: 'Over the limit', sign: '\u2715' };
  if (total > limit + 1e-9) return { key: 'serious', label: 'Slightly over', sign: '!' };
  if (running && total > pace(f, k) + 1e-9) return { key: 'warn', label: 'Ahead of pace', sign: '!' };
  return { key: 'good', label: running ? 'On plan' : 'Within the limit', sign: '\u2713' };
}

/** What an even spread of the limit would have used by the last known day of the month. */
export const pace = (f, k = f.month, day = f.known(f.main, k)) => f.limit(k) * day / daysIn(k);
