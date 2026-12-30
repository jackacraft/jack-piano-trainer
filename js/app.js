// Start-up, page switching and the few actions that touch everything.
import {$, h, sheet} from './ui/dom.js'; import {store, pieces as shelf} from './io/store.js'; import {input} from './io/input.js'; import {sound} from './io/sound.js'; import {barsText, buildUnits, problems} from './core/piece.js'; import {buildPath, planSession} from './core/planner.js'; import {dayKey} from './core/progress.js'; import {readFile} from './core/importer.js';
import * as pages from './ui/pages.js'; import {runSession} from './ui/session.js'; import {practiceScreen} from './ui/practice.js'; import {lessonScreen} from './ui/lesson.js'; import {partJob, throughJob} from './ui/jobs.js';
const main = $('#main'), nav = $('#nav'); let current = null, session = null, returnTo = 'today';
const app = {
  index: [], pieces: {},
  model() { const goal = this.pieces[store.data.goal]; if (!goal) return {goal: null}; const level = pages.levelOf(goal), path = buildPath(goal, level, this.pieces); return {goal, level, path, units: buildUnits(goal, level), plan: planSession({path, data: store.data, takes: store.takes, today: dayKey(), minutes: store.data.settings.minutes, goalId: goal.id})}; },
  go(to) { if (location.hash === '#/' + to) this.render(); else location.hash = '#/' + to; },
  back() { if (session?.paused) { const el = session.paused; session.paused = null; current?.destroy?.(); current = {destroy() { session?.run?.destroy(); session = null; }}; mount(el, true); history.replaceState(null, '', '#/practice'); return; } this.go(returnTo); },
  render() { route(); },
  setGoal(id) { store.data.goal = id; store.save(); navigator.storage?.persist?.().catch(() => {}); this.go('today'); this.render(); },
  async start(plan) { sound.start(); if (input.mode === 'none' && store.data.input === 'mic') await input.mic.start(); if (input.mode === 'none' && !this.asked) { this.asked = true; returnTo = 'go'; this.starting = true; return this.go('connect'); } this.starting = false; const m = this.model(); play(end => runSession({blocks: plan || m.plan, path: m.path, pieces: this.pieces, mount: el => mount(el, true), onConnect: pause, onEnd: end})); },
  practiseUnit(p, u) { const us = buildUnits(p, u.level); single(partJob(p, u, store.data.units[u.id], input.canTime || input.mode === 'none', dayKey()), 'piece/' + p.id, {at: u, after: x => us[us.findIndex(y => y.id === x.id) + 1], open: x => this.practiseUnit(p, x)}); },
  playThrough(p, level) { single(throughJob(p, level, 1, p.barStart.length - 1), 'piece/' + p.id); },
  openLesson(id) { sound.start(); play(end => { const s = lessonScreen({id, onDone: end, onExit: end}); mount(s.el, true); return s; }, 'lessons'); },
  async importFile(file, asGoal) {
    if (!file) return; try { const p = await readFile(file), us = buildUnits(p, 'full'), hands = [0, 1].map(k => p.notes.filter(n => n[3] === k).length), title = h('input', {type: 'text', value: p.title, 'aria-label': 'Title', maxlength: 80});
      const save = async goal => { p.title = title.value.trim() || p.title; try { await shelf.put(p); } catch { this.toast('This browser would not store the piece. It is here until you close the page.'); } this.pieces[p.id] = p; close(); goal ? this.setGoal(p.id) : this.go('piece/' + p.id); }, swap = h('button.btn', {onclick: () => { for (const n of p.notes) n[3] = 1 - n[3]; hands.reverse(); info.textContent = text(); }}, 'Swap hands'), text = () => `${p.barStart.length - 1} bars. Right hand ${hands[0]} notes, left hand ${hands[1]}. ${us.length} parts to learn.`, info = h('p', text()), close = sheet('Add this piece', h('label.field', h('span', 'Title'), title), info, h('p.fine', p.arrangement), h('div.stackrow', h('button.btn.primary', {onclick: () => save(asGoal)}, 'Add it'), hands[1] ? swap : ''), h('p.fine', 'Only add music you have the right to use. It is stored on this device and sent nowhere.'));
    } catch (e) { this.toast(e.message || 'This file could not be read.'); }
  },
  removePiece(p) { const close = sheet(`Remove ${p.title}?`, h('p', 'The piece goes away. Your progress on it is kept in case you add it again.'), h('div.stackrow', h('button.btn.danger', {onclick: async () => { close(); await shelf.remove(p.id).catch(() => {}); delete this.pieces[p.id]; if (store.data.goal === p.id) { store.data.goal = null; store.save(); } this.go('pieces'); }}, 'Remove'), h('button.btn', {onclick: () => close()}, 'Keep it'))); },
  toast(text) { const t = h('div.toast', {role: 'status'}, text); document.body.append(t); setTimeout(() => t.remove(), 6000); },
  async reload() { store.load(); for (const p of await shelf.all()) if (!problems(p).length) this.pieces[p.id] = p; },
  get session() { return session?.run; }, input, store, sound,
};
/** Full-screen playing. Back on the phone leaves it like the ✕ does. */
function play(begin, home = 'today') { current?.destroy?.(); session = {home, paused: null}; current = {destroy() { const s = session; session = null; s?.run?.destroy(); }}; if (location.hash !== '#/practice') { quiet = true; location.hash = '#/practice'; } nav.hidden = true; session.run = begin(() => { session = null; current = null; app.go(home); }); }
/** walk: {at, after(unit), open(unit)}, for moving through a piece without the daily plan. */
const single = (job, home, walk) => { sound.start(); let at = walk?.at; const next = () => at && walk.after(at), label = () => { const n = next(); return n ? `Next: ${barsText(job.piece, n.b0, n.b1)}` : 'Done'; }; play(end => { const s = practiceScreen({job, roam: true, onMove: u => { at = u; }, onDone: why => (next() && why !== 'done' ? walk.open(next()) : end()), onExit: end, onConnect: pause, doneLabel: 'Done', nextLabel: label, get skipLabel() { return next() ? 'Next part' : 'Close'; }}); mount(s.el, true); return s; }, home); };
function pause() { if (!session) return; const s = session, cur = s.run?.cur || s.run; cur?.player?.stop?.(); s.paused = main.firstElementChild; const c = pages.connectPage(app); current = {destroy() { c.destroy(); }}; mount(c.el, true); }
function mount(el, full) { nav.hidden = !!full; document.body.classList.toggle('full', !!full); main.replaceChildren(el); scrollTo(0, 0); }
let quiet = false;
function route() {
  if (quiet) { quiet = false; return; } const [page, arg] = location.hash.replace(/^#\//, '').split('/'); if (page === 'practice' && session) return; if (page === 'go') { returnTo = 'today'; history.replaceState(null, '', '#/today'); return app.start(); }
  if (session) { const s = session; session = null; s.run?.destroy(); } current?.destroy?.(); current = null; if (page !== 'connect' && page !== 'practice' && page) returnTo = location.hash.replace('#/', '');
  const make = {pieces: () => pages.piecesPage(app), piece: () => pages.piecePage(app, decodeURIComponent(arg || '')), lessons: () => pages.lessonsPage(app), tips: () => pages.tipsPage(app), settings: () => pages.settingsPage(app), connect: () => { current = pages.connectPage(app); return current.el; }}[page] || (() => pages.todayPage(app));
  mount(make()); const tab = ['pieces', 'piece', 'lessons', 'tips', 'settings', 'connect'].includes(page) ? 'pieces' : 'today'; for (const a of nav.children) a.setAttribute('aria-current', a.dataset.tab === tab ? 'page' : 'false'); if (page !== 'connect') app.starting = false; nav.hidden = app.starting ? true : !store.data.goal && tab === 'today' && !Object.keys(store.data.units).length ? true : false;
}
async function start() {
  store.load(); sound.volume = store.data.settings.volume; try { app.index = (await (await fetch('pieces/index.json')).json()).pieces; for (const p of await Promise.all(app.index.map(x => fetch(`pieces/${x.id}.json`).then(r => r.json())))) app.pieces[p.id] = p; } catch { main.replaceChildren(h('section.page', h('h1', 'The pieces did not load'), h('p', 'Check your connection, then reload the page.'), h('button.btn.primary', {onclick: () => location.reload()}, 'Reload'))); return; }
  await app.reload(); input.watch(() => { if (!session && ['', 'today', 'pieces'].includes(location.hash.replace(/^#\//, ''))) route(); }); addEventListener('hashchange', route); if (location.hash === '#/practice' || location.hash === '#/go') history.replaceState(null, '', '#/today'); route();
  if (store.data.input === 'midi') input.midi.start(); if (store.data.input === 'mic') app.micWanted = true;
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
globalThis.pianoTrainer = app; start();
