import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import {buildUnits, slice, stepsOf, barAt, problems, atLevel} from '../js/core/piece.js';
import {fingerPiece, fingerHand} from '../js/core/fingering.js';
import {WaitJudge, TimeJudge, worst} from '../js/core/judge.js';
import {applyTake, stagesOf, stageOf, STAGES, addDays, isDue, fraction} from '../js/core/progress.js';
import {buildPath, nextItem, planSession, weakSpots, isDone} from '../js/core/planner.js';
import {makeJob, winJob} from '../js/ui/jobs.js'; import {keyRange} from '../js/ui/keys.js'; import {readMidi} from '../js/core/importer.js';
const read = f => JSON.parse(fs.readFileSync(new URL('../pieces/' + f, import.meta.url)));
const index = read('index.json').pieces, pieces = Object.fromEntries(index.map(p => [p.id, read(p.id + '.json')]));

test('every piece is well formed, fits 61 keys and credits its source', () => {
  for (const p of Object.values(pieces)) { assert.deepEqual(problems(p, {lo: 36, hi: 96}), [], p.id); assert.ok(p.credit && p.license, p.id); }
});
const sig = (p, b, level) => slice(p, b, b, {level}).notes.map(n => [n.s, n.m, n.h]).join(';');
test('units cover every bar of every section, at every level, and each can be played to the end', () => {
  for (const p of Object.values(pieces)) for (const level of ['melody', 'simple', 'full']) {
    const us = buildUnits(p, level), ids = new Set(us.map(u => u.id)); assert.equal(ids.size, us.length);
    const covered = new Set(us.flatMap(u => Array.from({length: u.b1 - u.b0 + 1}, (_, i) => sig(p, u.b0 + i, level))));
    for (const s of p.sections) for (let b = s.b0; b <= s.b1; b++) if (slice(p, b, b, {level}).notes.length) assert.ok(covered.has(sig(p, b, level)), `${p.id} bar ${b}`);
    for (const u of us) for (const hand of ['both', ...u.hands]) {
      const steps = stepsOf(slice(p, u.b0, u.b1, {level, hand}).notes), j = new WaitJudge(steps); let t = 0;
      for (const s of steps) for (const n of s.notes) j.noteOn(n.m, t += 400);
      const r = j.result(); assert.ok(r.finished && r.clean && r.slips === 0, `${u.id} ${hand}`);
    }
  }
});
test('lighter versions only leave notes out', () => {
  for (const p of Object.values(pieces)) { const all = new Set(p.notes.map(n => n.slice(0, 4).join())); for (const l of ['melody', 'simple']) for (const n of atLevel(p, l)) assert.ok(all.has(n.slice(0, 4).join())); }
});
test('every note gets a finger, printed ones are kept, no finger holds two keys at once', () => {
  for (const id in pieces) {
    const src = structuredClone(pieces[id]), p = fingerPiece(structuredClone(src));
    p.notes.forEach((n, i) => { assert.ok(n[4] >= 1 && n[4] <= 5); if (src.notes[i][4]) assert.equal(n[4], src.notes[i][4]); });
    let clash = 0; for (const h of [0, 1]) for (const {notes} of stepsOf(p.notes.filter(n => n[3] === h).map(([s, d, m, , f]) => ({s, d, m, f})))) if (new Set(notes.map(n => n.f)).size < notes.length) clash++;
    assert.equal(clash, 0, id);
  }
});
test('standard scale fingerings come out of the search', () => {
  const f = (ms, left) => fingerHand(ms.map((m, i) => ({s: i * 12, d: 12, m})), left, 12).join('');
  assert.equal(f([60, 62, 64, 65, 67, 69, 71, 72], false), '12312345'); assert.equal(f([48, 50, 52, 53, 55, 57, 59, 60], true), '54321321'); assert.equal(f([65, 67, 69, 70, 72, 74, 76, 77], false), '12341234');
});
test('wait judge: wrong notes, octaves, early chord notes and help after two slips', () => {
  const steps = [{t: 0, notes: [{m: 60, h: 0}]}, {t: 12, notes: [{m: 48, h: 1}, {m: 64, h: 0}]}, {t: 24, notes: [{m: 67, h: 0}]}], j = new WaitJudge(steps);
  assert.equal(j.noteOn(61, 0), 'wrong'); assert.equal(j.noteOn(72, 10), 'octave'); assert.ok(j.stuck);
  assert.equal(j.noteOn(64, 100), 'early'); assert.equal(j.noteOn(60, 200), 'advance'); assert.equal(j.noteOn(48, 300), 'advance'); assert.equal(j.noteOn(67, 700), 'done');
  const r = j.result(); assert.equal(r.slips, 1); assert.equal(r.clean, false);
  const deaf = new WaitJudge(steps, {canHearWrong: false}); assert.equal(deaf.noteOn(61, 0), 'ignored');
});
test('time judge: exact is clean, late is late, missing and extra notes count', () => {
  const notes = [0, 12, 24, 36].map(s => ({s, d: 12, m: 60 + s / 12, h: 0})), run = f => { const j = new TimeJudge(notes, 50, 600); f(j); return j.result(); };
  assert.equal(run(j => notes.forEach(n => j.noteOn(n.m, n.s * 50 + 20))).clean, true);
  const late = run(j => notes.forEach(n => j.noteOn(n.m, n.s * 50 + 150))); assert.equal(late.late, 4); assert.equal(late.clean, false);
  assert.equal(run(j => notes.slice(1).forEach(n => j.noteOn(n.m, n.s * 50))).missed, 1);
  assert.equal(run(j => { notes.forEach(n => j.noteOn(n.m, n.s * 50)); j.noteOn(80, 300); }).wrong, 1);
});
test('the report names the bar and hand', () => {
  const p = pieces['minuet-in-g'], w = worst({bars: {3: {l: {wrong: 2, missed: 0, late: 0, early: 0}}, 1: {r: {wrong: 0, missed: 0, late: 2, early: 0}}}}, p);
  assert.equal(w.text, 'Bar 3, left hand: slipped twice.'); assert.equal(worst({bars: {}}, p), null);
});
test('a unit is learned after its stages, proven only on a later day, and checks spread out', () => {
  const u = buildUnits(pieces['minuet-in-g'])[0]; let st = null, ev, n = 0; const d = '2026-12-31';
  while (!st?.learned) { const s = stageOf(u, st); ({state: st, event: ev} = applyTake(u, st, {stage: s.key, clean: true}, d)); assert.ok(++n < 40); }
  assert.equal(ev, 'learned'); assert.equal(n, stagesOf(u).reduce((a, k) => a + STAGES[k].need, 0)); assert.equal(st.due, '2027-01-01'); assert.ok(!isDue(st, d) && isDue(st, '2027-01-01'));
  ({state: st, event: ev} = applyTake(u, st, {stage: 'review', clean: true}, '2027-01-01')); assert.equal(ev, 'proven'); assert.equal(st.due, '2027-01-04');
  ({state: st, event: ev} = applyTake(u, st, {stage: 'review', clean: false}, '2027-01-04')); assert.equal(ev, 'slipped'); assert.equal(st.due, '2027-01-05'); assert.ok(st.learned && !st.proven);
});
test('a slip breaks the run of clean takes', () => {
  const u = buildUnits(pieces['minuet-in-g'])[0]; let {state} = applyTake(u, null, {stage: 'r', clean: true}, 'x'); assert.equal(state.clean, 1); ({state} = applyTake(u, state, {stage: 'r', clean: false}, 'x')); assert.equal(state.clean, 0); assert.equal(state.stage, 0);
});
test('the timing stage is skipped when the input cannot judge it', () => {
  const u = buildUnits(pieces['minuet-in-g'])[0]; assert.equal(stageOf(u, {stage: 3}).key, 'time'); assert.equal(stageOf(u, {stage: 3}, {canTime: false}).key, 'letters');
  const {state} = applyTake(u, {stage: 3, clean: 0}, {stage: 'letters', clean: true}, 'x'); assert.equal(state.stage, 5);
});
test('paths reach every unit of the goal once, in order', () => {
  for (const id in pieces) for (const level of ['simple', 'full']) {
    const path = buildPath(pieces[id], level, pieces), mine = path.filter(x => x.type === 'unit' && x.unit.pieceId === id).map(x => x.id);
    assert.deepEqual(mine, buildUnits(pieces[id], level).map(u => u.id)); assert.equal(new Set(path.map(x => x.id)).size, path.length); assert.equal(path[0].type, 'win');
  }
});
test('sessions: day one starts with the win; later days review, fix, learn and end on something known', () => {
  const path = buildPath(pieces.moonlight, 'simple', pieces); let s = planSession({path, data: {}, takes: [], today: '2027-01-02', goalId: 'moonlight'});
  assert.deepEqual(s.map(b => b.kind), ['win', 'new']);
  const u = path.find(x => x.type === 'unit'), data = {wins: {moonlight: 'x'}, lessons: {101: 1, 102: 1, 103: 1, 201: 1, 202: 1}, units: {[u.id]: {learned: '2027-01-01', due: '2027-01-02', stage: 6}}};
  s = planSession({path, data, takes: [{pieceId: 'moonlight', level: 'simple', b0: 1, b1: 2, hand: 'both', clean: false, bars: {2: {l: {wrong: 2, missed: 0, late: 0, early: 0}}}}], today: '2027-01-02', goalId: 'moonlight'});
  assert.deepEqual(s.map(b => b.kind), ['warmup', 'review', 'fix', 'new', 'finish']); assert.equal(s.reduce((a, b) => a + b.minutes, 0), 15);
});
test('a weak spot is forgotten after a clean take over the same bar', () => {
  const bad = {pieceId: 'a', level: 'full', b0: 1, b1: 4, hand: 'both', clean: false, bars: {2: {r: {wrong: 3, missed: 0, late: 0, early: 0}}}};
  assert.equal(weakSpots([bad]).length, 1); assert.equal(weakSpots([bad, {...bad, clean: true, bars: {}}]).length, 0);
});
test('asking for a hand that rests in these bars gives both hands, never an empty screen', () => {
  const p = structuredClone(pieces['fur-elise']), b = p.barStart.findIndex((t, i) => i < p.barStart.length - 1 && slice(p, i + 1, i + 1).notes.length && !slice(p, i + 1, i + 1, {hand: 'l'}).notes.length) + 1; assert.ok(b > 0);
  const j = makeJob({piece: p, level: 'full', b0: b, b1: b, hand: 'l'}); assert.equal(j.hand, 'both'); assert.ok(j.notes.length); assert.ok(keyRange([]).hi > keyRange([]).lo);
});
test('the first thing played has notes in it, for every piece', () => { for (const id in pieces) { const w = buildPath(pieces[id], pieces[id].level, pieces)[0]; assert.ok(winJob(structuredClone(pieces[id]), w).notes.length >= 4, id); } });
test('key windows cover their notes and never leave the keyboard', () => { for (let a = 36; a <= 96; a++) for (let b = a; b <= 96; b++) { const r = keyRange([a, b]); assert.ok(r.lo <= a && r.hi >= b && r.lo >= 36 && r.hi <= 96, `${a} ${b} ${JSON.stringify(r)}`); } });
test('a two-track MIDI file becomes a piece with two hands', () => {
  const trk = ev => [77, 84, 114, 107, 0, 0, 0, ev.length + 4, ...ev, 0, 255, 47, 0], one = (m, ch) => [0, 0x90 | ch, m, 80, 96, 0x80 | ch, m, 0], file = new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, 2, 0, 96, ...trk([...one(48, 1), ...one(43, 1)]), ...trk([...one(72, 0), ...one(100, 0)])]);
  const p = readMidi(file, 'my_song.mid'); assert.equal(p.title, 'my song'); assert.deepEqual(p.notes.map(n => n.slice(0, 4)), [[0, 12, 48, 1], [0, 12, 72, 0], [12, 12, 43, 1], [12, 12, 88, 0]]); assert.throws(() => readMidi(new Uint8Array(20)), /not a MIDI/);
});
test('a lesson skipped once comes back; skipped twice it is left alone', () => { const it = {type: 'lesson', id: 'lesson:101', lesson: 101}; assert.equal(isDone(it, {lessons: {101: {skipped: 1}}}), false); assert.equal(isDone(it, {lessons: {101: {skipped: 2}}}), true); assert.equal(isDone(it, {lessons: {101: {on: 'x'}}}), true); });
