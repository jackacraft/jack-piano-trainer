// Draws piano keys on a canvas. Used under the falling notes and in the lessons.
import {name, isBlack} from '../core/theory.js'; import {css} from './dom.js';
const START = [0, 5], END = [4, 11];                                 // windows begin at C or F and end at E or B, so the black-key groups stay whole
export function keyRange(midis, minWhites = 14, lo = 36, hi = 96) {
  if (!midis.length) midis = [60, 72]; let a = Math.min(...midis), b = Math.max(...midis); while (!START.includes(a % 12)) a--; while (!END.includes(b % 12) && b < hi) b++;
  const whites = () => { let n = 0; for (let m = a; m <= b; m++) if (!isBlack(m)) n++; return n; };
  for (let up = true; whites() < minWhites; up = !up) { if (up && b < hi - 1) { do b++; while (!END.includes(b % 12)); } else if (a > lo) { do a--; while (!START.includes(a % 12)); } else if (b < hi - 1) { do b++; while (!END.includes(b % 12)); } else break; }
  return {lo: a, hi: b};
}
export function geometry(lo, hi, W) {
  const whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m); const ww = W / whites.length, at = new Map(whites.map((m, i) => [m, i]));
  const x = m => (isBlack(m) ? ((at.get(m - 1) ?? -1) + 1) * ww : (at.get(m) + 0.5) * ww), w = m => (isBlack(m) ? ww * 0.62 : ww);
  return {lo, hi, W, ww, whites, x, w, blacks: Array.from({length: hi - lo + 1}, (_, i) => lo + i).filter(m => isBlack(m) && at.has(m - 1) && at.has(m + 1))};
}
export function keyAt(G, x, y, H) {
  if (y <= H * 0.62) for (const m of G.blacks) if (Math.abs(x - G.x(m)) <= Math.max(G.ww * 0.36, 7)) return m;
  return G.whites[Math.max(0, Math.min(G.whites.length - 1, Math.floor(x / G.ww)))];
}
export const palette = () => ({r: css('--rh'), l: css('--lh'), ok: css('--ok'), bad: css('--bad'), night: css('--night'), moon: css('--moon'), dim: css('--dim'), line: css('--line'), body: 'Figtree, system-ui, sans-serif'});
/** marks: Map midi -> {c: 'r'|'l'|'ok'|'bad', text, dim}. names: show the letter on every white key. */
export function drawKeys(cx, G, y, H, {marks = new Map(), down = new Set(), names = true, col, dots = true}) {
  const box = (x, yy, w, hh) => { cx.beginPath(); cx.roundRect(x, yy, w, hh, [0, 0, Math.min(4, w / 3), Math.min(4, w / 3)]); cx.fill(); }, small = G.ww < 15; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const fill = (m, x, w, hh, base) => {
    const k = marks.get(m); cx.fillStyle = base; box(x, y, w, hh); if (k) { cx.globalAlpha = k.dim ? 0.35 : 1; cx.fillStyle = col[k.c]; box(x, y, w, hh); cx.globalAlpha = 1; }
    if (down.has(m)) { cx.globalAlpha = 0.35; cx.fillStyle = k ? col.moon : col.ok; box(x, y, w, hh); cx.globalAlpha = 1; }
  };
  const label = (text, x, yy, size, color) => { cx.font = `700 ${size}px ${col.body}`; cx.fillStyle = color; cx.fillText(text, x, yy); };
  for (const m of G.whites) {
    fill(m, G.x(m) - G.ww / 2 + 0.5, G.ww - 1, H, col.moon); const k = marks.get(m), mid = m === 60 && dots;
    if (names || k?.name) label(name(m), G.x(m), y + H - 12, Math.max(8.5, Math.min(13, G.ww * 0.72)), k && !k.dim ? col.night : '#535873');
    if (mid) { cx.fillStyle = k && !k.dim ? col.night : '#8b6f3a'; cx.beginPath(); cx.arc(G.x(m), y + H - 24, 2.2, 0, 7); cx.fill(); }
    if (k?.text) label(k.text, G.x(m), y + H - 38, Math.max(11, Math.min(18, G.ww * 0.9)), col.night);
  }
  for (const m of G.blacks) fill(m, G.x(m) - G.ww * 0.31, G.ww * 0.62, H * 0.62, '#0a0d1c');
  for (const m of G.blacks) {                                        // black keys are too thin for text on a phone, so their label is a tag that may be wider than the key
    const k = marks.get(m); if (!k || (!k.text && !k.name)) continue; const t = k.name ? name(m) : '', big = Math.max(11, Math.min(17, G.ww * 0.8)), tw = small ? 20 : Math.max(G.ww * 0.62, 24), hh = k.text && t ? 34 : 20;
    if (!k.dim) { cx.fillStyle = col[k.c]; cx.beginPath(); cx.roundRect(G.x(m) - tw / 2, y + H * 0.62 - hh, tw, hh, 5); cx.fill(); }
    const ink = k.dim ? col.moon : col.night; if (k.text) label(k.text, G.x(m), y + H * 0.62 - (t ? 24 : 10), t ? big - 1 : big, ink); if (t) label(t, G.x(m), y + H * 0.62 - 9, 11, ink);
  }
}
export function fit(canvas, W, H) { const r = Math.min(3, devicePixelRatio || 1); if (canvas.width !== Math.round(W * r) || canvas.height !== Math.round(H * r)) { canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); } const cx = canvas.getContext('2d'); cx.setTransform(r, 0, 0, r, 0, 0); return cx; }
