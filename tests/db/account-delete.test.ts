import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

let db: PGlite;
const q = (sql: string, params: unknown[] = []) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
});

describe("in-app account deletion", () => {
  it("deleting a client's login removes their profile and data, and nothing blocks it", async () => {
    const coach = await signUp(db, "coach@typ.test", "Coach");
    await makeCoach(db, "coach@typ.test");
    const alice = await signUp(db, "alice@typ.test", "Alice");
    await q(`update profiles set status = 'active' where id = $1`, [alice]);
    // Data she entered herself (entered_by = her) and data the coach entered for her
    await asUser(db, alice, async () => {
      await q(`insert into lift_maxes (athlete_id, lift_key, load_kg, reps, entered_by) values ($1, 'back_squat', 100, 5, $1)`, [alice]);
      await q(`insert into messages (athlete_id, sender_id, body) values ($1, $1, 'Hi coach')`, [alice]);
    });
    await asUser(db, coach, async () => {
      await q(`insert into messages (athlete_id, sender_id, body) values ($1, $2, 'Hi Alice')`, [alice, coach]);
      await q(`insert into lift_maxes (athlete_id, lift_key, load_kg, reps, entered_by) values ($1, 'bench', 80, 3, $2)`, [alice, coach]);
    });
    const w = await asUser(db, coach, () => q(`insert into workouts (athlete_id, workout_date, title) values ($1, sydney_today(), 'Day 1') returning id`, [alice]));
    await asUser(db, alice, () => q(`insert into workout_logs (workout_id, workout_date) values ($1, sydney_today())`, [w.rows[0].id]));

    await q(`delete from auth.users where id = $1`, [alice]);

    const left = await q(
      `select (select count(*) from profiles where id = $1)::int p, (select count(*) from lift_maxes where athlete_id = $1)::int m,
              (select count(*) from messages where athlete_id = $1)::int msg, (select count(*) from workouts where athlete_id = $1)::int w`,
      [alice],
    );
    expect(left.rows[0]).toEqual({ p: 0, m: 0, msg: 0, w: 0 });
    expect((await q(`select count(*)::int n from profiles where id = $1`, [coach])).rows[0].n).toBe(1);
  });
});

describe("demo account filler (115)", () => {
  it("fills only accounts with demo/review in the email, and only for the coach", async () => {
    const coach = await signUp(db, "coach@typ.test", "Coach");
    await makeCoach(db, "coach@typ.test");
    const demo = await signUp(db, "apple-review@typ.test", "");
    const real = await signUp(db, "bob@typ.test", "Bob");
    const pid = await asUser(db, coach, async () => {
      const p = (await q(`insert into programs (name, weeks) values ('Base Builder', 1) returning id`)).rows[0].id;
      await q(`insert into program_days (program_id, week_no, day_no) values ($1, 1, 1), ($1, 1, 3)`, [p]);
      return p as string;
    });
    const n = await asUser(db, coach, () => q(`select seed_demo_client($1, $2) n`, [demo, pid]));
    expect(n.rows[0].n).toBe(2);
    const p = await q(`select status, full_name, feat_program from profiles where id = $1`, [demo]);
    expect(p.rows[0]).toMatchObject({ status: "active", full_name: "Demo Athlete", feat_program: true });
    expect((await q(`select count(*)::int n from lift_maxes where athlete_id = $1`, [demo])).rows[0].n).toBe(3);
    await expect(asUser(db, coach, () => q(`select seed_demo_client($1, $2)`, [real, pid]))).rejects.toThrow(/Only for demo/);
    await expect(asUser(db, demo, () => q(`select seed_demo_client($1, $2)`, [demo, pid]))).rejects.toThrow(/Coach only/);
  });
});
