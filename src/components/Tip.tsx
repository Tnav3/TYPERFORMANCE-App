import type { Profile } from "@/lib/types";
import { TIPS, tipSeen } from "@/lib/tutorial";
import { cookies } from "next/headers";
import { VIEW_AS_COOKIE } from "@/lib/view-as";
import { FirstTimeTip } from "./FirstTimeTip";

/** Server helper: the feature tip, for athletes who haven't dismissed it (never while a coach views as a client). */
export async function Tip({
  profile,
  tipKey,
}: {
  profile: Partial<Profile> | null;
  tipKey: keyof typeof TIPS;
}) {
  if (!profile || profile.role !== "athlete" || tipSeen(profile, tipKey))
    return null;
  if ((await cookies()).get(VIEW_AS_COOKIE)?.value) return null;
  const t = TIPS[tipKey];
  return <FirstTimeTip tipKey={tipKey} title={t.title} body={t.body} />;
}
