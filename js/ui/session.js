// Runs today's blocks one after another, so there is never a choice to make between them.
import {h, minutes} from './dom.js'; import {store} from '../io/store.js'; import {input} from '../io/input.js'; import {dayKey, stageOf} from '../core/progress.js'; import {nextItem, isDone} from '../core/planner.js'; import {barsText} from '../core/piece.js';
import {LESSONS} from '../data/course.js'; import {practiceScreen} from './practice.js'; import {lessonScreen, warmupJob} from './lesson.js'; import {unitJob, reviewJob, barJob, winJob, throughJob} from './jobs.js';

/** ctx: {blocks, path, pieces, mount(el), onConnect(resume), onEnd()} */
export function runSession(ctx) {
  const day = dayKey(), before = {...(store.data.days[day] || {ms: 0, notes: 0})}, learned = [], proven = [], slipped = [], lessons = []; let k = -1, cur = null, began = 0, over = false;
  const blocks = [...ctx.blocks], NAMES = {warmup: 'warm up', review: 'a quick check', fix: 'a tricky bar', new: 'something new', finish: 'finish with something you know', win: 'the opening'};
  function go() {
    cur?.destroy(); cur = null; k++; let b = blocks[k]; if (!b) return end(); began = performance.now(); const left = () => b.minutes * 60000 - (performance.now() - began), nextLabel = () => { const n = follow(b, left()) || blocks[k + 1]; return n ? `Next: ${n.kind !== 'new' ? NAMES[n.kind] : n.item.type === 'lesson' ? 'a short lesson' : barsText(ctx.pieces[n.item.unit.pieceId], n.item.unit.b0, n.item.unit.b1)}` : 'Finish'; };
    const done = why => { const it = b.item; if (why === 'learned') learned.push(it); if (why === 'proven') proven.push(it); if (why === 'slipped') slipped.push(it); if (why === 'skip' && b.kind === 'new' && it.type === 'unit' && !store.data.units[it.id]?.learned) skipFor(it); const f = why === 'time' || (why === 'skip' && b.kind !== 'new') ? null : follow(b, left()); if (f) blocks.splice(k + 1, 0, f); go(); };
    const common = {onDone: done, onExit: () => { cur = null; end(); }, onConnect: () => ctx.onConnect(), nextLabel, get doneLabel() { return nextLabel(); }}, steps = h('div.progress', blocks.map((x, i) => h(i < k ? 'i.done' : i === k ? 'i.now' : 'i')));
    /** The player went to other bars: from here on this block is about those. */
    const elsewhere = u => { if (b.item) skipFor(b.item); skipped.delete(u.id); b = blocks[k] = {...b, kind: 'new', item: {type: 'unit', id: u.id, unit: u}, minutes: Math.max(5, b.minutes)}; began = performance.now(); };
    const job = jobFor(b); if (b.item?.type === 'lesson' && b.kind !== 'warmup') cur = lessonScreen({id: b.item.lesson, onDone: whole => { if (whole) lessons.push(LESSONS.find(l => l.id === b.item.lesson).title); else skipFor(b.item); done('done'); }, onExit: common.onExit}); else if (!job) return go(); else cur = practiceScreen({onDone: done, onExit: common.onExit, onConnect: common.onConnect, nextLabel, get doneLabel() { return nextLabel(); }, job, canSkip: true, onMove: elsewhere, late: () => b.kind === 'new' && left() < 0});
    cur.el.prepend(steps); ctx.mount(cur.el);
  }
  const skipped = new Set(), skipFor = it => skipped.add(it.id);
  /** When something new is finished early, carry on along the path while there is time. */
  function follow(b, left) { if (b.kind !== 'new' || left < 90000 || blocks.slice(k + 1).some(x => x.kind === 'new')) return null; const i = ctx.path.findIndex(x => x.id === b.item.id), n = [...ctx.path.slice(i + 1), ...ctx.path.slice(0, Math.max(0, i))].find(x => x.type !== 'win' && !isDone(x, store.data) && !skipped.has(x.id) && x.id !== b.item.id); return n ? {kind: 'new', item: n, minutes: left / 60000} : null; }
  function jobFor(b) {
    const it = b.item; if (b.kind === 'warmup') return warmupJob(it.lesson); if (it?.type === 'win') return winJob(ctx.pieces[it.pieceId], it); if (b.kind === 'fix') return ctx.pieces[b.spot.pieceId] ? barJob(ctx.pieces[b.spot.pieceId], b.spot.level, b.spot.bar, b.spot.hand) : null; if (it.type === 'lesson') return null;
    const p = ctx.pieces[it.unit.pieceId], u = it.unit; return b.kind === 'review' ? reviewJob(p, u) : b.kind === 'finish' ? throughJob(p, u.level, u.b0, u.b1) : unitJob(p, u, store.data.units[u.id], input.canTime || input.mode === 'none');
  }
  function end() {
    if (over) return; over = true; const now = store.data.days[day] || {ms: 0, notes: 0}, ms = now.ms - before.ms, notes = now.notes - before.notes; if (!ms && !notes) return ctx.onEnd();
    const bars = u => barsText(ctx.pieces[u.pieceId], u.b0, u.b1), names = l => l.map(x => `${ctx.pieces[x.unit.pieceId].title}, ${bars(x.unit)}`).join('; '), next = nextItem(ctx.path, store.data);
    ctx.mount(h('section.summary', h('h1', 'That is today done.'), h('p.lead', `${minutes(ms)} of playing${notes ? `, ${notes} notes` : ''}.`), h('ul.plain', lessons.length ? h('li', h('b', lessons.length === 1 ? 'Lesson: ' : 'Lessons: '), lessons.join(', '), '.') : '', proven.length ? h('li', h('b', 'Proven: '), names(proven)) : '', learned.length ? h('li', h('b', 'Learned: '), names(learned), '. I will check it tomorrow.') : '', slipped.length ? h('li', h('b', 'Back tomorrow: '), names(slipped)) : '', next?.type === 'unit' && store.data.units[next.id]?.stage ? h('li', h('b', 'Part way: '), `${bars(next.unit)}. Next up: ${stageOf(next.unit, store.data.units[next.id], {canTime: input.canTime})?.title.toLowerCase() || 'done'}.`) : ''),
      h('p', 'Stop here if you can. Sleep does part of the work.'), h('button.btn.primary', {onclick: ctx.onEnd}, 'Done')));
  }
  go(); return {destroy() { over = true; cur?.destroy(); }, get cur() { return cur; }, get block() { return blocks[k]; }, blocks};
}
