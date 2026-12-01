// Live heart rate during a circuit: Bluetooth packet parsing, zone and calorie maths.
import { hrZones, tanakaHrMax } from "@/lib/intensity";

/** Bluetooth Heart Rate Measurement (0x2A37): flags byte, then bpm as uint8 or uint16. */
export function parseHeartRate(view: DataView): number | null {
  if (view.byteLength < 2) return null;
  const flags = view.getUint8(0);
  const bpm = flags & 0x01 ? (view.byteLength >= 3 ? view.getUint16(1, true) : null) : view.getUint8(1);
  return bpm && bpm > 20 && bpm < 250 ? bpm : null;
}

export function ageOn(birthday: string | null | undefined, today: Date): number | null {
  if (!birthday) return null;
  const b = new Date(`${birthday}T00:00:00Z`);
  let a = today.getUTCFullYear() - b.getUTCFullYear();
  const m = today.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < b.getUTCDate())) a--;
  return a >= 10 && a <= 100 ? a : null;
}

/** Max HR: the client's measured max from the HR Zones tool, else Tanaka from age. */
export function resolveHrMax(measured: number | null, age: number | null): number | null {
  if (measured && measured >= 120 && measured <= 230) return measured;
  return age != null ? tanakaHrMax(age) : null;
}

/** Which zone (1–5) a bpm falls in, using %HRR when resting HR is known, else %HRmax. */
export function zoneFor(bpm: number, hrMax: number, rest?: number | null) {
  const zones = hrZones(hrMax, rest);
  let z = zones[0];
  for (const x of zones) if (x.bpm[0] == null || bpm >= x.bpm[0]) z = x;
  const pct = rest != null ? Math.round(((bpm - rest) / (hrMax - rest)) * 100) : Math.round((bpm / hrMax) * 100);
  return { zone: z.zone, name: z.name, pct };
}

/**
 * Keytel et al. 2005 (J Sports Sci 23:289): energy expenditure from heart rate, without VO2max.
 * kcal per minute. Roughly ±20% for an individual; a guide, not a measurement.
 */
export function keytelKcalPerMin(bpm: number, kg: number, age: number, sex: "male" | "female"): number {
  const kj =
    sex === "male"
      ? -55.0969 + 0.6309 * bpm + 0.1988 * kg + 0.2017 * age
      : -20.4022 + 0.4472 * bpm - 0.1263 * kg + 0.074 * age;
  return Math.max(0, kj / 4.184);
}

/** Background per zone: blue (easy) → green → orange → red (near max). */
export const ZONE_BG: Record<number, string> = {
  1: "bg-slate-600",
  2: "bg-sky-700",
  3: "bg-emerald-700",
  4: "bg-orange-600",
  5: "bg-red-700",
};
