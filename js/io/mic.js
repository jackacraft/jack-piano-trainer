// Listens through the microphone. It can tell that a note it is waiting for was struck; it cannot name an arbitrary wrong note,
// so with the microphone the app knows what you got right and stays quiet about the rest.
export const TOP_BACK = 96, TOP_RESTART = 95;
export class Mic {
  constructor(emit, changed, sound) { this.emit = emit; this.changed = changed; this.sound = sound; this.on = false; this.error = ''; this.level = 0; this.thr = 15; this.rise = 4; this.settle = 220;
    this.base = new Map(); this.run = new Map(); this.recent = new Map(); this.jump = 2.5; this.loud = -60; this.since = 0; this.again = new Set(); this.need = []; this.ahead = []; this.got = new Set(); this.until = 0; this.deaf = 0; }
  async start() {
    if (this.on) return true; const ac = this.sound.start();
    if (!ac || !navigator.mediaDevices?.getUserMedia) { this.error = 'This browser cannot use the microphone.'; this.changed(); return false; }
    try { this.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}}); }
    catch (e) { this.error = e?.name === 'NotFoundError' ? 'No microphone was found.' : 'The microphone is blocked. Allow it in the browser\'s site settings, then try again.'; this.changed(); return false; }
    this.src = ac.createMediaStreamSource(this.stream); this.an = ac.createAnalyser(); this.an.fftSize = 16384; this.an.smoothingTimeConstant = 0.2; this.src.connect(this.an); this.buf = new Float32Array(this.an.frequencyBinCount);
    this.fast = ac.createAnalyser(); this.fast.fftSize = 1024; this.fast.smoothingTimeConstant = 0; this.src.connect(this.fast); this.fbuf = new Float32Array(this.fast.frequencyBinCount); this.trail = []; this.struck = 0;
    this.on = true; this.error = ''; this.changed(); this.loop(); return true;
  }
  stop() { this.on = false; cancelAnimationFrame(this.raf); this.stream?.getTracks().forEach(t => t.stop()); this.src?.disconnect(); this.stream = this.src = null; this.base.clear(); this.run.clear(); this.recent.clear(); this.changed(); }
  /** What to listen for now, and what comes next. */
  expect(need, ahead = []) { const now = performance.now(); for (const m of this.need) if (!need.includes(m) || this.got.has(m)) this.recent.set(m, now); this.need = need; this.ahead = ahead; this.again = new Set(need.filter(m => now - (this.recent.get(m) || -1e9) < 2500)); this.got = new Set(); this.until = now + this.settle; this.since = now; }
  mute(ms) { this.deaf = Math.max(this.deaf, performance.now() + ms); }              // while the app itself is making sound
  salience(m) {
    const f0 = 440 * 2 ** ((m - 69) / 12), bw = this.sound.ac.sampleRate / this.an.fftSize, B = this.buf, parts = [], at = i => (B[i] > -140 ? B[i] : -140), peak3 = r => Math.max(at(r - 1), at(r), at(r + 1));
    for (let k = 1; k <= 6 && parts.length < 4; k++) {
      const f = f0 * k; if (f < 100) continue; if (f > 4200) break; const c = f / bw, peak = peak3(Math.round(c)), near = [];
      for (let i = Math.round(c * 0.794); i <= Math.round(c * 0.933); i++) near.push(at(i)); for (let i = Math.round(c * 1.072); i <= Math.round(c * 1.26); i++) near.push(at(i));
      near.sort((x, y) => x - y); let v = peak - near[near.length >> 1];
      if (c * 0.0595 >= 3 && peak < Math.max(peak3(Math.round(c * 1.0595)), peak3(Math.round(c * 0.9439))) - 6) v = 0;      // spill from a neighbouring key
      parts.push({k, v, abs: peak});
    }
    if (!parts.length) return {s: 0, f: 0, parts, own: false}; const top = parts.map(q => q.v).sort((x, y) => y - x), own = f0 >= 120 && parts[0].k === 1;
    return {s: (top[0] + (top[1] ?? top[0])) / 2, f: own ? parts[0].v : Infinity, parts, own};
  }
  alone(m) { const f0 = 440 * 2 ** ((m - 69) / 12), bw = this.sound.ac.sampleRate / this.an.fftSize, B = this.buf, lv = f => { const r = Math.round(f / bw); return Math.max(B[r - 1], B[r], B[r + 1]); }, top = lv(f0); return [2, 3, 4].every(d => top >= lv(f0 / d) + 6); }
  /** A fresh attack: the upper partials jump within a tenth of a second. Tells a repeated note from one that is still ringing. */
  attack(now) {
    this.fast.getFloatFrequencyData(this.fbuf); const bw = this.sound.ac.sampleRate / 1024; let p = 0; for (let i = Math.round(700 / bw); i < Math.round(5000 / bw); i++) p += 10 ** (Math.max(-110, this.fbuf[i]) / 10);
    const lv = 10 * Math.log10(p + 1e-12); this.trail = this.trail.filter(x => now - x.t < 130); const low = Math.min(...this.trail.map(x => x.lv)); if (this.trail.length > 2 && lv - low >= this.jump && lv > this.loud - 18) this.struck = now; this.trail.push({t: now, lv});
  }
  loop() {
    if (!this.on) return; this.raf = requestAnimationFrame(() => this.loop()); this.an.getFloatFrequencyData(this.buf); const now = performance.now(), bw = this.sound.ac.sampleRate / this.an.fftSize; let loud = -140;
    for (let i = Math.round(100 / bw); i < Math.round(4000 / bw); i++) if (this.buf[i] > loud) loud = this.buf[i]; this.level = Math.max(0, Math.min(1, (loud + 95) / 70));
    this.attack(now); if (now < this.deaf) this.until = Math.max(this.until, now + this.settle);
    const thr = this.thr - Math.max(0, Math.min(4, (now - this.since) / 1000 - 3));                       // the longer it waits, the more easily it is convinced
    const settling = now < this.until, watch = new Set([...this.need, ...this.ahead, TOP_BACK, TOP_RESTART]); for (const m of this.base.keys()) if (!watch.has(m)) { this.base.delete(m); this.run.delete(m); }
    for (const m of watch) {
      const r = this.salience(m), lit = this.need.includes(m), fresh = !lit && now - (this.recent.get(m) || 0) < 600, hold = settling || fresh, was = this.base.get(m);
      const base = r.parts.map((q, i) => (was === undefined ? q.abs : hold ? Math.max(was[i], q.abs) : Math.min(was[i], q.abs))); this.base.set(m, base);
      const rose = r.own ? r.parts[0].abs - base[0] >= this.rise : r.parts.filter((q, i) => q.abs - base[i] >= this.rise && q.v >= thr - 6).length >= Math.min(2, r.parts.length);
      const enough = (r.own ? r.parts[0].abs : Math.max(-140, ...r.parts.map(q => q.abs))) > -80, ok = !hold && !this.got.has(m) && enough && r.s >= (lit ? thr : this.thr) && r.f >= (lit ? thr : this.thr) - 3 && (rose || (this.again.has(m) && this.struck >= this.until && now - this.struck < 250)) && (lit || this.alone(m));
      const seen = ok ? (this.run.get(m) || 0) + 1 : 0; this.run.set(m, seen);
      if (seen >= 3) { this.run.set(m, 0); this.recent.set(m, now); this.loud = Math.max(-70, ...this.trail.map(x => x.lv)); this.got.add(m); this.base.set(m, r.parts.map(q => q.abs)); this.emit({on: true, m, vel: 0.7, t: now, src: 'mic'}); }
    }
  }
}
