// What each unit asks for, and how it becomes "learned" and then "proven". Pure functions over plain objects.
export const HELP = {full: 0, letters: 1, bars: 2};
/** The stages a unit goes through. `need` is how many clean takes in a row are asked for. */
export const STAGES = {
  r:       {hand: 'r', mode: 'wait', help: 0, need: 2, title: 'Right hand', say: 'Right hand alone. Take all the time you like: the notes wait for you.'},
  l:       {hand: 'l', mode: 'wait', help: 0, need: 2, title: 'Left hand', say: 'Left hand alone. The notes wait for you.'},
  both:    {hand: 'both', mode: 'wait', help: 0, need: 3, title: 'Both hands', say: 'Both hands together, slowly. The notes wait for you.'},
  time:    {hand: 'both', mode: 'time', help: 0, need: 2, title: 'In time', say: 'Now with the beat. It will not wait, so it starts slowly.'},
  letters: {hand: 'both', mode: 'wait', help: 1, need: 1, title: 'Letters only', say: 'The keys no longer light up. Read the letters instead.'},
  memory:  {hand: 'both', mode: 'wait', help: 2, need: 1, title: 'From memory', say: 'Only the bar number is shown. If you get stuck, the keys light up again.'}};
export const stagesOf = u => (u.kind === 'join' ? ['both', 'time', 'memory'] : u.hands.length === 2 ? ['r', 'l', 'both', 'time', 'letters', 'memory'] : [u.hands, 'time', 'letters', 'memory']);
const GAPS = [1, 3, 7, 14, 30, 60];                             // days until the next check, growing each time it is passed

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(key, n) { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); }
export const fresh = () => ({stage: 0, clean: 0, learned: null, proven: null, passes: 0, due: null, takes: 0});

/** The stage a unit is at now, skipping "in time" when the input cannot judge timing. */
export function stageOf(u, st, {canTime = true} = {}) {
  const list = stagesOf(u); let i = Math.min(st?.stage ?? 0, list.length);
  while (i < list.length && list[i] === 'time' && !canTime) i++;
  return i < list.length ? {index: i, key: list[i], ...STAGES[list[i]], of: list.length} : null;
}
export const REVIEW = {key: 'review', hand: 'both', mode: 'wait', help: 2, need: 1, title: 'Still got it?', say: 'You learned this on another day. Play it once with only the bar number to guide you.'};

/** Applies one finished take. Returns {state, event}; event is null, 'pass', 'stage', 'learned', 'proven', 'kept' or 'slipped'. */
export function applyTake(u, before, take, today) {
  const st = {...fresh(), ...before, takes: (before?.takes || 0) + 1};
  if (take.stage === 'review') {
    if (take.clean) {
      const first = !st.proven; st.passes++; st.proven ||= today; st.due = addDays(today, GAPS[Math.min(st.passes, GAPS.length - 1)]);
      return {state: st, event: first ? 'proven' : 'kept'};
    }
    st.passes = Math.max(0, st.passes - 1); st.due = addDays(today, 1); st.proven = null;
    return {state: st, event: 'slipped'};
  }
  const list = stagesOf(u), i = list.indexOf(take.stage);
  if (i < 0 || st.learned || i < st.stage) return {state: st, event: null};      // extra practice on something already passed
  if (!take.clean) { st.clean = 0; return {state: st, event: null}; }
  if (i > st.stage) { st.stage = i; st.clean = 0; }
  st.clean++;
  if (st.clean < STAGES[take.stage].need) return {state: st, event: 'pass'};
  st.stage = i + 1; st.clean = 0;
  if (st.stage < list.length) return {state: st, event: 'stage'};
  st.learned = today; st.due = addDays(today, 1);
  return {state: st, event: 'learned'};
}
export const isDue = (st, today) => !!(st?.learned && st.due && st.due <= today);
/** 0 to 1: how far a set of units has come. Learned is nearly all of it; the last tenth is proving it on another day. */
export function fraction(units, states) {
  if (!units.length) return 0;
  return units.reduce((sum, u) => { const s = states[u.id]; return sum + (!s ? 0 : s.proven ? 1 : s.learned ? 0.9 : 0.8 * s.stage / stagesOf(u).length); }, 0) / units.length;
}
