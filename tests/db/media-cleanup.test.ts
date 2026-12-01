import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, signUp, makeCoach } from "./harness";

let db: PGlite;
let coach: string, alice: string;
const q = (sql: string, params: unknown[] = []) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
  coach = await signUp(db, "coach@typ.test", "Coach");
  alice = await signUp(db, "alice@typ.test", "Alice");
  await makeCoach(db, "coach@typ.test");
});

const video = async (daysAgo: number, body = "") =>
  (await q(
    `insert into messages (athlete_id, sender_id, body, attachment_path, attachment_kind, created_at)
     values ($1, $1, $2, $3, 'video', now() - make_interval(days => $4::int)) returning id`,
    [alice, body, `${alice}/v${daysAgo}.mp4`, daysAgo],
  )).rows[0].id as string;

describe("chat video cleanup (114)", () => {
  it("expires only old videos the coach has replied to, and keeps the message", async () => {
    const old = await video(40, "Squat set 3");
    const unanswered = await video(35);
    const recent = await video(5);
    // Coach replied 38 days ago: after `old`, before `unanswered`
    await q(`insert into messages (athlete_id, sender_id, body, created_at) values ($1, $2, 'Hips back more', now() - interval '38 days')`, [alice, coach]);
    const due = await q(`select id from chat_media_to_expire(30, 100)`);
    expect(due.rows.map((r) => r.id)).toEqual([old]);
    await q(`select mark_chat_media_expired($1::uuid[])`, [[old]]);
    const m = await q(`select attachment_path, attachment_kind, body from messages where id = $1`, [old]);
    expect(m.rows[0]).toMatchObject({ attachment_path: null, attachment_kind: null });
    expect(m.rows[0].body).toMatch(/^Squat set 3\n\(Video removed after 30 days/);
    const left = await q(`select count(*)::int n from messages where id in ($1, $2) and attachment_path is not null`, [unanswered, recent]);
    expect(left.rows[0].n).toBe(2);
  });
});
