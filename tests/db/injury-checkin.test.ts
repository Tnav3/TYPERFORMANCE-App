import { describe, it, expect, beforeAll } from "vitest";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

// Migration 122: a niggle or pain swap flags the coach and queues a check-in message.
describe("injury flag → check-in (migration 122)", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  let coach: string, client: string;
  beforeAll(async () => {
    db = await freshDb();
    coach = await signUp(db, "coach@x.com");
    await makeCoach(db, "coach@x.com");
    client = await signUp(db, "client@x.com");
    await db.query(`update profiles set status = 'active', full_name = 'Alex Client' where id = $1`, [client]);
  });
  const pending = () =>
    db.query<{ body: string; mins: number; created_by: string }>(
      `select body, round(extract(epoch from next_send_at - now()) / 60)::int mins, created_by from scheduled_messages where athlete_id = $1 and next_send_at is not null order by created_at`,
      [client],
    );

  it("a niggle on the check-in notifies you and queues a check-in 5 minutes later", async () => {
    await asUser(db, client, () =>
      db.query(`insert into weekly_checkins (athlete_id, week_start, wellness, niggle, niggle_note) values ($1, date_trunc('week', public.sydney_today())::date, 3, true, 'Left knee sore on stairs')`, [client]),
    );
    const n = await db.query(`select title, body from notifications where user_id = $1 and title = 'Niggle flagged'`, [coach]);
    expect(n.rows[0]).toEqual({ title: "Niggle flagged", body: "Alex Client: Left knee sore on stairs" });
    const m = await pending();
    expect(m.rows).toHaveLength(1);
    expect(m.rows[0].body).toMatch(/^Hey Alex, I saw your note: "Left knee sore on stairs"\. How's it feeling/);
    expect(m.rows[0].mins).toBe(5);
    expect(m.rows[0].created_by).toBe(coach);
  });

  it("only one check-in message per client per 3 days; the flag is still recorded", async () => {
    await db.query(`select private.injury_checkin($1, 'pain_swap', 'Squat hurt my knee')`, [client]);
    expect((await pending()).rows).toHaveLength(1);
    expect((await db.query(`select 1 from injury_flags where athlete_id = $1`, [client])).rows).toHaveLength(2);
  });

  it("switched off: no message, flag still recorded", async () => {
    await db.query(`delete from scheduled_messages`);
    await db.query(`delete from injury_flags`);
    await db.query(`update app_settings set injury_checkin_minutes = null where id`);
    await db.query(`select private.injury_checkin($1, 'checkin', null)`, [client]);
    expect((await pending()).rows).toHaveLength(0);
    expect((await db.query(`select 1 from injury_flags where athlete_id = $1`, [client])).rows).toHaveLength(1);
  });
});
