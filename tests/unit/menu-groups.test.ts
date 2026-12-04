import { describe, it, expect } from "vitest";
import { groupMenu } from "@/lib/client/menu-groups";
import type { MenuItem } from "@/lib/client/menu";

const it_ = (icon: MenuItem["icon"]): MenuItem => ({ href: `/${icon}`, label: icon, icon });
describe("More page groups", () => {
  it("splits into Training / Body & food / You and drops empty groups", () => {
    const g = groupMenu([it_("checkin"), it_("week"), it_("weighin"), it_("testing")]);
    expect(g.map((x) => [x.title, x.items.map((i) => i.icon)])).toEqual([
      ["Training", ["week", "testing"]],
      ["Body & food", ["weighin"]],
      ["You", ["checkin"]],
    ]);
    expect(groupMenu([it_("week")]).map((x) => x.title)).toEqual(["Training"]);
  });
  it("never loses an item", () => {
    const all: MenuItem["icon"][] = ["chat", "checkin", "progress", "weighin", "habits", "macros", "mealplan", "photos", "testing", "mobility", "tools", "fights", "refer", "week", "learn"];
    expect(groupMenu(all.map(it_)).flatMap((g) => g.items).length).toBe(all.length);
  });
});
