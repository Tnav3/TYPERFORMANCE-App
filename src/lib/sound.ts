// Beeps that work on iPhones too: iOS only lets a page play sound from an AudioContext
// that was started inside a tap, so call unlockAudio() from a tap first.
let ctx: AudioContext | null = null;

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx?.state === "suspended") void ctx.resume();
  } catch {
    /* no sound on this device */
  }
}

export function beep(hz = 880, ms = 180, vol = 0.18) {
  try {
    if (ctx && ctx.state === "running") {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = hz;
      g.gain.value = vol;
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + ms / 1000);
    }
  } catch {
    /* no sound */
  }
  try {
    navigator.vibrate?.(ms); // Android; iPhones ignore it
  } catch {
    /* no buzz */
  }
}

/** Keep the screen on while `active`; re-asks when the page comes back into view. */
export function keepAwake(): () => void {
  type Lock = { release: () => Promise<void> };
  const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Lock> } };
  if (!nav.wakeLock) return () => {};
  let lock: Lock | null = null;
  let stopped = false;
  const ask = async () => {
    if (stopped || document.visibilityState !== "visible") return;
    try {
      lock = await nav.wakeLock!.request("screen");
    } catch {
      /* refused (battery saver etc.) */
    }
  };
  void ask();
  document.addEventListener("visibilitychange", ask);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", ask);
    lock?.release().catch(() => {});
  };
}
