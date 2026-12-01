"use client";
// Full-screen circuit timer: rounds (stopwatch + round counter), AMRAP (countdown + rounds),
// EMOM (minute by minute, station by station) and intervals (work / rest per station).
// Keeps the screen awake, beeps and buzzes on every change. The rounds count is saved
// when the client finishes or closes it.
import { useCallback, useEffect, useRef, useState } from "react";
import { Bluetooth, HeartPulse, Minus, Pause, Play, Plus, RotateCcw, X } from "lucide-react";
import { ageOn, keytelKcalPerMin, parseHeartRate, resolveHrMax, ZONE_BG, zoneFor } from "@/lib/programming/heart-rate";
import type { Circuit } from "@/lib/programming/types";
import { circuitSummary, fmt, phaseAt } from "@/lib/programming/circuit";
export { circuitSummary } from "@/lib/programming/circuit";

function beep(ctx: AudioContext | null, hz = 880, ms = 180) {
  try {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = hz;
    g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + ms / 1000);
  } catch {
    /* no sound */
  }
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* no buzz */
  }
}

export function CircuitTimer({
  circuit,
  names,
  initialRounds,
  onClose,
  bg,
  children,
  body,
}: {
  circuit: Circuit;
  names: string[];
  initialRounds: number | null;
  onClose: (rounds: number) => void;
  /** Override background (heart-rate zone colour) */
  bg?: string | null;
  /** Extra panel */
  children?: React.ReactNode;
  /** For live heart-rate zones and the calorie estimate */
  body?: { kg: number | null; birthday: string | null; sex: "male" | "female" | null };
}) {
  const hr = useHeartRate();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [rounds, setRounds] = useState(initialRounds ?? 0);
  const startRef = useRef<number | null>(null);
  const baseRef = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const lastKey = useRef("");
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  // Tick
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (startRef.current != null) setElapsed(baseRef.current + (Date.now() - startRef.current) / 1000);
    }, 200);
    return () => clearInterval(t);
  }, [running]);

  // Keep the screen on while it's open
  useEffect(() => {
    (async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        wake.current = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        /* not supported */
      }
    })();
    return () => {
      wake.current?.release().catch(() => {});
    };
  }, []);

  const ph = phaseAt(circuit, names, Math.floor(elapsed), rounds);

  // Heart-rate zone and calories (Keytel 2005), from the HR Zones tool's saved max / resting HR
  const [hrIn, setHrIn] = useState<{ hrMax: number | null; rest: number | null; age: number | null }>({ hrMax: null, rest: null, age: null });
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("typ-hr-inputs") ?? "{}");
      const n = (x: unknown) => (x === "" || x == null || !Number.isFinite(Number(x)) ? null : Number(x));
      setHrIn({ hrMax: n(v.hrMax), rest: n(v.rest), age: n(v.age) });
    } catch {
      /* none saved */
    }
  }, []);
  const age = ageOn(body?.birthday, new Date()) ?? hrIn.age;
  const hrMax = resolveHrMax(hrIn.hrMax, age);
  const zone = hr.bpm && hrMax ? zoneFor(hr.bpm, hrMax, hrIn.rest) : null;
  const [kcal, setKcal] = useState(0);
  const canKcal = !!(body?.kg && body.sex && age);
  useEffect(() => {
    if (!running || !hr.bpm || !canKcal) return;
    const t = setInterval(() => setKcal((k) => k + keytelKcalPerMin(hr.bpm!, body!.kg!, age!, body!.sex!) / 60), 1000);
    return () => clearInterval(t);
  }, [running, hr.bpm, canKcal, body, age]);
  const autoRounds = circuit.mode === "emom" || circuit.mode === "interval";
  const shownRounds = autoRounds ? ph.round : rounds;

  // Beep on every phase change, count down the last 3 seconds
  useEffect(() => {
    if (!running) return;
    const key = `${ph.label}|${ph.station}|${ph.tone}`;
    if (lastKey.current && key !== lastKey.current) beep(audio.current, ph.tone === "rest" ? 520 : ph.tone === "done" ? 1200 : 880, ph.tone === "done" ? 600 : 220);
    lastKey.current = key;
    if (ph.left != null && ph.left > 0 && ph.left <= 3 && Math.abs(ph.left - Math.round(ph.left)) < 0.21) beep(audio.current, 660, 80);
    if (ph.tone === "done" && circuit.mode !== "rounds") {
      setRunning(false);
      baseRef.current = elapsed;
      startRef.current = null;
    }
  }, [ph.label, ph.station, ph.tone, ph.left, running, circuit.mode, elapsed]);

  const toggle = () => {
    if (!audio.current) {
      try {
        audio.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      } catch {
        /* no audio */
      }
    }
    if (running) {
      baseRef.current = elapsed;
      startRef.current = null;
      setRunning(false);
    } else {
      startRef.current = Date.now();
      setRunning(true);
    }
  };
  const reset = () => {
    setRunning(false);
    startRef.current = null;
    baseRef.current = 0;
    setElapsed(0);
    lastKey.current = "";
    if (!autoRounds) setRounds(0);
  };
  const close = useCallback(() => onClose(autoRounds ? ph.round : rounds), [onClose, autoRounds, ph.round, rounds]);

  const toneBg = ph.tone === "rest" ? "bg-sky-900" : ph.tone === "done" ? "bg-emerald-900" : running ? "bg-neutral-900" : "bg-neutral-950";
  return (
    <div role="dialog" aria-modal="true" aria-label="Circuit timer" className={`fixed inset-0 z-[60] flex flex-col text-white transition-colors duration-500 ${bg ?? (zone ? ZONE_BG[zone.zone] : toneBg)}`}>
      <div className="flex items-center justify-between p-4">
        <p className="text-sm font-black uppercase tracking-widest opacity-80">{circuitSummary(circuit, names.length)}</p>
        <button onClick={close} className="grid size-11 place-items-center rounded-full bg-white/10" aria-label="Close timer and save rounds">
          <X size={22} />
        </button>
      </div>
      {children}
      <div className="mx-4 flex flex-wrap items-center gap-3 rounded-2xl bg-black/25 px-4 py-2">
        {hr.bpm ? (
          <>
            <HeartPulse size={22} className="animate-pulse" />
            <span className="text-3xl font-black tabular-nums">{hr.bpm}</span>
            <span className="text-xs uppercase opacity-80">bpm</span>
            {zone && (
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-black">
                Zone {zone.zone} · {zone.name} · {zone.pct}%
              </span>
            )}
            {canKcal && <span className="ml-auto text-sm font-bold">~{Math.round(kcal)} kcal</span>}
          </>
        ) : hr.supported ? (
          <button onClick={hr.connect} className="flex min-h-10 items-center gap-2 text-sm font-bold">
            <Bluetooth size={18} /> {hr.status === "connecting" ? "Connecting…" : "Connect heart-rate strap"}
          </button>
        ) : (
          <p className="text-xs opacity-80">Live heart rate works in Chrome on Android or a computer, with a Bluetooth chest strap (Polar, Garmin, Wahoo).</p>
        )}
        {hr.error && <p className="w-full text-xs text-red-200">{hr.error}</p>}
        {hr.bpm && !hrMax && <p className="w-full text-xs opacity-80">Add your birthday in your profile (or your max HR in the HR Zones tool) to see zones.</p>}
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-xl font-black uppercase tracking-wide opacity-90">{ph.label}</p>
        {ph.station && <p className="text-3xl font-black">{ph.station}</p>}
        <p className="font-mono text-[22vw] font-black leading-none tabular-nums sm:text-9xl">
          {ph.left != null ? fmt(ph.left) : fmt(elapsed)}
        </p>
        {ph.tone === "rest" && <p className="text-lg font-bold uppercase tracking-widest">Rest</p>}
        {circuit.mode === "rounds" && !names.length ? null : circuit.mode === "rounds" && (
          <ul className="mt-2 space-y-0.5 text-sm opacity-80">{names.map((n, i) => <li key={i}>{n}</li>)}</ul>
        )}
      </div>
      <div className="space-y-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-center gap-4">
          {!autoRounds && (
            <button onClick={() => setRounds((r) => Math.max(0, r - 1))} className="grid size-12 place-items-center rounded-full bg-white/10" aria-label="One round less">
              <Minus size={20} />
            </button>
          )}
          <p className="min-w-32 text-center">
            <span className="block text-5xl font-black tabular-nums">{shownRounds}</span>
            <span className="text-xs uppercase tracking-widest opacity-70">rounds done</span>
          </p>
          {!autoRounds && (
            <button onClick={() => setRounds((r) => r + 1)} className="grid size-16 place-items-center rounded-full bg-white text-black" aria-label="Round done">
              <Plus size={28} />
            </button>
          )}
        </div>
        <div className="flex gap-3">
          <button onClick={reset} className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-white/10 font-bold">
            <RotateCcw size={18} /> Reset
          </button>
          <button onClick={toggle} className="flex min-h-14 flex-[2] items-center justify-center gap-2 rounded-2xl bg-white font-black text-black">
            {running ? <Pause size={20} /> : <Play size={20} />} {running ? "Pause" : elapsed > 0 ? "Resume" : "Start"}
          </button>
        </div>
        <button onClick={close} className="w-full py-2 text-sm font-bold underline opacity-80">
          Finish and save {shownRounds} round{shownRounds === 1 ? "" : "s"}
        </button>
      </div>
    </div>
  );
}

type BtChar = { value?: DataView; startNotifications: () => Promise<unknown>; addEventListener: (t: string, f: (e: Event) => void) => void };
type BtDevice = {
  name?: string;
  gatt?: { connected: boolean; connect: () => Promise<{ getPrimaryService: (s: string) => Promise<{ getCharacteristic: (c: string) => Promise<BtChar> }> }>; disconnect: () => void };
  addEventListener: (t: string, f: () => void) => void;
};

/** Bluetooth heart-rate strap (standard Heart Rate service). Chrome on Android / desktop only. */
function useHeartRate() {
  const [bpm, setBpm] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "on">("idle");
  const [error, setError] = useState<string | null>(null);
  const dev = useRef<BtDevice | null>(null);
  const supported = typeof navigator !== "undefined" && "bluetooth" in navigator;

  const connect = useCallback(async () => {
    setError(null);
    setStatus("connecting");
    try {
      const bt = (navigator as unknown as { bluetooth: { requestDevice: (o: unknown) => Promise<BtDevice> } }).bluetooth;
      const d = await bt.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      dev.current = d;
      d.addEventListener("gattserverdisconnected", () => {
        setBpm(null);
        setStatus("idle");
        setError("Heart-rate strap disconnected. Tap to reconnect.");
      });
      const server = await d.gatt!.connect();
      const svc = await server.getPrimaryService("heart_rate");
      const ch = await svc.getCharacteristic("heart_rate_measurement");
      ch.addEventListener("characteristicvaluechanged", (e) => {
        const v = (e.target as unknown as BtChar).value;
        if (v) setBpm(parseHeartRate(v));
      });
      await ch.startNotifications();
      setStatus("on");
    } catch (e) {
      setStatus("idle");
      const msg = e instanceof Error ? e.message : "";
      if (!/cancel/i.test(msg)) setError("Couldn't connect. Wet the strap, put it on and try again.");
    }
  }, []);

  useEffect(() => () => {
    try {
      if (dev.current?.gatt?.connected) dev.current.gatt.disconnect();
    } catch {
      /* already gone */
    }
  }, []);

  return { bpm, status, error, supported, connect };
}
