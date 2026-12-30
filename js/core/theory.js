// Note names and keyboard geometry shared by everything else. Notes are MIDI numbers: 60 is middle C.
export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const name = m => NAMES[((m % 12) + 12) % 12];
export const isBlack = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
export const HAND = {r: 0, l: 1};
export const handWord = h => (h === 0 || h === 'r' ? 'right hand' : h === 1 || h === 'l' ? 'left hand' : 'both hands');
/** Where a key sits, in words. */
export function whereIs(m) {
  if (m === 60) return 'middle C';
  const oct = Math.floor(m / 12) - 5, n = oct >= 0 ? oct : -oct - 1, words = ['', 'one octave', 'two octaves', 'three octaves', 'four octaves'][n];
  if (!n) return `the ${name(m)} just ${oct < 0 ? 'below' : 'above'} middle C`;
  return `the ${name(m)} ${words} ${oct < 0 ? 'lower than the one just below' : 'higher than the one just above'} middle C`;
}
/** Whole-octave key window that covers the given notes, at least `min` keys wide, inside [lo, hi]. */
export function keyWindow(midis, lo = 36, hi = 96, min = 24) {
  let a = Math.floor(Math.min(...midis) / 12) * 12, b = Math.floor(Math.max(...midis) / 12) * 12 + 11;
  while (b - a + 1 < min) { if (b + 12 <= hi + 11) b += 12; else a -= 12; }
  if (Math.max(...midis) === hi) b = hi;
  return {lo: Math.max(a, Math.min(lo, Math.min(...midis))), hi: Math.min(b, Math.max(hi, Math.max(...midis)))};
}
