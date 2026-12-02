// Program buyers: what 1:1 online coaching adds, with a way to ask about it.
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { requireState } from "@/lib/session";
import { COACHING_ONLY, hasFeature, isProgramOnly } from "@/lib/features";
import { BackLink, Heading, Screen } from "@/components/ui";
import { isStoreApp } from "@/lib/store-mode";

export const dynamic = "force-dynamic";

export default async function CoachingPage() {
  const { profile } = await requireState(["athlete"]);
  const programOnly = isProgramOnly(profile);
  const chat = hasFeature(profile, "chat") && !(await isStoreApp());
  return (
    <Screen>
      <BackLink href="/more" label="More" />
      <Heading sub={programOnly ? "Your program comes with the training tools. 1:1 coaching adds the rest." : "You're on 1:1 coaching, so all of this is already yours."}>
        1:1 online coaching
      </Heading>
      <ul className="space-y-2.5">
        {COACHING_ONLY.map((f) => (
          <li key={f.key} className="rounded-2xl border border-line bg-surface p-4">
            <p className="flex items-center gap-2 font-black">
              {programOnly ? <Lock size={16} className="text-muted" /> : <Check size={16} className="text-ok" />} {f.title}
            </p>
            <p className="mt-1 text-sm text-muted">{f.pitch}</p>
          </li>
        ))}
        <li className="rounded-2xl border border-line bg-surface p-4">
          <p className="flex items-center gap-2 font-black">
            {programOnly ? <Lock size={16} className="text-muted" /> : <Check size={16} className="text-ok" />} A program built for you
          </p>
          <p className="mt-1 text-sm text-muted">Programming written around your fights, your schedule and your testing, adjusted every week from your check-ins, with regular catch-up calls.</p>
        </li>
      </ul>
      {programOnly && (
        <div className="mt-6 space-y-2">
          {chat ? (
            <Link href="/chat" className="flex min-h-12 items-center justify-center rounded-xl bg-brand font-black text-white">
              Message your coach about 1:1 coaching
            </Link>
          ) : (
            <p className="rounded-xl border border-line bg-surface-2 p-3 text-sm">Your coach can tell you more about 1:1 online coaching.</p>
          )}
          <p className="text-center text-xs text-muted">Keep everything you&apos;ve logged: your history, maxes and trophies carry over.</p>
        </div>
      )}
    </Screen>
  );
}
