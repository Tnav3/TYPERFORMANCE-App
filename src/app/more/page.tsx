import Link from "next/link";
import {
  Bell,
  CalendarDays,
  Camera,
  ChevronRight,
  CircleHelp,
  Sparkles,
  MessageSquareWarning,
  ClipboardCheck,
  ClipboardList,
  Gift,
  ListChecks,
  MessageCircle,
  PersonStanding,
  Salad,
  Scale,
  TrendingUp,
  Trophy,
  UserRound,
  Utensils,
  Wrench,
  Swords,
  type LucideIcon,
  NotebookPen,
  GraduationCap,
  Lock,
} from "lucide-react";
import { requireState } from "@/lib/session";
import { todayISO } from "@/lib/dates";
import { COACHING_ONLY, hasFeature, isProgramOnly } from "@/lib/features";
import { clientMenu, type MenuIcon } from "@/lib/client/menu";
import { visibleTabs } from "@/lib/client/tabs";
import { groupMenu } from "@/lib/client/menu-groups";
import { ClientTabBar } from "@/components/ClientTabBar";
import { Heading, Screen, SignOutButton } from "@/components/ui";

export const dynamic = "force-dynamic";

const ICONS: Record<MenuIcon, LucideIcon> = {
  chat: MessageCircle,
  checkin: ClipboardCheck,
  progress: TrendingUp,
  week: CalendarDays,
  weighin: Scale,
  habits: ListChecks,
  macros: Utensils,
  mealplan: Salad,
  photos: Camera,
  testing: ClipboardList,
  mobility: PersonStanding,
  tools: Wrench,
  fights: Swords,
  refer: Gift,
  learn: GraduationCap,
};

export default async function MorePage() {
  const { supabase, user, profile } = await requireState(["athlete"]);
  const m = await clientMenu(supabase, profile, user!.id, todayISO());
  // Hide anything that already has its own tab
  const tabs = visibleTabs({ train: hasFeature(profile, "program"), chat: m.chatOn, progress: m.programOn, food: m.food });
  const inTabs = new Set<string>([
    ...(tabs.includes("chat") ? ["/chat"] : []),
    ...(tabs.includes("progress") ? ["/train/history"] : []),
    ...(tabs.includes("food") && m.food ? [m.food] : []),
  ]);
  const items = m.items.filter((i) => !inTabs.has(i.href));

  return (
    <Screen>
      <Heading>More</Heading>
      {items.length > 0 ? (
        <div className="mb-6 space-y-5">
          {groupMenu(items).map((g) => (
            <section key={g.key} aria-labelledby={`more-${g.key}`}>
              <h2 id={`more-${g.key}`} className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">
                {g.title}
              </h2>
              <div className="grid grid-cols-4 gap-2">
                {g.items.map((i) => {
                  const Icon = ICONS[i.icon];
                  return (
                    <Link
                      key={i.href}
                      href={i.href}
                      className="relative flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface-2 px-1 py-2 text-center active:bg-surface"
                    >
                      <Icon size={22} className="text-brand" />
                      <span className="text-xs font-bold leading-tight">{i.label}</span>
                      {i.badge ? <span className="absolute right-2 top-2 min-w-5 rounded-full bg-brand px-1.5 text-center text-[10px] font-black leading-5 text-white">{i.badge}</span> : null}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="mb-6 rounded-2xl border border-line bg-surface p-4 text-sm text-muted">Your coach hasn&apos;t switched on any extras yet.</p>
      )}

      {isProgramOnly(profile) && (
        <Link href="/coaching" className="mb-6 block rounded-2xl border border-brand/40 bg-brand/10 p-4">
          <p className="text-xs font-black uppercase tracking-widest text-brand">With 1:1 online coaching</p>
          <ul className="mt-2 space-y-1.5">
            {COACHING_ONLY.map((f) => (
              <li key={f.key} className="flex items-center gap-2 text-sm font-semibold">
                <Lock size={14} className="shrink-0 text-muted" /> {f.title}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm font-bold text-brand">See what&apos;s included →</p>
        </Link>
      )}

      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {[
          ["/notes", "My notes", NotebookPen],
          ["/trophies", "Trophy cabinet", Trophy],
          ["/notifications", "Notifications", Bell],
          ["/profile", "My profile", UserRound],
          ["/faq", "Help", CircleHelp],
          ["/whats-new", "What's new", Sparkles],
          ["/feedback?from=/more", "Report a problem or idea", MessageSquareWarning],
        ].map(([href, label, Icon]) => {
          const I = Icon as LucideIcon;
          return (
            <Link key={href as string} href={href as string} className="flex min-h-14 items-center gap-3 px-4">
              <I size={20} className="text-muted" />
              <span className="flex-1 font-semibold">{label as string}</span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          );
        })}
      </div>
      <div className="mt-6 flex justify-center">
        <SignOutButton />
      </div>
      <ClientTabBar train={hasFeature(profile, "program")} chat={m.chatOn} progress={m.programOn} chatBadge={m.unreadChat} moreBadge={m.formsDue} food={m.food} />
    </Screen>
  );
}
