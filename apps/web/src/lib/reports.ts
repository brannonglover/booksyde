import "server-only";

import { createBooksydeClient, CONTENT_REPORT_REASONS } from "@booksyde/shared";
import { siteUrl } from "./site";
import { supabaseUrl } from "./supabase/env";

/*
 * Telling the team about a report (App Store guideline 1.2). Readers file
 * reports straight into the `reports` table, which hides the reported thing
 * from them; then the app (POST /api/reports) or the website (a server
 * action) asks for this email. Each report is emailed once: the first
 * request claims it by stamping notified_at.
 *
 * The email carries the copy of the content the database took when the
 * report was filed, so it still says what was reported if the writer edits
 * or deletes it. Deal with a report by removing the content (or the reader)
 * with the service role, then set resolved_at.
 */

const secretKey = process.env.SUPABASE_SECRET_KEY ?? "";
const resendKey = process.env.RESEND_API_KEY ?? "";
const from = process.env.REPORTS_FROM || process.env.MONTHLY_PICKS_FROM || "Booksyde <noreply@booksyde.co>";
const to = process.env.REPORTS_TO || "support@booksyde.co";

export const canNotifyReports = Boolean(supabaseUrl && secretKey && resendKey);

/** Bypasses RLS: the reporter is only ever taken from a verified session. */
function adminClient() {
  return createBooksydeClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The reader a Supabase access token belongs to, or null if it isn't valid. The app sends this as a Bearer token. */
export async function userIdForAccessToken(token: string): Promise<string | null> {
  if (!supabaseUrl || !secretKey || !token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

type Snapshot = Partial<
  Record<"body" | "club_slug" | "club_name" | "work_id" | "work_title" | "username" | "display_name" | "bio" | "avatar_url", string | null>
> & { rating?: number | null };

const kinds = { club_post: "club post", review: "review", profile: "profile" } as const;

/**
 * Email the team about one of `reporterId`'s reports. Returns false when
 * there's nothing to send (not theirs, or already sent). Throws if the email
 * couldn't be sent, leaving the report to be picked up by a later request.
 */
export async function notifyReport(reportId: string, reporterId: string): Promise<boolean> {
  if (!canNotifyReports) throw new Error("SUPABASE_SECRET_KEY or RESEND_API_KEY is not set");
  const db = adminClient();

  const { data: report, error } = await db
    .from("reports")
    .update({ notified_at: new Date().toISOString() })
    .match({ id: reportId, reporter_id: reporterId })
    .is("notified_at", null)
    .select("id, target_type, target_id, reason, details, snapshot, created_at, reporter_id, target_user_id")
    .maybeSingle();
  if (error) throw error;
  if (!report) return false;

  const ids = [report.reporter_id, report.target_user_id].filter((id): id is string => Boolean(id));
  const { data: people } = await db.from("profiles").select("id, username").in("id", ids);
  const handle = (id: string | null) => {
    const username = people?.find((p) => p.id === id)?.username;
    return username ? `@${username}` : "a deleted reader";
  };
  const snap = (report.snapshot ?? {}) as Snapshot;
  const writer = handle(report.target_user_id);
  const reason = CONTENT_REPORT_REASONS.find((r) => r.value === report.reason)?.label ?? report.reason;

  const where =
    report.target_type === "club_post"
      ? { label: `in ${snap.club_name ?? "a club"}`, url: snap.club_slug ? `${siteUrl}/clubs/${snap.club_slug}` : null }
      : report.target_type === "review"
        ? { label: `of ${snap.work_title ?? "a book"}`, url: snap.work_id ? `${siteUrl}/books/${snap.work_id}` : null }
        : { label: "", url: snap.username ? `${siteUrl}/u/${snap.username}` : null };

  const content =
    report.target_type === "profile"
      ? [
          `Name: ${snap.display_name || "(none)"}`,
          `Username: @${snap.username ?? "?"}`,
          `Bio: ${snap.bio || "(none)"}`,
          `Photo: ${snap.avatar_url || "(none)"}`,
        ].join("\n")
      : [snap.rating ? `Rating: ${snap.rating}★` : null, snap.body || "(no text)"].filter(Boolean).join("\n");

  const subject = `Report: ${kinds[report.target_type]} by ${writer} — ${reason}`;
  const text = [
    `${handle(report.reporter_id)} reported a ${kinds[report.target_type]} by ${writer}${where.label ? ` ${where.label}` : ""}.`,
    "",
    `Reason: ${reason}`,
    report.details ? `What they said: ${report.details}` : null,
    "",
    "What was reported (as it was when they reported it):",
    content,
    "",
    where.url ? `Where: ${where.url}` : null,
    `Report id: ${report.id}`,
    `Reported at: ${report.created_at}`,
    "",
    "It's already hidden from the reader who reported it. Review it within 24 hours: remove the content or the reader if it breaks the rules, then set resolved_at on the report.",
  ]
    .filter((line) => line !== null)
    .join("\n");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `report-${report.id}`,
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
  if (!res.ok) {
    // Let a later request try again.
    await db.from("reports").update({ notified_at: null }).eq("id", report.id);
    throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  return true;
}
