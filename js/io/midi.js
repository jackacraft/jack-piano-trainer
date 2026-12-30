// The piano's own signal over USB (or Bluetooth) through Web MIDI. Works in Chrome and Edge, on Android and on computers.
export class Midi {
  constructor(emit, changed) { this.emit = emit; this.changed = changed; this.access = null; this.state = globalThis.navigator?.requestMIDIAccess ? 'off' : 'unsupported'; this.name = ''; this.last = new Map(); }
  async start() {
    if (this.state === 'unsupported') return false;
    if (!this.access) {
      try { this.access = await navigator.requestMIDIAccess({sysex: false}); } catch { this.state = 'blocked'; this.changed(); return false; }
      this.access.onstatechange = () => this.scan();
    }
    this.scan(); return this.state === 'on';
  }
  scan() {
    const ins = [...this.access.inputs.values()].filter(i => i.state !== 'disconnected' && !/midi through/i.test(i.name || ''));
    for (const i of ins) i.onmidimessage = e => this.message(e);
    const before = this.state + this.name; this.state = ins.length ? 'on' : 'empty'; this.name = ins.map(i => i.name || 'Piano')[0] || '';
    if (before !== this.state + this.name) this.changed();
  }
  message(e) {
    const [st, m, vel] = e.data || []; if (st === undefined || st >= 0xf0) return; const type = st >> 4, t = e.timeStamp || performance.now();
    if (type === 9 && vel) { if (t - (this.last.get(m) ?? -1e9) < 25) return; this.last.set(m, t); this.emit({on: true, m, vel: vel / 127, t, src: 'midi'}); }     // two voices layered on the piano send every note twice
    else if (type === 8 || type === 9) this.emit({on: false, m, vel: 0, t, src: 'midi'});
  }
}
