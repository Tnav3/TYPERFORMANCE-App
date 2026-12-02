"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AccountStatus } from "@/lib/types";
import { isISODate } from "@/lib/dates";
import { mondayOf } from "@/lib/week";
import { sendGhlEvent } from "@/lib/ghl";
import { FEATURE_COLUMNS } from "@/lib/features";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED: AccountStatus[] = ["active", "inactive"];

// Approve (pending → active), deactivate (→ inactive) or reactivate (→ active).
// The database also enforces coach-only, so this can't be abused from the browser.
export async function setAthleteStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as AccountStatus;
  if (!UUID.test(id) || !ALLOWED.includes(status)) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id === id) return; // never change your own account here

  const { data: before } = await supabase
    .from("profiles")
    .select("status, email, full_name")
    .eq("id", id)
    .eq("role", "athlete")
    .maybeSingle();
  if (!before) return;

  const { error } = await supabase
    .from("profiles")
    .update({ status })
    .eq("id", id)
    .eq("role", "athlete");

  // First approval only (pending → active), not reactivations
  if (!error && before.status === "pending" && status === "active") {
    await sendGhlEvent("account_approved", {
      email: before.email,
      full_name: before.full_name,
      first_name: before.full_name?.trim().split(/\s+/)[0] ?? null,
    });
  }
  revalidatePath("/coach");
  revalidatePath(`/coach/athlete/${id}`);
}

export type NoteState = { saved?: boolean; message?: string };

/** Create, update or (when emptied) delete the coach's note for one athlete-week. */
export async function saveCoachNote(
  _prev: NoteState,
  formData: FormData,
): Promise<NoteState> {
  const athlete_id = String(formData.get("athlete_id") ?? "");
  const week_start = String(formData.get("week_start") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const visible_to_athlete = formData.get("visible") === "on";
  if (
    !UUID.test(athlete_id) ||
    !isISODate(week_start) ||
    mondayOf(week_start) !== week_start
  )
    return { message: "Invalid week." };
  if (note.length > 2000)
    return { message: "Keep notes under 2000 characters." };

  const supabase = await createClient();
  const { error } = note
    ? await supabase
        .from("coach_notes")
        .upsert(
          { athlete_id, week_start, note, visible_to_athlete },
          { onConflict: "athlete_id,week_start" },
        )
    : await supabase
        .from("coach_notes")
        .delete()
        .eq("athlete_id", athlete_id)
        .eq("week_start", week_start);
  if (error) return { message: "Couldn't save the note." };
  revalidatePath(`/coach/athlete/${athlete_id}`);
  return { saved: true };
}

/** Switch one feature on/off for one athlete. The database only lets the coach do this. */
export async function setAthleteFeature(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const column = String(formData.get("column") ?? "");
  const on = formData.get("on") === "true";
  if (!UUID.test(id) || !FEATURE_COLUMNS.includes(column)) return;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ [column]: on })
    .eq("id", id)
    .eq("role", "athlete")
    .select("id");
  revalidatePath("/coach");
  revalidatePath(`/coach/athlete/${id}`);
  // Never fail silently: tell the coach the switch didn't save
  if (error || !data?.length) redirect(`/coach/athlete/${id}?error=feature`);
}

/** Put a client on payment hold (chat only) or release them. */
export async function setPaymentHold(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const hold = formData.get("hold") === "true";
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.from("profiles").update({ payment_hold: hold }).eq("id", id).eq("role", "athlete");
  revalidatePath("/coach");
  revalidatePath(`/coach/athlete/${id}`);
}

/** Move a client between 1:1 coaching and program-only. Switches the coaching-only features with it. */
export async function setPlanTier(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const tier = formData.get("tier") === "program" ? "program" : "coaching";
  if (!UUID.test(id)) return;
  const { COACHING_ONLY } = await import("@/lib/features");
  const on = tier === "coaching";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ plan_tier: tier, ...Object.fromEntries(COACHING_ONLY.map((f) => [f.column, on])) })
    .eq("id", id)
    .eq("role", "athlete")
    .select("id");
  revalidatePath("/coach");
  revalidatePath(`/coach/athlete/${id}`);
  if (error || !data?.length) redirect(`/coach/athlete/${id}?error=feature`);
}

/** Demo account (email contains "demo"/"review"): switch everything on, assign a program, add sample maxes. */
export async function fillDemo(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const program = String(formData.get("program_id") ?? "");
  if (!UUID.test(id) || !UUID.test(program)) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("seed_demo_client", { p_athlete: id, p_program: program });
  revalidatePath(`/coach/athlete/${id}`);
  redirect(`/coach/athlete/${id}${error ? `?error=${encodeURIComponent(error.message)}` : ""}`);
}
