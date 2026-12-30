// Piano sound from real samples (Salamander Grand Piano by Alexander Holm, CC BY 3.0), with a plain synth until they load.
const FILES = {36: 'C2', 39: 'Ds2', 42: 'Fs2', 45: 'A2', 48: 'C3', 51: 'Ds3', 54: 'Fs3', 57: 'A3', 60: 'C4', 63: 'Ds4', 66: 'Fs4', 69: 'A4', 72: 'C5', 75: 'Ds5', 78: 'Fs5', 81: 'A5', 84: 'C6', 87: 'Ds6', 90: 'Fs6', 93: 'A6', 96: 'C7'};
export const sound = {
  ac: null, master: null, bufs: new Map(), live: new Set(), volume: 70, loading: null,
  start() {
    if (!this.ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
      try { this.ac = new AC({latencyHint: 'interactive'}); } catch { return null; }
      const comp = this.ac.createDynamicsCompressor(); this.master = this.ac.createGain(); this.setVolume(this.volume); this.master.connect(comp).connect(this.ac.destination);
      this.loading = Promise.all(Object.entries(FILES).map(async ([m, f]) => { try { const r = await fetch(`sounds/${f}.mp3`); this.bufs.set(+m, await this.ac.decodeAudioData(await r.arrayBuffer())); } catch { /* the synth stands in */ } }));
    }
    if (this.ac.state !== 'running') this.ac.resume().catch(() => {});
    return this.ac;
  },
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = (v / 100) ** 2 * 1.8; },
  get now() { return this.ac ? this.ac.currentTime : 0; },
  /** Delay between asking for a sound and hearing it, in milliseconds. */
  get lag() { return this.ac ? ((this.ac.outputLatency || this.ac.baseLatency || 0) * 1000) : 0; },
  play(m, {at = 0, secs = 1.2, vel = 0.8} = {}) {
    const ac = this.start(); if (!ac) return; const t = Math.max(at || ac.currentTime, ac.currentTime), g = ac.createGain(), base = [...this.bufs.keys()].reduce((a, k) => (a === null || Math.abs(k - m) < Math.abs(a - m) ? k : a), null);
    const end = t + Math.max(0.15, secs); let src;
    if (base !== null && Math.abs(base - m) < 7) { src = ac.createBufferSource(); src.buffer = this.bufs.get(base); src.playbackRate.value = 2 ** ((m - base) / 12); g.gain.setValueAtTime(vel, t); }
    else { src = ac.createOscillator(); src.type = 'triangle'; src.frequency.value = 440 * 2 ** ((m - 69) / 12); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel * 0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(vel * 0.08, t + 1.2); }
    g.gain.setTargetAtTime(0.0001, end, 0.12); src.connect(g).connect(this.master); src.start(t); src.stop(end + 0.9);
    const v = {src, g}; this.live.add(v); src.onended = () => this.live.delete(v); return v;
  },
  click(at, strong) {
    const ac = this.start(); if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = Math.max(at, ac.currentTime); o.frequency.value = strong ? 1600 : 1100;
    g.gain.setValueAtTime(strong ? 0.35 : 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.06); const v = {src: o, g}; this.live.add(v); o.onended = () => this.live.delete(v);
  },
  hush() { for (const v of this.live) try { v.g.gain.cancelScheduledValues(0); v.g.gain.setTargetAtTime(0.0001, this.ac.currentTime, 0.03); v.src.stop(this.ac.currentTime + 0.15); } catch { /* already over */ } this.live.clear(); },
};
