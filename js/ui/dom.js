// Tiny helpers for building the page. Text always goes in as text, never as markup.
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), el = document.createElement(t || 'div'); if (cls.length) el.className = cls.join(' ');
  if (props && (props instanceof Node || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false)); return el;
}
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...kids) { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.append(...kids); return el; }
export const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
export const minutes = ms => { const m = Math.round(ms / 60000); return ms > 0 && m < 1 ? 'under a minute' : m === 1 ? '1 minute' : `${m} minutes`; };
/** A bottom sheet. Returns a function that closes it. */
export function sheet(title, ...kids) {
  const d = h('dialog.sheet', {'aria-label': title}, h('div.sheethead', h('h2', title), h('button.icon', {'aria-label': 'Close', onclick: () => d.close()}, '✕')), kids);
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal(); return () => d.close();
}
/** One choice out of a few. */
export function pick(label, options, value, on) {
  const box = h('div.seg', {role: 'group', 'aria-label': label}); options.forEach(([v, text]) => box.append(h('button', {'aria-pressed': String(v === value), onclick: e => { for (const b of box.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); on(v); }}, text))); return box;
}
