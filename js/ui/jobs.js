// Turns "what to practise" into something the player can load.
import {slice, barName, barsText, stepsOf} from '../core/piece.js'; import {name} from '../core/theory.js';
import {STAGES, REVIEW, stageOf, isDue} from '../core/progress.js'; import {fingerPiece} from '../core/fingering.js';
const fingered = new WeakSet();
export function ready(piece) { if (!fingered.has(piece)) { fingerPiece(piece); fingered.add(piece); } return piece; }

/** spec: {piece, level, b0, b1, hand, mode, help, need, title, say, stage, unit, bpm} */
export function makeJob(spec) {
  const p = ready(spec.piece), {b0, b1} = spec; let hand = spec.hand || 'both', cut = slice(p, b0, b1, {level: spec.level, hand});
  if (!cut.notes.length && hand !== 'both') { hand = 'both'; cut = slice(p, b0, b1, {level: spec.level}); }      // that hand rests here
  const t0 = p.barStart[b0 - 1];
  const other = hand === 'both' ? null : slice(p, b0, b1, {level: spec.level, hand: hand === 'r' ? 'l' : 'r'}).notes;
  return {need: 1, help: 0, mode: 'wait', ...spec, hand, notes: cut.notes, len: cut.len, tpb: p.tpb, other, first: b0, bars: p.barStart.slice(b0 - 1, b1 + 1).map(t => t - t0), barName: i => `bar ${barName(p, Math.min(b1, b0 + i))}`, bpm: spec.bpm || p.practiceTempo, labels: p.labels,
    where: p.drill ? p.title : barsText(p, b0, b1).replace(/^b/, 'B')};
}
const pace = (p, share) => Math.max(20, Math.round(p.practiceTempo * share));
export function unitJob(piece, unit, st, canTime) {
  const s = stageOf(unit, st, {canTime}); if (!s) return null; const done = st?.clean || 0;
  return makeJob({piece, level: unit.level, b0: unit.b0, b1: unit.b1, hand: s.hand, mode: s.mode, help: s.help, need: s.need, title: s.title, say: s.say, stage: s.key, unit, bpm: pace(piece, s.key === 'time' ? 0.6 + 0.2 * done : 0.7)});
}
export const reviewJob = (piece, unit) => makeJob({piece, level: unit.level, b0: unit.b0, b1: unit.b1, hand: unit.hands.length === 1 ? unit.hands : 'both', mode: 'wait', help: 2, title: REVIEW.title, say: REVIEW.say, stage: 'review', unit});
export const barJob = (piece, level, bar, hand, back) => makeJob({piece, level, b0: bar, b1: bar, hand, need: 2, title: 'Just this bar', say: `${barName(piece, bar) === '0' ? 'The opening notes' : 'Bar ' + barName(piece, bar)} on its own, twice clean.`, back});
export const winJob = (piece, w) => { const ns = slice(piece, w.b0, w.b1, {level: w.level, hand: w.hand}).notes, names = [...new Set(ns.map(n => name(n.m)))];
  return makeJob({piece, level: w.level, b0: w.b0, b1: w.b1, hand: w.hand, title: 'The opening', say: `${w.hand === 'l' ? 'Left' : 'Right'} hand, only ${names.length} different ${names.length === 1 ? 'key' : 'keys'}: ${names.join(', ')}. The notes wait for you.`, win: w, bpm: piece.practiceTempo}); };
export const throughJob = (piece, level, b0, b1, mode = 'wait', bpm) => makeJob({piece, level, b0, b1, mode, title: 'Play it through', say: mode === 'time' ? 'With the beat, start to finish.' : 'Start to finish, at your own pace.', bpm: bpm || piece.practiceTempo, free: true});
/** Whatever a part needs now: its next step, a check, or a play-through once it is learned. */
export const partJob = (piece, unit, st, canTime, today) => (st?.learned ? (isDue(st, today) ? reviewJob(piece, unit) : null) : unitJob(piece, unit, st, canTime)) || throughJob(piece, unit.level, unit.b0, unit.b1);
/** A lesson exercise as a tiny piece: seq is [{n: [{m, f, h}], d: beats}]. */
export function drillJob(title, seq, bpm, {need = 1, labels, say = ''} = {}) {
  let t = 0; const notes = []; for (const s of seq) { for (const x of s.n) notes.push(x.f ? [t, Math.round(s.d * 12), x.m, x.h, x.f, 1] : [t, Math.round(s.d * 12), x.m, x.h]); t += Math.round(s.d * 12); }
  const len = Math.max(48, Math.ceil(t / 48) * 48), bars = []; for (let b = 0; b <= len; b += 48) bars.push(b);
  return makeJob({piece: {id: 'drill', drill: true, title, tpb: 12, practiceTempo: bpm, barStart: bars, sections: [{n: 1, b0: 1, b1: bars.length - 1}], notes, labels}, level: 'full', b0: 1, b1: bars.length - 1, need, title: 'Exercise', say, bpm, drill: true});
}
export {STAGES, stepsOf};
