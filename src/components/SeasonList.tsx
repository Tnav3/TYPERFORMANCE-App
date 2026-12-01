// "Training plan" (periodisation: the year mapped into mesocycles/phases) for a client or
// group page. Collapsed it's one line (current phase, what's next); open, it shows the
// plan's year timeline with fights and the blocks actually assigned, plus other plans.
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { currentPhase, phaseWeeks } from "@/lib/programming/periodisation";
import { createSeason } from "@/app/coach/plan/actions";
import { SeasonTimeline, type PhaseRow } from "@/components/SeasonTimeline";
import { planned } from "@/lib/planned-fights";
import { dayMonth } from "@/lib/week";

type Season = { id: string; name: string; goal: string | null; phases: PhaseRow[] };

export async function SeasonList({
  supabase,
  target,
  back,
  today,
}: {
  supabase: SupabaseClient;
  target: { athlete_id: string } | { group_id: string };
  back: string;
  today: string;
}) {
  const isAthlete = "athlete_id" in target;
  const col = isAthlete ? "athlete_id" : "group_id";
  const val = isAthlete ? target.athlete_id : target.group_id;
  const [{ data }, { data: owner }, { data: assignRows }] = await Promise.all([
    supabase
      .from("seasons")
      .select("id, name, goal, phases(id, name, start_date, end_date, emphasis, load_pattern)")
      .eq(col, val)
      .order("created_at", { ascending: false }),
    isAthlete
      ? supabase.from("profiles").select("next_fight_date, second_fight_date").eq("id", val).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("assignments").select("program_name, start_date, workouts(workout_date)").eq(col, val),
  ]);
  const seasons = ((data ?? []) as Season[]).map((s) => ({ ...s, phases: [...s.phases].sort((a, b) => a.start_date.localeCompare(b.start_date)) }));
  // The plan to show: the one running today, else the one starting soonest, else the newest.
  const live =
    seasons.find((s) => currentPhase(s.phases, today)) ??
    seasons.filter((s) => s.phases.some((p) => p.end_date >= today)).sort((a, b) => (a.phases[0]?.start_date ?? "").localeCompare(b.phases[0]?.start_date ?? ""))[0] ??
    seasons[0];
  const cur = live ? currentPhase(live.phases, today) : null;
  const next = live?.phases.find((p) => p.start_date > today) ?? null;
  const fights = owner ? planned(owner as { next_fight_date: string | null; second_fight_date: string | null }).map((d) => ({ date: d, label: "Fight" })) : [];
  const assigned = ((assignRows ?? []) as unknown as { program_name: string; start_date: string; workouts: { workout_date: string }[] }[])
    .filter((a) => a.workouts.length)
    .map((a) => ({ label: a.program_name, start: a.start_date, end: a.workouts.map((w) => w.workout_date).sort().pop()! }));
  const curWeeks = cur ? phaseWeeks(cur.start_date, cur.end_date, cur.load_pattern) : [];
  const thisWeek = [...curWeeks].reverse().find((w) => w.start <= today) ?? null;

  const form = (
    <form action={createSeason} className="flex gap-2">
      <input type="hidden" name="target" value={isAthlete ? `a:${val}` : `g:${val}`} />
      <input type="hidden" name="back" value={back} />
      <input
        name="name"
        required
        maxLength={80}
        placeholder="e.g. 2027 season or 10-week fight camp"
        className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-text placeholder:text-muted/60 focus:border-brand focus:outline-none"
        aria-label="Training plan name"
      />
      <button className="min-h-11 shrink-0 rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold">Create</button>
    </form>
  );

  return (
    <details className="group rounded-2xl border border-line bg-surface">
      <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted">Training plan</span>
        {live ? (
          <>
            <span className="font-bold">{live.name}</span>
            {cur ? (
              <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs font-bold text-brand">
                Now: {cur.name}
                {thisWeek ? ` · wk ${thisWeek.index} of ${curWeeks.length}${thisWeek.kind === "deload" ? " (deload)" : ""}` : ""}
              </span>
            ) : null}
            {next && <span className="text-xs text-muted">Next: {next.name} from {dayMonth(next.start_date)}</span>}
            {!cur && !next && <span className="text-xs text-muted">No phase running</span>}
          </>
        ) : (
          <span className="text-sm text-muted">Map the year into phases (GPP, strength, power, camp, taper) before you program.</span>
        )}
        <span className="ml-auto text-muted transition group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <div className="space-y-3 border-t border-line p-4">
        {live && (
          <>
            {live.goal && <p className="text-sm"><b>Goal:</b> {live.goal}</p>}
            <SeasonTimeline phases={live.phases} fights={fights} assigned={assigned} today={today} />
            <Link href={`/coach/plan/${live.id}`} className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-sm font-black text-white">
              Edit phases
            </Link>
          </>
        )}
        {seasons.length > (live ? 1 : 0) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">{live ? "Other plans:" : "Plans:"}</span>
            {seasons.filter((s) => s.id !== live?.id).map((s) => (
              <Link key={s.id} href={`/coach/plan/${s.id}`} className="flex min-h-9 items-center rounded-xl border border-line bg-surface-2 px-3 text-sm font-bold hover:border-brand">
                {s.name} <span className="ml-1.5 text-xs font-normal text-muted">{s.phases.length} phase{s.phases.length === 1 ? "" : "s"}</span>
              </Link>
            ))}
          </div>
        )}
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-muted">New plan</p>
          {form}
          <p className="mt-1 text-xs text-muted">Then add phases (mesocycles) on its page: dates, emphasis, load:deload, targets and the program for each.</p>
        </div>
      </div>
    </details>
  );
}
