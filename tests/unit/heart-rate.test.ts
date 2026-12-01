import { describe, it, expect } from "vitest";
import { ageOn, keytelKcalPerMin, parseHeartRate, resolveHrMax, zoneFor } from "@/lib/programming/heart-rate";

const dv = (bytes: number[]) => new DataView(new Uint8Array(bytes).buffer);
describe("heart rate", () => {
  it("parses 8- and 16-bit Bluetooth packets", () => {
    expect(parseHeartRate(dv([0x00, 150]))).toBe(150);
    expect(parseHeartRate(dv([0x01, 0x2c, 0x01]))).toBe(300 > 250 ? null : 300);
    expect(parseHeartRate(dv([0x01, 0xb4, 0x00]))).toBe(180);
    expect(parseHeartRate(dv([0x00]))).toBeNull();
  });
  it("works out age, max HR and zone", () => {
    expect(ageOn("2000-06-15", new Date("2026-06-14T00:00:00Z"))).toBe(25);
    expect(resolveHrMax(null, 30)).toBe(187); // Tanaka: 208 − 0.7 × 30
    expect(resolveHrMax(195, 30)).toBe(195);
    expect(zoneFor(180, 190).zone).toBe(4); // 95% HRmax
    expect(zoneFor(185, 190).zone).toBe(5);
    expect(zoneFor(100, 190).zone).toBe(1);
  });
  it("Keytel calories per minute are in a sensible range", () => {
    const m = keytelKcalPerMin(160, 75, 28, "male");
    expect(m).toBeGreaterThan(12);
    expect(m).toBeLessThan(18);
    expect(keytelKcalPerMin(60, 75, 28, "female")).toBeGreaterThanOrEqual(0);
  });
});
