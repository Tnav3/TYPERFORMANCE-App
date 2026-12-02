// Session RPE uses Foster's CR-10 scale, with plain-English labels so athletes
// can pick without thinking. Load (AU) = RPE × duration in minutes.
export const RPE_LABELS: Record<number, { label: string; hint: string }> = {
  1: { label: "Very easy", hint: "Barely working" },
  2: { label: "Easy", hint: "Could do this all day" },
  3: { label: "Moderate", hint: "Comfortable, steady" },
  4: { label: "Somewhat hard", hint: "Starting to work" },
  5: { label: "Hard", hint: "Breathing hard, still in control" },
  6: { label: "Hard+", hint: "Tough but sustainable" },
  7: { label: "Very hard", hint: "Had to push to finish" },
  8: { label: "Very hard+", hint: "Only a little left in the tank" },
  9: { label: "Near max", hint: "Almost everything I had" },
  10: { label: "Max effort", hint: "Nothing left" },
};

// Weekly wellness: 1 = awful, 10 = great
export function wellnessLabel(n: number): string {
  if (n <= 2) return "Awful";
  if (n <= 4) return "Poor";
  if (n <= 6) return "OK";
  if (n <= 8) return "Good";
  return "Great";
}

export const DURATION_PRESETS = [30, 45, 60, 75, 90, 120];

export function sessionLoad(rpe: number, minutes: number): number {
  return rpe * minutes;
}

/** Weekly wellness items, 1–5 with 5 = best (McLean et al. 2010 style). */
export const WELLNESS_ITEMS = [
  { key: "sleep", label: "Sleep", low: "Poor", high: "Great" },
  { key: "energy", label: "Energy", low: "Exhausted", high: "Fresh" },
  { key: "soreness", label: "Soreness", low: "Very sore", high: "None" },
  { key: "stress", label: "Stress", low: "Very stressed", high: "Relaxed" },
  { key: "mood", label: "Mood", low: "Low", high: "Great" },
] as const;
export type WellnessKey = (typeof WELLNESS_ITEMS)[number]["key"];

/** Overall wellness 1–10 from the 5 items (mean of 1–5, doubled, rounded). */
export function wellnessFromItems(v: Partial<Record<WellnessKey, number | null>>): number | null {
  const xs = WELLNESS_ITEMS.map((i) => v[i.key]).filter((x): x is number => typeof x === "number");
  if (xs.length !== WELLNESS_ITEMS.length) return null;
  return Math.min(10, Math.max(1, Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 2)));
}

/** Short summary for coach views: "Sleep 2 · Soreness 2" for the low ones (≤2), or null. */
export function lowWellnessItems(v: Partial<Record<WellnessKey, number | null>>): string | null {
  const low = WELLNESS_ITEMS.filter((i) => (v[i.key] ?? 5) <= 2).map((i) => `${i.label} ${v[i.key]}`);
  return low.length ? low.join(" · ") : null;
}
