// Program builder: messages this program sends at key points (week/day/time), with an
// optional form, e.g. a rehab protocol's "Week 2: how's the knee?" check-in.
import type { SupabaseClient } from "@supabase/supabase-js";
import { MessageSquareText } from "lucide-react";
import { addProgramMessage, deleteProgramMessage } from "@/app/coach/programs/message-actions";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const input = "min-h-10 w-full min-w-0 rounded-xl border border-line bg-surface-2 px-3 text-sm text-text";

export async function ProgramMessages({ supabase, programId, weeks }: { supabase: SupabaseClient; programId: string; weeks: number }) {
  const [{ data: rows, error }, { data: forms }] = await Promise.all([
    supabase.from("program_messages").select("id, week_no, day_no, send_time, body, form_id").eq("program_id", programId).order("week_no").order("day_no").order("send_time"),
    supabase.from("forms").select("id, name").order("name"),
  ]);
  if (error) return null; // table not there yet (database update not loaded)
  const formName = new Map((forms ?? []).map((f) => [f.id as string, f.name as string]));
  const list = (rows ?? []) as { id: string; week_no: number; day_no: number; send_time: string; body: string; form_id: string | null }[];
  return (
    <details id="messages" className="mt-8 scroll-mt-6 rounded-2xl border border-line bg-surface p-4" open={list.length > 0}>
      <summary className="cursor-pointer font-extrabold">
        <MessageSquareText size={16} className="-mt-0.5 mr-1.5 inline text-brand" aria-hidden />
        Automatic messages {list.length ? `(${list.length})` : ""}
      </summary>
      <p className="mt-1 text-sm text-muted">
        Sent to the client at these points once this program is on their calendar, counted from its start date. Good for protocol check-ins (&quot;Week 2: how&apos;s the knee?&quot;) or sending a form at the end.
      </p>
      {list.length > 0 && (
        <ul className="mt-3 space-y-2">
          {list.map((m) => (
            <li key={m.id} className="flex items-start gap-3 rounded-xl border border-line bg-surface-2 p-3 text-sm">
              <span className="w-24 shrink-0 font-bold">
                W{m.week_no} {DAYS[m.day_no - 1]}
                <span className="block text-xs font-normal text-muted">{m.send_time.slice(0, 5)}</span>
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-line">
                {m.body}
                {m.form_id && <span className="mt-1 block text-xs font-bold text-brand">+ form: {formName.get(m.form_id) ?? "form"}</span>}
              </span>
              <form action={deleteProgramMessage}>
                <input type="hidden" name="program_id" value={programId} />
                <input type="hidden" name="id" value={m.id} />
                <button className="min-h-9 px-2 text-xs font-bold text-muted underline" aria-label={`Remove the week ${m.week_no} message`}>
                  Remove
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={addProgramMessage} className="mt-4 space-y-2">
        <input type="hidden" name="program_id" value={programId} />
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-muted">
            Week
            <select name="week" defaultValue="1" className={input}>
              {Array.from({ length: Math.max(1, weeks) }, (_, i) => (
                <option key={i} value={i + 1}>Week {i + 1}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Day
            <select name="day" defaultValue="1" className={input}>
              {DAYS.map((d, i) => (
                <option key={d} value={i + 1}>{d}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Time
            <input type="time" name="time" defaultValue="07:00" required className={input} />
          </label>
        </div>
        <textarea name="body" required maxLength={2000} rows={3} placeholder="e.g. Week 2 starts today. How's the knee feeling on stairs, out of 10?" className={`${input} py-2`} aria-label="Message" />
        <label className="block text-xs text-muted">
          Also send a form (optional)
          <select name="form_id" defaultValue="" className={input}>
            <option value="">No form</option>
            {(forms ?? []).map((f) => (
              <option key={f.id as string} value={f.id as string}>{f.name as string}</option>
            ))}
          </select>
        </label>
        <button className="min-h-10 rounded-xl bg-brand px-4 text-sm font-extrabold uppercase text-white">Add message</button>
        <p className="text-xs text-muted">Days count from the block&apos;s start: Week 1 Mon is the start day when blocks start on a Monday. Blocks already on calendars keep what they had; new and copied blocks pick up changes.</p>
      </form>
    </details>
  );
}
