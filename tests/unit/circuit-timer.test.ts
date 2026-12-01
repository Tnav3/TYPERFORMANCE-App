import { describe, it, expect } from "vitest";
import { phaseAt, circuitSummary } from "@/lib/programming/circuit";

const names = ["Burpee", "Swing", "Row"];
describe("circuit timer phases", () => {
  it("intervals: work then rest per station, rounds roll over", () => {
    const c = { mode: "interval" as const, rounds: 2, work_sec: 40, rest_sec: 20 };
    expect(phaseAt(c, names, 0, 0)).toMatchObject({ tone: "work", station: "Burpee", left: 40, round: 0 });
    expect(phaseAt(c, names, 45, 0)).toMatchObject({ tone: "rest", station: "Next: Swing", left: 15 });
    expect(phaseAt(c, names, 180, 0)).toMatchObject({ tone: "work", station: "Burpee", round: 1, label: "Round 2 of 2" });
    expect(phaseAt(c, names, 360, 0)).toMatchObject({ tone: "done", round: 2 });
  });
  it("EMOM: one station a minute", () => {
    const c = { mode: "emom" as const, minutes: 6 };
    expect(phaseAt(c, names, 61, 0)).toMatchObject({ station: "Swing", left: 59, label: "Minute 2 of 6" });
    expect(phaseAt(c, names, 360, 0)).toMatchObject({ tone: "done" });
  });
  it("AMRAP counts down; rounds come from taps", () => {
    const c = { mode: "amrap" as const, minutes: 12 };
    expect(phaseAt(c, names, 60, 4)).toMatchObject({ left: 660, label: "Round 5", tone: "work" });
    expect(phaseAt(c, names, 720, 7).tone).toBe("done");
  });
  it("summaries read naturally", () => {
    expect(circuitSummary({ mode: "interval", rounds: 3, work_sec: 40, rest_sec: 20 }, 3)).toBe("3 rounds · 40s on / 20s off · 3 exercises");
    expect(circuitSummary({ mode: "amrap", minutes: 12 }, 1)).toBe("AMRAP 12 min · 1 exercise");
  });
});
