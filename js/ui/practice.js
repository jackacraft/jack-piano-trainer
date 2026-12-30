// The practice screen: goal, playing surface, one status line and three buttons. Everything else is behind "More".
import {h, sheet, pick, svg} from './dom.js'; import {Player} from './player.js'; import {input} from '../io/input.js'; import {sound} from '../io/sound.js'; import {wake} from '../io/wake.js'; import {store} from '../io/store.js';
import {applyTake, dayKey, stagesOf, STAGES} from '../core/progress.js'; import {worst} from '../core/judge.js'; import {barName, barsText, buildUnits, slice} from '../core/piece.js'; import {makeJob, unitJob, partJob, barJob} from './jobs.js';

/**
 * opts: {job, onDone(why), onExit(), steps: {at, of} | null, late(): true when this block has had its share of time, doneLabel, nextLabel()}
 * roam: true when the player picked this part, so skipping means the next bars. onMove(unit): the player went to other bars.
 * Returns {el, destroy}.
 */
export function practiceScreen(opts) {
  let job = opts.job, clean = 0, closed = false, armed = null, helpBefore = 0; const set = store.data.settings;
  const goal = h('div.goal'), sub = h('div.sub'), status = h('p.status', {'aria-live': 'polite'}), chip = h('button.chip', {onclick: () => { opts.onConnect?.(); }}), dots = h('span.dots'), canvas = h('canvas.play', {'aria-label': 'Falling notes above a piano keyboard'}), card = h('div.card', {hidden: true}), wrap = h('div.surface', canvas, card), nav = h('nav.bars', {'aria-label': 'Move through the piece', hidden: true});
  const b1 = h('button.btn', {onclick: () => (player.stepping ? player.next() : player.redoBar())}, 'Redo bar'), b2 = h('button.btn', {onclick: second}), b3 = h('button.btn', {onclick: more}, 'More');
  const el = h('section.practice', h('header', h('button.icon', {'aria-label': 'Stop practising', onclick: leave}, '✕'), h('div.titles', goal, sub), chip), nav, wrap, status, h('footer', b1, b2, b3));
  const player = new Player(canvas, {take, move: buttons, say, heard: () => say(ask(), '')});
  player.echo = !!set.echo; player.click = set.click !== false; if (set.awake) wake.on();
  const unwatch = input.watch(() => { chipText(); buttons(); if (player.state === 'ready') { if (job.unit && job.stage !== 'review') fresh(); else player.arm(); } });

  /* ---------- moving through the piece ---------- */
  let units = [], unitsOf = '';
  /** Where the player is among the parts, and the bars on either side. Joins repeat bars already met, so the arrows pass over them. */
  function around() {
    if (job.piece.drill) return {}; const key = `${job.piece.id}~${job.level}`; if (key !== unitsOf) { units = buildUnits(job.piece, job.level); unitsOf = key; }
    const j = job.back || job, parts = units.filter(u => u.kind !== 'join'), here = j.unit || parts.find(u => u.b0 <= j.b0 && u.b1 >= j.b1) || units.find(u => u.b0 === j.b0 && u.b1 === j.b1); if (!here) return {};
    return {here, parts, at: parts.indexOf(here), prev: parts.filter(u => u.b1 < here.b0).at(-1), next: parts.find(u => u.b0 > here.b1)};
  }
  const short = u => { const a = barName(job.piece, u.b0), b = barName(job.piece, u.b1); return a === b ? a : `${a}\u2013${b}`; };
  function move(u) {
    if (player.state === 'demo' || player.state === 'run') player.stop(); opts.onMove?.(u); open(partJob(job.piece, u, store.data.units[u.id], input.canTime || input.mode === 'none', dayKey())); intro();
  }
  /** Leaving a part of the piece means going on to the next bars; anything else goes back to whoever opened this screen. */
  function skip(label) { const j = job.back || job, n = around().next; return n && (opts.roam || (j.unit && j.stage !== 'review')) ? {label: 'Next bars', do: () => move(n)} : {label: opts.skipLabel || label, do: () => finish('skip')}; }
  function navigate() {
    const {here, parts, at, prev, next} = around(); nav.hidden = !here; if (!here) return nav.replaceChildren();
    const arrow = (u, text, label) => h('button.btn' + (u ? '' : '.none'), {onclick: () => move(u), disabled: !u, 'aria-label': u ? label + barsText(job.piece, u.b0, u.b1) : undefined}, u ? text : ''), list = stagesOf(here), i = list.indexOf(job.stage);
    const middle = job.back ? h('button.link', {onclick: () => { if (player.state === 'demo' || player.state === 'run') player.stop(); open(job.back); }}, job.back.unit ? `Back to step ${list.indexOf(job.back.stage) + 1}` : 'Back to the part') : h('button.link', {onclick: overview, 'aria-haspopup': 'dialog'}, i >= 0 ? `Step ${i + 1} of ${list.length}` : at >= 0 ? `Part ${at + 1} of ${parts.length}` : 'All bars', h('span', {'aria-hidden': 'true'}, ' ▾'));
    nav.replaceChildren(arrow(prev, prev && `‹ ${short(prev)}`, 'Back to '), middle, arrow(next, next && `Bars ${short(next)} ›`.replace('Bars', next.b0 === next.b1 ? 'Bar' : 'Bars'), 'Go to '));
  }
  /** What it takes to finish these bars, and a way to any others. */
  function overview() {
    if (player.state === 'demo' || (player.state === 'run' && job.mode === 'time')) { player.stop(); buttons(); } const {here, parts} = around(), st = store.data.units[here.id], times = ['', 'once', 'twice', 'three times'], list = stagesOf(here), now = st?.learned ? list.length : Math.max(list.indexOf(job.stage), 0);
    const close = sheet(barsText(job.piece, here.b0, here.b1).replace(/^b/, 'B'), h('p.dim', st?.learned ? 'You have learned these bars.' : `${list.length} steps to learn these bars. You can move on whenever you like and come back.`),
      h('ol.stages', list.map((s, i) => h('li' + (i < now ? '.done' : i === now ? '.now' : ''), h('b', STAGES[s].title), h('small', i < now ? 'done' : `${times[STAGES[s].need]} clean${i === now && clean ? `, ${clean} so far` : ''}`)))),
      h('h3', 'Go to bars'), h('div.tiles', parts.map(u => { const x = store.data.units[u.id]; return h('button.tile' + (x?.proven ? '.proven' : x?.learned ? '.learned' : x?.stage || x?.takes ? '.begun' : ''), {'aria-current': u === here || u.id === here.id ? 'true' : undefined, onclick: () => { close(); move(u); }}, short(u)); })));
  }

  function chipText() { const m = input.mode; chip.className = 'chip ' + m; chip.textContent = m === 'midi' ? 'Hearing you' : m === 'mic' ? 'Listening' : 'Connect piano'; }
  function say(text, kind) { status.className = 'status ' + (kind || ''); status.replaceChildren(text ? String(text).trim() : count()); }
  const count = () => (job.need > 1 ? h('span', `${clean} of ${job.need} ${input.mode === 'mic' ? 'done' : 'clean'} `, h('span.pips', Array.from({length: job.need}, (_, i) => h(i < clean ? 'i.on' : 'i')))) : job.help === 2 ? 'From memory' : 'Play the lit keys');
  const ask = () => (job.mode === 'time' ? 'Play any key to start the count' : player.nextWords() || 'Play the lit keys');
  function buttons() { const demo = player.state === 'demo', run = player.state === 'run' && job.mode === 'time'; const step = player.stepping; b1.className = 'btn' + (step ? ' primary next' : ''); b1.textContent = step ? 'Next note' : job.mode === 'time' ? 'Restart' : 'Redo bar'; b2.textContent = demo || run ? 'Stop' : job.mode === 'time' ? 'Start' : 'Hear it'; b1.disabled = demo; }
  function second() { if (player.state === 'demo' || (player.state === 'run' && job.mode === 'time')) { player.stop(); say(ask()); } else if (job.mode === 'time') { hideCard(); player.start(); } else { hideCard(); player.demo(); say('Listen', ''); } buttons(); }
  function open(j, keepCard) {
    job = j; clean = j.unit && j.stage && j.stage !== 'review' ? store.data.units[j.unit.id]?.clean || 0 : 0; goal.textContent = [j.where, j.title.includes('hand') ? j.title.toLowerCase() : j.hand === 'both' ? '' : j.hand === 'r' ? 'right hand' : 'left hand'].filter(Boolean).join(', '); sub.textContent = j.piece.drill ? j.title : j.title.includes('hand') ? j.piece.title : `${j.piece.title}, ${j.title.toLowerCase()}`; player.load(j); chipText(); buttons(); navigate(); if (!keepCard) hideCard(); say(ask()); helpBefore = 0;
  }
  function fresh() { const j = unitJob(job.piece, job.unit, store.data.units[job.unit.id], input.canTime || input.mode === 'none'); if (j) open(j, !card.hidden); }
  /** Through the microphone only right notes can be heard, so it never claims a take was clean. */
  const fine = r => (r.src === 'mic' ? 'Heard every note.' : 'Clean.');
  function hideCard() { card.hidden = true; armed = null; player.gate = null; }
  /** A short report over the falling notes. Playing the first note of what comes next presses the main button, so hands stay on the keys. */
  function showCard({head, body, good, main, others = [], hands = true}) {
    const go = h('button.btn.primary', {onclick: () => { hideCard(); main.do(); }}, main.label); card.className = 'card ' + (good ? 'good' : ''); card.replaceChildren(h('h2', head), body ? h('p', body) : '', h('div.row', go, others.map(o => h('button.btn', {onclick: () => { hideCard(); o.do(); }}, o.label))), hands && input.mode !== 'none' ? h('p.fine', 'Or just start playing.') : ''); card.hidden = false; go.focus({preventScroll: true});
    const from = performance.now() + 900; player.gate = e => { if (performance.now() < from) return true; if (!hands) return true; if (e.src === 'tap') return true; const next = main.preview?.() || job, first = next.notes.filter(n => n.s === next.notes[0].s).map(n => n.m); if (!first.includes(e.m)) return true; hideCard(); main.do(); player.note(e); return true; };
  }
  function log(r) {
    const t = {at: Date.now(), pieceId: job.piece.id, level: job.level, b0: job.b0, b1: job.b1, hand: job.hand, stage: job.stage || (job.free ? 'through' : 'extra'), mode: r.mode, src: r.src, clean: r.clean, slips: r.slips, bars: r.bars, ms: Math.round(Math.min(r.ms, 6e5))}; if (r.mode === 'time') Object.assign(t, {bpm: job.bpm, late: r.late, early: r.early});
    if (!job.drill) store.addTake(t); store.addTime(dayKey(), t.ms, r.count);
  }
  function slipWords(r) { const w = worst(r, job.piece); if (!w) return ''; if (r.mode === 'time') { const parts = [r.missed && `${r.missed} missed`, r.wrong && `${r.wrong} extra`, r.late && `${r.late} late`, r.early && `${r.early} early`].filter(Boolean); return `${w.text}${parts.length ? ` In all: ${parts.join(', ')} of ${r.steps} notes.` : ''}`; } return w.text; }
  function take(r) {
    if (closed) return; const alone = r.src !== 'self' && (r.nexted > 0 || r.src === 'tap' || (r.mode === 'time' && !r.reached && input.mode !== 'midi'));
    if (alone && job.drill) return finish('done'); if (alone && !job.free) return askPlayer(r); if (!alone) log(r); const w = worst(r, job.piece), again = {label: 'Again', do: () => { player.arm(); say(ask()); }}, onBar = w && !job.drill && !job.back && job.b1 > job.b0 ? [{label: `Fix bar ${barName(job.piece, w.bar)}`, do: () => open(barJob(job.piece, job.level, w.bar, job.hand === 'both' ? w.hand : job.hand, job))}] : [];
    if (job.win) { store.data.wins[job.piece.id] = dayKey(); store.save(); return showCard({head: `That was ${job.piece.title}.`, body: `You just played its opening${r.slips || r.src === 'mic' ? '' : ' without a slip'}. Everything from here adds to it.`, good: true, hands: false, main: {label: opts.nextLabel?.() || 'Next', do: () => finish('done')}, others: [again]}); }
    if (job.free) return showCard({head: alone ? 'That is the end of this part.' : r.src === 'mic' && r.clean ? 'Heard every note, start to finish.' : r.clean ? 'Clean, start to finish.' : 'You got to the end.', body: alone ? '' : slipWords(r), good: r.clean && !alone, main: again, others: [...onBar, {label: opts.doneLabel || 'Done', do: () => finish('done')}]});
    if (r.clean) clean++; else if (!r.clean) clean = 0;
    if (job.unit && job.stage) return unitTake(r, again, onBar);
    if (clean >= job.need) { if (job.back) { const b = job.back; return showCard({head: job.title === 'Just this bar' ? 'That bar is fixed.' : fine(r), body: 'Now put it back in its place.', good: true, main: {label: 'Back to the whole part', preview: () => b, do: () => open(b)}}); } return showCard({head: job.drill ? 'That is it.' : fine(r), good: true, hands: false, main: {label: opts.doneLabel || 'Next', do: () => finish('done')}, others: [again]}); }
    showCard({head: r.clean ? `${fine(r)} ${job.need - clean} more.` : 'Nearly.', body: r.clean ? '' : slipWords(r) || 'Slower is faster here.', good: r.clean, main: again, others: job.back ? [{label: 'Back to the whole part', do: () => open(job.back)}] : opts.skipLabel || opts.canSkip ? [skip('Move on')] : []});
  }
  /** The app could not hear this take, so the player is the judge. */
  function askPlayer(r) {
    const judged = ok => take({...r, src: 'self', clean: ok, slips: ok ? 0 : 1, bars: {}}), retry = () => { player.arm(); say(ask()); };
    const looking = {label: 'Just looking', do: () => (job.win ? finish('skip') : skip().do())};
    if (job.win) return showCard({head: 'That is how it opens.', body: 'Did you play it on your piano, or are you looking around? Looking around never counts as learned.', hands: false, main: {label: 'I played it', do: () => judged(true)}, others: [looking, {label: 'Again', do: retry}]});
    showCard({head: r.mode === 'time' ? 'Did you keep up?' : 'How did that go?', body: 'I could not hear all of it, so you decide. Clean means the right notes on your piano, without hunting for them. Looking around does not count.', hands: false, main: {label: 'Clean', do: () => judged(true)}, others: [{label: 'Not yet', do: () => (job.stage === 'review' ? judged(false) : retry())}, looking]});
  }
  function unitTake(r, again, onBar) {
    const u = job.unit, id = u.id, before = store.data.units[id];
    const {state, event} = applyTake(u, before, {stage: job.stage, clean: r.clean}, dayKey()); if (input.mode === 'mic') state.heard = 'mic'; store.data.units[id] = state; store.save(); clean = state.clean;
    const late = opts.late?.(), onward = {label: opts.nextLabel?.() || 'Next', do: () => finish(event || 'time')}, stop = late ? [onward] : [];
    if (event === 'proven' || event === 'kept') return showCard({head: event === 'proven' ? 'Proven. It stuck.' : 'Still there.', body: `Next check ${when(state.due)}.`, good: true, hands: false, main: onward});
    if (event === 'slipped') return showCard({head: 'It slipped a little.', body: `${slipWords(r)} That is normal after a night. I will ask again tomorrow.`.trim(), main: {label: 'Practise it now', do: () => open(makeJob({...strip(job), help: 0, title: 'Back to it', say: '', stage: null, unit: null, need: 1}))}, others: [onward], hands: false});
    if (event === 'learned') return showCard({head: 'Learned.', body: `${job.where} from memory. I will check it tomorrow, after a night's sleep. If it holds, it is proven.`, good: true, hands: false, main: onward});
    if (event === 'stage') { const n = unitJob(job.piece, u, state, input.canTime); return showCard({head: `${STAGES[job.stage].title}: done.`, body: `Next: ${n.title.toLowerCase()}. ${n.say}`, good: true, main: late ? onward : {label: n.title, preview: () => n, do: () => open(n)}, others: late ? [{label: 'Keep going', do: () => open(n)}] : [], hands: !late}); }
    if (r.clean) return showCard({head: `${fine(r)} ${job.need - clean} more.`, body: job.stage === 'time' ? 'A touch faster now.' : '', good: true, main: job.stage === 'time' ? {label: 'Again', preview: () => job, do: fresh} : again, others: stop});
    showCard({head: r.slips === 1 ? 'One slip.' : r.slips ? `${r.slips} slips.` : 'The beat got away.', body: slipWords(r), main: again, others: [...onBar, ...stop]});
  }
  const strip = ({piece, level, b0, b1, hand, mode, bpm}) => ({piece, level, b0, b1, hand, mode, bpm});
  const when = due => { const d = Math.round((new Date(due + 'T12:00') - new Date(dayKey() + 'T12:00')) / 864e5); return d === 1 ? 'tomorrow' : `in ${d} days`; };
  function more() {
    if (player.state === 'demo' || player.state === 'run' && job.mode === 'time') player.stop(); const reload = x => { const back = job; open(makeJob({...strip(job), title: 'Extra practice', say: '', need: 1, help: 0, back: job.back || (job.unit ? back : undefined), free: !job.unit && !job.back, ...x})); };
    const onward = skip('Skip for now'), bars = Array.from({length: job.b1 - job.b0 + 1}, (_, i) => job.b0 + i).filter(b => slice(job.piece, b, b, {level: job.level}).notes.length), speed = h('output', `${job.bpm}`), close = sheet('More',
      h('label.field', h('span', 'Speed'), h('input', {type: 'range', min: 20, max: 160, value: job.bpm, 'aria-label': 'Beats per minute', oninput: e => { job.bpm = +e.target.value; speed.value = `${job.bpm} beats a minute`; }, onchange: () => player.arm()}), speed),
      job.drill || job.unit?.hands.length === 1 ? '' : h('div.field', h('span', 'Hands'), pick('Hands', [['r', 'Right'], ['l', 'Left'], ['both', 'Both']], job.hand, v => { close(); reload({hand: v}); })),
      h('div.field', h('span', 'Notes'), pick('How it plays', [['wait', 'Wait for me'], ['time', 'With the beat']], job.mode, v => { close(); reload({mode: v}); })),
      h('label.field', h('span', 'Metronome'), h('input', {type: 'checkbox', checked: player.click, onchange: e => { player.click = set.click = e.target.checked; store.save(); }})),
      bars.length > 1 && !job.drill ? h('label.field', h('span', 'One bar only'), h('select', {onchange: e => { if (e.target.value) { close(); open(barJob(job.piece, job.level, +e.target.value, job.hand, job.back || job)); } }}, h('option', {value: ''}, 'Choose'), bars.map(b => h('option', {value: b}, `Bar ${barName(job.piece, b)}`)))) : '',
      h('div.stackrow', h('button.btn', {onclick: () => { close(); hideCard(); player.demo(); say('Listen', ''); buttons(); }}, 'Hear it'), h('button.btn', {onclick: () => { close(); hideCard(); player.restart(); }}, 'Start over'), player.stepping ? h('button.btn', {onclick: () => { close(); hideCard(); player.redoBar(); }}, 'Redo bar') : player.mode === 'wait' ? h('button.btn', {onclick: () => { close(); hideCard(); player.next(); }}, 'Next note') : '', job.unit && job.stage ? h('button.btn', {onclick: () => { close(); own(); }}, 'I played this clean') : '', h('button.btn', {onclick: () => { close(); onward.do(); }}, onward.label)),
      job.unit && job.stage ? h('p.fine', '"I played this clean" is for when the app could not hear you. It moves you on by your own word.') : '', h('p.fine', 'On the piano, the top C goes back a bar and the B beside it starts over.'));
  }
  function own() { take({mode: job.mode, src: 'self', clean: true, slips: 0, bars: {}, ms: 0, count: 0, steps: 1}); }
  const onKey = e => { if (e.key === 'ArrowRight' && !document.querySelector('dialog[open]')) player.next(); }; addEventListener('keydown', onKey);
  function finish(why) { if (closed) return; destroy(); opts.onDone(why); }
  function leave() { destroy(); opts.onExit(); }
  function destroy() { if (closed) return; closed = true; removeEventListener('keydown', onKey); unwatch(); player.destroy(); wake.off(); }
  requestAnimationFrame(() => { if (closed) return; open(job); intro(); });
  /** The first look at a part: what to do, and a way to hear it. */
  function intro() { const j = job; if (!j.say) return; showCard({head: j.title, body: j.say + (player.stepping ? ` Play each note on your piano, then tap Next note.${input.mode === 'mic' ? ' If I hear it, I move on by myself.' : ''}` : ''), main: {label: 'Start', do: () => { player.arm(); say(ask()); }}, others: [{label: 'Hear it first', do: () => { player.demo(); say('Listen', ''); buttons(); }}, skip('Skip')], hands: true}); }
  return {el, destroy, player, get job() { return job; }, open};
}
