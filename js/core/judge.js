// Decides what a take was worth. No drawing, no sound: notes go in with a time, a verdict comes out.
import {name, handWord} from './theory.js';
import {barName} from './piece.js';

const slipsAllowed = steps => Math.floor(steps / 16);          // one slip for every 16 moments still counts as clean

/** Waits for the player: moves on when every note of the moment has been struck. */
export class WaitJudge {
  constructor(steps, {barOf = () => 1, canHearWrong = true} = {}) {
    this.steps = steps; this.barOf = barOf; this.canHearWrong = canHearWrong; this.i = 0; this.hits = new Set(); this.early = new Map();
    this.errors = steps.map(() => []); this.helped = new Set(); this.done = !steps.length; this.at = [];
  }
  get expected() { return this.done ? [] : this.steps[this.i].notes.map(n => n.m); }
  get next() { return this.i + 1 < this.steps.length ? this.steps[this.i + 1].notes.map(n => n.m) : []; }
  /** Go back to an earlier moment to try it again. Slips already made still count. */
  rewind(i) { if (this.done) return; this.i = Math.max(0, Math.min(i, this.i)); this.hits.clear(); this.early.clear(); }
  /** The player waited a long time without help on screen: show the keys. That counts as a slip. */
  giveHelp() { if (!this.done) this.helped.add(this.i); }
  get stuck() { return !this.done && (this.helped.has(this.i) || this.errors[this.i].length >= 2); }       // time to show the keys again
  /** Returns 'hit', 'advance', 'done', 'early', 'octave' (right letter, wrong place), 'wrong' or 'ignored'. */
  noteOn(m, ms) {
    if (this.done) return 'ignored';
    const need = this.expected;
    if (need.includes(m)) {
      this.hits.add(m);
      if (need.every(x => this.hits.has(x))) return this.advance(ms);
      return 'hit';
    }
    if (this.next.includes(m)) { this.early.set(m, ms); return 'early'; }       // a touch ahead of a chord: carried over
    if (this.i && this.steps[this.i - 1].notes.some(n => n.m === m) && ms - this.at[this.i - 1] < 250) return 'ignored';   // a key bouncing
    if (!this.canHearWrong) return 'ignored';
    this.errors[this.i].push(m);
    return need.some(x => (x - m) % 12 === 0) ? 'octave' : 'wrong';
  }
  advance(ms) {
    this.at[this.i] = ms; if (this.stuck) this.helped.add(this.i);
    this.i++; this.hits = new Set();
    if (this.i >= this.steps.length) { this.done = true; return 'done'; }
    for (const [m, t] of this.early) if (this.expected.includes(m) && ms - t < 500) this.hits.add(m);
    this.early.clear();
    if (this.expected.every(x => this.hits.has(x))) return this.advance(ms);
    return 'advance';
  }
  result() {
    const bars = {}; let slips = 0;
    this.errors.forEach((es, i) => {
      if (!es.length && !this.helped.has(i)) return; slips++;
      const st = this.steps[i], b = this.barOf(st.t);
      if (!es.length) { const e = ((bars[b] ||= {})[st.notes[0].h ? 'l' : 'r'] ||= {wrong: 0, missed: 0, late: 0, early: 0}); e.missed++; return; }
      const near = st.notes.reduce((a, n) => (Math.abs(n.m - es[0]) < Math.abs(a.m - es[0]) ? n : a)), h = near.h ? 'l' : 'r';
      const e = ((bars[b] ||= {})[h] ||= {wrong: 0, missed: 0, late: 0, early: 0}); e.wrong++;
    });
    return {mode: 'wait', steps: this.steps.length, reached: this.i, finished: this.done, slips, bars, clean: this.done && slips <= slipsAllowed(this.steps.length)};
  }
}

/** Keeps time: every note has its moment, and the piece does not wait. Times are in milliseconds from the first beat. */
export class TimeJudge {
  constructor(notes, msPerTick, beatMs, {barOf = () => 1} = {}) {
    this.beat = beatMs; this.barOf = barOf; this.win = Math.min(330, beatMs * 0.45); this.tol = Math.min(160, Math.max(70, beatMs * 0.13));
    this.notes = notes.map(n => ({n, at: n.s * msPerTick, dev: null})); this.extra = [];
  }
  noteOn(m, ms) {
    let best = null;
    for (const x of this.notes) if (x.n.m === m && x.dev === null) { const d = ms - x.at; if (Math.abs(d) <= this.win && (!best || Math.abs(d) < Math.abs(best.d))) best = {x, d}; }
    if (!best) { this.extra.push({m, ms}); return 'wrong'; }
    best.x.dev = best.d; return Math.abs(best.d) <= this.tol ? 'hit' : best.d > 0 ? 'late' : 'early';
  }
  missedBy(ms) { return this.notes.filter(x => x.dev === null && ms - x.at > this.win); }
  result(offset = 0) {
    const bars = {}, add = (t, h, k) => { const e = ((bars[this.barOf(t)] ||= {})[h ? 'l' : 'r'] ||= {wrong: 0, missed: 0, late: 0, early: 0}); e[k]++; };
    let missed = 0, late = 0, early = 0, sum = 0, got = 0;
    for (const x of this.notes) {
      if (x.dev === null) { missed++; add(x.n.s, x.n.h, 'missed'); continue; }
      const d = x.dev - offset; got++; sum += Math.abs(d);
      if (d > this.tol) { late++; add(x.n.s, x.n.h, 'late'); } else if (d < -this.tol) { early++; add(x.n.s, x.n.h, 'early'); }
    }
    for (const e of this.extra) {
      const near = this.notes.reduce((a, x) => (Math.abs(x.at - e.ms) + Math.abs(x.n.m - e.m) * 5 < Math.abs(a.at - e.ms) + Math.abs(a.n.m - e.m) * 5 ? x : a));
      add(near.n.s, near.n.h, 'wrong');
    }
    const n = this.notes.length, slips = missed + this.extra.length;
    return {mode: 'time', steps: n, reached: got, finished: got > n * 0.5, slips, late, early, missed, wrong: this.extra.length, avg: got ? Math.round(sum / got) : null, bars,
      clean: slips <= Math.floor(n / 12) && late + early <= Math.max(1, Math.floor(n * 0.2))};
  }
}

const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
/** The one thing worth fixing: {bar, hand, text} or null. Wrong and missed notes outrank timing. */
export function worst(result, piece) {
  let top = null;
  for (const [b, hs] of Object.entries(result.bars)) for (const [h, e] of Object.entries(hs)) {
    const w = e.wrong * 3 + e.missed * 3 + e.late + e.early;
    if (w && (!top || w > top.w)) top = {w, bar: +b, hand: h, e};
  }
  if (!top) return null;
  const {e} = top, notes = e.wrong + e.missed >= 1 && (e.wrong + e.missed) * 3 >= e.late + e.early;
  const what = notes ? (e.wrong >= e.missed ? `slipped ${times(e.wrong)}` : `missed ${e.missed === 1 ? 'a note' : e.missed + ' notes'}`)
    : e.late >= e.early ? `late ${times(e.late)}` : `early ${times(e.early)}`;
  return {bar: top.bar, hand: top.hand, weight: top.w, text: `Bar ${barName(piece, top.bar)}, ${handWord(top.hand)}: ${what}.`};
}
export const spell = ms => ms.map(name).join(' + ');
