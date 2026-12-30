// A piece is plain data (see pieces/README.md). This module cuts it into units to practise and steps to play.
export const LEVELS = [
  {id: 'melody', title: 'Right hand only', note: 'One note at a time.'},
  {id: 'simple', title: 'With a simple bass', note: 'One note at a time in each hand.'},
  {id: 'full', title: 'As written', note: 'Every note of the arrangement.'}];

const topPerOnset = (ns, pick) => {
  const by = new Map();
  for (const n of ns) { const o = by.get(n[0]); if (!o || pick(n[2], o[2])) by.set(n[0], n); }
  return [...by.values()];
};
/** The notes of a lighter version. Nothing is invented: a lighter version only leaves notes out. */
export function atLevel(piece, level) {
  if (level === 'full' || !level) return piece.notes;
  const r = topPerOnset(piece.notes.filter(n => n[3] === 0), (a, b) => a > b);
  const l = level === 'melody' ? [] : topPerOnset(piece.notes.filter(n => n[3] === 1), (a, b) => a < b);
  return [...r, ...l].sort((a, b) => a[0] - b[0] || a[2] - b[2]);
}
export const barName = (piece, b) => (piece.barLabels ? piece.barLabels[b - 1] : String(b));
export function barsText(piece, b0, b1) {
  const a = barName(piece, b0), b = barName(piece, b1);
  return a === b ? `bar ${a}` : `bars ${a} to ${b}`;
}
/** Notes of bars b0..b1 with times relative to the start. A note still ringing for a beat or more is struck again at the start. */
export function slice(piece, b0, b1, {level = 'full', hand = 'both'} = {}) {
  const t0 = piece.barStart[b0 - 1], t1 = piece.barStart[b1], beat = piece.tpb, out = [], want = hand === 'both' ? null : hand === 'r' ? 0 : 1;
  for (const [s0, d, m, h, f] of atLevel(piece, level)) {
    if (want !== null && h !== want) continue;
    let s = s0; const e = s0 + d;
    if (s >= t1 || e <= t0) continue;
    if (s < t0) { if (e - t0 < beat) continue; s = t0; }
    out.push({s: s - t0, d: Math.min(e, t1) - s, m, h, f: f || 0});
  }
  out.sort((a, b) => a.s - b.s || a.m - b.m);
  // a carried-over note can land on a key that is struck at the same moment: that is one key press
  return {notes: out.filter((n, i) => !i || !(out[i - 1].s === n.s && out[i - 1].m === n.m)), len: t1 - t0};
}
/** Bar (1-based index into barStart) and beat for a time inside a slice that starts at bar b0. */
export function barAt(piece, b0, b1, t) {
  const abs = t + piece.barStart[b0 - 1]; let b = b0;
  while (b < b1 && piece.barStart[b] <= abs) b++;
  return {bar: b, beat: Math.floor((abs - piece.barStart[b - 1]) / piece.tpb) + 1};
}
/** The moments where at least one note starts: what "next" means everywhere in the app. */
export function stepsOf(notes) {
  const by = new Map();
  for (const n of notes) { if (!by.has(n.s)) by.set(n.s, []); by.get(n.s).push(n); }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([t, ns]) => ({t, notes: ns}));
}
const MAX_STEPS = 28;
const sameNotes = (a, b) => a.length === b.length && a.every((n, i) => n.s === b[i].s && n.m === b[i].m && n.h === b[i].h);
/** Practice units: each section of the piece, cut into parts of about MAX_STEPS moments, then the section joined up. */
export function buildUnits(piece, level = 'full') {
  const units = [], known = [];
  for (const sec of piece.sections) {
    const parts = [];
    let from = sec.b0;
    for (let b = sec.b0; b <= sec.b1; b++) {
      const here = stepsOf(slice(piece, from, b, {level}).notes).length;
      if (here > MAX_STEPS && b > from) { parts.push([from, b - 1]); from = b; }
    }
    parts.push([from, sec.b1]);
    const lastTiny = parts.length > 1 && stepsOf(slice(piece, ...parts.at(-1), {level}).notes).length < 6;
    if (lastTiny) { const p = parts.pop(); parts.at(-1)[1] = p[1]; }
    const make = (b0, b1, kind) => {
      const {notes: ns, len} = slice(piece, b0, b1, {level}); if (!ns.length || known.some(k => k.len === len && sameNotes(k.ns, ns))) return; known.push({ns, len});      // a written-out repeat is only learned once
      const same = level === 'full' || sameNotes(ns, slice(piece, b0, b1).notes);     // progress carries over where the versions agree
      units.push({id: `${piece.id}:${b0}-${b1}${same ? '' : '~' + level}`, pieceId: piece.id, level, b0, b1, kind, section: sec.n, title: sec.title,
        hands: [0, 1].filter(h => ns.some(n => n.h === h)).map(h => 'rl'[h]).join('')});
    };
    for (const [a, b] of parts) make(a, b, 'part');
    if (parts.length > 1) make(sec.b0, sec.b1, 'join');
  }
  return units;
}
/** Checks a piece before it is stored or shown. Returns a list of problems; empty means fine. */
export function problems(piece, {lo = 21, hi = 108} = {}) {
  const bad = [], S = piece.barStart || [];
  if (!piece.id || !piece.title) bad.push('no title');
  if (!(piece.notes || []).length) return [...bad, 'no notes'];
  if (S.length < 2 || S.some((t, i) => i && t <= S[i - 1])) bad.push('bars out of order');
  for (const [s, d, m, h] of piece.notes) if (!(d > 0) || s < 0 || s >= S.at(-1) || m < lo || m > hi || ![0, 1].includes(h)) { bad.push(`bad note at ${s}`); break; }
  for (const x of piece.sections || []) if (!(x.b0 >= 1 && x.b1 >= x.b0 && x.b1 < S.length)) bad.push(`bad section ${x.n}`);
  if (!(piece.sections || []).length) bad.push('no sections');
  return bad;
}
