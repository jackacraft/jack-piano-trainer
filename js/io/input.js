// One place where notes come in, whoever sends them: the piano over USB, the microphone, or a finger on the screen.
import {Midi} from './midi.js'; import {Mic, TOP_BACK, TOP_RESTART} from './mic.js'; import {sound} from './sound.js';
export {TOP_BACK, TOP_RESTART};
export const input = {
  listeners: new Set(), watchers: new Set(), down: new Set(), lastPiano: 0,
  on(f) { this.listeners.add(f); return () => this.listeners.delete(f); },
  watch(f) { this.watchers.add(f); return () => this.watchers.delete(f); },
  emit(e) { if (e.on) this.down.add(e.m); else this.down.delete(e.m); if (e.src !== 'tap') this.lastPiano = performance.now(); for (const f of [...this.listeners]) f(e); },
  changed() { for (const f of [...this.watchers]) f(); },
  /** 'midi', 'mic' or 'none' */
  get mode() { return this.midi.state === 'on' ? 'midi' : this.mic.on ? 'mic' : 'none'; },
  get canTime() { return this.mode === 'midi'; },
  get label() { return this.mode === 'midi' ? 'Piano connected' : this.mode === 'mic' ? 'Listening' : 'Connect piano'; },
};
input.midi = new Midi(e => input.emit(e), () => { if (input.midi.state === 'on' && input.mic.on) input.mic.stop(); input.changed(); });
input.mic = new Mic(e => input.emit(e), () => input.changed(), sound);
