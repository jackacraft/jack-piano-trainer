// Suggested fingering. Fingers printed in the source score are kept; the rest are filled in by a search for the least awkward path.
// The costs are common-sense rules (hand spans, thumb under, no thumb on black keys, avoid repeating a finger), not a published standard,
// so the app calls these suggestions.
import {isBlack} from './theory.js';
// comfortable and possible distance in semitones from finger a up to finger b, right hand
const SPAN = {12: [1, 3, 9], 13: [3, 5, 11], 14: [4, 8, 13], 15: [6, 11, 15], 23: [1, 2, 5], 24: [3, 4, 7], 25: [4, 7, 10], 34: [1, 2, 4], 35: [3, 4, 7], 45: [1, 3, 5]};
const TUNE = {over: 1.5, thumbBlack: 0.8, fiveBlack: 1, four: 0.4, five: 0.3, tuck: 1.5, tuckBlack: 3};
function pairCost(a, b, d) {                         // one hand, both notes held: finger a on the lower key, b on the higher, d semitones apart
  const [lo, ok, max] = SPAN[a * 10 + b];
  return d < lo ? (lo - d) * 2 : d <= ok ? 0 : d <= max ? (d - ok) * TUNE.over : 8 + (d - max) * 6;
}
function moveCost(f, m, g, n, gap, tuckBlack) {                 // from finger f on key m to finger g on key n, played one after the other
  const d = n - m, ease = gap > 3 ? 0.25 : gap > 1.5 ? 0.6 : 1;
  if (d === 0) return f === g ? 0 : 1.5;
  if (f === g) return (4 + Math.min(6, Math.abs(d) * 0.5)) * ease;
  const up = d > 0, lowF = up ? f : g, highF = up ? g : f, dist = Math.abs(d);
  if (lowF < highF) return pairCost(lowF, highF, dist) * ease;
  if (highF === 1 && lowF !== 5) return (TUNE.tuck + (tuckBlack ? TUNE.tuckBlack : 0) + Math.max(0, dist - 3) * 2) * ease;       // thumb under, or a finger over the thumb
  return (9 + dist) * ease;
}
function choose(k, from = 1) {
  if (!k) return [[]]; const out = [];
  for (let f = from; f <= 5 - k + 1; f++) for (const rest of choose(k - 1, f + 1)) out.push([f, ...rest]);
  return out;
}
const COMBOS = [0, 1, 2, 3, 4, 5].map(k => choose(k));

/** notes: [{s, d, m, f?}] of one hand. Returns an array of fingers in the same order (0 where none fits). */
export function fingerHand(notes, left, tpb) {
  const res = notes.map(() => 0); if (!notes.length) return res;
  const P = i => (left ? 127 - notes[i].m : notes[i].m), black = i => isBlack(notes[i].m);
  const times = [...new Set(notes.map(n => n.s))].sort((a, b) => a - b), starts = new Map(times.map(t => [t, []]));
  notes.forEach((n, i) => starts.get(n.s).push(i));
  const kc = (f, i) => (black(i) ? (f === 1 ? TUNE.thumbBlack : f === 5 ? TUNE.fiveBlack : 0) : 0) + (f === 4 ? TUNE.four : f === 5 ? TUNE.five : 0);
  let beam = [{cost: 0, map: new Map(), prev: null, t: null}], ringing = [];
  for (const t of times) {
    const fresh = starts.get(t);
    ringing = ringing.filter(i => notes[i].s + notes[i].d > t && !fresh.some(j => notes[j].m === notes[i].m));
    let on = [...ringing, ...fresh]; while (on.length > 5) on.splice(0, 1);          // more keys than fingers: the pedal is holding the oldest
    on.sort((a, b) => P(a) - P(b));
    const next = [];
    for (const fs of COMBOS[on.length]) {
      let own = 0;
      on.forEach((i, k) => {
        if (fresh.includes(i)) own += kc(fs[k], i) + (notes[i].f && notes[i].f !== fs[k] ? 25 : 0) + (notes[i].like && notes[i].like !== fs[k] ? 6 : 0);
        if (k) own += pairCost(fs[k - 1], fs[k], P(i) - P(on[k - 1]));
      });
      if (on.length > 2) own += pairCost(fs[0], fs.at(-1), P(on.at(-1)) - P(on[0])) * 0.5;
      const map = new Map(on.map((i, k) => [i, fs[k]]));
      let best = null;
      for (const b of beam) {
        let c = b.cost + own;
        const gap = b.t === null ? 9 : (t - b.t) / tpb;
        for (const [i, f] of map) {
          if (b.map.has(i)) { if (b.map.get(i) !== f) c += 5; continue; }            // a held key changing finger
          let near = null;                                                           // the previous key closest to this one
          for (const [j, g] of b.map) { const e = moveCost(g, P(j), f, P(i), gap, f === 1 ? black(i) : g === 1 && black(j)); if (near === null || e < near) near = e; }
          c += near ?? 0;
        }
        if (!best || c < best.cost) best = {cost: c, map, prev: b, t};
      }
      if (best) next.push(best);
    }
    beam = next.sort((a, b) => a.cost - b.cost).slice(0, 12);
    ringing = on;
  }
  for (let b = beam[0]; b && b.prev; b = b.prev) for (const [i, f] of b.map) if (notes[i].s === b.t) res[i] = f;
  return res;
}
/** Editors print a fingering once and expect it to be kept when the same figure repeats: lean towards that. */
function carryPrinted(ns, tpb) {
  const seen = new Map(), beats = new Map();
  for (const n of ns) { const b = Math.floor(n.s / tpb); if (!beats.has(b)) beats.set(b, []); beats.get(b).push(n); }
  for (const g of beats.values()) {
    const key = g.map(n => n.s % tpb + ':' + n.m).join();
    if (g.every(n => n.f)) seen.set(key, g.map(n => n.f));
    else if (seen.has(key)) { const f = seen.get(key); g.forEach((n, i) => { if (!n.f) n.like = f[i]; }); }
  }
}
/** Fills every note's finger for a whole piece, in place, and remembers which ones were printed (index 5 = 1). */
export function fingerPiece(piece) {
  for (const h of [0, 1]) {
    const mine = piece.notes.filter(n => n[3] === h);
    const ns = mine.map(([s, d, m, , f]) => ({s, d, m, f}));
    carryPrinted(ns, piece.tpb);
    const fs = fingerHand(ns, h === 1, piece.tpb);
    mine.forEach((n, i) => { n[5] = n[4] ? 1 : 0; if (!n[4]) n[4] = fs[i]; });
  }
  return piece;
}
