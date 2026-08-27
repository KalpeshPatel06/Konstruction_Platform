import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";
import type { ProfileRow } from "@/types/database";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = (await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle()) as { data: ProfileRow | null };

  if (!profile) redirect("/onboarding");

  return <SettingsClient profile={profile} email={user.email ?? ""} />;
}
