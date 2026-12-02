"use server";
// In-app account deletion (App Store / Google Play requirement): a client deletes their
// own account and everything in it. Files go first (storage API), then the login, which
// removes the profile and all their data with it. The coach account can't be deleted here.
import { redirect } from "next/navigation";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const BUCKETS = ["chat-media", "test-videos", "progress-photos", "avatars"];

export async function deleteMyAccount(fd: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const back = (msg: string) => redirect(`/profile/delete?error=${encodeURIComponent(msg)}`);
  if (String(fd.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") back("Type DELETE to confirm.");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!me || me.role !== "athlete") back("The coach account can't be deleted from the app.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) back("Account deletion isn't set up yet. Message your coach and they'll delete it for you.");
  const admin = createAdmin(url!, key!, { auth: { persistSession: false } });

  // Their files: everything stored under their own folder in each bucket
  for (const b of BUCKETS) {
    for (let page = 0; page < 20; page++) {
      const { data: files } = await admin.storage.from(b).list(user.id, { limit: 100 });
      if (!files?.length) break;
      await admin.storage.from(b).remove(files.map((f) => `${user.id}/${f.name}`));
      if (files.length < 100) break;
    }
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) back("Couldn't delete your account. Message your coach and they'll do it for you.");
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
