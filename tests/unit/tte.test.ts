import { describe, it, expect } from "vitest";
import { DEFAULT_TTE, phaseAt, tteResult, warmupSeconds, cleanProtocol } from "@/lib/tte";

const p = DEFAULT_TTE;
describe("staged TTE (Assault Bike, cadence)", () => {
  it("runs the structured warm-up, then 1-min stages adding 5 RPM", () => {
    expect(warmupSeconds(p)).toBe(360);
    expect(phaseAt(p, 0)).toMatchObject({ kind: "warmup", index: 0, left: 120 });
    expect(phaseAt(p, 215)).toMatchObject({ kind: "warmup", step: { label: "Pick-up: fast", rpm: 70 } });
    expect(phaseAt(p, 360)).toMatchObject({ kind: "stage", stage: 1, rpm: 50, left: 60, nextRpm: 55 });
    expect(phaseAt(p, 360 + 125)).toMatchObject({ kind: "stage", stage: 3, rpm: 60, left: 55 });
  });
  it("results: time, stage reached and interpolated peak cadence", () => {
    expect(tteResult(p, 9 * 60 + 30)).toEqual({ tte_s: 570, final_stage: 10, stages_completed: 9, peak_rpm: 92.5 });
    expect(tteResult(p, 600)).toEqual({ tte_s: 600, final_stage: 10, stages_completed: 10, peak_rpm: 95 });
  });
  it("cleans a saved protocol", () => {
    expect(cleanProtocol({ start_rpm: 999, step_rpm: 4 })).toMatchObject({ start_rpm: 50, step_rpm: 4, stage_s: 60 });
  });
});

import { validateTestValues, headlineValue, derivedFor } from "@/lib/testing";
describe("TTE result as a test entry", () => {
  it("validates what the runner sends and shows it", () => {
    const vals: Record<string, string> = { tte_s: "570", final_stage: "10", peak_rpm: "92.5", start_rpm: "50", step_rpm: "5", stage_s: "60", end_rpe: "10", max_hr: "", peak_w: "" };
    const v = validateTestValues("assault_tte", { get: (k: string) => vals[k] ?? null } as unknown as FormData);
    expect(v.ok).toBe(true);
    const values = (v as { values: Record<string, number> }).values;
    expect(headlineValue("assault_tte", values)).toEqual({ value: 9.5, unit: "min to exhaustion" });
    expect(derivedFor("assault_tte", values, null).map((d) => d.value)).toEqual(["9:30", "10", "92.5 RPM", "50 RPM +5 every min"]);
  });
});

describe("TTE stage-1 stop", () => {
  it("reports the start cadence, not a fraction of it", async () => {
    const { tteResult, DEFAULT_TTE } = await import("@/lib/tte");
    expect(tteResult(DEFAULT_TTE, 4).peak_rpm).toBe(50);
  });
});
