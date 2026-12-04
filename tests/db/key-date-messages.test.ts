import { describe, it, expect, beforeAll } from "vitest";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

// Migration 121: protocol messages, fights from My fights, unread nudge, quick replies.
describe("key-date messages (migration 121)", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  let coach: string, client: string, prog: string, form: string;
  beforeAll(async () => {
    db = await freshDb();
    coach = await signUp(db, "coach@x.com");
    await makeCoach(db, "coach@x.com");
    client = await signUp(db, "client@x.com");
    await db.query(`update profiles set status = 'active', full_name = 'Alex Client' where id = $1`, [client]);
    prog = (await db.query<{ id: string }>(`insert into programs (name, weeks) values ('Knee protocol', 4) returning id`)).rows[0].id;
    form = (await db.query<{ id: string }>(`select id from forms limit 1`)).rows[0]?.id;
    await db.query(
      `insert into program_messages (program_id, week_no, day_no, send_time, body, form_id) values
        ($1, 1, 1, '07:00', 'Day 1: go easy', null), ($1, 2, 3, '18:30', 'How is the knee?', $2)`,
      [prog, form ?? null],
    );
  });

  it("schedules a protocol's messages from the block start when assigned", async () => {
    const r = await asUser(db, coach, () => db.query<{ id: string }>(`select public.assign_program($1, $2, null, '2030-03-04') as id`, [prog, client]));
    const a = (r.rows[0] as unknown as { id: string }).id;
    const m = await db.query<{ body: string; at: string; created_by: string }>(
      `select body, to_char(next_send_at at time zone 'Australia/Sydney', 'YYYY-MM-DD HH24:MI') at, created_by from scheduled_messages where assignment_id = $1 order by next_send_at`,
      [a],
    );
    expect(m.rows.map((x) => [x.body, x.at])).toEqual([
      ["Day 1: go easy", "2030-03-04 07:00"],
      ["How is the knee?", "2030-03-13 18:30"], // week 2 day 3
    ]);
    expect(m.rows[0].created_by).toBe(coach);
    if (form) {
      const f = await db.query(`select repeat, starts_on::text from form_assignments where form_id = $1 and athlete_id = $2`, [form, client]);
      expect(f.rows[0]).toEqual({ repeat: "once", starts_on: "2030-03-13" });
    }
  });

  it("skips key points already in the past", async () => {
    const r = await asUser(db, coach, () => db.query(`select public.assign_program($1, $2, null, '2020-01-06') as id`, [prog, client]));
    const a = (r.rows[0] as unknown as { id: string }).id;
    expect((await db.query(`select 1 from scheduled_messages where assignment_id = $1`, [a])).rows).toHaveLength(0);
  });

  it("removing the block's upcoming workouts drops its unsent messages", async () => {
    await db.query(`insert into program_days (program_id, week_no, day_no, title) values ($1, 1, 1, 'D1'), ($1, 2, 1, 'D2')`, [prog]);
    const r = await asUser(db, coach, () => db.query(`select public.assign_program($1, $2, null, '2031-03-03') as id`, [prog, client]));
    const a = (r.rows[0] as unknown as { id: string }).id;
    expect((await db.query(`select 1 from scheduled_messages where assignment_id = $1`, [a])).rows).toHaveLength(2);
    await db.query(`delete from workouts where assignment_id = $1`, [a]);
    expect((await db.query(`select 1 from scheduled_messages where assignment_id = $1`, [a])).rows).toHaveLength(0);
  });

  it("after-a-fight also fires from a fight logged in My fights", async () => {
    await db.query(`insert into fights (athlete_id, fought_on, result, rounds, entered_by) values ($1, '2030-05-10', 'win', 3, $2)`, [client, coach]);
    const id = (await db.query<{ id: string }>(`insert into automations (created_by, name, trigger, threshold, body, active) values ($1, 'After a fight', 'fight_done', 2, 'How did it go?', true) returning id`, [coach])).rows[0].id;
    const m = await db.query(`select athlete_id, detail from private.automation_matches((select a from automations a where id = $1), '2030-05-12')`, [id]);
    expect(m.rows).toEqual([{ athlete_id: client, detail: "fought 2030-05-10" }]);
    // the profile date and the logged fight are the same fight: one match, not two
    await db.query(`update profiles set next_fight_date = '2030-05-10' where id = $1`, [client]);
    const m2 = await db.query(`select athlete_id from private.automation_matches((select a from automations a where id = $1), '2030-05-12')`, [id]);
    expect(m2.rows).toHaveLength(1);
  });

  it("nudges the coach about messages waiting too long, then not again for 12 h", async () => {
    await db.query(`insert into messages (athlete_id, sender_id, body, created_at) values ($1, $1, 'Quick question', now() - interval '30 hours')`, [client]);
    expect((await db.query<{ n: number }>(`select public.nudge_unread() n`)).rows[0].n).toBe(1);
    const n = await db.query<{ title: string; body: string }>(`select title, body from notifications where user_id = $1 and url = '/coach/messages'`, [coach]);
    expect(n.rows[0]).toEqual({ title: "Messages waiting over 24 h", body: "Still to answer: Alex" });
    expect((await db.query<{ n: number }>(`select public.nudge_unread() n`)).rows[0].n).toBe(0);
    expect((await db.query<{ n: number }>(`select public.nudge_unread(now() + interval '13 hours') n`)).rows[0].n).toBe(1);
  });

  it("quick replies: a starting set, coach only", async () => {
    const r = await asUser(db, coach, () => db.query(`select label from quick_replies order by sort`));
    expect(r.rows.length).toBeGreaterThanOrEqual(5);
    const c = await asUser(db, client, () => db.query(`select label from quick_replies`));
    expect(c.rows).toHaveLength(0);
  });
});
