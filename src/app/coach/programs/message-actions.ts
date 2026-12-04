"use server";
// Protocol messages (migration 121): messages a program sends at set points once it's
// on a client's calendar. Already-assigned blocks keep what was scheduled when assigned.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { coachOnly, friendly, int, str, UUID } from "@/lib/programming/server";

const back = (id: string, error?: string): never => {
  const p = `/coach/programs/${id}`;
  revalidatePath(p);
  redirect(`${p}${error ? `?error=${encodeURIComponent(error)}` : "?msg=1"}#messages`);
};

export async function addProgramMessage(fd: FormData) {
  const supabase = await coachOnly();
  const program = String(fd.get("program_id") ?? "");
  if (!UUID.test(program)) redirect("/coach/programs");
  const week = int(fd.get("week"));
  const day = int(fd.get("day"));
  const time = String(fd.get("time") ?? "07:00");
  const body = str(fd.get("body"), 2000);
  const form = String(fd.get("form_id") ?? "");
  if (!week || week < 1 || week > 52 || !day || day < 1 || day > 7) back(program, "Pick the week and day.");
  if (!/^\d{2}:\d{2}$/.test(time)) back(program, "Pick a time.");
  if (!body) back(program, "Write the message.");
  const { error } = await supabase.from("program_messages").insert({
    program_id: program,
    week_no: week,
    day_no: day,
    send_time: time,
    body,
    form_id: UUID.test(form) ? form : null,
  });
  back(program, error ? friendly(error.message) : undefined);
}

export async function deleteProgramMessage(fd: FormData) {
  const supabase = await coachOnly();
  const program = String(fd.get("program_id") ?? "");
  const id = String(fd.get("id") ?? "");
  if (!UUID.test(program) || !UUID.test(id)) redirect("/coach/programs");
  const { error } = await supabase.from("program_messages").delete().eq("id", id).eq("program_id", program);
  back(program, error ? friendly(error.message) : undefined);
}
