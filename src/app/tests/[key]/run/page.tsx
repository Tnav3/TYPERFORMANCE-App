// Guided test runner. Only the staged Assault Bike time-to-exhaustion test for now.
// Athletes run it solo; the coach runs it in person with ?athlete=<client id>.
import { notFound } from "next/navigation";
import { requireFeature } from "@/lib/session";
import { todayISO } from "@/lib/dates";
import { cleanProtocol, DEFAULT_TTE, mmss, warmupSeconds } from "@/lib/tte";
import { BackLink, Heading, Screen } from "@/components/ui";
import { TteRunner } from "@/components/TteRunner";
import { saveTteProtocol } from "@/app/tests/actions";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;

export default async function RunTestPage({
  params,
  searchParams,
}: {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ athlete?: string; saved?: string }>;
}) {
  const { key } = await params;
  if (key !== "assault_tte") notFound();
  const { supabase, user, profile } = await requireFeature(["athlete", "coach"], "testing");
  const sp = await searchParams;
  const isCoach = profile?.role === "coach";
  const athleteId = isCoach && sp.athlete && UUID.test(sp.athlete) ? sp.athlete : null;
  const who = athleteId ?? user!.id;
  const [{ data: st }, { data: ath }, { data: bw }] = await Promise.all([
    supabase.from("app_settings").select("tte_protocol").maybeSingle(),
    athleteId ? supabase.from("profiles").select("full_name").eq("id", athleteId).maybeSingle() : Promise.resolve({ data: null }),
    supabase
      .from("weekly_checkins")
      .select("bodyweight_kg")
      .eq("athlete_id", who)
      .not("bodyweight_kg", "is", null)
      .order("week_start", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const protocol = cleanProtocol(st?.tte_protocol ?? DEFAULT_TTE);
  const field = "min-h-10 w-full rounded-lg border border-line bg-surface-2 px-2 text-sm text-text";

  return (
    <Screen>
      <BackLink href={athleteId ? `/coach/athlete/${athleteId}/tests` : "/tests/assault_tte"} label={athleteId ? "Client tests" : "Test"} />
      <Heading sub={`Assault Bike · about ${Math.round(warmupSeconds(protocol) / 60)} min warm-up + 8–12 min test`}>Staged time to exhaustion</Heading>
      {isCoach && !athleteId && (
        <p className="mb-4 rounded-xl border border-line bg-surface-2 p-3 text-sm">
          To run it for a client in person, open their Tests page and tap <b>Run guided test</b>. Below you can change the protocol for everyone.
        </p>
      )}
      <TteRunner
        protocol={protocol}
        athleteId={athleteId}
        athleteName={(ath?.full_name as string | null) ?? null}
        bodyweight={bw?.bodyweight_kg != null ? Number(bw.bodyweight_kg) : null}
        inPerson={!!athleteId}
        today={todayISO()}
      />
      {isCoach && (
        <details className="mt-6 rounded-2xl border border-line bg-surface p-4">
          <summary className="cursor-pointer font-bold">Protocol (applies to everyone){sp.saved && " · saved ✓"}</summary>
          <form action={saveTteProtocol} className="mt-3 space-y-3 text-sm">
            {athleteId && <input type="hidden" name="athlete" value={athleteId} />}
            <label className="block font-bold">
              Warm-up: one step per line, &quot;seconds RPM label&quot; (now {mmss(warmupSeconds(protocol))})
              <textarea name="warmup" rows={8} defaultValue={protocol.warmup.map((w) => `${w.s} ${w.rpm} ${w.label}`).join("\n")} className={`${field} py-2 font-mono`} />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label>Start RPM<input name="start_rpm" defaultValue={protocol.start_rpm} inputMode="numeric" className={field} /></label>
              <label>+ RPM / stage<input name="step_rpm" defaultValue={protocol.step_rpm} inputMode="numeric" className={field} /></label>
              <label>Stage (s)<input name="stage_s" defaultValue={protocol.stage_s} inputMode="numeric" className={field} /></label>
              <label>Stop if under by (RPM)<input name="drop_rpm" defaultValue={protocol.drop_rpm} inputMode="numeric" className={field} /></label>
              <label>for (s)<input name="drop_s" defaultValue={protocol.drop_s} inputMode="numeric" className={field} /></label>
            </div>
            <p className="text-xs text-muted">Each result saves the start, step and stage length it used, so you only compare like with like. Aim for most clients to finish in 8–12 minutes.</p>
            <button className="min-h-10 rounded-lg bg-brand px-4 font-black text-white">Save protocol</button>
          </form>
        </details>
      )}
    </Screen>
  );
}
