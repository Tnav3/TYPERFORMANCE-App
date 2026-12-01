import { describe, it, expect, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, signUp, asUser, makeCoach } from "./harness";

let db: PGlite;
const q = (sql: string, params: unknown[] = []) => db.query<Record<string, unknown>>(sql, params);
beforeEach(async () => {
  db = await freshDb();
});

describe("program-only buyers (112)", () => {
  it("a signup with a pending shop purchase starts program-only; others stay coaching", async () => {
    const coach = await signUp(db, "coach@typ.test", "Coach");
    await makeCoach(db, "coach@typ.test");
    const prog = await asUser(db, coach, () => q(`insert into programs (name, weeks) values ('Power Puncher', 1) returning id`));
    const prod = (await q(
      `insert into shop_products (program_id, slug, title, price_cents) values ($1, 'power-p', 'Power Puncher', 1000) returning id`,
      [prog.rows[0].id],
    )).rows[0].id;
    await q(`insert into shop_purchases (product_id, email) values ($1, 'buyer@typ.test')`, [prod]);
    const buyer = await signUp(db, "buyer@typ.test", "Buyer");
    const client = await signUp(db, "client@typ.test", "Client");
    const r = await q(
      `select email, plan_tier, feat_checkin, feat_nutrition, feat_macros, feat_mealplan, feat_1rm, feat_program from profiles where id in ($1, $2) order by email`,
      [buyer, client],
    );
    expect(r.rows).toEqual([
      { email: "buyer@typ.test", plan_tier: "program", feat_checkin: false, feat_nutrition: false, feat_macros: false, feat_mealplan: false, feat_1rm: true, feat_program: true },
      { email: "client@typ.test", plan_tier: "coaching", feat_checkin: true, feat_nutrition: true, feat_macros: false, feat_mealplan: false, feat_1rm: true, feat_program: true },
    ]);
    // The buyer can't upgrade themselves; the coach can.
    await q(`update profiles set status = 'active' where id = $1`, [buyer]);
    await expect(asUser(db, buyer, () => q(`update profiles set plan_tier = 'coaching' where id = $1`, [buyer]))).rejects.toThrow(/Only the coach/);
    await asUser(db, coach, () => q(`update profiles set plan_tier = 'coaching', feat_checkin = true where id = $1`, [buyer]));
    expect((await q(`select plan_tier from profiles where id = $1`, [buyer])).rows[0].plan_tier).toBe("coaching");
  });
});
