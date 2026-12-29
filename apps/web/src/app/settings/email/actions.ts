"use server";

import { type EmailSettings, NOTICE_SETTINGS, setEmailSettings } from "@booksyde/shared";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EmailSettingsState = { saved?: boolean; error?: string };

export async function saveEmailSettings(_prev: EmailSettingsState, form: FormData): Promise<EmailSettingsState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/sign-in?next=/settings/email");
  const keys = ["monthly_picks", ...NOTICE_SETTINGS.map((s) => s.key)] as const;
  try {
    await setEmailSettings(supabase, auth.user.id, Object.fromEntries(keys.map((k) => [k, form.get(k) === "on"])) as EmailSettings);
  } catch (e) {
    console.error("[settings] saving notification settings failed", e);
    return { error: "We couldn’t save that. Please try again." };
  }
  return { saved: true };
}
