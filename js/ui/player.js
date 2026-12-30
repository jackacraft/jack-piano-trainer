// The playing surface: falling notes above a keyboard, plus the judge that decides what happened. Knows nothing about sessions or progress.
import {name} from '../core/theory.js'; import {stepsOf} from '../core/piece.js'; import {WaitJudge, TimeJudge} from '../core/judge.js';
import {input, TOP_BACK, TOP_RESTART} from '../io/input.js'; import {sound} from '../io/sound.js'; import {keyRange, geometry, drawKeys, keyAt, palette, fit} from './keys.js';
const HELP_AFTER = 9000;                                               // milliseconds of silence before hidden keys are shown again

export class Player {
  /** on: {take(result), move(), say(text, kind)} */
  constructor(canvas, on) {
    this.c = canvas; this.on = on; this.state = 'idle'; this.flash = new Map(); this.vt = 0; this.pointers = new Map(); this.echo = false; this.click = true; this.bars = [0]; this.job = null;
    canvas.addEventListener('pointerdown', e => this.touch(e)); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(t, e => this.lift(e));
    this.off = input.on(e => this.note(e)); this.ro = new ResizeObserver(() => this.layout()); this.ro.observe(canvas); this.raf = requestAnimationFrame(t => this.frame(t)); this.alive = true;
  }
  destroy() { this.alive = false; cancelAnimationFrame(this.raf); this.off(); this.ro.disconnect(); this.halt(); input.mic.expect([]); }
  /** job: {notes, len, tpb, bars: [start tick of each bar, relative], first: number of the first bar, barName(i), mode, help, bpm, other: notes of the other hand, labels} */
  load(job) {
    this.halt(); this.job = job; this.steps = stepsOf(job.notes); this.col = palette(); const all = job.notes.map(n => n.m); this.range = job.range || keyRange(all);
    this.controls = !all.includes(TOP_BACK) && !all.includes(TOP_RESTART); this.layout(); this.arm();
  }
  get mode() { return this.job.mode; }
  barIndex(t) { let i = 0; while (i + 1 < this.job.bars.length && this.job.bars[i + 1] <= t) i++; return i; }
  arm() {
    if (!this.job) return; this.halt(); const barOf = t => this.job.first + this.barIndex(t); this.flash.clear(); this.t0 = 0; this.first = 0; this.last = 0; this.nexted = 0;
    if (this.mode === 'time') { this.judge = new TimeJudge(this.job.notes, this.tickMs, this.beatMs, {barOf}); this.vt = -this.countTicks; }
    else { this.judge = new WaitJudge(this.steps, {barOf, canHearWrong: input.mode !== 'mic'}); this.vt = this.steps[0]?.t || 0; }
    this.state = 'ready'; this.listen(); this.on.move?.(); this.dirty = true;
  }
  get beatMs() { return 60000 / this.job.bpm; }
  get tickMs() { return this.beatMs / this.job.tpb; }
  /** What the metronome ticks: the beat, or a third or half of it when the beat is too slow to feel. */
  get pulse() { const {tpb} = this.job; if (this.beatMs < 1100) return tpb; const off = this.job.notes.filter(n => n.s % tpb), thirds = off.filter(n => n.s % 4 === 0).length; return thirds > off.length / 2 ? 4 : 6; }
  get countTicks() { if (this.pulse < this.job.tpb) return 2 * this.job.tpb; const b = this.job.bars, len = b[b.length > 2 ? 2 : 1] - b[b.length > 2 ? 1 : 0]; return Math.max(2 * this.job.tpb, Math.min(len, 4 * this.job.tpb)); }
  listen() { if (this.mode === 'wait' && !this.judge.done) input.mic.expect(this.judge.expected, this.judge.next); else input.mic.expect([]); }
  halt() { sound.hush(); this.state = 'idle'; }

  /* ---------- notes coming in ---------- */
  note(e) {
    this.dirty = true; if (!e.on || !this.job) return; if (this.echo && e.src === 'midi') sound.play(e.m, {vel: e.vel});
    if (this.gate && this.gate(e)) return;
    if (this.controls && e.src !== 'tap' && (e.m === TOP_BACK || e.m === TOP_RESTART) && this.state !== 'idle') { e.m === TOP_BACK ? this.redoBar() : this.restart(); return; }
    if (this.state === 'demo' || this.state === 'idle') return;
    if (this.mode === 'time') {
      if (this.state === 'ready') return this.start(); if (this.state !== 'run') return;
      const ms = e.t - this.t0 - (this.click ? sound.lag : 0); if (ms < -this.judge.win) return; const v = this.judge.noteOn(e.m, ms); this.mark(e.m, v);
      this.on.say?.({hit: 'On the beat', late: 'A little late', early: 'A little early', wrong: `${name(e.m)} is not in this spot`}[v], v === 'hit' ? 'ok' : v === 'wrong' ? 'bad' : 'warn'); return;
    }
    if (this.state !== 'ready' && this.state !== 'run') return;
    const v = this.judge.noteOn(e.m, e.t); if (v === 'ignored') return; if (!this.first) this.first = e.t; if (this.state === 'ready') this.state = 'run';
    this.mark(e.m, v); this.src = e.src;
    if (v === 'done') { this.last = e.t; this.finish(); return; }
    if (v === 'advance') { this.last = performance.now(); this.listen(); this.on.move?.(); this.prompt(); }
    else if (v === 'hit') { const left = this.judge.expected.filter(m => !this.judge.hits.has(m)); this.on.say?.(`${name(e.m)}, now ${left.map(name).join(' + ')} with it`, 'ok'); }
    else if (v === 'octave') this.on.say?.(`Right letter, but the ${name(e.m)} ${this.nearest(e.m) > e.m ? 'further right' : 'further left'}`, 'bad');
    else if (v === 'wrong') this.on.say?.(this.judge.stuck || this.job.help < 2 ? `That was ${name(e.m)}. Play ${this.judge.expected.map(name).join(' + ')}` : `That was ${name(e.m)}. Try again`, 'bad');
  }
  nearest(m) { return this.judge.expected.filter(x => (x - m) % 12 === 0)[0] ?? m; }
  mark(m, v) { const now = performance.now(); this.flash.set(m, {c: v === 'wrong' || v === 'octave' ? 'bad' : v === 'late' ? 'l' : v === 'early' ? 'r' : 'ok', until: now + (v === 'wrong' || v === 'octave' ? 450 : 260)}); }
  prompt() { if (this.job.help === 2 && !this.judge.stuck) this.on.say?.('', ''); else this.on.say?.(this.nextWords(), ''); }
  nextWords() { const ns = this.mode === 'wait' && !this.judge.done ? this.steps[this.judge.i].notes : []; if (!ns.length) return ''; const f = ns.map(n => n.f).filter(Boolean); return ns.map(n => this.job.labels?.[n.m] || name(n.m)).join(' + ') + (f.length === ns.length ? ` · finger ${f.join(' + ')}` : ''); }
  finish() { const r = this.judge.result(); r.ms = this.mode === 'wait' ? this.last - this.first : this.job.len * this.tickMs; r.src = this.src || input.mode; r.count = this.job.notes.length; r.nexted = this.nexted; this.halt(); this.on.say?.(' ', ''); this.on.take?.(r); }

  /* ---------- moving about ---------- */
  /** Without a cable the player can say "played it" for themselves: step on to the next note, showing which key it was. */
  get stepping() { return !!this.job && this.mode === 'wait' && input.mode !== 'midi'; }
  next() {
    if (!this.job || this.mode !== 'wait' || this.judge.done || (this.state !== 'ready' && this.state !== 'run') || this.gate) return; const now = performance.now(), ms = this.judge.expected; if (!this.first) this.first = now; this.state = 'run'; this.nexted++; this.last = now; this.dirty = true;
    for (const m of ms) { this.flash.set(m, {c: 'ok', until: now + (this.job.help ? 650 : 220)}); if (input.mode === 'none') sound.play(m, {vel: 0.55}); }
    if (this.judge.advance(now) === 'done') return this.finish(); this.listen(); this.on.move?.(); this.prompt();
  }
  start() { sound.start(); if (!this.job || this.mode !== 'time') return; this.state = 'run'; this.src = input.mode; this.off0 = false; this.t0 = performance.now() + 250 + this.countTicks * this.tickMs; this.clicked = -this.countTicks; this.sounded = -1; this.on.say?.('Wait for the count', ''); this.on.move?.(); }
  restart() { if (!this.job) return; this.arm(); this.on.say?.('Back to the start', ''); }
  redoBar() {
    if (!this.job) return; if (this.mode === 'time' || this.state === 'demo') return this.restart(); if (this.judge.done) return; const here = this.steps[this.judge.i].t; let b = this.barIndex(here), i = this.steps.findIndex(s => s.t >= this.job.bars[b]);
    if (i >= this.judge.i - 1 && b > 0) i = this.steps.findIndex(s => s.t >= this.job.bars[b - 1]); this.judge.rewind(Math.max(0, i)); this.last = performance.now(); this.listen(); this.on.move?.(); this.on.say?.(`Back to ${this.job.barName(this.barIndex(this.steps[this.judge.i].t))}`, '');
  }
  demo() { if (!this.job) return; sound.start(); this.halt(); this.state = 'demo'; this.t0 = performance.now() + 350; this.sounded = -1; input.mic.mute(this.job.len * this.tickMs + 900); this.on.move?.(); }
  stop() { this.arm(); input.mic.deaf = 0; }

  /* ---------- drawing ---------- */
  layout() {
    const W = this.c.clientWidth, H = this.c.clientHeight; if (!W || !H || !this.job) return; this.W = W; this.H = H; this.KH = Math.round(Math.max(74, Math.min(170, H * (this.job.keysOnly ? 1 : W > H ? 0.42 : 0.3)))); if (this.job.keysOnly) this.KH = H;
    this.G = geometry(this.range.lo, this.range.hi, W); this.fall = H - this.KH - 6;
    const gaps = this.steps.slice(1).map((s, i) => s.t - this.steps[i].t).sort((a, b) => a - b), gap = gaps[Math.floor(gaps.length * 0.25)] || this.job.tpb; this.ppt = Math.max(this.fall / (this.job.tpb * 8), Math.min(38 / gap, this.fall / (gap * 3))); this.dirty = true;
  }
  touch(e) {
    if (!this.G) return; const r = this.c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top - (this.H - this.KH); if (y < 0) { if (this.stepping) { e.preventDefault(); this.next(); } return; } e.preventDefault(); const m = keyAt(this.G, x, y, this.KH); this.pointers.set(e.pointerId, m);
    sound.play(m); input.emit({on: true, m, vel: 0.7, t: performance.now(), src: 'tap'});
  }
  lift(e) { const m = this.pointers.get(e.pointerId); if (m === undefined) return; this.pointers.delete(e.pointerId); input.emit({on: false, m, vel: 0, t: performance.now(), src: 'tap'}); }
  frame() {
    if (!this.alive) return; this.raf = requestAnimationFrame(() => this.frame()); if (!this.job || !this.G) return; const now = performance.now();
    if (this.state === 'run' && this.mode === 'time' || this.state === 'demo') this.roll(now);
    else if (this.mode === 'wait' && !this.judge.done) {
      const to = this.steps[this.judge.i]?.t ?? 0, d = to - this.vt; if (Math.abs(d) > 0.05) { this.vt += matchMedia('(prefers-reduced-motion: reduce)').matches ? d : d * 0.24; this.dirty = true; } else this.vt = to;
      if (this.state === 'run' && this.job.help && input.mode !== 'none' && !this.judge.stuck && now - this.last > HELP_AFTER) { this.judge.giveHelp(); this.on.say?.(this.nextWords(), 'warn'); this.dirty = true; }
    }
    for (const [m, f] of this.flash) if (now > f.until) { this.flash.delete(m); this.dirty = true; }
    if (this.dirty || this.state === 'run' && this.mode === 'time' || this.state === 'demo') { this.dirty = false; this.draw(); }
  }
  roll(now) {
    const ms = now - this.t0, t = ms / this.tickMs, ahead = t + 180 / this.tickMs, beat = this.job.tpb, pulse = this.pulse, at = x => sound.now + (this.t0 + x * this.tickMs - now) / 1000; this.vt = t;
    if (this.state === 'run' && this.click) while (this.clicked <= ahead && this.clicked < this.job.len) { if (this.clicked >= t - 1) { const b = this.job.bars[this.barIndex(Math.max(0, this.clicked))]; sound.click(at(this.clicked), pulse < beat ? this.clicked % beat === 0 : this.clicked < 0 ? this.clicked === -this.countTicks : this.clicked === b); } this.clicked += pulse; }
    if (this.state === 'run' && !this.off0 && t >= -0.5) { this.off0 = true; this.on.say?.(' ', ''); }
    const voices = this.state === 'demo' ? this.job.notes : this.job.other || [];
    for (const n of voices) if (n.s > this.sounded && n.s <= ahead) sound.play(n.m, {at: at(n.s), secs: n.d * this.tickMs / 1000, vel: (this.state === 'demo' ? (n.h ? 0.55 : 0.8) : 0.3)}); this.sounded = Math.max(this.sounded, ahead);
    if (t > this.job.len + (this.state === 'demo' ? 2 : this.judge.win / this.tickMs)) { if (this.state === 'demo') { this.arm(); this.on.heard?.(); } else this.finish(); }
    const b = this.barIndex(Math.max(0, t)); if (b !== this.shownBar) { this.shownBar = b; this.on.move?.(); }
  }
  lit() {
    const marks = new Map(), put = (n, dim) => marks.set(n.m, {c: n.h ? 'l' : 'r', text: n.f ? String(n.f) : '', name: true, dim}); const help = this.state === 'demo' ? 0 : this.job.help;
    if (this.mode === 'time' && this.state === 'run' && this.vt < 0) for (const n of this.steps[0]?.notes || []) put(n);
    else if (this.state === 'demo' || this.mode === 'time' && this.state === 'run') { for (const n of this.job.notes) if (n.s <= this.vt + 0.5 && n.s + Math.max(1, n.d - 1.5) > this.vt) put(n); }
    else if (this.mode === 'time') for (const n of this.steps[0]?.notes || []) put(n);
    else if (!this.judge.done && this.steps.length) { const s = this.steps[this.judge.i]; if (help === 0 || this.judge.stuck || (help === 2 && this.judge.i === 0 && this.state === 'ready')) for (const n of s.notes) if (!this.judge.hits.has(n.m)) put(n); for (const m of this.judge.hits) marks.set(m, {c: 'ok', name: true});
      if (help === 0) for (const n of this.job.notes) if (n.s < s.t && n.s + n.d - 1 > s.t && !marks.has(n.m)) marks.set(n.m, {c: n.h ? 'l' : 'r', dim: true}); }
    for (const [m, f] of this.flash) marks.set(m, {c: f.c, name: true}); return marks;
  }
  draw() {
    const cx = fit(this.c, this.W, this.H), {W, H, KH, G, col, job, ppt} = this, base = H - KH - 6, blind = job.help === 2 && this.state !== 'demo'; cx.clearRect(0, 0, W, H); cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (!job.keysOnly) {
      cx.save(); cx.beginPath(); cx.rect(0, 0, W, base); cx.clip(); const y = t => base - (t - this.vt) * ppt;
      for (const m of G.whites) if (m % 12 === 0 || m % 12 === 5) { cx.fillStyle = col.line; cx.globalAlpha = m % 12 ? 0.25 : 0.55; cx.fillRect(G.x(m) - G.ww / 2, 0, 1, base); } cx.globalAlpha = 1;
      if (blind) {
        const b = this.barIndex(Math.max(0, this.mode === 'wait' && !this.judge.done ? this.steps[this.judge.i].t : this.vt)), t = this.mode === 'wait' && !this.judge.done ? this.steps[this.judge.i].t : this.vt; cx.fillStyle = col.moon; cx.font = `500 ${Math.min(64, base * 0.3)}px "Bodoni Moda", serif`; cx.fillText(job.barName(b).replace(/^b/, 'B'), W / 2, base * 0.42);
        const n = Math.round((job.bars[b + 1] - job.bars[b]) / job.tpb) || 1, on = Math.floor((t - job.bars[b]) / job.tpb); for (let i = 0; i < n; i++) { cx.fillStyle = i <= on ? col.r : col.line; cx.beginPath(); cx.arc(W / 2 + (i - (n - 1) / 2) * 20, base * 0.7, 5, 0, 7); cx.fill(); }
      } else {
        cx.textAlign = 'left'; job.bars.forEach((t, i) => { const yy = y(t); if (yy < -2 || yy > base + 2 || i === job.bars.length - 1) return; cx.fillStyle = col.dim; cx.globalAlpha = 0.45; cx.fillRect(0, yy, W, 1); cx.globalAlpha = 1; cx.font = `600 11.5px ${col.body}`; cx.fillText(job.barName(i), 6, yy - 9); }); cx.textAlign = 'center';
        const now = this.mode === 'wait' && !this.judge.done && this.state !== 'demo' ? this.judge.i : -1, t = now >= 0 ? this.steps[now].t : -1e9;
        for (const n of job.notes) {
          const yb = y(n.s), hh = Math.max(16, n.d * ppt - 3), yt = yb - hh; if (yt > base || yb < 0) continue; const text = job.labels?.[n.m] || name(n.m), w = Math.max(hh < 48 ? (text.length > 1 ? 24 : 18) : 9, G.w(n.m) - 2), x = G.x(n.m), past = n.s < t; cx.globalAlpha = past ? 0.28 : 1; cx.fillStyle = n.h ? col.l : col.r; cx.beginPath(); cx.roundRect(x - w / 2, yt, w, hh, Math.min(5, w / 2)); cx.fill();
          if (past) continue; const pw = Math.max(w, text.length > 1 ? 24 : 18), stack = n.f && hh >= 31, ph = stack ? 31 : Math.min(18, hh); if (pw > w) { cx.beginPath(); cx.roundRect(x - pw / 2, yb - ph, pw, ph, 6); cx.fill(); }
          cx.fillStyle = col.night; cx.font = `700 13px ${col.body}`; cx.fillText(text, x, yb - 8.5); if (stack) { cx.font = `600 11.5px ${col.body}`; cx.globalAlpha = 0.8; cx.fillText(String(n.f), x, yb - 22.5); }
        }
        cx.globalAlpha = 1;
      }
      if (this.mode === 'time' && this.state === 'run' && this.vt < 0) { const u = this.pulse, k = Math.ceil(-this.vt / u), all = Math.round(this.countTicks / u), n = u < job.tpb ? job.tpb / u : all; cx.fillStyle = col.moon; cx.font = `500 ${Math.min(90, base * 0.4)}px "Bodoni Moda", serif`; cx.fillText(String(Math.max(0, Math.min(all - 1, all - k)) % n + 1), W / 2, base * 0.4); }
      cx.restore(); cx.fillStyle = col.r; cx.globalAlpha = 0.7; cx.fillRect(0, base + 1, W, 2); cx.globalAlpha = 1;
    }
    drawKeys(cx, G, H - KH, KH, {marks: this.lit(), down: input.down, col});
  }
}
