import "server-only";

import { adminClient } from "./monthly-picks";
import { SUPPORT_EMAIL, siteUrl } from "./site";
import { supabaseUrl } from "./supabase/env";
import { renderWelcome } from "./welcome-email";

/*
 * The welcome letter (drawn by welcome-email.ts), sent once to every new
 * reader through Resend. Three ways in, all safe to repeat:
 *
 * - the website, the moment a sign-up is confirmed ((auth)/actions.ts and
 *   auth/callback);
 * - the iPhone app, which calls POST /api/welcome after its own sign-up;
 * - a daily sweep (/api/cron/welcome) for anyone the first two missed, such
 *   as readers on an older app.
 *
 * email_preferences.welcomed_at is claimed before sending, so only one of
 * them ever sends; a failed send hands the claim back for the next try.
 * Replies go to support, so the letter's "just reply" works.
 */

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
const resendKey = process.env.RESEND_API_KEY ?? "";
const from = process.env.WELCOME_FROM || process.env.MONTHLY_PICKS_FROM || "Booksyde <noreply@booksyde.co>";

export const canSendWelcome = Boolean(supabaseUrl && secretKey && resendKey);

/** First name only; a generated username ("reader_3f9a…") is no way to greet anyone. */
function nameFor(profile: { display_name: string | null; username: string } | null): string | null {
  if (!profile) return null;
  const first = profile.display_name?.trim().split(/\s+/)[0];
  if (first) return first;
  return profile.username.startsWith("reader_") ? null : profile.username;
}

export type WelcomeResult = { sent: boolean; reason?: string };

/** Welcomes one reader, unless they've been welcomed already or haven't confirmed their email yet. */
export async function sendWelcome(userId: string): Promise<WelcomeResult> {
  if (!canSendWelcome) return { sent: false, reason: "SUPABASE_SECRET_KEY or RESEND_API_KEY is not set" };
  const client = adminClient();

  const { data: auth } = await client.auth.admin.getUserById(userId);
  const email = auth?.user?.email;
  if (!email) return { sent: false, reason: "No email address" };
  if (!auth.user?.email_confirmed_at) return { sent: false, reason: "Email not confirmed yet" };

  // Claim the letter: only the first caller gets a row back.
  const { data: claimed, error: claimError } = await client
    .from("email_preferences")
    .update({ welcomed_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("welcomed_at", null)
    .select("user_id");
  if (claimError) throw claimError;
  if (!claimed?.length) return { sent: false, reason: "Already welcomed" };

  try {
    const { data: profile } = await client.from("profiles").select("display_name, username").eq("id", userId).maybeSingle();
    const { subject, html, text } = renderWelcome({ name: nameFor(profile), siteUrl, supportEmail: SUPPORT_EMAIL });
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `welcome-${userId}`,
      },
      body: JSON.stringify({ from, to: [email], reply_to: SUPPORT_EMAIL, subject, html, text }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return { sent: true };
  } catch (e) {
    // Hand the claim back so the daily sweep tries again.
    await client.from("email_preferences").update({ welcomed_at: null }).eq("user_id", userId);
    throw e;
  }
}

/** Never lets a welcome problem get in the way of signing up. */
export async function welcomeQuietly(userId: string) {
  try {
    const result = await sendWelcome(userId);
    if (!result.sent && result.reason !== "Already welcomed") console.log(`[welcome] ${userId}: ${result.reason}`);
  } catch (e) {
    console.error(`[welcome] sending to ${userId} failed:`, e);
  }
}

/** Welcomes everyone who joined in the last week and hasn't had the letter, until `deadline`. */
export async function sendMissedWelcomes({ deadline }: { deadline: number }) {
  const client = adminClient();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString();
  const { data, error } = await client
    .from("email_preferences")
    .select("user_id, profiles!inner ( created_at )")
    .is("welcomed_at", null)
    .gte("profiles.created_at", since)
    .limit(200);
  if (error) throw error;

  const result = { sent: 0, skipped: 0, failed: 0, remaining: false };
  for (const row of data ?? []) {
    if (Date.now() > deadline) {
      result.remaining = true;
      break;
    }
    try {
      if ((await sendWelcome(row.user_id)).sent) result.sent += 1;
      else result.skipped += 1;
    } catch (e) {
      console.error(`[welcome] sweep: ${row.user_id} failed:`, e);
      result.failed += 1;
    }
  }
  return result;
}
