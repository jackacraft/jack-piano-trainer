// Written notes for the reading lessons, drawn with VexFlow, which is only loaded when a lesson needs it.
import {name, isBlack} from '../core/theory.js'; import {css} from './dom.js';
let vex = null; const load = () => vex || (vex = new Promise(res => { const s = document.createElement('script'); s.src = 'vendor/vexflow-bravura.js'; s.onload = () => res(!!globalThis.Vex?.Flow); s.onerror = () => { vex = null; s.remove(); res(false); }; document.head.append(s); }));
const SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b']; let job = 0;
/** hi: which note to highlight. row: show only this row, for reading along in a small space. */
export async function drawStaff(el, spec, hi = -1, row = -1) {
  if (spec && row >= 0) { const before = spec.rows.slice(0, row).reduce((n, r) => n + r.filter(x => x !== '|').length, 0); spec = {...spec, rows: [spec.rows[row]]}; hi = hi >= before ? hi - before : -1; }
  const mine = ++job; el.hidden = !spec; if (!spec) return el.replaceChildren(); if (!el.firstChild) el.textContent = 'Loading the staff…'; const ok = await load(); if (mine !== job) return;
  if (!ok) { el.textContent = 'The staff could not be loaded. Check your connection and open this lesson again.'; return; }
  const VF = globalThis.Vex.Flow, W = Math.max(260, (el.clientWidth || 340) - 2), ROW = spec.names ? 132 : 112, ink = css('--moon'), hot = css('--rh'); el.replaceChildren(); const r = new VF.Renderer(el, VF.Renderer.Backends.SVG); r.resize(W, spec.rows.length * ROW + 6); const ctx = r.getContext(); ctx.setFillStyle(ink); ctx.setStrokeStyle(ink); let idx = 0;
  spec.rows.forEach((row, ri) => {
    const count = row.filter(x => x !== '|').length, wide = Math.min(W - 8, Math.max(150, 70 + count * 46 + (spec.time ? 30 : 0))), st = new VF.Stave((W - wide) / 2, ri * ROW + 2, wide); st.addClef(spec.clef); if (spec.time && ri === 0) st.addTimeSignature(spec.time); st.setContext(ctx).draw();
    const ticks = row.map(x => { if (x === '|') return new VF.BarNote(); const it = typeof x === 'number' ? {m: [x]} : x, d = it.d || 'w', sn = new VF.StaveNote({clef: spec.clef, keys: it.m.map(m => `${SHARP[m % 12]}/${Math.floor(m / 12) - 1}`), duration: d}); it.m.forEach((m, i) => { if (isBlack(m)) sn.addModifier(new VF.Accidental('#'), i); }); if (d.endsWith('d')) VF.Dot.buildAndAttach([sn], {all: true});
      if (spec.names) { const a = new VF.Annotation(it.label || name(it.m[0])); a.setVerticalJustification(VF.Annotation.VerticalJustify.BOTTOM); a.setFont('Figtree, sans-serif', 11, 600); sn.addModifier(a, 0); } const c = idx++ === hi ? hot : ink; sn.setStyle({fillStyle: c, strokeStyle: c}); return sn; });
    VF.Formatter.FormatAndDraw(ctx, st, ticks);
  });
}
