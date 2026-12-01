import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

let db: PGlite;
let coach: string, alice: string;
const q = (sql: string, params: unknown[] = []) => db.query<Record<string, unknown>>(sql, params);

beforeEach(async () => {
  db = await freshDb();
  coach = await signUp(db, "coach@typ.test", "Coach");
  alice = await signUp(db, "alice@typ.test", "Alice");
  await makeCoach(db, "coach@typ.test");
  await q(`update profiles set status = 'active' where id = $1`, [alice]);
});

describe("testing sets and circuits (111)", () => {
  it("assigning, duplicating and copying carry is_test and circuit", async () => {
    await asUser(db, coach, async () => {
      const pid = (await q(`insert into programs (name, weeks) values ('Block', 1) returning id`)).rows[0].id;
      const day = (await q(`insert into program_days (program_id, week_no, day_no) values ($1, 1, 1) returning id`, [pid])).rows[0].id;
      await q(
        `insert into program_items (day_id, position, kind, title, block, slot, is_test, circuit) values
         ($1, 1, 'text', 'Top set', 'A', 1, true, null),
         ($1, 2, 'text', 'Station 1', 'B', 1, false, '{"mode":"amrap","minutes":12}'),
         ($1, 3, 'text', 'Station 2', 'B', 2, false, null)`,
        [day],
      );
      await q(`select assign_program($1, $2, null, sydney_today())`, [pid, alice]);
      const dup = (await q(`select duplicate_program($1, 'Copy') id`, [pid])).rows[0].id;
      const copied = await q(
        `select i.is_test, i.circuit->>'mode' m from program_items i join program_days d on d.id = i.day_id where d.program_id = $1 order by i.position`,
        [dup],
      );
      expect(copied.rows).toEqual([{ is_test: true, m: null }, { is_test: false, m: "amrap" }, { is_test: false, m: null }]);
    });
    const r = await q(
      `select i.is_test, i.circuit->>'minutes' mins from workout_items i join workouts w on w.id = i.workout_id where w.athlete_id = $1 order by i.position`,
      [alice],
    );
    expect(r.rows).toEqual([{ is_test: true, mins: null }, { is_test: false, mins: "12" }, { is_test: false, mins: null }]);
  });

  it("rejects an unknown circuit mode", async () => {
    await expect(
      asUser(db, coach, async () => {
        const pid = (await q(`insert into programs (name, weeks) values ('X', 1) returning id`)).rows[0].id;
        const day = (await q(`insert into program_days (program_id, week_no, day_no) values ($1, 1, 1) returning id`, [pid])).rows[0].id;
        await q(`insert into program_items (day_id, position, kind, title, block, slot, circuit) values ($1, 1, 'text', 'x', 'A', 1, '{"mode":"tabata"}')`, [day]);
      }),
    ).rejects.toThrow(/check/);
  });
});
