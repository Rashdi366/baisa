// Brings in new versions. A script of its own: a mistake anywhere else in the app must never keep the repaired version away.
import { startWorker } from './worker.js';

/** The app says here when switching would take something away, such as text being typed. If the app itself is broken, nothing holds the update back. */
const free = () => { try { return !globalThis.baisaBusy?.(document.hidden); } catch { return true; } };

let waiting = null;
const tryNow = () => { if (waiting && free()) { const apply = waiting; waiting = null; apply(); } };
startWorker(apply => { waiting = apply; tryNow(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) tryNow(); });      // the app is being left: a good moment
