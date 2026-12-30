// Turns a MIDI or MusicXML file into a piece. Runs entirely on the device; nothing is uploaded.
import {problems} from './piece.js';
const TPB = 12, LO = 36, HI = 96;

/** Shared last step: fit to the keyboard, tidy, cut into sections. raw = [{s,d,m,h,f}] in ticks (12 per quarter note). */
export function assemble({title, composer = '', raw, barStart, bpm = 80, beat = 'quarter note', note = '', barLabels}) {
  let moved = 0; const seen = new Map();
  for (const n of raw) {
    let m = n.m; while (m < LO) m += 12; while (m > HI) m -= 12; if (m !== n.m) moved++;
    const s = Math.max(0, Math.round(n.s)), d = Math.max(1, Math.round(n.d)), k = s + ':' + m, old = seen.get(k);
    if (old) old[1] = Math.max(old[1], d); else seen.set(k, n.f ? [s, d, m, n.h, n.f, 1] : [s, d, m, n.h]);
  }
  const notes = [...seen.values()].sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  if (!notes.length) throw new Error('No notes were found in this file.');
  const ringing = new Map();                                      // the same key can't be held twice: a new strike ends the old one
  for (const n of notes) { const o = ringing.get(n[2]); if (o && o[0] + o[1] > n[0]) o[1] = Math.max(1, n[0] - o[0]); ringing.set(n[2], n); }
  const end = Math.max(...notes.map(n => n[0] + 1)); while (barStart.at(-1) < end) barStart.push(barStart.at(-1) + (barStart.at(-1) - barStart.at(-2)));
  while (barStart.length > 2 && barStart.at(-2) >= end) barStart.pop();
  for (const n of notes) n[1] = Math.min(n[1], barStart.at(-1) - n[0]);
  const bars = barStart.length - 1, sections = [];
  for (let b = 1; b <= bars; b += 4) sections.push({n: sections.length + 1, b0: b, b1: Math.min(bars, b + 3), title: ''});
  if (sections.length > 1 && sections.at(-1).b1 === sections.at(-1).b0) { sections.pop(); sections.at(-1).b1 = bars; }
  let sum = 0; const key = notes.map(n => n.slice(0, 4).join()).join(';'); for (let i = 0; i < key.length; i++) sum = (sum * 31 + key.charCodeAt(i)) >>> 0;
  const piece = {id: 'my-' + sum.toString(36), title: title || 'My piece', composer, detail: 'Added by you', beat, tempo: Math.round(bpm), practiceTempo: Math.max(30, Math.round(bpm * 0.6)), tpb: TPB, level: 'full',
    arrangement: [note, moved ? `${moved === 1 ? '1 note' : moved + ' notes'} outside 61 keys moved by an octave.` : '', 'Fingers are suggestions.'].filter(Boolean).join(' '),
    credit: 'From a file you added. It stays on this device.', license: 'Your file', licenseUrl: '', source: '', mine: true, sections, barStart, notes};
  if (barLabels) piece.barLabels = barLabels.slice(0, bars);
  const bad = problems(piece, {lo: LO, hi: HI}); if (bad.length) throw new Error('This file could not be read: ' + bad[0] + '.');
  return piece;
}

/* ---------- MIDI ---------- */
export function readMidi(buf, fileName = '') {
  const v = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)), str = (p, n) => String.fromCharCode(...new Uint8Array(v.buffer, p, n));
  if (v.byteLength < 14 || str(0, 4) !== 'MThd') throw new Error('This is not a MIDI file.');
  const div = v.getUint16(12), ntrk = v.getUint16(10); if (div & 0x8000) throw new Error('This MIDI file uses film timing, which is not supported.');
  let p = 8 + v.getUint32(4); const tracks = [], sigs = []; let bpm = 0, title = '';
  for (let k = 0; k < ntrk && p + 8 <= v.byteLength; k++) {
    const id = str(p, 4), end = Math.min(v.byteLength, p + 8 + v.getUint32(p + 4)); p += 8; if (id !== 'MTrk') { p = end; k--; continue; }
    let t = 0, run = 0; const open = new Map(), notes = [];
    const vlq = () => { let x = 0, c; do { c = v.getUint8(p++); x = x << 7 | c & 127; } while (c & 128 && p < end); return x; };
    const close = (ch, m) => { const q = open.get(ch << 7 | m); if (q?.length) { const o = q.shift(); o.e = t; } };
    while (p < end) {
      t += vlq(); if (p >= end) break; let st = v.getUint8(p); if (st & 128) p++; else st = run;
      if (st === 0xff) {
        const type = v.getUint8(p++), len = vlq();
        if (type === 0x51 && !bpm) bpm = 6e7 / (v.getUint8(p) << 16 | v.getUint8(p + 1) << 8 | v.getUint8(p + 2));
        if (type === 0x58) sigs.push({t, n: v.getUint8(p) || 4, d: 2 ** v.getUint8(p + 1)});
        if (type === 0x03 && k === 0) title = new TextDecoder().decode(new Uint8Array(v.buffer, p, Math.min(len, 120))).replace(/[\u0000-\u001f]/g, '').trim();
        p += len; if (type === 0x2f) break; continue;
      }
      if (st === 0xf0 || st === 0xf7) { p += vlq(); continue; }
      run = st; const ch = st & 15, a = v.getUint8(p++), type = st >> 4, b = type === 12 || type === 13 ? 0 : v.getUint8(p++);
      if (type === 9 && b) { const o = {s: t, e: null, m: a, ch}; notes.push(o); const key = ch << 7 | a; if (!open.has(key)) open.set(key, []); open.get(key).push(o); } else if (type === 8 || type === 9) close(ch, a);
    }
    for (const n of notes) n.e ??= t; p = end;
    const keep = notes.filter(n => n.ch !== 9); if (keep.length) tracks.push(keep);
  }
  let parts = tracks;
  if (parts.length === 1) { const by = new Map(); for (const n of parts[0]) { if (!by.has(n.ch)) by.set(n.ch, []); by.get(n.ch).push(n); } if (by.size > 1) parts = [...by.values()]; }
  const mean = a => a.reduce((x, n) => x + n.m, 0) / a.length; let how;
  if (parts.length > 1) { parts.sort((a, b) => mean(b) - mean(a)); parts.forEach((q, i) => q.forEach(n => { n.h = i ? 1 : 0; })); how = parts.length === 2 ? 'Hands follow the two parts in the file.' : `The highest of ${parts.length} parts became the right hand; the rest, the left.`; }
  else { (parts[0] || []).forEach(n => { n.h = n.m >= 60 ? 0 : 1; }); how = 'The file has one part, so it was split at middle C: check the hands.'; }
  const scale = TPB / div, raw = parts.flat().map(n => ({s: n.s * scale, d: (n.e - n.s) * scale, m: n.m, h: n.h}));
  if (!raw.length) throw new Error('No notes were found in this file.');
  sigs.sort((a, b) => a.t - b.t); if (!sigs.length || sigs[0].t > 0) sigs.unshift({t: 0, n: 4, d: 4});
  const last = Math.max(...raw.map(n => n.s)), bars = [0]; let i = 0;
  while (bars.at(-1) <= last && bars.length < 2000) { while (i + 1 < sigs.length && sigs[i + 1].t * scale <= bars.at(-1) + 0.01) i++; bars.push(Math.round(bars.at(-1) + Math.max(3, sigs[i].n * 4 / sigs[i].d * TPB))); }
  return assemble({title: title && !/^(track|piano|untitled|right|left|melody|control)/i.test(title) ? title : fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), raw, barStart: bars, bpm: bpm || 100, note: how});
}

/* ---------- MusicXML ---------- */
const STEP = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
export function readMusicXML(text, fileName = '', Parser = globalThis.DOMParser) {
  const doc = new Parser().parseFromString(text, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('This MusicXML file is damaged.');
  if (doc.querySelector('score-timewise')) throw new Error('This kind of MusicXML (timewise) is not supported. Export it as "partwise".');
  const parts = [...doc.querySelectorAll('score-partwise > part')]; if (!parts.length) throw new Error('This is not a MusicXML score.');
  const txt = (el, q) => el.querySelector(q)?.textContent?.trim() || '', two = parts.find(p => [...p.querySelectorAll('staves')].some(s => +s.textContent >= 2)), use = two ? [two] : parts.slice(0, 2);
  const raw = [], barStart = [0], labels = []; let bpm = 0;
  use.forEach((part, pi) => {
    let div = 1, tr = 0, t0 = 0, bar = 0, len = 48; const ties = new Map();
    for (const me of [...part.children].filter(x => x.tagName === 'measure')) {
      let t = 0, far = 0, prev = 0;
      for (const el of me.children) {
        const q = x => +x * TPB / div;
        if (el.tagName === 'attributes') {
          if (txt(el, 'divisions')) div = +txt(el, 'divisions') || 1; if (txt(el, 'transpose chromatic')) tr = +txt(el, 'transpose chromatic') + 12 * (+txt(el, 'transpose octave-change') || 0);
          if (txt(el, 'time beats')) len = txt(el, 'time beats').split('+').reduce((a, x) => a + +x, 0) * 4 / (+txt(el, 'time beat-type') || 4) * TPB;
        } else if (el.tagName === 'backup') t -= q(txt(el, 'duration')); else if (el.tagName === 'forward') { t += q(txt(el, 'duration')); far = Math.max(far, t); }
        else if (el.tagName === 'direction' || el.tagName === 'sound') { const s = el.tagName === 'sound' ? el : el.querySelector('sound[tempo]'); if (s?.getAttribute('tempo') && !bpm) bpm = +s.getAttribute('tempo'); }
        else if (el.tagName === 'note') {
          if (el.querySelector('grace')) continue; const d = q(txt(el, 'duration')), isChord = [...el.children].some(c => c.tagName === 'chord'), s = isChord ? prev : t; if (!isChord) { prev = t; t += d; far = Math.max(far, t); }
          const pitch = el.querySelector('pitch'); if (!pitch || el.querySelector('cue')) continue;
          const m = 12 * (+txt(pitch, 'octave') + 1) + STEP[txt(pitch, 'step')] + Math.round(+txt(pitch, 'alter') || 0) + tr, h = two ? (+(txt(el, 'staff') || 1) >= 2 ? 1 : 0) : pi, f = +txt(el, 'technical fingering') || 0;
          const tie = [...el.children].filter(c => c.tagName === 'tie').map(c => c.getAttribute('type')), k = h + ':' + m, held = ties.get(k);
          if (tie.includes('stop') && held && Math.abs(held.s + held.d - (t0 + s)) < 0.6) { held.d += d; if (!tie.includes('start')) ties.delete(k); continue; }
          const n = {s: t0 + s, d, m, h, f: f >= 1 && f <= 5 ? f : 0}; raw.push(n); if (tie.includes('start')) ties.set(k, n);
        }
      }
      const short = far > 0 && far < len - 0.5, L = Math.round(short && (bar === 0 || me.getAttribute('implicit') === 'yes') ? far : Math.max(len, far)); bar++;
      if (!pi) { barStart[bar] = Math.round(t0 + L); labels.push(me.getAttribute('number') || String(bar)); t0 += L; } else t0 = barStart[bar] ?? t0 + L;
    }
  });
  const plain = labels.every((l, i) => l === String(i + 1)), repeats = doc.querySelector('repeat') ? 'Repeats are not played out.' : '';
  return assemble({title: txt(doc, 'work-title') || txt(doc, 'movement-title') || fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), composer: txt(doc, 'creator[type="composer"]').split('\n')[0], raw, barStart, bpm: bpm || 80,
    note: [two ? '' : use.length > 1 ? 'The first two parts became the two hands.' : '', repeats].filter(Boolean).join(' '), barLabels: plain ? undefined : labels});
}

/** Reads the score out of a compressed .mxl file (a zip). */
export async function unzipScore(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This .mxl file is damaged.');
  const files = {}; let p = v.getUint32(e + 16, true);
  for (let i = 0; i < v.getUint16(e + 10, true); i++) { const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)); files[name] = {how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true)}; p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  const read = async f => { const a = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), data = u.subarray(a, a + f.size); if (!f.how) return new TextDecoder().decode(data); return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
  const root = files['META-INF/container.xml'] ? (await read(files['META-INF/container.xml'])).match(/full-path="([^"]+)"/)?.[1] : null, pick = files[root] || files[Object.keys(files).find(n => /\.(musicxml|xml)$/i.test(n) && !n.startsWith('META-INF'))];
  if (!pick) throw new Error('No score was found inside this file.'); return read(pick);
}
export async function readFile(file) {
  const buf = await file.arrayBuffer(), head = String.fromCharCode(...new Uint8Array(buf.slice(0, 4)));
  if (file.size > 8e6) throw new Error('This file is too big.');
  if (head === 'MThd') return readMidi(buf, file.name);
  if (head.startsWith('PK')) return readMusicXML(await unzipScore(buf), file.name.replace(/\.mxl$/i, ''));
  const u = new Uint8Array(buf), enc = u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : u[0] === 0xfe && u[1] === 0xff ? 'utf-16be' : 'utf-8', text = new TextDecoder(enc).decode(buf);
  if (/<score-(partwise|timewise)/.test(text)) return readMusicXML(text, file.name);
  throw new Error('Use a MIDI file (.mid) or a MusicXML file (.musicxml, .xml or .mxl). A PDF or a photo of a score will not work.');
}
