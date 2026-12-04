"use server";
// Data for the exercise pop-up a client sees when they tap an exercise name.
import { usesE1rm } from "@/lib/programming/e1rm-scope";
import { signedIn, UUID } from "@/lib/programming/server";
import { loggedSets } from "@/lib/programming/history-data";
import { sessions } from "@/lib/programming/history";
import { rankSimilar, type SimilarInput } from "@/lib/programming/similar";
import { subLabel } from "@/lib/programming/types";

export interface ExerciseCard {
  name: string;
  videoUrl: string | null;
  cues: string | null;
  bestE1rm: { kg: number; date: string } | null;
  /** False for plyos and throws, where an estimated 1RM means nothing. */
  showE1rm: boolean;
  bestSet: { kg: number; reps: number; date: string } | null;
  recent: { date: string; sets: string; e1rm: number | null }[];
  totalSessions: number;
}

const fmt = (n: number) => String(Math.round(n * 10) / 10);

export async function exerciseCard(exerciseId: string, athleteId?: string): Promise<{ error?: string; data?: ExerciseCard }> {
  if (!UUID.test(exerciseId) || (athleteId && !UUID.test(athleteId))) return { error: "Not found." };
  const { supabase, user, isCoach } = await signedIn();
  // Clients see their own history; the coach can open it for a client
  const who = athleteId && isCoach ? athleteId : user.id;
  const [{ data: ex }, sets] = await Promise.all([
    supabase.from("exercises").select("name, category, video_url, cues").eq("id", exerciseId).maybeSingle(),
    loggedSets(supabase, who, exerciseId),
  ]);
  if (!ex) return { error: "Exercise not found." };
  const list = sessions(sets);
  const showE1rm = usesE1rm(ex);
  let bestE1rm: ExerciseCard["bestE1rm"] = null;
  let bestSet: ExerciseCard["bestSet"] = null;
  for (const s of list) {
    if (showE1rm && s.bestE1rm != null && (!bestE1rm || s.bestE1rm > bestE1rm.kg)) bestE1rm = { kg: s.bestE1rm, date: s.date };
    for (const x of s.sets)
      if (x.kg && x.reps && (!bestSet || x.kg > bestSet.kg || (x.kg === bestSet.kg && x.reps > bestSet.reps)))
        bestSet = { kg: x.kg, reps: x.reps, date: s.date };
  }
  const recent = list.slice(0, 5).map((s) => ({
    date: s.date,
    sets: s.sets
      .map((x) =>
        x.kg != null && x.reps != null ? `${fmt(x.kg)}×${x.reps}` : x.reps != null ? `${x.reps} reps` : x.value != null ? fmt(x.value) : "✓",
      )
      .join(", "),
    e1rm: showE1rm ? s.bestE1rm : null,
  }));
  return {
    data: {
      name: ex.name,
      videoUrl: ex.video_url,
      cues: ex.cues,
      bestE1rm,
      showE1rm,
      bestSet,
      recent,
      totalSessions: list.length,
    },
  };
}

export interface SwapOption {
  id: string;
  name: string;
  sub: string | null;
  hasVideo: boolean;
  /** Coach's recommendation: the reason it's for and their note */
  pick?: { reason: "any" | "equipment" | "pain"; note: string | null };
}

/**
 * Swap options. Coach's recommended swaps first (for this reason, or for any reason),
 * then similar ones (same movement pattern, closest first). With a search, any exercise by name.
 */
export async function swapOptions(exerciseId: string, reason?: string | null, search?: string): Promise<{ error?: string; data?: { picks: SwapOption[]; suggested: SwapOption[]; results: SwapOption[] } }> {
  if (!UUID.test(exerciseId)) return { error: "Not found." };
  const { supabase } = await signedIn();
  const cols = "id, name, category, subcategory, tags, measure, video_url";
  const { data: ex } = await supabase.from("exercises").select(cols).eq("id", exerciseId).maybeSingle();
  if (!ex) return { error: "Exercise not found." };
  const term = (search ?? "").trim().slice(0, 60).replace(/[%_,()]/g, " ");
  const [{ data: pool }, { data: found }, { data: picked }] = await Promise.all([
    supabase.from("exercises").select(cols).eq("category", ex.category).eq("active", true).limit(400),
    term.length >= 2
      ? supabase.from("exercises").select(cols).eq("active", true).ilike("name", `%${term}%`).order("name").limit(20)
      : Promise.resolve({ data: [] }),
    supabase
      .from("exercise_swaps")
      .select(`reason, note, sort, swap:exercises!exercise_swaps_swap_id_fkey(${cols}, active)`)
      .eq("exercise_id", exerciseId)
      .order("sort"),
  ]);
  const opt = (e: SimilarInput): SwapOption => ({ id: e.id, name: e.name, sub: subLabel(e.category, e.subcategory), hasVideo: !!e.video_url });
  // Picks for the chosen reason first, then "any reason" ones; "pain" picks only show for pain etc.
  const rows = ((picked ?? []) as unknown as { reason: "any" | "equipment" | "pain"; note: string | null; swap: (SimilarInput & { active: boolean }) | null }[])
    .filter((r) => r.swap?.active && (r.reason === "any" || r.reason === reason || !reason))
    .sort((a, b) => Number(b.reason === reason) - Number(a.reason === reason));
  const seen = new Set<string>();
  const picks = rows
    .filter((r) => !seen.has(r.swap!.id) && seen.add(r.swap!.id))
    .map((r) => ({ ...opt(r.swap!), pick: { reason: r.reason, note: r.note } }));
  return {
    data: {
      picks,
      suggested: rankSimilar(ex as SimilarInput, (pool ?? []) as SimilarInput[], reason).filter((e) => !seen.has(e.id)).map(opt),
      results: ((found ?? []) as SimilarInput[]).filter((e) => e.id !== exerciseId).map(opt),
    },
  };
}
