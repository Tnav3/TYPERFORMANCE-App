// The More page in three short labelled groups instead of one long grid.
import type { MenuIcon, MenuItem } from "./menu";

export const MENU_GROUPS = [
  { key: "train", title: "Training", icons: ["progress", "week", "testing", "mobility", "learn", "fights", "chat"] },
  { key: "body", title: "Body & food", icons: ["weighin", "photos", "macros", "mealplan", "habits"] },
  { key: "you", title: "You", icons: ["checkin", "tools", "refer"] },
] as const satisfies readonly { key: string; title: string; icons: readonly MenuIcon[] }[];

/** Items split into the groups, keeping their order; empty groups dropped. Anything unknown goes in "You". */
export function groupMenu(items: MenuItem[]) {
  const known = new Set<string>(MENU_GROUPS.flatMap((g) => g.icons));
  return MENU_GROUPS.map((g) => ({
    key: g.key,
    title: g.title,
    items: items.filter((i) => (g.icons as readonly string[]).includes(i.icon) || (g.key === "you" && !known.has(i.icon))),
  })).filter((g) => g.items.length > 0);
}
