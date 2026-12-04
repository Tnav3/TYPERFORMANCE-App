import { describe, it, expect, beforeAll } from "vitest";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

// Migration 119: coach-recommended swaps. Everyone signed in reads; only the coach writes.
describe("recommended swaps (migration 119)", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  let coach: string, client: string, a: string, b: string;
  beforeAll(async () => {
    db = await freshDb();
    coach = await signUp(db, "coach@x.com");
    await makeCoach(db, "coach@x.com");
    client = await signUp(db, "client@x.com");
    await db.query(`update profiles set status = 'active' where id = $1`, [client]);
    const ex = await db.query<{ id: string }>(`select id from exercises where active order by name limit 2`);
    [a, b] = ex.rows.map((r) => r.id);
  });
  it("coach adds a pick; the client can read it", async () => {
    await asUser(db, coach, () => db.query(`insert into exercise_swaps (exercise_id, swap_id, reason, note) values ($1, $2, 'equipment', 'Use a backpack')`, [a, b]));
    const r = await asUser(db, client, () => db.query(`select note from exercise_swaps where exercise_id = $1`, [a]));
    expect(r.rows).toEqual([{ note: "Use a backpack" }]);
  });
  it("a client can't add or change picks", async () => {
    await expect(asUser(db, client, () => db.query(`insert into exercise_swaps (exercise_id, swap_id, reason) values ($1, $2, 'pain')`, [a, b]))).rejects.toThrow(/row-level security/);
    await asUser(db, client, () => db.query(`delete from exercise_swaps where exercise_id = $1`, [a]));
    expect((await db.query(`select 1 from exercise_swaps where exercise_id = $1`, [a])).rows).toHaveLength(1);
  });
  it("refuses a swap to itself and unknown reasons", async () => {
    await expect(asUser(db, coach, () => db.query(`insert into exercise_swaps (exercise_id, swap_id) values ($1, $1)`, [a]))).rejects.toThrow();
    await expect(asUser(db, coach, () => db.query(`insert into exercise_swaps (exercise_id, swap_id, reason) values ($1, $2, 'bored')`, [a, b]))).rejects.toThrow();
  });
});
