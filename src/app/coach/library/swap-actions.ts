"use server";
// Coach-recommended swaps for an exercise (migration 119). Returns results instead of
// redirecting, so the open exercise card stays open while you add picks.
import { coachOnly, friendly, UUID } from "@/lib/programming/server";

export type SwapPick = { swapId: string; name: string; reason: "any" | "equipment" | "pain"; note: string | null };
const REASONS = new Set(["any", "equipment", "pain"]);

export async function listSwapPicks(exerciseId: string): Promise<SwapPick[]> {
  if (!UUID.test(exerciseId)) return [];
  const supabase = await coachOnly();
  const { data } = await supabase
    .from("exercise_swaps")
    .select("swap_id, reason, note, swap:exercises!exercise_swaps_swap_id_fkey(name)")
    .eq("exercise_id", exerciseId)
    .order("sort");
  return ((data ?? []) as unknown as { swap_id: string; reason: SwapPick["reason"]; note: string | null; swap: { name: string } | null }[]).map((r) => ({
    swapId: r.swap_id,
    name: r.swap?.name ?? "?",
    reason: r.reason,
    note: r.note,
  }));
}

export async function addSwapPick(input: { exerciseId: string; swapId: string; reason: string; note?: string }): Promise<{ ok: boolean; error?: string }> {
  if (!UUID.test(input.exerciseId) || !UUID.test(input.swapId)) return { ok: false, error: "Exercise not found." };
  if (input.exerciseId === input.swapId) return { ok: false, error: "That's the same exercise." };
  if (!REASONS.has(input.reason)) return { ok: false, error: "Pick what it's for." };
  const supabase = await coachOnly();
  const { count } = await supabase.from("exercise_swaps").select("swap_id", { count: "exact", head: true }).eq("exercise_id", input.exerciseId);
  if ((count ?? 0) >= 12) return { ok: false, error: "12 picks is the most. Remove one first." };
  const note = (input.note ?? "").trim().slice(0, 200) || null;
  const { error } = await supabase
    .from("exercise_swaps")
    .upsert({ exercise_id: input.exerciseId, swap_id: input.swapId, reason: input.reason, note, sort: count ?? 0 }, { onConflict: "exercise_id,swap_id,reason" });
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}

export async function removeSwapPick(input: { exerciseId: string; swapId: string; reason: string }): Promise<{ ok: boolean; error?: string }> {
  if (!UUID.test(input.exerciseId) || !UUID.test(input.swapId) || !REASONS.has(input.reason)) return { ok: false, error: "Not found." };
  const supabase = await coachOnly();
  const { error } = await supabase.from("exercise_swaps").delete().eq("exercise_id", input.exerciseId).eq("swap_id", input.swapId).eq("reason", input.reason);
  return error ? { ok: false, error: friendly(error.message) } : { ok: true };
}
