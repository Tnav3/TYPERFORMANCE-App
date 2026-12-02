import { redirect } from "next/navigation";
import { Tip } from "@/components/Tip";
import { requireFeature } from "@/lib/session";
import { todayISO } from "@/lib/dates";
import { isEditableWeek, isLoggableDate, mondayOf, weekDays } from "@/lib/week";
import { getCatalog } from "@/lib/catalog";
import { Heading, Screen, BackLink } from "@/components/ui";
import { SessionForm, type RecentSession } from "@/components/SessionForm";

export default async function NewSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ start: string }>;
  searchParams: Promise<{ day?: string }>;
}) {
  const { supabase, profile } = await requireFeature(
    ["athlete", "coach"],
    "checkin",
  );
  const { start } = await params;
  const { day } = await searchParams;
  const today = todayISO();
  if (!isEditableWeek(start, today)) redirect(`/week/${mondayOf(today)}`);
  const days = weekDays(start);
  const defaultDay =
    day && days.includes(day) && isLoggableDate(day, today) ? day : undefined;

  // Recent sessions, for one-tap "repeat" and the start-time shortcuts
  const { data: recentRows } = await supabase
    .from("training_sessions")
    .select("discipline_id, session_type_id, duration_min, start_time")
    .eq("athlete_id", profile.id)
    .order("session_date", { ascending: false })
    .order("start_time", { ascending: false })
    .limit(40);
  const recent: RecentSession[] = [];
  for (const r of recentRows ?? []) {
    const time = String(r.start_time).slice(0, 5);
    if (recent.some((x) => x.discipline_id === r.discipline_id && x.session_type_id === r.session_type_id && x.duration_min === r.duration_min && x.time === time)) continue;
    recent.push({ discipline_id: r.discipline_id, session_type_id: r.session_type_id, duration_min: r.duration_min, time });
    if (recent.length >= 4) break;
  }

  return (
    <Screen>
      <BackLink href={`/week/${start}`} label="Back to week" />
      <Heading>Add session</Heading>
      <Tip profile={profile} tipKey="log" />
      <SessionForm
        week={start}
        days={days}
        today={today}
        catalog={await getCatalog(supabase)}
        defaultDay={defaultDay}
        recent={recent}
      />
    </Screen>
  );
}
