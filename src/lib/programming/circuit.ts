// Circuit timer maths: where the clock is, and a one-line summary.
import type { Circuit } from "@/lib/programming/types";

export function circuitSummary(c: Circuit, stations: number): string {
  const st = `${stations} exercise${stations === 1 ? "" : "s"}`;
  switch (c.mode) {
    case "rounds":
      return `${c.rounds ?? "?"} rounds · ${st}`;
    case "amrap":
      return `AMRAP ${c.minutes ?? "?"} min · ${st}`;
    case "emom":
      return `EMOM ${c.minutes ?? "?"} min · ${st}, one per minute`;
    case "interval":
      return `${c.rounds ?? "?"} rounds · ${c.work_sec ?? "?"}s on / ${c.rest_sec ?? 0}s off · ${st}`;
  }
}

export const fmt = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

export type Phase = { label: string; station: string | null; left: number | null; tone: "work" | "rest" | "idle" | "done"; round: number; total: number | null };

/** Where the clock is for a given elapsed time. */
export function phaseAt(c: Circuit, names: string[], elapsed: number, roundsDone: number): Phase {
  const n = Math.max(1, names.length);
  if (c.mode === "rounds") {
    const total = c.rounds ?? null;
    const done = total != null && roundsDone >= total;
    return { label: done ? "All rounds done" : `Round ${roundsDone + 1}${total ? ` of ${total}` : ""}`, station: null, left: null, tone: done ? "done" : "work", round: roundsDone, total };
  }
  if (c.mode === "amrap") {
    const len = (c.minutes ?? 0) * 60;
    const left = len - elapsed;
    return { label: left <= 0 ? "Time" : `Round ${roundsDone + 1}`, station: null, left, tone: left <= 0 ? "done" : "work", round: roundsDone, total: null };
  }
  if (c.mode === "emom") {
    const mins = c.minutes ?? 0;
    const minute = Math.floor(elapsed / 60);
    if (minute >= mins) return { label: "Time", station: null, left: 0, tone: "done", round: mins, total: mins };
    return { label: `Minute ${minute + 1} of ${mins}`, station: names[minute % n] ?? null, left: 60 - (elapsed % 60), tone: "work", round: minute, total: mins };
  }
  // interval
  const work = c.work_sec ?? 30;
  const rest = c.rest_sec ?? 0;
  const slot = work + rest;
  const rounds = c.rounds ?? 1;
  const idx = Math.floor(elapsed / slot);
  if (idx >= rounds * n) return { label: "All rounds done", station: null, left: 0, tone: "done", round: rounds, total: rounds };
  const into = elapsed - idx * slot;
  const station = names[idx % n] ?? null;
  const round = Math.floor(idx / n);
  const isWork = into < work;
  return {
    label: `Round ${round + 1} of ${rounds}`,
    station: isWork ? station : `Next: ${names[(idx + 1) % n] ?? ""}`,
    left: isWork ? work - into : slot - into,
    tone: isWork ? "work" : "rest",
    round,
    total: rounds,
  };
}

