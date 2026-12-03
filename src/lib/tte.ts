// Staged time-to-exhaustion test (Assault Bike, cadence-led).
// Structured warm-up, then stages that add a set RPM each stage until the athlete
// can't hold the target. Default (coach's choice): 60 RPM, +10 RPM every 2 min.
// Research favours 1-min stages and an 8–12 min test (Buchfuhrer 1983; Campos et al.
// 2025, Clinics); the coach can switch to that in the protocol editor.
// Pure: unit-tested.

export interface WarmupStep {
  s: number; // seconds
  rpm: number; // target cadence
  label: string;
}
export interface TteProtocol {
  warmup: WarmupStep[];
  start_rpm: number;
  step_rpm: number;
  stage_s: number;
  /** Test ends when cadence falls this far below target ... */
  drop_rpm: number;
  /** ... for this many seconds (or the athlete stops). */
  drop_s: number;
}

const pickups = (n: number) =>
  Array.from({ length: n }, () => [
    { s: 10, rpm: 70, label: "Pick-up: fast" },
    { s: 20, rpm: 40, label: "Easy" },
  ]).flat();

export const DEFAULT_TTE: TteProtocol = {
  warmup: [
    { s: 120, rpm: 40, label: "Easy spin, RPE 2–3" },
    { s: 90, rpm: 50, label: "Steady, RPE 4" },
    ...pickups(3),
    { s: 60, rpm: 40, label: "Settle and breathe" },
  ],
  start_rpm: 60,
  step_rpm: 10,
  stage_s: 120,
  drop_rpm: 5,
  drop_s: 10,
};

export const warmupSeconds = (p: TteProtocol) => p.warmup.reduce((a, w) => a + w.s, 0);

export type TtePhase =
  | { kind: "warmup"; index: number; step: WarmupStep; left: number; next: WarmupStep | null; totalLeft: number }
  | { kind: "stage"; stage: number; rpm: number; left: number; nextRpm: number; testSeconds: number };

/** Where the clock is, `elapsed` seconds after pressing start (warm-up included). */
export function phaseAt(p: TteProtocol, elapsed: number): TtePhase {
  let t = elapsed;
  const wu = warmupSeconds(p);
  if (t < wu) {
    for (let i = 0; i < p.warmup.length; i++) {
      const w = p.warmup[i];
      if (t < w.s) return { kind: "warmup", index: i, step: w, left: w.s - t, next: p.warmup[i + 1] ?? null, totalLeft: wu - elapsed };
      t -= w.s;
    }
  }
  const testSeconds = elapsed - wu;
  const stageIdx = Math.floor(testSeconds / p.stage_s);
  const rpm = p.start_rpm + stageIdx * p.step_rpm;
  return { kind: "stage", stage: stageIdx + 1, rpm, left: p.stage_s - (testSeconds - stageIdx * p.stage_s), nextRpm: rpm + p.step_rpm, testSeconds };
}

/**
 * Results from the test time (warm-up excluded). Peak cadence is interpolated within the
 * final stage, like Kuipers et al. (1985) do for peak power:
 * last completed stage + (time into final stage / stage length) × step.
 */
export function tteResult(p: TteProtocol, testSeconds: number) {
  const s = Math.max(0, Math.round(testSeconds));
  const completed = Math.floor(s / p.stage_s);
  const into = s - completed * p.stage_s;
  const lastDone = completed > 0 ? p.start_rpm + (completed - 1) * p.step_rpm : null;
  // Kuipers: last completed stage + the fraction of the next step. Failing inside stage 1 = start cadence.
  const peak = lastDone == null ? p.start_rpm : lastDone + (into / p.stage_s) * p.step_rpm;
  return {
    tte_s: s,
    final_stage: completed + (into > 0 ? 1 : 0),
    stages_completed: completed,
    peak_rpm: Math.round(peak * 10) / 10,
  };
}

export const mmss = (sec: number) => {
  const t = Math.max(0, Math.round(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** Validate a protocol the coach saved (keeps the app safe from bad numbers). */
export function cleanProtocol(x: unknown): TteProtocol {
  const p = (x && typeof x === "object" ? x : {}) as Partial<TteProtocol>;
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && v >= lo && v <= hi ? v : d);
  const warmup = Array.isArray(p.warmup)
    ? p.warmup
        .filter((w) => w && typeof w.s === "number" && typeof w.rpm === "number")
        .slice(0, 20)
        .map((w) => ({ s: n(w.s, 5, 900, 60), rpm: n(w.rpm, 20, 150, 40), label: String(w.label ?? "").slice(0, 60) || "Warm-up" }))
    : DEFAULT_TTE.warmup;
  return {
    warmup,
    start_rpm: n(p.start_rpm, 20, 150, DEFAULT_TTE.start_rpm),
    step_rpm: n(p.step_rpm, 1, 20, DEFAULT_TTE.step_rpm),
    stage_s: n(p.stage_s, 30, 300, DEFAULT_TTE.stage_s),
    drop_rpm: n(p.drop_rpm, 1, 20, DEFAULT_TTE.drop_rpm),
    drop_s: n(p.drop_s, 3, 30, DEFAULT_TTE.drop_s),
  };
}
