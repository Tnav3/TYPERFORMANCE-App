import { describe, it, expect } from "vitest";
import { validateCheckin } from "@/lib/logging-validation";
import { lowWellnessItems, wellnessFromItems } from "@/lib/scales";

const TODAY = "2026-11-08";
const f = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
const base = { week_start: "2026-11-02", niggle: "no" };

describe("wellness items (116)", () => {
  it("works out the overall 1–10 from the five 1–5 ratings", () => {
    expect(wellnessFromItems({ sleep: 5, energy: 5, soreness: 5, stress: 5, mood: 5 })).toBe(10);
    expect(wellnessFromItems({ sleep: 1, energy: 1, soreness: 1, stress: 1, mood: 1 })).toBe(2);
    expect(wellnessFromItems({ sleep: 4, energy: 3, soreness: 2, stress: 4, mood: 4 })).toBe(7); // 3.4 × 2 = 6.8
    expect(wellnessFromItems({ sleep: 4 })).toBeNull();
  });
  it("saves the items and derived overall; needs all five once any is given", () => {
    const r = validateCheckin(f({ ...base, sleep: "2", energy: "3", soreness: "2", stress: "4", mood: "4", wellness: "9" }), TODAY);
    expect(r.ok && r.data).toMatchObject({ wellness: 6, sleep: 2, energy: 3, soreness: 2, stress: 4, mood: 4 });
    const partial = validateCheckin(f({ ...base, sleep: "2" }), TODAY);
    expect(partial.ok).toBe(false);
    expect(!partial.ok && partial.errors.wellness).toMatch(/all five/);
    // An old check-in re-saved without items keeps working
    const old = validateCheckin(f({ ...base, wellness: "7" }), TODAY);
    expect(old.ok && old.data.wellness).toBe(7);
  });
  it("flags the low ones for the coach", () => {
    expect(lowWellnessItems({ sleep: 2, energy: 4, soreness: 1, stress: 3, mood: 5 })).toBe("Sleep 2 · Soreness 1");
    expect(lowWellnessItems({ sleep: 4, energy: 4, soreness: 4, stress: 4, mood: 4 })).toBeNull();
  });
});
