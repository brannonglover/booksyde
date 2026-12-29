"use server";

import { createBooksydeClient } from "@booksyde/shared";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/env";

export type UnsubscribeState = { done?: boolean; error?: string };

/** Turns off the emails the link came from (the monthly letter, or with `list` "authors" news and reminders) for whoever holds its token. No sign-in needed. */
export async function unsubscribe(_prev: UnsubscribeState, form: FormData): Promise<UnsubscribeState> {
  const token = String(form.get("token") ?? "");
  const client = createBooksydeClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc(form.get("list") === "authors" ? "unsubscribe_notices" : "unsubscribe_monthly_picks", { token });
  if (error || !data) return { error: "That unsubscribe link didn’t work. Sign in and turn them off in your notification settings instead." };
  return { done: true };
}
