// Builds the path towards a piece and today's session. Pure: everything it needs is passed in.
import {buildUnits, slice} from './piece.js';
import {isDue, stagesOf} from './progress.js';

/** Lessons and stepping stones placed just before the bars that need them. `goal: n` means the next n units of the piece itself. */
const RECIPES = {
  moonlight: [{win: true}, {lesson: 101}, {lesson: 102}, {lesson: 103}, {lesson: 201}, {goal: 1}, {lesson: 202}, {piece: 'ode-to-joy'}, {lesson: 105}, {goal: 1}, {lesson: 203}, {lesson: 204},
    {lesson: 501}, {goal: 1}, {piece: 'schumann-melody', sections: 1}, {lesson: 502}, {lesson: 504}, {goal: 3}, {lesson: 401}, {lesson: 402}, {goal: 3}, {piece: 'minuet-in-g', sections: 2}, {lesson: 403}, {goal: 3}, {lesson: 503}],
  'fur-elise': [{win: true}, {lesson: 101}, {lesson: 102}, {lesson: 103}, {lesson: 105}, {lesson: 201}, {goal: 1}, {lesson: 202}, {piece: 'ode-to-joy'}, {lesson: 203}, {goal: 1}, {lesson: 204}, {lesson: 401}, {lesson: 405},
    {goal: 2}, {piece: 'schumann-melody', sections: 1}, {lesson: 501}, {lesson: 504}, {goal: 3}, {lesson: 402}, {piece: 'minuet-in-g', sections: 2}, {goal: 3}, {lesson: 404}],
};
const GENERIC = [{win: true}, {lesson: 101}, {lesson: 102}, {lesson: 103}, {lesson: 201}, {goal: 1}, {lesson: 105}, {lesson: 202}, {goal: 1}, {lesson: 203}, {lesson: 204}, {goal: 2}, {lesson: 401}, {lesson: 402}, {goal: 2}, {lesson: 501}, {lesson: 403}];

export function buildPath(goal, level, pieces) {
  const units = buildUnits(goal, level), path = []; let g = 0;
  for (const r of RECIPES[goal.id] || GENERIC) {
    if (r.win) { const u = units[0]; let b1 = Math.min(u.b1, u.b0 + 1); while (b1 < u.b1 && slice(goal, u.b0, b1, {level, hand: u.hands[0]}).notes.length < 4) b1++; path.push({type: 'win', id: 'win:' + goal.id, pieceId: goal.id, level, b0: u.b0, b1, hand: u.hands[0]}); }
    else if (r.lesson) path.push({type: 'lesson', id: 'lesson:' + r.lesson, lesson: r.lesson});
    else if (r.goal) for (const u of units.slice(g, g += r.goal)) path.push({type: 'unit', id: u.id, unit: u});
    else if (r.piece && r.piece !== goal.id && pieces[r.piece]) {
      const p = pieces[r.piece];
      for (const u of buildUnits(p, p.level || 'full')) if (!r.sections || u.section <= r.sections) path.push({type: 'unit', id: u.id, unit: u, stone: true});
    }
  }
  for (const u of units.slice(g)) path.push({type: 'unit', id: u.id, unit: u});
  return path;
}
export function isDone(item, data) {
  if (data.skipped?.includes(item.id)) return true;
  if (item.type === 'lesson') { const l = data.lessons?.[item.lesson]; return !!l && (!l.skipped || l.skipped >= 2); }     // skipped once: offered again another day; skipped twice: left alone
  if (item.type === 'win') return !!data.wins?.[item.pieceId];
  return !!data.units?.[item.id]?.learned;
}
export const nextItem = (path, data) => path.find(x => !isDone(x, data)) || null;

/** Bars that keep going wrong: errors in recent takes, forgotten once a later take of the same bars is clean. */
export function weakSpots(takes, limit = 40) {
  const spots = new Map();
  for (const t of takes.slice(-limit)) {
    if (!t.pieceId) continue;
    for (const [k, s] of [...spots]) if (s.pieceId === t.pieceId && s.bar >= t.b0 && s.bar <= t.b1 && t.clean && (t.hand === 'both' || t.hand === s.hand) && !(t.bars?.[s.bar]?.[s.hand])) spots.delete(k);
    for (const [b, hs] of Object.entries(t.bars || {})) for (const [h, e] of Object.entries(hs)) {
      const k = `${t.pieceId}:${t.level}:${b}:${h}`, w = e.wrong * 3 + e.missed * 3 + e.late + e.early, s = spots.get(k) || {pieceId: t.pieceId, level: t.level, bar: +b, hand: h, weight: 0};
      s.weight += w; spots.set(k, s);
    }
  }
  return [...spots.values()].filter(s => s.weight >= 6).sort((a, b) => b.weight - a.weight);
}

/** Today's session: a short list of blocks, each with a reason and a rough number of minutes. */
export function planSession({path, data, takes, today, minutes = 15, goalId}) {
  const states = data.units || {}, blocks = [], units = path.filter(x => x.type === 'unit');
  const next = nextItem(path, data), learned = units.filter(x => states[x.id]?.learned);
  if (next?.type === 'win') {                                      // very first day: sound like the piece before anything else
    blocks.push({kind: 'win', item: next, minutes: 5, why: 'Start with the real thing.'});
    const after = path[path.indexOf(next) + 1]; if (after) blocks.push({kind: 'new', item: after, minutes: minutes - 5, why: 'Then find your way around the keys.'});
    return blocks;
  }
  const due = units.filter(x => isDue(states[x.id], today)).slice(0, 2), spot = weakSpots(takes)[0];
  const warm = [...path].reverse().find(x => x.type === 'lesson' && data.lessons?.[x.lesson] && !data.lessons[x.lesson].skipped && WARMUPS.has(x.lesson));
  if (warm) blocks.push({kind: 'warmup', item: warm, minutes: 2, why: 'Something easy, to loosen your hands.'});
  for (const x of due) blocks.push({kind: 'review', item: x, minutes: 1, why: 'You learned this on another day. Check it stuck.'});
  if (spot) blocks.push({kind: 'fix', spot, minutes: 3, why: 'This bar slipped most last time.'});
  const finish = learned.filter(x => x.unit.pieceId === goalId).at(-1) || learned.at(-1), used = blocks.reduce((n, b) => n + b.minutes, 0) + (finish ? 2 : 0);
  if (next) blocks.push({kind: 'new', item: next, minutes: Math.max(5, minutes - used), why: next.type === 'lesson' ? 'You need this for the bars ahead.' : next.stone ? 'An easier piece that builds the same skill.' : 'The next step of your piece.'});
  if (finish) blocks.push({kind: 'finish', item: finish, minutes: 2, why: 'End on something you can play.'});
  return blocks;
}
const WARMUPS = new Set([202, 203, 204, 402, 403, 405, 501, 503]);
export const stepsLeft = (path, data) => path.filter(x => !isDone(x, data)).length;
export {stagesOf};
