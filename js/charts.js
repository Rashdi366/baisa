// The three charts: the running total of a month, a month day by day, and the months of a year.
// Each is drawn at the width it has, and each can be read by finger, mouse or arrow keys.
import { fmt, fmtShort } from './format.js';
import { MON } from './time.js';

let uid = 0;
const f1 = v => +v.toFixed(1);
/** A round number at or above v for the top of the scale. */
export function niceMax(v) { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); for (const k of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (k * p >= v * 1.04) return k * p; return 15 * p; }
const tick = v => (v >= 10000 ? fmt(v / 1000, v % 1000 ? 1 : 0) + 'K' : fmt(v, v % 1 ? 1 : 0));

function frame(host, H, right) {
  const W = Math.max(240, Math.round(host.clientWidth)), pl = 2, pt = 16, pb = 26;
  return { W, H, pl, pt, pb, pw: W - pl - right, ph: H - pt - pb };
}
function grid(f, max, Y, keepFree) {
  return [0, max / 2, max].map((v, i) => {
    const y = f1(Y(v));
    return `<line class="${i ? 'g' : 'ax'}" x1="${f.pl}" x2="${f.pl + f.pw}" y1="${y}" y2="${y}"/>` + (keepFree != null && Math.abs(keepFree - y) <= 13 ? '' : `<text x="${f.pl + f.pw + 8}" y="${y + 4}">${tick(v)}</text>`);
  }).join('');
}
const ends = (f, a, z) => `<text x="${f.pl}" y="${f.H - 6}">${a}</text><text x="${f.pl + f.pw}" y="${f.H - 6}" text-anchor="end">${z}</text>`;
const start = f => `<svg viewBox="0 0 ${f.W} ${f.H}" height="${f.H}" aria-hidden="true">`;

/** Dragging, hovering or the arrow keys pick a position; o.place moves the marks, o.on fills the readout. */
function scrub(host, o) {
  const hit = host.querySelector('.hit');
  let cur = null, down = false;
  const set = d => { if (d === cur) return; cur = d; o.place(d); o.on(d); };
  if (!o.len) return;
  const at = e => { const r = host.getBoundingClientRect(); return Math.min(o.len, Math.max(1, o.idx((e.clientX - r.left) * (o.W / r.width)))); };
  hit.addEventListener('pointerdown', e => { down = true; try { hit.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } set(at(e)); });
  hit.addEventListener('pointermove', e => { if (down || e.pointerType === 'mouse') set(at(e)); });
  hit.addEventListener('pointerup', e => { down = false; if (e.pointerType !== 'mouse') set(null); });
  hit.addEventListener('pointercancel', () => { down = false; set(null); });
  hit.addEventListener('pointerleave', () => { if (!down) set(null); });
  host.onkeydown = e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = e.key === 'ArrowRight' ? 1 : -1;
      set(Math.min(o.len, Math.max(1, cur == null ? (step > 0 ? 1 : o.len) : cur + step)));
    } else if (e.key === 'Escape') set(null);
  };
  host.onblur = () => set(null);
}

/**
 * The running total by day.
 * o: { n: days in the month, cur, prev?, limit?, pace?, ahead?: where the month is heading, skip?: how many days at its start are not known, from, to: the labels below, on(day or null) }
 */
export function lineChart(host, o) {
  const f = frame(host, 184, 46), n = o.n, cur = o.cur, prev = o.prev?.length ? o.prev.slice(0, n) : null;
  const max = niceMax(Math.max(1, ...cur, ...(prev || [0]), o.limit || 0, o.ahead || 0));
  const X = d => f.pl + d / n * f.pw, Y = v => f.pt + f.ph - Math.max(0, v) / max * f.ph;
  const line = a => [[X(0), Y(0)], ...a.map((v, i) => [X(i + 1), Y(v)])], path = p => p.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('');
  const own = line(cur).slice(cur.length > o.skip ? o.skip : 0), end = own[own.length - 1], ay = o.ahead != null ? f1(Y(o.ahead)) : null, id = 'over' + (++uid);
  let s = start(f) + grid(f, max, Y, ay) + ends(f, o.from, o.to);
  if (prev) s += `<path class="pv" d="${path(line(prev))}"/>`;
  const area = path(own) + `L${f1(end[0])} ${f1(Y(0))}L${f1(own[0][0])} ${f1(Y(0))}Z`;
  s += `<path class="ar" d="${area}"/>`;
  if (o.limit) {
    const ly = f1(Y(o.limit));
    s += `<clipPath id="${id}"><rect x="${f.pl}" y="0" width="${f.pw}" height="${ly}"/></clipPath><path class="ov" clip-path="url(#${id})" d="${area}"/>`;
    if (o.pace) s += `<line class="pc" x1="${f1(X(0))}" y1="${f1(Y(0))}" x2="${f1(X(n))}" y2="${ly}"/>`;
    s += `<line class="rf" x1="${f.pl}" x2="${f.pl + f.pw}" y1="${ly}" y2="${ly}"/><text x="${f.pl + 4}" y="${ly - 6}">Limit ${fmtShort(o.limit)}</text>`;
  }
  s += `<path class="ln" d="${path(own)}"/>`;
  if (ay != null) s += `<line class="fc" x1="${f1(end[0])}" y1="${f1(end[1])}" x2="${f1(X(n))}" y2="${ay}"/><text x="${f.pl + f.pw + 8}" y="${ay + 4}">\u2248${fmt(o.ahead, 0)}</text>`;
  if (prev) { const q = line(prev).pop(); s += `<circle class="dp" cx="${f1(q[0])}" cy="${f1(q[1])}" r="4"/>`; }
  if (cur.length) s += `<circle class="dc" cx="${f1(end[0])}" cy="${f1(end[1])}" r="4.5"/>`;
  s += `<g class="sc" style="display:none"><line class="xh" y1="${f.pt - 8}" y2="${f.pt + f.ph}"/><circle class="dp sp" r="4"/><circle class="dc sn" r="5.5"/></g><rect class="hit" x="0" y="0" width="${f.W}" height="${f.H}" fill="transparent"/></svg>`;
  host.innerHTML = s;
  const g = host.querySelector('.sc'), xh = g.querySelector('.xh'), now = g.querySelector('.sn'), then = g.querySelector('.sp');
  scrub(host, {
    W: f.W, len: cur.length, idx: x => Math.round((x - f.pl) / f.pw * n), on: o.on,
    place(d) {
      g.style.display = d == null ? 'none' : '';
      if (d == null) return;
      const x = f1(X(d)), had = prev && prev[d - 1] != null;
      xh.setAttribute('x1', x); xh.setAttribute('x2', x); now.setAttribute('cx', x); now.setAttribute('cy', f1(Y(cur[d - 1])));
      then.style.display = had ? '' : 'none';
      if (had) { then.setAttribute('cx', x); then.setAttribute('cy', f1(Y(prev[d - 1]))); }
    }
  });
}

const bar = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return `M${f1(x)} ${f1(y + r)}a${f1(r)} ${f1(r)} 0 0 1 ${f1(r)} ${f1(-r)}h${f1(w - 2 * r)}a${f1(r)} ${f1(r)} 0 0 1 ${f1(r)} ${f1(r)}v${f1(h - r)}h${f1(-w)}z`; };

/** What was spent on each day. o: { n, days, from, to, on } */
export function dayChart(host, o) {
  const f = frame(host, 184, 46), n = o.n, max = niceMax(Math.max(1, ...o.days)), slot = f.pw / n, w = Math.max(3, Math.min(24, slot - 2)), Y = v => f.pt + f.ph - Math.max(0, v) / max * f.ph;
  host.innerHTML = start(f) + grid(f, max, Y) + ends(f, o.from, o.to)
    + o.days.map((v, i) => { const h = Math.max(0, v) / max * f.ph; return h >= 0.5 ? `<path class="bar" data-i="${i + 1}" d="${bar(f.pl + i * slot + (slot - w) / 2, f.pt + f.ph - h, w, h)}"/>` : ''; }).join('')
    + `<rect class="hit" x="0" y="0" width="${f.W}" height="${f.H}" fill="transparent"/></svg>`;
  scrub(host, {
    W: f.W, len: o.days.length, idx: x => Math.floor((x - f.pl) / f.pw * n) + 1, on: o.on,
    place(d) {
      host.classList.toggle('lo', d != null);
      host.querySelectorAll('.bar.hi').forEach(b => b.classList.remove('hi'));
      if (d != null) host.querySelector(`.bar[data-i="${d}"]`)?.classList.add('hi');
    }
  });
}

/** The twelve months of a year. o: { months: 12 amounts or null, line?: { at, label } | { steps: 12 amounts or null, label }, picked: 1 to 12, pick(month) } */
export function yearChart(host, o) {
  const steps = o.line?.steps, tops = steps ? steps.filter(v => v != null) : o.line ? [o.line.at] : [];
  const f = frame(host, 190, 60), max = niceMax(Math.max(1, ...o.months.map(v => v || 0), ...tops)), slot = f.pw / 12, w = Math.min(24, slot - 6);
  const Y = v => f.pt + f.ph - Math.max(0, v) / max * f.ph, last = tops.length ? f1(Y(tops[tops.length - 1])) : null;
  let s = start(f) + grid(f, max, Y, last), hits = '';
  o.months.forEach((v, i) => {
    const x = f.pl + i * slot, on = i + 1 === o.picked ? ' on' : '';
    s += `<text class="ml${on}" x="${f1(x + slot / 2)}" y="${f.H - 6}">${MON[i][0]}</text>`;
    if (v == null) return;
    const h = Math.max(1, Math.max(0, v) / max * f.ph);
    s += `<path class="bar${on}" d="${bar(x + (slot - w) / 2, f.pt + f.ph - h, w, h)}"/>`;
    hits += `<rect class="hit" data-i="${i + 1}" x="${f1(x)}" y="0" width="${f1(slot)}" height="${f.H}" fill="transparent"/>`;
  });
  if (steps) {                                                              // a limit that changed during the year is drawn month by month
    let d = '', from = null;
    steps.forEach((v, i) => { if (v == null) { from = null; return; } const x = f.pl + i * slot, y = f1(Y(v)); d += `${from == null ? 'M' : 'L'}${f1(x)} ${y}L${f1(x + slot)} ${y}`; from = v; });
    s += `<path class="rf" fill="none" d="${d}"/>`;
  } else if (o.line) s += `<line class="rf" x1="${f.pl}" x2="${f.pl + f.pw}" y1="${last}" y2="${last}"/>`;
  if (last != null) s += `<text x="${f.pl + f.pw + 8}" y="${last + 4}">${o.line.label}</text>`;
  host.innerHTML = s + hits + '</svg>';
  host.onclick = e => { const r = e.target.closest('.hit'); if (r) o.pick(+r.dataset.i); };
  host.onkeydown = e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const have = o.months.map((v, i) => (v == null ? 0 : i + 1)).filter(Boolean), at = have.indexOf(o.picked) + (e.key === 'ArrowRight' ? 1 : -1);
    if (have[at]) o.pick(have[at], true);
  };
}
