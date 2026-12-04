import { describe, it, expect, beforeAll } from "vitest";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

// Migration 120: save a client's block as a program template.
describe("save a block as a template (migration 120)", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  let coach: string, client: string, ex: string, a: string;
  beforeAll(async () => {
    db = await freshDb();
    coach = await signUp(db, "coach@x.com");
    await makeCoach(db, "coach@x.com");
    client = await signUp(db, "client@x.com");
    await db.query(`update profiles set status = 'active' where id = $1`, [client]);
    ex = (await db.query<{ id: string }>(`select id from exercises where active limit 1`)).rows[0].id;
    a = (await db.query<{ id: string }>(`insert into assignments (program_name, athlete_id, start_date, instructions) values ('Block X', $1, '2030-01-07', 'Go hard') returning id`, [client])).rows[0].id;
    // Mon + Thu of week 1, Mon of week 2, and a second workout on that Monday
    for (const [d, t] of [["2030-01-07", "Day 1"], ["2030-01-10", "Day 2"], ["2030-01-14", "Day 1"], ["2030-01-14", "Extra"]]) {
      const w = (await db.query<{ id: string }>(`insert into workouts (athlete_id, assignment_id, workout_date, title) values ($1, $2, $3, $4) returning id`, [client, a, d, t])).rows[0].id;
      await db.query(`insert into workout_items (workout_id, position, kind, exercise_id, block, slot, sets, reps, load_type, rpe, is_test) values ($1, 1, 'exercise', $2, 'A', 1, 3, '5', 'rpe', 8, true)`, [w, ex]);
    }
  });
  it("lays workouts out by week and day, keeps the prescription, and reports clashes", async () => {
    const r = await asUser(db, coach, () => db.query<{ r: { program: string; skipped: number } }>(`select public.save_assignment_as_program($1, 'Block X template') as r`, [a]));
    const { program, skipped } = r.rows[0].r;
    expect(skipped).toBe(1);
    const p = await db.query(`select name, weeks, instructions from programs where id = $1`, [program]);
    expect(p.rows[0]).toEqual({ name: "Block X template", weeks: 2, instructions: "Go hard" });
    const days = await db.query(`select week_no, day_no, title from program_days where program_id = $1 order by week_no, day_no`, [program]);
    expect(days.rows).toEqual([
      { week_no: 1, day_no: 1, title: "Day 1" },
      { week_no: 1, day_no: 4, title: "Day 2" },
      { week_no: 2, day_no: 1, title: "Day 1" },
    ]);
    const items = await db.query(`select sets, reps, rpe::float, is_test from program_items pi join program_days d on d.id = pi.day_id where d.program_id = $1 limit 1`, [program]);
    expect(items.rows[0]).toEqual({ sets: 3, reps: "5", rpe: 8, is_test: true });
  });
  it("is coach only", async () => {
    await expect(asUser(db, client, () => db.query(`select public.save_assignment_as_program($1, 'Nope')`, [a]))).rejects.toThrow(/Coach only/);
  });
});
