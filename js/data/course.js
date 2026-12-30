// The beginner course, as plain data. Lesson ids never change: progress is saved against them.
import {NAMES} from '../core/theory.js';
const NAT = [0, 2, 4, 5, 7, 9, 11], ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const name = m => NAMES[((m % 12) + 12) % 12];
export const HINT = {0: 'C is just left of the two black keys.', 2: 'D sits between the two black keys.', 4: 'E is just right of the two black keys.',
  5: 'F is just left of the three black keys.', 7: 'G is between the first two of the three black keys.', 9: 'A is between the last two of the three black keys.',
  11: 'B is just right of the three black keys.', 1: 'C♯ is the left one of the two black keys.', 3: 'D♯ is the right one of the two black keys.',
  6: 'F♯ is the left one of the three black keys.', 8: 'G♯ is the middle one of the three black keys.', 10: 'A♯ is the right one of the three black keys.'};

/* ---------- small builders for writing lessons ---------- */
const run = (h, ms, fs, d = 1) => ms.map((m, i) => ({n: [{m, f: fs ? fs[i] : null, h}], d}));       // one note per step
const chord = (h, ms, fs, d = 2) => ({n: ms.map((m, i) => ({m, f: fs ? fs[i] : null, h})), d});       // several notes at once
const both = (a, b) => a.map((s, i) => ({n: [...s.n, ...b[i].n], d: s.d}));                            // two hands together
const upDown = a => [...a, ...a.slice(0, -1).reverse()];
const lit = (ms, c, texts) => ms.map((m, i) => [m, c, texts ? texts[i] : name(m)]);
const TWOS = [49, 51, 61, 63, 73, 75], THREES = [54, 56, 58, 66, 68, 70, 78, 80, 82];
const RH5 = [60, 62, 64, 65, 67], LH5 = [48, 50, 52, 53, 55];
const ODE = [[64, 'q', 3], [64, 'q', 3], [65, 'q', 4], [67, 'q', 5], [67, 'q', 5], [65, 'q', 4], [64, 'q', 3], [62, 'q', 2],
             [60, 'q', 1], [60, 'q', 1], [62, 'q', 2], [64, 'q', 3], [64, 'qd', 3], [62, '8', 2], [62, 'h', 2]];
const BEATS = {w: 4, h: 2, q: 1, 8: 0.5, qd: 1.5};
const odeStaff = {clef: 'treble', time: '4/4', names: true, follow: true,
  rows: [[...ODE.slice(0, 4).map(o => ({m: [o[0]], d: o[1]})), '|', ...ODE.slice(4, 8).map(o => ({m: [o[0]], d: o[1]}))],
         [...ODE.slice(8, 12).map(o => ({m: [o[0]], d: o[1]})), '|', ...ODE.slice(12).map(o => ({m: [o[0]], d: o[1]}))]]};

/* ---------- the course ---------- */
export const COURSE = [
  {unit: 'The keyboard', lessons: [
    {id: 101, title: 'Twos and threes', cards: [
      {say: 'Look at the black keys. They come in groups of two and groups of three, repeating all the way along. Every key name is found from these groups.',
       keys: {lit: [...lit(TWOS, 'r', TWOS.map(() => '')), ...lit(THREES, 'l', THREES.map(() => ''))]}},
      {say: 'Tap every black key that belongs to a group of two.', task: {type: 'tap', targets: TWOS, miss: 'That one is not in a group of two.'}},
      {say: 'Now tap every black key that belongs to a group of three.', task: {type: 'tap', targets: THREES, miss: 'That one is not in a group of three.'}}]},
    {id: 102, title: 'Finding C', cards: [
      {say: 'C is the white key just to the left of each group of two black keys.', keys: {lit: lit([48, 60, 72], 'ok')}, hear: [48, 60, 72]},
      {say: 'Tap every C you can see.', task: {type: 'tap', targets: [48, 60, 72]}},
      {say: 'Middle C is the C nearest the middle of your keyboard. This is all 61 of your keys: middle C is the third C from the left end.', keys: {lo: 36, hi: 96, lit: lit([60], 'ok')}},
      {say: 'This is the left end of your keyboard. Count the Cs from the left and tap middle C.', keys: {lo: 36, hi: 83}, task: {type: 'tap', targets: [60], miss: 'Not that one. Middle C is the third C from the left.'}}]},
    {id: 103, title: 'The seven white keys', cards: [
      {say: 'Going right from C, the white keys are named C D E F G A B. Then it starts again at the next C. There are only seven letters.',
       keys: {lo: 60, hi: 83, lit: lit([60, 62, 64, 65, 67, 69, 71, 72], 'ok')}, hear: [60, 62, 64, 65, 67, 69, 71, 72]},
      {say: 'Two landmarks help. D sits between the two black keys. F is just left of the three black keys.', keys: {lit: [...lit([50, 62, 74], 'r'), ...lit([53, 65, 77], 'l')]}},
      {say: 'Find each key I name. Any one of them counts, high or low.', task: {type: 'tapName', pool: NAT, rounds: 10}}]},
    {id: 104, title: 'Name the key', cards: [
      {say: 'Now the other way round: a key lights up and you name it.', task: {type: 'nameKey', pool: [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83], letters: NAT, rounds: 10}}]},
    {id: 105, title: 'Black keys: sharps and flats', cards: [
      {say: 'A sharp, written ♯, means the very next key to the right. So the black key just right of C is C sharp.', keys: {lo: 60, hi: 83, lit: [[60, 'ok', 'C'], [61, 'r', 'C♯']]}, hear: [60, 61]},
      {say: 'A flat, written ♭, means the very next key to the left. That same black key is also D flat. Every black key has two names. This app uses the sharp names.', keys: {lo: 60, hi: 83, lit: [[62, 'ok', 'D'], [61, 'r', 'D♭']]}},
      {say: 'The five black keys by their sharp names: two in the first group, three in the second.', keys: {lo: 60, hi: 83, names: true, lit: [...lit([61, 63], 'r'), ...lit([66, 68, 70], 'l')]}},
      {say: 'Find each black key I name.', task: {type: 'tapName', pool: [1, 3, 6, 8, 10], rounds: 8}},
      {say: 'Now all twelve keys, black and white, mixed together.', task: {type: 'tapName', pool: ALL, rounds: 12}}]}]},

  {unit: 'Your hands', lessons: [
    {id: 201, title: 'Finger numbers and posture', cards: [
      {say: 'Fingers are numbered the same way in both hands: each thumb is 1 and each little finger is 5.', hands: true},
      {say: 'Sit facing middle C, far enough back that your forearms are level with the keys. Keep your shoulders loose. Curve your fingers as if holding a small ball, so the fingertips play and not the flat pads.', hands: true},
      {say: 'Quick check.', task: {type: 'choice', qs: [
        {q: 'Which finger is number 1?', o: ['Thumb', 'Index finger', 'Little finger'], a: 0},
        {q: 'In the left hand, which finger is number 5?', o: ['Thumb', 'Middle finger', 'Little finger'], a: 2},
        {q: 'Finger 3 is the…', o: ['Index finger', 'Middle finger', 'Ring finger'], a: 1}]}}]},
    {id: 202, title: 'Right hand in C position', cards: [
      {say: 'Put your right thumb on middle C and let each finger rest on the next white key: C D E F G. This is called C position.', keys: {names: true, lit: lit(RH5, 'r', ['1', '2', '3', '4', '5'])}},
      {say: 'Play up and back down on your keyboard, one finger per key. Hold each key until the next one goes down. Hear it first if you are not sure of the pace.', task: {type: 'play', bpm: 60, seq: upDown(run(0, RH5, [1, 2, 3, 4, 5]))}},
      {say: 'Same hand position, now skipping a key each time: C E G with fingers 1 3 5, and back.', task: {type: 'play', bpm: 60, seq: run(0, [60, 64, 67, 64, 60], [1, 3, 5, 3, 1])}}]},
    {id: 203, title: 'Left hand in C position', cards: [
      {say: 'Left hand: little finger on the C below middle C, then one finger per key up to G. Going up, the left hand counts down: 5 4 3 2 1.', keys: {names: true, lit: lit(LH5, 'l', ['5', '4', '3', '2', '1'])}},
      {say: 'Play up and back down.', task: {type: 'play', bpm: 60, seq: upDown(run(1, LH5, [5, 4, 3, 2, 1]))}},
      {say: 'Now skipping: C E G with fingers 5 3 1, and back.', task: {type: 'play', bpm: 60, seq: run(1, [48, 52, 55, 52, 48], [5, 3, 1, 3, 5])}}]},
    {id: 204, title: 'Both hands together', cards: [
      {say: 'Both hands in C position, playing the same letters at the same moment. The finger numbers run opposite ways in the two hands, which feels odd at first. Go slowly.',
       task: {type: 'play', bpm: 48, seq: both(upDown(run(0, RH5, [1, 2, 3, 4, 5])), upDown(run(1, LH5, [5, 4, 3, 2, 1])))}}]}]},

  {unit: 'Reading music', lessons: [
    {id: 301, title: 'The staff', cards: [
      {say: 'Written music sits on a staff: five lines and the four spaces between them. Each line and each space stands for one white key. The higher a note sits, the further right it is on the keyboard.',
       staff: {clef: 'treble', names: true, rows: [RH5.map(m => ({m: [m], d: 'q'}))]}, keys: {lo: 60, hi: 83, lit: lit(RH5, 'r')}, hear: RH5},
      {say: 'The sign at the start is the treble clef, used mostly for the right hand. Middle C hangs below the staff on its own short line. D sits just under the bottom line, E is on the bottom line, F is in the first space, G is on the second line.',
       staff: {clef: 'treble', names: true, rows: [RH5.map(m => ({m: [m], d: 'q'}))]}, keys: {lo: 60, hi: 83, lit: lit(RH5, 'r')}},
      {say: 'A note appears on the staff. Tap its key.', task: {type: 'staffKey', clef: 'treble', pool: RH5, rounds: 8, keys: {lo: 60, hi: 83}}}]},
    {id: 302, title: 'Treble clef notes', cards: [
      {say: 'The five lines of the treble staff, from the bottom up, are E G B D F. Many people remember it as "Every Good Boy Does Fine".', staff: {clef: 'treble', names: true, rows: [[64, 67, 71, 74, 77].map(m => ({m: [m], d: 'q'}))]}},
      {say: 'The four spaces, from the bottom up, spell FACE.', staff: {clef: 'treble', names: true, rows: [[65, 69, 72, 76].map(m => ({m: [m], d: 'q'}))]}},
      {say: 'Name each note.', task: {type: 'staffName', clef: 'treble', pool: [64, 65, 67, 69, 71, 72, 74, 76, 77], letters: NAT, rounds: 10}},
      {say: 'Now find each note on the keys.', task: {type: 'staffKey', clef: 'treble', pool: [64, 65, 67, 69, 71, 72, 74, 76, 77], rounds: 8, keys: {lo: 60, hi: 83}}}]},
    {id: 303, title: 'Bass clef notes', cards: [
      {say: 'The bass clef is used mostly for the left hand. Its lines, from the bottom up, are G B D F A: "Good Boys Do Fine Always".', staff: {clef: 'bass', names: true, rows: [[43, 47, 50, 53, 57].map(m => ({m: [m], d: 'q'}))]}},
      {say: 'Its spaces are A C E G: "All Cows Eat Grass". Middle C sits on a short line just above the bass staff. It is the same middle C that hangs below the treble staff.', staff: {clef: 'bass', names: true, rows: [[45, 48, 52, 55, 60].map(m => ({m: [m], d: 'q'}))]}},
      {say: 'Name each note.', task: {type: 'staffName', clef: 'bass', pool: [43, 45, 47, 48, 50, 52, 53, 55, 57, 60], letters: NAT, rounds: 10}},
      {say: 'Now find each note on the keys.', task: {type: 'staffKey', clef: 'bass', pool: [43, 45, 47, 48, 50, 52, 53, 55, 57, 60], rounds: 8, keys: {lo: 36, hi: 71}}}]},
    {id: 304, title: 'How long notes last', cards: [
      {say: 'The shape of a note tells you how long to hold it. A whole note lasts four beats, a half note two, a quarter note one, and an eighth note half a beat.',
       staff: {clef: 'treble', names: true, rows: [[{m: [71], d: 'w', label: '4 beats'}, {m: [71], d: 'h', label: '2'}, {m: [71], d: 'q', label: '1'}, {m: [71], d: '8', label: 'half'}]]}},
      {say: 'Vertical lines cut the music into bars. The two numbers at the start are the time signature: 4 over 4 means four quarter-note beats in every bar. Count each bar here: 1 2 3 4.',
       staff: {clef: 'treble', time: '4/4', rows: [[{m: [71], d: 'q'}, {m: [71], d: 'q'}, {m: [71], d: 'q'}, {m: [71], d: 'q'}, '|', {m: [71], d: 'h'}, {m: [71], d: 'h'}, '|', {m: [71], d: 'w'}]]}},
      {say: 'How many beats does each note last?', task: {type: 'choice', qs: [
        {q: 'This note lasts…', staff: {clef: 'treble', rows: [[{m: [71], d: 'h'}]]}, o: ['Half a beat', '1 beat', '2 beats', '4 beats'], a: 2},
        {q: 'This note lasts…', staff: {clef: 'treble', rows: [[{m: [71], d: 'w'}]]}, o: ['Half a beat', '1 beat', '2 beats', '4 beats'], a: 3},
        {q: 'This note lasts…', staff: {clef: 'treble', rows: [[{m: [71], d: '8'}]]}, o: ['Half a beat', '1 beat', '2 beats', '4 beats'], a: 0},
        {q: 'This note lasts…', staff: {clef: 'treble', rows: [[{m: [71], d: 'q'}]]}, o: ['Half a beat', '1 beat', '2 beats', '4 beats'], a: 1}]}}]},
    {id: 305, title: 'Read and play: Ode to Joy', cards: [
      {say: 'Your first tune from notation: the opening of Beethoven\'s Ode to Joy. It stays inside right-hand C position, so every finger keeps its own key. The dot after one note makes it half as long again.', staff: odeStaff, hear: ODE.map(o => o[0])},
      {say: 'Play it on your keyboard. The numbers on the keys are fingers, and the note being played is highlighted on the staff.',
       staff: odeStaff, task: {type: 'play', bpm: 72, seq: ODE.map(o => ({n: [{m: o[0], f: o[2], h: 0}], d: BEATS[o[1]]}))}}]}]},

  {unit: 'Scales', lessons: [
    {id: 401, title: 'Half steps and whole steps', cards: [
      {say: 'A half step is the distance to the very next key, black or white. A whole step is two half steps, so there is always one key in between.', keys: {lo: 60, hi: 83, lit: [[60, 'ok', 'C'], [61, 'r', 'half'], [62, 'l', 'whole']]}},
      {say: 'Half step or whole step?', task: {type: 'choice', qs: [
        {q: 'From C to D', keys: {lo: 60, hi: 83, lit: lit([60, 62], 'ok')}, o: ['Half step', 'Whole step'], a: 1},
        {q: 'From E to F', keys: {lo: 60, hi: 83, lit: lit([64, 65], 'ok')}, o: ['Half step', 'Whole step'], a: 0},
        {q: 'From F♯ to G', keys: {lo: 60, hi: 83, lit: lit([66, 67], 'ok')}, o: ['Half step', 'Whole step'], a: 0},
        {q: 'From A to B', keys: {lo: 60, hi: 83, lit: lit([69, 71], 'ok')}, o: ['Half step', 'Whole step'], a: 1},
        {q: 'From B to C', keys: {lo: 60, hi: 83, lit: lit([71, 72], 'ok')}, o: ['Half step', 'Whole step'], a: 0}]}},
      {say: 'Every major scale follows the same pattern of steps: whole, whole, half, whole, whole, whole, half. Start on C and the pattern lands on white keys only.',
       keys: {lo: 60, hi: 83, lit: lit([60, 62, 64, 65, 67, 69, 71, 72], 'ok')}, hear: [60, 62, 64, 65, 67, 69, 71, 72]}]},
    {id: 402, title: 'C major scale, right hand', cards: [
      {say: 'The scale has eight notes and you have five fingers. So after finger 3 plays E, the thumb tucks under the hand and plays F. Going up: 1 2 3, then 1 2 3 4 5.', task: {type: 'play', bpm: 60, seq: run(0, [60, 62, 64, 65, 67, 69, 71, 72], [1, 2, 3, 1, 2, 3, 4, 5])}},
      {say: 'Coming down: 5 4 3 2 1, then finger 3 crosses over the thumb onto E, and 2 1 finish.', task: {type: 'play', bpm: 60, seq: run(0, [72, 71, 69, 67, 65, 64, 62, 60], [5, 4, 3, 2, 1, 3, 2, 1])}},
      {say: 'Now up and down without stopping.', task: {type: 'play', bpm: 60, seq: [...run(0, [60, 62, 64, 65, 67, 69, 71, 72], [1, 2, 3, 1, 2, 3, 4, 5]), ...run(0, [71, 69, 67, 65, 64, 62, 60], [4, 3, 2, 1, 3, 2, 1])]}}]},
    {id: 403, title: 'C major scale, left hand', cards: [
      {say: 'The left hand mirrors it. Going up: 5 4 3 2 1, then finger 3 crosses over the thumb onto A, and 2 1 finish.', task: {type: 'play', bpm: 60, seq: run(1, [48, 50, 52, 53, 55, 57, 59, 60], [5, 4, 3, 2, 1, 3, 2, 1])}},
      {say: 'Coming down: 1 2 3, then the thumb tucks under onto G, and 1 2 3 4 5 finish.', task: {type: 'play', bpm: 60, seq: run(1, [60, 59, 57, 55, 53, 52, 50, 48], [1, 2, 3, 1, 2, 3, 4, 5])}}]},
    {id: 404, title: 'G major and F major', cards: [
      {say: 'G major is the same step pattern starting on G. To keep the pattern, the seventh note has to be F sharp. The fingering is the same as C major.', task: {type: 'play', bpm: 60, seq: run(0, [67, 69, 71, 72, 74, 76, 78, 79], [1, 2, 3, 1, 2, 3, 4, 5])}},
      {say: 'F major needs one black key too: B flat, the black key just left of B. Because of where it falls, the right hand plays 1 2 3 4, tucks the thumb under, then 1 2 3 4.',
       task: {type: 'play', bpm: 60, labels: {70: 'B♭'}, seq: run(0, [65, 67, 69, 70, 72, 74, 76, 77], [1, 2, 3, 4, 1, 2, 3, 4])}}]},
    {id: 405, title: 'A minor, the key of Für Elise', cards: [
      {say: 'Minor scales sound darker. A natural minor uses the same white keys as C major but starts and ends on A. Für Elise is in A minor. Right hand, same fingering as C major.', task: {type: 'play', bpm: 60, seq: run(0, [57, 59, 60, 62, 64, 65, 67, 69], [1, 2, 3, 1, 2, 3, 4, 5])}},
      {say: 'Left hand, an octave lower.', task: {type: 'play', bpm: 60, seq: run(1, [45, 47, 48, 50, 52, 53, 55, 57], [5, 4, 3, 2, 1, 3, 2, 1])}}]}]},

  {unit: 'Chords', lessons: [
    {id: 501, title: 'Your first chord', cards: [
      {say: 'A chord is several notes played together. The basic kind is a triad: play a key, skip one, play, skip one, play. Starting on C that gives C E G, the C major chord.', keys: {names: true, lit: lit([60, 64, 67], 'r')}, hear: [[60, 64, 67]]},
      {say: 'Right hand: fingers 1 3 5, all three keys down at the same moment. Play it four times.', task: {type: 'play', bpm: 50, seq: [0, 1, 2, 3].map(() => chord(0, [60, 64, 67], [1, 3, 5]))}},
      {say: 'The left hand plays the same chord an octave lower with fingers 5 3 1.', task: {type: 'play', bpm: 50, seq: [0, 1, 2, 3].map(() => chord(1, [48, 52, 55], [5, 3, 1]))}}]},
    {id: 502, title: 'Major and minor', cards: [
      {say: 'Lower the middle note of a major chord by a half step and it turns minor. C E G is C major. C E♭ G is C minor. Hear it plays one, then the other.', keys: {names: true, lit: [[60, 'r', 'C'], [64, 'r', 'E'], [63, 'l', 'E♭'], [67, 'r', 'G']]}, hear: [[60, 64, 67], [60, 63, 67]]},
      {say: 'The A minor chord needs only white keys: A C E.', keys: {names: true, lit: lit([57, 60, 64], 'l')}, hear: [[57, 60, 64]]},
      {say: 'Listen to each chord and decide.', task: {type: 'majMin', rounds: 6}}]},
    {id: 503, title: 'C, F and G', cards: [
      {say: 'Three chords do most of the work in the key of C: C major, F major and G major. Each one is the same hand shape moved to a new starting key.', keys: {lo: 60, hi: 83, names: true, lit: [...lit([60, 64, 67], 'r'), ...lit([65, 69, 72], 'l'), ...lit([71, 74], 'ok')]}, hear: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]]},
      {say: 'Play C, F, G, then back to C. Keep the 1 3 5 shape and move the whole hand.', task: {type: 'play', bpm: 44, seq: [chord(0, [60, 64, 67], [1, 3, 5]), chord(0, [65, 69, 72], [1, 3, 5]), chord(0, [67, 71, 74], [1, 3, 5]), chord(0, [60, 64, 67], [1, 3, 5])]}}]},
    {id: 504, title: 'Broken chords: what your songs are made of', cards: [
      {say: 'Play a chord one note at a time and it is a broken chord. The opening of the Moonlight Sonata is exactly that: G♯, C♯, E, over and over. Those are the three notes of the C♯ minor chord.',
       task: {type: 'play', bpm: 96, seq: run(0, [56, 61, 64, 56, 61, 64, 56, 61, 64, 56, 61, 64], null)}},
      {say: 'Für Elise does the same with the A minor chord, shared between the hands: the left hand plays A E A, and the right hand answers C E A.',
       task: {type: 'play', bpm: 96, seq: [...run(1, [45, 52, 57], [5, 2, 1]), ...run(0, [60, 64, 69], [1, 2, 5])]}}]}]}
];
export const LESSONS = COURSE.flatMap(u => u.lessons);
