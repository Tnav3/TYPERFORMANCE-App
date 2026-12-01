// Nightly: delete chat videos 30+ days old that the coach has replied to.
// Called by the database (pg_cron + pg_net) with the shared secret.
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { safeEqual } from "@/lib/programming/payments";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!safeEqual(req.headers.get("x-typ-secret") ?? "", process.env.PUSH_DISPATCH_SECRET ?? ""))
    return NextResponse.json({ ok: false }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ ok: false, error: "not configured" }, { status: 500 });
  const db = createClient(url, key, { auth: { persistSession: false } });

  let removed = 0;
  for (let round = 0; round < 10; round++) {
    const { data: due, error } = await db.rpc("chat_media_to_expire", { p_days: 30, p_limit: 100 });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    const rows = (due ?? []) as { id: string; attachment_path: string }[];
    if (!rows.length) break;
    const { error: rm } = await db.storage.from("chat-media").remove(rows.map((r) => r.attachment_path));
    if (rm) return NextResponse.json({ ok: false, error: rm.message, removed }, { status: 500 });
    const { data: n } = await db.rpc("mark_chat_media_expired", { p_ids: rows.map((r) => r.id) });
    removed += Number(n ?? 0);
    if (rows.length < 100) break;
  }
  return NextResponse.json({ ok: true, removed });
}
