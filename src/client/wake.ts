/** Pressing a controller does not count as using the phone, so its screen could switch off in the middle of a test. */
let lock: WakeLockSentinel | null = null;
let wanted = false;

async function hold() {
  if (!wanted || lock || document.hidden || !('wakeLock' in navigator)) return;
  try {
    const got = await navigator.wakeLock.request('screen');
    got.addEventListener('release', () => {
      if (lock === got) lock = null;
    });
    if (wanted) lock = got;
    else void got.release();
  } catch {
    // Saving power is the browser's right. The test still works, and starts the current part again if the page is hidden.
  }
}
export function keepAwake(on: boolean) {
  wanted = on;
  if (on) void hold();
  else {
    void lock?.release().catch(() => {});
    lock = null;
  }
}
// The browser lets go of it whenever the page is hidden.
document.addEventListener('visibilitychange', () => void hold());
