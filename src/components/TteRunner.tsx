"use client";
// Guided staged time-to-exhaustion test (Assault Bike, cadence-led). Works solo or with
// the coach running it in person: safety check → structured warm-up → 1-min stages with
// a target RPM → stop → results saved as a test entry (with the protocol used).
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bluetooth, HeartPulse, Square, X } from "lucide-react";
import { saveTestEntry } from "@/app/tests/actions";
import { mmss, phaseAt, tteResult, warmupSeconds, type TteProtocol } from "@/lib/tte";
import { useHeartRate } from "@/components/useHeartRate";

function beep(ctx: AudioContext | null, hz = 880, ms = 200) {
  try {
    if (ctx) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = hz;
      g.gain.value = 0.18;
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + ms / 1000);
    }
  } catch {
    /* no sound */
  }
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* no buzz */
  }
}

const SAFETY = [
  "No chest pain, dizziness or fainting with exercise, and I'm not unwell today",
  "No injury that hard cycling would aggravate",
];

export function TteRunner({
  protocol,
  athleteId,
  athleteName,
  bodyweight,
  inPerson,
  today,
}: {
  protocol: TteProtocol;
  athleteId: string | null; // set when the coach runs it for a client
  athleteName: string | null;
  bodyweight: number | null;
  inPerson: boolean;
  today: string;
}) {
  const [stage, setStage] = useState<"ready" | "running" | "done">("ready");
  const [checks, setChecks] = useState<boolean[]>([false, false, false]);
  const [elapsed, setElapsed] = useState(0);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  const [maxHr, setMaxHr] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const start = useRef<number | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const lastKey = useRef("");
  const hr = useHeartRate();
  const wu = warmupSeconds(protocol);

  // Clock
  useEffect(() => {
    if (stage !== "running") return;
    const t = setInterval(() => start.current != null && setElapsed((Date.now() - start.current) / 1000), 200);
    return () => clearInterval(t);
  }, [stage]);

  // Keep the screen on while testing
  useEffect(() => {
    if (stage !== "running") return;
    let lock: { release: () => Promise<void> } | null = null;
    (async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* not supported */
      }
    })();
    return () => {
      lock?.release().catch(() => {});
    };
  }, [stage]);

  // Max heart rate during the test (not the warm-up)
  useEffect(() => {
    if (stage === "running" && hr.bpm && elapsed >= wu) setMaxHr((m) => Math.max(m ?? 0, hr.bpm!));
  }, [hr.bpm, stage, elapsed, wu]);

  const ph = phaseAt(protocol, Math.floor(elapsed));

  // Beeps: every change of step/stage, and 3-2-1 before it
  useEffect(() => {
    if (stage !== "running") return;
    const key = ph.kind === "warmup" ? `w${ph.index}` : `s${ph.stage}`;
    if (lastKey.current && key !== lastKey.current) beep(audio.current, ph.kind === "stage" ? 1000 : 760, ph.kind === "stage" && ph.stage === 1 ? 700 : 260);
    lastKey.current = key;
    const left = Math.ceil(ph.left);
    if (left <= 3 && left >= 1 && Math.abs(ph.left - left) < 0.21) beep(audio.current, 620, 90);
  }, [ph, stage]);

  const begin = () => {
    try {
      audio.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    } catch {
      /* no audio */
    }
    start.current = Date.now();
    lastKey.current = "";
    setElapsed(0);
    setStage("running");
  };
  const stop = useCallback(() => {
    const t = (Date.now() - (start.current ?? Date.now())) / 1000;
    setStoppedAt(t);
    setStage("done");
  }, []);

  const testSec = stoppedAt != null ? Math.max(0, stoppedAt - wu) : 0;
  const res = tteResult(protocol, testSec);
  const stoppedInWarmup = stoppedAt != null && stoppedAt < wu;

  async function save(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setPending(true);
    setError(null);
    const fd = new FormData(ev.currentTarget);
    fd.set("test_key", "assault_tte");
    if (athleteId) fd.set("athlete_id", athleteId);
    fd.set("tte_s", String(res.tte_s));
    fd.set("final_stage", String(res.final_stage));
    fd.set("peak_rpm", String(res.peak_rpm));
    fd.set("start_rpm", String(protocol.start_rpm));
    fd.set("step_rpm", String(protocol.step_rpm));
    fd.set("stage_s", String(protocol.stage_s));
    const r = await saveTestEntry({}, fd);
    setPending(false);
    if (r.saved) setSaved(true);
    else setError(r.message ?? Object.values(r.errors ?? {})[0] ?? "Couldn't save. Check the numbers.");
  }

  const back = athleteId ? `/coach/athlete/${athleteId}/tests` : "/tests/assault_tte";
  const box = "min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-text focus:border-brand focus:outline-none";

  if (stage === "ready") {
    const need = inPerson ? 2 : 3;
    const ok = checks.slice(0, need).every(Boolean);
    return (
      <div className="space-y-4">
        {athleteName && <p className="rounded-xl bg-brand/10 px-3 py-2 text-sm font-bold">Running the test for {athleteName}</p>}
        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Warm-up · {mmss(wu)}</h2>
          <ol className="space-y-1 text-sm">
            {protocol.warmup
              .reduce<{ s: number; rpm: number; label: string; n: number }[]>((acc, w) => {
                const last = acc[acc.length - 1];
                if (last && last.label === w.label && last.rpm === w.rpm && last.s === w.s) last.n++;
                else acc.push({ ...w, n: 1 });
                return acc;
              }, [])
              .map((w, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{w.n > 1 ? `${w.n} × ` : ""}{w.label}</span>
                  <span className="shrink-0 text-muted">{w.s >= 60 ? mmss(w.s) : `${w.s}s`} · {w.rpm} RPM</span>
                </li>
              ))}
          </ol>
          <h2 className="mb-1 mt-4 text-xs font-semibold uppercase tracking-widest text-muted">Test</h2>
          <p className="text-sm">
            Start at <b>{protocol.start_rpm} RPM</b>, then <b>+{protocol.step_rpm} RPM every {protocol.stage_s % 60 === 0 ? (protocol.stage_s === 60 ? "minute" : `${protocol.stage_s / 60} minutes`) : `${protocol.stage_s} s`}</b>. Keep the console on RPM and hold the target.
          </p>
          <p className="mt-2 text-sm">
            <b>The test ends</b> when you can&apos;t stay within {protocol.drop_rpm} RPM of the target for {protocol.drop_s} seconds, or you choose to stop. Then tap <b>Stop</b>.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Before you start</h2>
          {[...SAFETY, inPerson ? null : "Someone knows I'm doing a max test, and my phone is within reach"].map((t, i) =>
            t ? (
              <label key={i} className="mb-2 flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={checks[i]}
                  onChange={(e) => setChecks((c) => c.map((x, j) => (j === i ? e.target.checked : x)))}
                  className="mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]"
                />
                {t}
              </label>
            ) : null,
          )}
          <p className="text-xs text-muted">If any of these aren&apos;t true, don&apos;t test today: message your coach. Stop straight away if you get chest pain, dizziness or feel unwell.</p>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-4">
          {hr.bpm ? (
            <p className="flex items-center gap-2 font-bold">
              <HeartPulse size={18} /> Heart rate connected · {hr.bpm} bpm
            </p>
          ) : hr.supported ? (
            <button onClick={hr.connect} className="flex min-h-11 items-center gap-2 text-sm font-bold">
              <Bluetooth size={18} /> {hr.status === "connecting" ? "Connecting…" : "Connect heart-rate strap (optional)"}
            </button>
          ) : (
            <p className="text-xs text-muted">No live heart rate on this phone. Note your max heart rate from your watch at the end if you wear one.</p>
          )}
          {hr.error && <p className="mt-1 text-xs text-brand">{hr.error}</p>}
        </section>

        <button
          onClick={begin}
          disabled={!ok}
          className="min-h-14 w-full rounded-2xl bg-brand text-lg font-black uppercase tracking-wide text-white disabled:opacity-40"
        >
          Start warm-up
        </button>
        <p className="text-center text-xs text-muted">Sound on: it beeps at every change and counts down the last 3 seconds.</p>
      </div>
    );
  }

  if (stage === "running") {
    const isWarm = ph.kind === "warmup";
    return (
      <div role="dialog" aria-modal="true" aria-label="Time to exhaustion test" className={`fixed inset-0 z-[60] flex flex-col text-white ${isWarm ? "bg-sky-950" : "bg-neutral-950"}`}>
        <div className="flex items-center justify-between p-4 text-sm font-bold uppercase tracking-widest opacity-80">
          <span>{isWarm ? `Warm-up · ${mmss(ph.totalLeft)} left` : `Test time ${mmss(ph.testSeconds)}`}</span>
          {hr.bpm && (
            <span className="flex items-center gap-1.5 normal-case tracking-normal">
              <HeartPulse size={16} className="animate-pulse" /> {hr.bpm} bpm
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <p className="text-xl font-black uppercase">{isWarm ? ph.step.label : `Stage ${ph.stage}`}</p>
          <p className="font-mono text-[28vw] font-black leading-none tabular-nums sm:text-[10rem]">{isWarm ? ph.step.rpm : ph.rpm}</p>
          <p className="text-lg font-bold uppercase tracking-widest opacity-80">RPM {isWarm ? "" : "· hold it"}</p>
          <p className="mt-4 font-mono text-5xl font-black tabular-nums">{mmss(ph.left)}</p>
          <p className="text-sm opacity-80">
            {isWarm ? (ph.next ? `Next: ${ph.next.label} · ${ph.next.rpm} RPM` : `Next: Stage 1 · ${protocol.start_rpm} RPM`) : `Next: ${ph.nextRpm} RPM`}
          </p>
          {!isWarm && (
            <p className="mt-2 max-w-xs text-xs opacity-70">
              Stop when you can&apos;t stay within {protocol.drop_rpm} RPM of the target for {protocol.drop_s} s.
            </p>
          )}
        </div>
        <div className="space-y-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button onClick={stop} className="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-xl font-black uppercase text-white">
            <Square size={20} fill="currentColor" /> {isWarm ? "Stop" : "Stop: can't hold it"}
          </button>
        </div>
      </div>
    );
  }

  // Done
  if (saved)
    return (
      <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 text-center">
        <p className="text-2xl font-black">Saved ✓</p>
        <p className="text-sm text-muted">
          {mmss(res.tte_s)} · stage {res.final_stage} · {res.peak_rpm} RPM peak
        </p>
        <Link href={back} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 font-black text-white">
          See results
        </Link>
      </div>
    );

  if (stoppedInWarmup)
    return (
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
        <p className="font-black">Stopped during the warm-up</p>
        <p className="text-sm text-muted">Nothing saved. If you stopped because you felt unwell, rest and let your coach know.</p>
        <div className="flex gap-2">
          <button onClick={() => setStage("ready")} className="min-h-11 flex-1 rounded-xl border border-line font-bold">
            Start again
          </button>
          <Link href={back} className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-line font-bold">
            <X size={16} className="mr-1" /> Leave
          </Link>
        </div>
      </div>
    );

  return (
    <form onSubmit={save} className="space-y-4">
      <section className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Time", mmss(res.tte_s)],
          ["Stage", String(res.final_stage)],
          ["Peak", `${res.peak_rpm} RPM`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-2xl border border-line bg-surface p-3">
            <p className="text-xs uppercase tracking-widest text-muted">{l}</p>
            <p className="text-xl font-black">{v}</p>
          </div>
        ))}
      </section>
      <p className="text-xs text-muted">Time counts from the start of stage 1 (warm-up not included).</p>
      {error && <p className="rounded-xl border border-brand/60 bg-brand/10 px-3 py-2 text-sm font-bold text-brand">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-bold">
          RPE at the end
          <input name="end_rpe" inputMode="decimal" defaultValue="10" className={box} />
        </label>
        <label className="text-sm font-bold">
          Max heart rate
          <input name="max_hr" inputMode="numeric" defaultValue={maxHr ?? ""} placeholder="bpm" className={box} />
        </label>
        <label className="text-sm font-bold">
          Peak watts (console)
          <input name="peak_w" inputMode="numeric" placeholder="optional" className={box} />
        </label>
        <label className="text-sm font-bold">
          Bodyweight
          <input name="bodyweight_kg" inputMode="decimal" defaultValue={bodyweight ?? ""} placeholder="kg" className={box} />
        </label>
      </div>
      <input type="hidden" name="tested_on" value={today} />
      <label className="block text-sm font-bold">
        Notes
        <input name="notes" maxLength={500} placeholder="e.g. legs went before breathing" className={box} />
      </label>
      <button disabled={pending} className="min-h-14 w-full rounded-2xl bg-brand text-lg font-black uppercase text-white disabled:opacity-60">
        {pending ? "Saving…" : "Save result"}
      </button>
      <button type="button" onClick={() => setStage("ready")} className="w-full py-2 text-sm text-muted underline">
        Discard and start again
      </button>
    </form>
  );
}
