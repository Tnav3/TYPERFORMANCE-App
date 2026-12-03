import { describe, it, expect } from "vitest";
import { DEFAULT_TTE, phaseAt, tteResult, warmupSeconds, cleanProtocol } from "@/lib/tte";

const p = DEFAULT_TTE;
describe("staged TTE (Assault Bike, cadence)", () => {
  it("runs the structured warm-up, then 2-min stages adding 10 RPM", () => {
    expect(warmupSeconds(p)).toBe(360);
    expect(phaseAt(p, 0)).toMatchObject({ kind: "warmup", index: 0, left: 120 });
    expect(phaseAt(p, 215)).toMatchObject({ kind: "warmup", step: { label: "Pick-up: fast", rpm: 70 } });
    expect(phaseAt(p, 360)).toMatchObject({ kind: "stage", stage: 1, rpm: 60, left: 120, nextRpm: 70 });
    expect(phaseAt(p, 360 + 125)).toMatchObject({ kind: "stage", stage: 2, rpm: 70, left: 115 });
  });
  it("results: time, stage reached and interpolated peak cadence", () => {
    expect(tteResult(p, 9 * 60 + 30)).toEqual({ tte_s: 570, final_stage: 5, stages_completed: 4, peak_rpm: 97.5 });
    expect(tteResult(p, 600)).toEqual({ tte_s: 600, final_stage: 5, stages_completed: 5, peak_rpm: 100 });
  });
  it("cleans a saved protocol", () => {
    expect(cleanProtocol({ start_rpm: 999, step_rpm: 4 })).toMatchObject({ start_rpm: 60, step_rpm: 4, stage_s: 120 });
  });
});

import { validateTestValues, headlineValue, derivedFor } from "@/lib/testing";
describe("TTE result as a test entry", () => {
  it("validates what the runner sends and shows it", () => {
    const vals: Record<string, string> = { tte_s: "570", final_stage: "5", peak_rpm: "97.5", start_rpm: "60", step_rpm: "10", stage_s: "120", end_rpe: "10", max_hr: "", peak_w: "" };
    const v = validateTestValues("assault_tte", { get: (k: string) => vals[k] ?? null } as unknown as FormData);
    expect(v.ok).toBe(true);
    const values = (v as { values: Record<string, number> }).values;
    expect(headlineValue("assault_tte", values)).toEqual({ value: 9.5, unit: "min to exhaustion" });
    expect(derivedFor("assault_tte", values, null).map((d) => d.value)).toEqual(["9:30", "5", "97.5 RPM", "60 RPM +10 every 2 min"]);
  });
});

describe("TTE stage-1 stop", () => {
  it("reports the start cadence, not a fraction of it", async () => {
    const { tteResult, DEFAULT_TTE } = await import("@/lib/tte");
    expect(tteResult(DEFAULT_TTE, 4).peak_rpm).toBe(60);
  });
});
