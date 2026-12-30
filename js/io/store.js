// Everything is kept on this device: progress in localStorage, pieces you add in IndexedDB. Nothing is sent anywhere.
const KEY = 'piano-trainer', TAKES = KEY + '-takes', MAX_TAKES = 1500;
const blank = () => ({v: 1, goal: null, level: {}, input: null, units: {}, lessons: {}, wins: {}, skipped: [], days: {}, settings: {minutes: 15, volume: 70, click: true, awake: true}});
const parse = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
export const store = {
  data: blank(), takes: [], ok: true,
  load() {
    try { const d = parse(localStorage.getItem(KEY), null); if (d && d.v === 1) this.data = {...blank(), ...d, settings: {...blank().settings, ...d.settings}}; const t = parse(localStorage.getItem(TAKES), []); this.takes = Array.isArray(t) ? t : []; } catch { this.ok = false; }
    return this.data;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch { this.ok = false; } },
  addTake(t) { this.takes.push(t); if (this.takes.length > MAX_TAKES) this.takes = this.takes.slice(-MAX_TAKES); try { localStorage.setItem(TAKES, JSON.stringify(this.takes)); } catch { this.ok = false; } },
  addTime(day, ms, notes = 0) { const d = this.data.days[day] ||= {ms: 0, notes: 0}; d.ms += Math.max(0, ms); d.notes += notes; this.save(); },
  async backup() { return JSON.stringify({app: KEY, made: new Date().toISOString(), data: this.data, takes: this.takes, pieces: await pieces.all()}); },
  async restore(text) {
    const b = parse(text, null); if (!b || b.app !== KEY || b.data?.v !== 1) throw new Error('This is not a Piano trainer backup.');
    localStorage.setItem(KEY + '-before-restore', JSON.stringify({data: this.data, takes: this.takes.slice(-200)}));
    this.data = {...blank(), ...b.data, settings: {...blank().settings, ...b.data.settings}}; this.takes = Array.isArray(b.takes) ? b.takes.slice(-MAX_TAKES) : []; this.save(); try { localStorage.setItem(TAKES, JSON.stringify(this.takes)); } catch { this.ok = false; }
    for (const p of b.pieces || []) await pieces.put(p);
  },
};
const db = () => new Promise((res, rej) => { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('pieces', {keyPath: 'id'}); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const run = async (mode, f) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction('pieces', mode), r = f(tx.objectStore('pieces')); tx.oncomplete = () => { res(r.result); d.close(); }; tx.onerror = () => { rej(tx.error); d.close(); }; }); };
export const pieces = {
  async all() { try { return await run('readonly', s => s.getAll()); } catch { return []; } },
  put: p => run('readwrite', s => s.put(p)), remove: id => run('readwrite', s => s.delete(id)),
};
