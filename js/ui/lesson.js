// One lesson of the course: short cards, each with something to do. Questions can be answered on the real piano or on the screen.
import {h, svg} from './dom.js'; import {NAMES, name, isBlack} from '../core/theory.js'; import {LESSONS, HINT} from '../data/course.js'; import {Player} from './player.js'; import {drillJob} from './jobs.js'; import {geometry, drawKeys, keyAt, palette, fit} from './keys.js'; import {drawStaff} from './staff.js';
import {input} from '../io/input.js'; import {sound} from '../io/sound.js'; import {store} from '../io/store.js'; import {dayKey} from '../core/progress.js';
const an = m => ([4, 5, 6, 9, 10].includes(m % 12) ? 'an' : 'a');

export function lessonScreen({id, onDone, onExit, doneLabel = 'Finish lesson'}) {
  const lesson = LESSONS.find(l => l.id === id); let i = 0, t = null, timer = 0, closed = false, player = null, began = performance.now(), skipped = false, demoTimers = [];
  const count = h('span.sub'), text = h('p.say'), ask = h('p.ask', {'aria-live': 'polite'}), staff = h('div.staff', {hidden: true}), hands = h('div.hands', {hidden: true}), keys = h('canvas.keys', {'aria-label': 'Piano keys'}), play = h('canvas.play', {'aria-label': 'Falling notes above a piano keyboard'}), playBox = h('div.playbox', {hidden: true}, play), choices = h('div.choices'), feed = h('p.feed', {'aria-live': 'polite'});
  const back = h('button.btn', {onclick: () => { if (i) { i--; show(); } }}, 'Back'), hear = h('button.btn', {onclick: hearIt}, 'Hear it'), next = h('button.btn.primary', {onclick: advance}), skip = h('button.btn', {onclick: () => { skipped = true; advance(); }}, 'Skip');
  const el = h('section.lesson', h('header', h('button.icon', {'aria-label': 'Leave the lesson', onclick: () => { destroy(); onExit(); }}, '✕'), h('div.titles', h('div.goal', lesson.title), count)), h('div.body', text, ask, staff, hands, keys, playBox, choices, feed), h('footer', back, hear, skip, next));
  let G = null, view = {lo: 48, hi: 83, names: false}, marks = new Map(); const KH = 132, col = palette();
  const paint = () => { if (keys.hidden || !keys.clientWidth) return; G = geometry(view.lo, view.hi, keys.clientWidth); drawKeys(fit(keys, keys.clientWidth, KH), G, 0, KH, {marks, down: input.down, names: view.names, col, dots: true}); };
  const ro = new ResizeObserver(paint); ro.observe(keys);
  const setKeys = k => { view = {lo: k?.lo || 48, hi: k?.hi === 96 ? 96 : k?.hi || 83, names: !!k?.names}; marks = new Map((k?.lit || []).map(([m, c, tx]) => [m, tx ? (/^[1-5]$/.test(tx) ? {c, text: tx} : {c, text: view.names && tx === name(m) && !isBlack(m) ? '' : tx, name: view.names && tx === name(m)}) : {c}])); paint(); };
  keys.addEventListener('pointerdown', e => { const r = keys.getBoundingClientRect(), m = keyAt(G, e.clientX - r.left, e.clientY - r.top, KH); sound.play(m); input.emit({on: true, m, vel: 0.7, t: performance.now(), src: 'tap'}); setTimeout(() => input.emit({on: false, m, src: 'tap'}), 200); });
  const off = input.on(e => { if (closed) return; paint(); if (e.on && !player) pressed(e.m); });
  const say = (s, good = true) => { feed.textContent = s; feed.classList.toggle('no', !good); }, finish = s => { t.done = true; say(s); next.disabled = false; skip.hidden = true; input.mic.expect([]); next.focus({preventScroll: true}); };
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!closed) f(); }, ms); };
  const listen = () => { const task = card().task; let want = []; if (!t.done && t.type === 'tap') want = [...t.left]; if (!t.done && t.type === 'tapName') for (let m = 36; m <= 94; m++) if (m % 12 === t.target) want.push(m); if (!t.done && t.type === 'staffKey') want = [t.target]; input.mic.expect(want.slice(0, 8)); return task; };
  const card = () => lesson.cards[i];
  function pickOne(labels, f) { choices.replaceChildren(...labels.map((l, k) => h('button.btn', {onclick: e => f(k, e.currentTarget)}, l))); }
  function drawHands() { const tall = {1: 34, 2: 54, 3: 62, 4: 54, 5: 42}, one = (cls, title, ns, note) => h('div.' + cls, h('b', title), h('ol', ns.map(n => h('li', {style: `height:${tall[n]}px`}, n))), h('small', note)); hands.replaceChildren(one('l', 'Left hand', [5, 4, 3, 2, 1], 'little finger to thumb'), one('r', 'Right hand', [1, 2, 3, 4, 5], 'thumb to little finger')); }
  function show() {
    clearTimeout(timer); demoTimers.forEach(clearTimeout); player?.destroy(); player = null; const c = card(), task = c.task, type = task?.type || 'info'; t = {type, done: !task}; count.textContent = `${i + 1} of ${lesson.cards.length}`; text.textContent = c.say; ask.textContent = ''; say(''); choices.replaceChildren();
    hands.hidden = !c.hands; if (c.hands) drawHands(); hear.hidden = !(c.hear || type === 'majMin' || type === 'play'); hear.textContent = 'Hear it'; next.textContent = i + 1 < lesson.cards.length ? 'Next' : doneLabel; next.disabled = !t.done; skip.hidden = t.done; back.hidden = !i; playBox.hidden = type !== 'play';
    keys.hidden = type === 'play' || !!c.hands || (type === 'choice' && !task.qs.some(q => q.keys)) || ['staffName', 'majMin'].includes(type) || (!c.keys && !task && !!c.staff); staff.replaceChildren(); drawStaff(staff, c.staff || null, -1, c.staff?.follow && type === 'play' ? 0 : -1); setKeys(c.keys || task?.keys || null);
    if (type === 'tap') t.left = new Set(task.targets); if (['tapName', 'nameKey', 'staffKey', 'staffName', 'majMin'].includes(type)) { Object.assign(t, {round: 0, rounds: task.rounds, first: 0}); round(); } if (type === 'choice') { t.q = -1; t.first = 0; question(); }
    if (type === 'play') startPlay(c, task); else listen(); el.querySelector('.body').scrollTo?.(0, 0);
  }
  function startPlay(c, task) {
    const follow = () => { if (c.staff?.follow && player?.judge) { const at = player.state === 'demo' ? player.steps.filter(s => s.t <= player.vt + 0.5).length - 1 : player.judge.i; let n = 0, row = c.staff.rows.findIndex(r => (n += r.filter(x => x !== '|').length) > at); drawStaff(staff, c.staff, player.state === 'demo' ? -1 : at, Math.max(0, row)); } };
    player = new Player(play, {say: (s, k) => { ask.textContent = s || player?.nextWords() || ''; ask.className = 'ask ' + (k || ''); }, move: () => { hear.textContent = player?.state === 'demo' ? 'Stop' : 'Hear it'; follow(); }, heard: () => { ask.textContent = 'Your turn'; },
      take: r => { store.addTime(dayKey(), r.ms, r.count); if (r.clean || r.slips <= 1) { finish(r.slips ? 'Good. One slip, and that is fine here.' : 'Played, start to finish.'); player.arm(); ask.textContent = ''; } else { say(`${r.slips} slips. Once more, slower.`, false); player.arm(); ask.textContent = player.nextWords(); } }});
    player.echo = !!store.data.settings.echo; const p = player, j = drillJob(lesson.title, task.seq, task.bpm, {labels: task.labels}); requestAnimationFrame(() => { if (p === player) { p.load(j); ask.textContent = p.nextWords(); follow(); } });
  }
  function round() {
    const task = card().task; if (t.round === t.rounds) return finish(`${t.first} of ${t.rounds} right first time.`); t.round++; t.tries = 0; let p; do p = task.pool ? task.pool[Math.floor(Math.random() * task.pool.length)] : null; while (task.pool?.length > 1 && p === t.target); t.target = p; marks.clear(); const tag = ` (${t.round} of ${t.rounds})`; say('');
    if (t.type === 'tapName') ask.textContent = `Play ${an(p)} ${NAMES[p]}` + tag; if (t.type === 'nameKey') { ask.textContent = 'Which key is lit?' + tag; marks.set(p, {c: 'r'}); pickOne(task.letters.map(x => NAMES[x]), (k, b) => answer(task.letters[k], b)); }
    if (t.type === 'staffKey') { ask.textContent = 'Play this note' + tag; drawStaff(staff, {clef: task.clef, rows: [[p]]}); } if (t.type === 'staffName') { ask.textContent = 'Which note is this?' + tag; drawStaff(staff, {clef: task.clef, rows: [[p]]}); pickOne(task.letters.map(x => NAMES[x]), (k, b) => answer(task.letters[k], b)); }
    if (t.type === 'majMin') { const root = [57, 59, 60, 62, 64, 65][Math.floor(Math.random() * 6)], minor = Math.random() < 0.5; t.target = {minor, notes: [root, root + (minor ? 3 : 4), root + 7]}; ask.textContent = 'Major or minor?' + tag; pickOne(['Major', 'Minor'], (k, b) => ((k === 1) === t.target.minor ? right(t.target.minor ? 'Minor: the darker one.' : 'Major: the brighter one.', b) : wrong('Listen again: tap Hear it.', b))); later(() => t.target.notes.forEach(m => sound.play(m, {secs: 1.6, vel: 0.6})), 350); }
    paint(); listen();
  }
  function right(s, b) { if (!t.tries) t.first++; b?.classList.add('right'); say(s); for (const x of choices.children) x.disabled = true; t.wait = true; later(() => { t.wait = false; t.type === 'choice' ? question() : round(); }, 750); }
  function wrong(s, b) { t.tries++; if (b) { b.classList.add('wrong'); b.disabled = true; } say(s, false); }
  function answer(pc, b) { const w = t.target % 12; pc === w ? right(`Yes, ${NAMES[w]}.`, b) : wrong(t.tries >= 1 ? `It is ${NAMES[w]}. ${t.type === 'nameKey' ? HINT[w] : ''}` : 'Not that one. Try again.', b); }
  function question() { const task = card().task; t.q++; t.tries = 0; if (t.q === task.qs.length) return finish(`${t.first} of ${task.qs.length} right first time.`); const q = task.qs[t.q]; ask.textContent = q.q; say(''); drawStaff(staff, q.staff || null); keys.hidden = !q.keys; if (q.keys) setKeys(q.keys); pickOne(q.o, (k, b) => (k === q.a ? right('Yes.', b) : wrong('Not that one. Try again.', b))); }
  const show1 = (m, ok) => { const old = marks.get(m); marks.set(m, {c: ok ? 'ok' : 'bad', text: name(m)}); paint(); if (!ok) setTimeout(() => { old ? marks.set(m, old) : marks.delete(m); paint(); }, 420); };
  function pressed(m) {
    if (!t || t.done || t.wait) return; const task = card().task;
    if (t.type === 'tap') { if (t.left.has(m)) { t.left.delete(m); show1(m, true); t.left.size ? say(`${t.left.size} more to find.`) : finish('All found.'); if (t.left.size) listen(); } else if (!task.targets.includes(m)) { show1(m, false); say(task.miss || `That is ${name(m)}.`, false); } }
    else if (t.type === 'tapName') { if (m % 12 === t.target) { show1(m, true); right(`Yes, ${name(m)}.`); } else { show1(m, false); wrong(`That is ${name(m)}. ${t.tries >= 1 ? HINT[t.target] : 'Try again.'}`); } }
    else if (t.type === 'staffKey') { if (m === t.target) { show1(m, true); right(`Yes, ${name(m)}.`); } else { show1(m, false); wrong(m % 12 === t.target % 12 ? `Right letter, but this note is ${m < t.target ? 'higher' : 'lower'} on the keyboard.` : t.tries >= 1 ? `That is ${name(m)}. The note is ${name(t.target)}.` : `That is ${name(m)}. Try again.`); } }
  }
  function hearIt() { sound.start(); if (player) { if (player.state === 'demo') player.stop(); else { player.demo(); ask.textContent = 'Listen'; } return; } if (t.type === 'majMin') return t.target.notes.forEach(m => sound.play(m, {secs: 1.6, vel: 0.6})); const list = card().hear || [], chord = list.some(Array.isArray), step = chord ? 1.1 : 0.43; input.mic.mute(list.length * step * 1000 + 1200); list.forEach((x, k) => [].concat(x).forEach(m => sound.play(m, {at: sound.now + 0.05 + k * step, secs: chord ? 1.3 : 0.6, vel: 0.7}))); }
  function advance() { if (i + 1 < lesson.cards.length) { i++; return show(); } store.addTime(dayKey(), Math.min(performance.now() - began, lesson.cards.length * 90000)); store.data.lessons[id] = {on: dayKey(), ...(skipped ? {skipped: true} : {})}; store.save(); destroy(); onDone(); }
  function destroy() { if (closed) return; closed = true; clearTimeout(timer); player?.destroy(); off(); ro.disconnect(); input.mic.expect([]); sound.hush(); }
  requestAnimationFrame(show); return {el, destroy, get state() { return {i, t, player}; }};
}
/** The exercise worth repeating from a lesson, used as a warm-up. */
export function warmupJob(id) { const l = LESSONS.find(x => x.id === id), c = [...l.cards].reverse().find(x => x.task?.type === 'play'); return drillJob(l.title, c.task.seq, c.task.bpm, {say: 'Easy and even. Loose shoulders.', labels: c.task.labels}); }
