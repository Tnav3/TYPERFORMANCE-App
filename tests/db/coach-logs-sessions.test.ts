import { describe, it, expect, beforeAll } from "vitest";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

// Migration 118: a coach can log a client's training session and readiness for them.
describe("coach logs a client's session (migration 118)", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  let coach: string, client: string, other: string, typeId: string, discId: string;
  beforeAll(async () => {
    db = await freshDb();
    coach = await signUp(db, "coach@x.com");
    await makeCoach(db, "coach@x.com");
    client = await signUp(db, "client@x.com");
    other = await signUp(db, "other@x.com");
    await db.query(`update profiles set status = 'active' where id in ($1, $2)`, [client, other]);
    const t = await db.query<{ id: string; discipline_id: string }>(`select id, discipline_id from session_types where active limit 1`);
    typeId = t.rows[0].id;
    discId = t.rows[0].discipline_id;
  });
  const ins = (who: string) =>
    `insert into training_sessions (athlete_id, session_date, start_time, duration_min, discipline_id, session_type_id, rpe)
     values ('${who}', public.sydney_today(), '10:00', 60, '${discId}', '${typeId}', 7) returning id`;

  it("coach can add, edit and delete a client's session", async () => {
    const r = await asUser(db, coach, () => db.query(ins(client)));
    const id = (r.rows[0] as { id: string }).id;
    await asUser(db, coach, () => db.query(`update training_sessions set rpe = 8 where id = '${id}'`));
    const s = await db.query(`select rpe from training_sessions where id = $1`, [id]);
    expect((s.rows[0] as { rpe: number }).rpe).toBe(8);
    await asUser(db, coach, () => db.query(`delete from training_sessions where id = '${id}'`));
    expect((await db.query(`select 1 from training_sessions where id = $1`, [id])).rows.length).toBe(0);
  });
  it("a client still can't log for someone else", async () => {
    await expect(asUser(db, client, () => db.query(ins(other)))).rejects.toThrow(/own sessions|row-level security/);
  });
  it("coach can save a client's readiness", async () => {
    await asUser(db, coach, () =>
      db.query(`insert into readiness (athlete_id, checked_on, sleep, energy, soreness, stress, motivation) values ('${client}', public.sydney_today(), 4, 4, 3, 3, 5)`),
    );
    expect((await db.query(`select 1 from readiness where athlete_id = $1`, [client])).rows.length).toBe(1);
  });
});
