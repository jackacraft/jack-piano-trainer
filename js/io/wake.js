// Keeps the screen on while you practise, where the browser allows it.
let lock = null, want = false;
const ask = async () => { if (!want || lock || document.visibilityState !== 'visible') return; try { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } catch { lock = null; } };
document.addEventListener('visibilitychange', ask);
export const wake = {on() { want = true; ask(); }, off() { want = false; lock?.release().catch(() => {}); lock = null; }, get held() { return !!lock; }};
